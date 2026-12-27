// Builds projects/minecraft-trades/data from the games' own files. See README.md.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import * as bedrock from "./bedrock.mjs";
import * as java from "./java.mjs";
import { itemName } from "./names.mjs";
import { compare, tidy } from "./tidy.mjs";

const here = new URL(".", import.meta.url).pathname;
const out = `${here}../../projects/minecraft-trades/data`;
const { values: from } = parseArgs({ options: { mcmeta: { type: "string" }, samples: { type: "string" }, packs: { type: "string" }, stable: { type: "string" } } });
for (const name of ["mcmeta", "samples", "packs", "stable"]) if (!from[name]) throw new Error(`Give --${name}. See README.md.`);

const git = (repo, ...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 1 << 30 });

// Reads many files at one commit in a single git call.
function readAll(repo, ref, folder, keep = /\.json$/) {
  const names = git(repo, "ls-tree", "-r", "--name-only", ref, folder).split("\n").filter((n) => keep.test(n));
  const raw = execFileSync("git", ["-C", repo, "cat-file", "--batch"], { input: names.map((n) => `${ref}:${n}`).join("\n"), maxBuffer: 1 << 30 });
  const files = {};
  let at = 0;
  for (const name of names) {
    const end = raw.indexOf(10, at);
    const size = Number(raw.toString("utf8", at, end).split(" ")[2]);
    files[name.slice(folder.length + 1)] = raw.toString("utf8", end + 1, end + 1 + size);
    at = end + 2 + size;
  }
  return files;
}

const LEVELS = ["Novice", "Apprentice", "Journeyman", "Expert", "Master"];
const WORKSTATIONS = {
  Armorer: "Blast furnace", Butcher: "Smoker", Cartographer: "Cartography table", Cleric: "Brewing stand", Farmer: "Composter", Fisherman: "Barrel", Fletcher: "Fletching table",
  Leatherworker: "Cauldron", Librarian: "Lectern", Mason: "Stonecutter", Shepherd: "Loom", Toolsmith: "Smithing table", Weaponsmith: "Grindstone",
};

const KEEP = /(villager_trade|trade_set|tags\/enchantment)\//;

/* Each reader returns [{ name, trades: { Farmer: [{ name, needs, groups }] } }], oldest first. */
function readJava() {
  const releases = git(from.mcmeta, "tag", "--sort=v:refname").split("\n").filter((t) => /^\d+\.\d+(\.\d+)?-data-json$/.test(t));
  const read = (ref, extra) => {
    const base = Object.entries({ ...readAll(from.mcmeta, ref, "data/minecraft", KEEP) }).filter(([n]) => !n.startsWith("datapacks/"));
    const more = extra ? Object.entries(readAll(from.mcmeta, ref, "data/minecraft/datapacks/trade_rebalance/data/minecraft", KEEP)) : [];
    const files = Object.fromEntries([...base, ...more].map(([name, text]) => [name.replace(/\.json$/, ""), JSON.parse(text)]));
    return Object.fromEntries(
      [...Object.keys(WORKSTATIONS), "Wandering trader"].map((name) => {
        const wandering = name === "Wandering trader";
        const names = wandering ? ["Buying", "Special", "Ordinary"] : LEVELS;
        return [name, java.table(files, name.toLowerCase().replace(" ", "_")).map((tier, i) => ({ name: names[i], ...tier }))];
      }),
    );
  };
  const all = releases.map((ref) => ({ name: ref.replace("-data-json", ""), source: "mcmeta", trades: read(ref) }));
  return { all, rebalance: read(releases.at(-1), true) };
}

function readBedrock() {
  const tables = (repo, ref, folder) => {
    const files = readAll(repo, ref, folder);
    const make = (kind) =>
      Object.fromEntries(
        Object.entries(bedrock.PROFESSIONS).flatMap(([id, name]) => {
          const text = files[`${kind === "legacy" ? "" : "economy_trades/"}${id}_trades.json`];
          if (!text) return [];
          const wandering = id === "wandering_trader";
          const tiers = bedrock.table(text, wandering ? "wandering" : kind);
          if (wandering) return [[name, tiers[0].groups.map((g, i) => ({ name: wanderingGroup(g, i), groups: [g] }))]];
          return [[name, tiers.map((t, i) => ({ name: kind === "legacy" ? `Tier ${i + 1}` : LEVELS[i], ...t }))]];
        }),
      );
    return { legacy: make("legacy"), economy: files["economy_trades/farmer_trades.json"] && make("economy") };
  };
  const wanderingGroup = (g, i) => (g.trades.every((t) => t.give.item === "emerald") ? "Buying" : ["Ordinary", "Special", "Ordinary"][i] ?? "Ordinary");

  const commits = git(from.packs, "log", "--reverse", "--format=%h %s").trim().split("\n").map((l) => l.match(/^(\w+) .*?v(\d+\.\d+\.\d+)[\d.]*(?: - v[\d.]+)?$/)).filter(Boolean);
  const older = commits.filter(([, , v]) => v.startsWith("1.") && Number(v.split(".")[1]) <= 19 && !v.startsWith("1.19.6") && !v.startsWith("1.19.7"));
  const tags = git(from.samples, "tag", "--sort=v:refname").split("\n").filter((t) => /^v[\d.]+$/.test(t) && !["v1.19.30", "v1.26.20.26"].includes(t));
  const number = (v) => v.split(".").reduce((sum, n, i) => sum + n * 1000 ** (2 - i), 0);
  const stable = [...git(from.stable, "log", "--format=%h %s").matchAll(/^(\w+) Stable (\d+\.\d+\.\d+)/gm)];
  const label = (v) => v.replace(/^v/, "").replace(/^1\.(2[6-9])/, "$1").split(".").slice(0, /^v1\.2[6-9]/.test(v) ? 2 : 3).join(".");
  const seen = [
    ...[...older.map(([, ref, v]) => [v, from.packs, ref, "trading"]), ...stable.map(([, ref, v]) => [v, from.stable, ref, "stable/behavior/trading"])]
      .sort((a, b) => number(a[0]) - number(b[0]))
      .map(([v, ...place]) => ({ name: v, source: "packs", ...tables(...place) })),
    ...tags.map((t) => ({ name: label(t), source: "samples", ...tables(from.samples, t, "behavior_pack/trading") })),
  ];
  const legacy = { ...seen[0], trades: seen.find((s) => s.economy).legacy };
  return { legacy, all: seen.filter((s) => s.economy).map(({ name, source, economy }) => ({ name, source, trades: economy })) };
}

/* Versions whose trades are the same share one entry. */
function ranges(snapshots) {
  const kept = [];
  for (const { name, to = name, source, trades } of snapshots) {
    const clean = Object.fromEntries(Object.entries(trades).map(([who, tiers]) => [who, tidy(tiers)]));
    const last = kept.at(-1);
    if (last && JSON.stringify(last.trades) === JSON.stringify(clean)) last.to = to;
    else kept.push({ from: name, to, source, trades: clean });
  }
  return kept;
}

const javaNew = readJava();
const bedrockAll = readBedrock();
const newer = (a, b) => a.localeCompare(b, "en", { numeric: true });
const older = readdirSync(`${here}java-old`).map((f) => JSON.parse(readFileSync(`${here}java-old/${f}`, "utf8"))).sort((a, b) => newer(a.name, b.name));
const old = older.filter((v) => !v.experiment);
const latest = javaNew.all.at(-1).name;
const experiments = [...older.filter((v) => v.experiment), { name: latest, source: "mcmeta", trades: javaNew.rebalance }];

const editions = [
  {
    id: "java",
    name: "Java",
    versions: [
      ...ranges(old.filter((v) => v.era === "flat")).map((v) => ({ ...v, era: "flat" })),
      ...ranges(old.filter((v) => v.era === "tiers")).map((v) => ({ ...v, era: "tiers" })),
      ...ranges([...old.filter((v) => v.era === "levels"), ...javaNew.all]).map((v) => ({ ...v, era: "levels" })),
      ...ranges(experiments).map((v) => ({ ...v, era: "levels", experiment: "Trade Rebalance" })),
    ],
  },
  {
    id: "bedrock",
    name: "Bedrock",
    versions: [
      ...ranges([bedrockAll.legacy]).map((v) => ({ ...v, to: "1.10", era: "tiers" })),
      ...ranges(bedrockAll.all).map((v, i) => ({ ...v, era: "levels", ...(i === 0 && { from: "1.11", source: "first" }) })),
    ],
  },
];

mkdirSync(out, { recursive: true });
for (const file of readdirSync(out)) if (file.endsWith(".json")) rmSync(`${out}/${file}`);
const items = new Set(["emerald"]);
const index = editions.map(({ id, name, versions }) => {
  const normal = versions.filter((v) => !v.experiment);
  // An experiment is compared with the release it came with, a release with the one before it.
  const baseOf = (v) => (v.experiment ? normal.findLast((n) => newer(n.from, v.from) <= 0) : normal[normal.indexOf(v) - 1]);
  const fileOf = (v) => `${id}-${v.from}${v.experiment ? "-experiment" : ""}`;
  const entries = versions.map((v) => {
    const base = baseOf(v);
    const before = base?.era === v.era ? base : undefined;
    let total = 0;
    for (const tiers of Object.values(v.trades))
      for (const tier of tiers)
        for (const group of tier.groups)
          for (const t of group.trades) {
            total += t.of ?? 1;
            for (const s of [...t.want, t.give]) (s.options ?? [s]).forEach((o) => items.add(o.item));
          }
    const villagers = Object.entries(v.trades).map(([who, tiers]) => ({ name: who, station: v.era === "levels" ? WORKSTATIONS[who] : undefined, tiers }));
    writeFileSync(`${out}/${fileOf(v)}.json`, JSON.stringify({ villagers, changes: before ? compare(before.trades, v.trades) : undefined }));
    return { file: fileOf(v), base: before && fileOf(before), from: v.from, to: v === normal.at(-1) ? undefined : v.to, experiment: v.experiment, era: v.era, source: v.source, trades: total };
  });
  // Newest first, with each experiment just after its release.
  const order = (e) => (e.experiment ? entries.findIndex((x) => x.file === e.base) - 0.5 : entries.indexOf(e));
  return { id, name, versions: entries.toSorted((a, b) => order(b) - order(a) || newer(b.from, a.from)) };
});
writeFileSync(`${out}/versions.json`, JSON.stringify(index, null, 1));
writeFileSync(`${out}/items.json`, JSON.stringify(Object.fromEntries([...items].sort().map((i) => [i, itemName(i)])), null, 0));
console.log(index.map((e) => `${e.name}\n${e.versions.map((v) => `  ${v.from} to ${v.to ?? "now"} ${v.experiment ?? ""} ${v.trades} trades`).join("\n")}`).join("\n"), `\n${items.size} items`);
