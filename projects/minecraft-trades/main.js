import { h, $, plural, stillness } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";
import { stack, trade, useItems, nameOf, turnSlots } from "./trade.js";
import { span, versionPicker } from "./versions.js";

const get = (file) => fetch(`data/${file}`).then((r) => r.json());
const [editions, items] = await Promise.all([get("versions.json"), get("items.json")]);
useItems(items);

const CHANGES = "What changed";
const NOTES = {
  mcmeta: "Read from the data files inside the game.",
  jar: "Read from the game’s own code.",
  samples: "Read from the behaviour pack Mojang publishes.",
  packs: "Read from a copy of that version’s behaviour pack.",
  first: "Read from the 1.12 behaviour pack, the first one published with levels in it. Levels arrived in 1.11.",
};
const loaded = new Map();
const shown = { edition: null, version: null, villager: null, data: null, changed: new Map() };

const label = (version) => version.experiment ?? span(version);
const slug = (name) => name.toLowerCase().replaceAll(" ", "-");
const pictureOf = (folder, name) => `${folder}/${name.toLowerCase().replaceAll(" ", "_")}.png`;
// Before 1.8 villagers wore different clothes.
const portraitOf = (name) => pictureOf(shown.version.era === "flat" ? "villagers/old" : "villagers", name);

/* ---------- One villager ---------- */

function heading(villager) {
  const { name, station } = villager;
  const about = name === "Wandering trader" ? "Turns up near players and stays for up to 40 minutes" : station ? `Works at a ${station.toLowerCase()}` : "Has no workstation in this version";
  const total = villager.tiers.flatMap((t) => t.groups).reduce((n, g) => n + g.from, 0);
  return h(
    "header",
    { class: "villager" },
    h("div", { class: "stage", "aria-hidden": true }, h("img", { class: "portrait", src: portraitOf(name), alt: "" }), station && h("img", { class: "station", src: pictureOf("workstations", station), alt: "" })),
    h("div", {}, h("h2", {}, name), h("p", {}, about), h("p", { class: "quiet" }, `${plural(total, "possible trade")} in ${shown.edition.name} ${span(shown.version)}${shown.version.experiment ? " with Trade Rebalance on" : ""}`)),
  );
}

function offer(group) {
  if (group.chance) return "Each trade has its own odds of coming up. New offers are added one at a time from those that do.";
  if (group.trades.some((t) => t.biomes)) return `Offers up to ${group.pick} of these. Some only come from villagers in certain homes.`;
  if (group.pick >= group.from) return ["Always on offer", "Both are on offer"][group.from - 1] ?? `All ${group.from} are on offer`;
  return `Offers ${group.pick} of these ${group.from} at random`;
}

// Everything that is certain to be on offer goes in one list.
function offers(groups) {
  const certain = groups.filter((g) => g.pick >= g.from && !g.chance && !g.trades.some((t) => t.biomes));
  if (certain.length < 2) return groups;
  const count = certain.reduce((n, g) => n + g.from, 0);
  return [{ pick: count, from: count, trades: certain.flatMap((g) => g.trades) }, ...groups.filter((g) => !certain.includes(g))];
}

const tierNote = (tier, era) => (tier.needs ? `Reached at ${tier.needs} villager XP` : era === "tiers" && tier.name !== "Tier 1" ? "Unlocked by trading" : "");

function section(tier, i) {
  return h(
    "section",
    { class: "level", style: { "--i": i } },
    h("h3", {}, h("i", { class: "gem", "data-level": tier.name }), tier.name, h("span", { class: "quiet" }, tierNote(tier, shown.version.era))),
    offers(tier.groups).map((group) => [
      h("p", { class: "offer" }, offer(group)),
      h("ul", { class: "trades" }, group.trades.map((t, n) => trade(t, { place: n, change: shown.changed.get(JSON.stringify({ tier: tier.name, ...t })), since: shown.version.experiment ? `with ${label(shown.version)}` : `in ${shown.version.from}` }))),
    ]),
  );
}

function showVillager(villager) {
  $("#result").replaceChildren(heading(villager), ...villager.tiers.map(section), h("p", { class: "source" }, NOTES[shown.version.source] ?? ""));
}

/* ---------- Search ---------- */

function showSearch(term) {
  const has = (s) => (s.options ?? [s]).some((o) => nameOf(o.item).toLowerCase().includes(term));
  const all = shown.data.villagers.flatMap((v) => v.tiers.flatMap((tier) => tier.groups.flatMap((g) => g.trades.map((t) => ({ trade: t, who: v.name, tier: tier.name })))));
  const list = (title, found) =>
    found.length > 0 &&
    h(
      "section",
      { class: "level" },
      h("h3", {}, title, h("span", { class: "quiet" }, plural(found.length, "trade"))),
      h("ul", { class: "trades" }, found.map((x, n) => trade(x.trade, { place: n, who: x.who, tier: shown.version.era === "flat" ? undefined : x.tier, choose: () => choose(x.who) }))),
    );
  const sells = all.filter((x) => has(x.trade.give));
  const buys = all.filter((x) => x.trade.want.some(has));
  const where = `${shown.edition.name} ${span(shown.version)}`;
  $("#result").replaceChildren(
    ...[
      h("h2", { class: "found" }, sells.length + buys.length ? `Trades with “${term}”` : `Nobody trades “${term}” in ${where}`),
      list("You get it from", sells),
      list("You can sell it to", buys),
    ].filter(Boolean),
  );
}

/* ---------- What changed ---------- */

function showChanges() {
  const { changes } = shown.data;
  const people = Map.groupBy(changes, (c) => c.who);
  const before = shown.edition.versions.find((v) => v.file === shown.version.base);
  const tierOf = (t) => (shown.version.era === "flat" ? undefined : t.tier);
  const row = ({ was, now }, n) =>
    h(
      "li",
      { class: "change", style: { "--n": Math.min(n, 12) } },
      h("span", { class: "kind", "data-kind": was && now ? "changed" : now ? "new" : "gone" }, was && now ? "Changed" : now ? "New" : "Removed"),
      h("ul", {}, was && trade(was, { tier: tierOf(was), old: true }), now && trade(now, { tier: tierOf(now) })),
    );
  $("#result").replaceChildren(
    h("h2", { class: "found" }, shown.version.experiment ? `What ${label(shown.version)} changes` : `What changed in ${shown.edition.name} ${shown.version.from}`),
    h("p", { class: "quiet" }, changes.length ? `${plural(changes.length, "difference")} from ${label(before)}.` : `The trades are the same as in ${label(before)}. Only the odds of seeing each one moved.`),
    ...[...people].map(([who, list], i) => h("section", { class: "level", style: { "--i": i } }, h("h3", {}, who, h("span", { class: "quiet" }, plural(list.length, "change"))), h("ul", { class: "changes" }, list.map(row)))),
  );
}

/* ---------- Choosing ---------- */

function draw() {
  const term = $("#search").value.trim().toLowerCase();
  for (const b of $("#villagers").querySelectorAll("button")) b.setAttribute("aria-pressed", !term && b.dataset.name === shown.villager);
  $(".guide").dataset.searching = term !== "";
  if (term) showSearch(term);
  else if (shown.villager === CHANGES) showChanges();
  else showVillager(shown.data.villagers.find((v) => v.name === shown.villager));
  history.replaceState(null, "", `#${shown.edition.id}/${shown.version.file.replace(`${shown.edition.id}-`, "")}/${slug(shown.villager)}`);
  turnSlots($("#result"));
}

// After a choice, bring the trades back up if the page is scrolled past the top of them.
function toTop() {
  const result = $("#result");
  if (matchMedia("(max-width: 1100px)").matches || result.getBoundingClientRect().top < 0) result.scrollIntoView({ behavior: stillness.matches ? "auto" : "smooth", block: "start" });
}

function choose(name) {
  shown.villager = name;
  $("#search").value = "";
  draw();
  toTop();
}

function listVillagers() {
  const button = (name, picture, extra) =>
    h("li", {}, h("button", { type: "button", "data-name": name, onclick: () => choose(name) }, picture, h("span", {}, name), extra));
  $("#villagers").replaceChildren(
    ...shown.data.villagers.map(({ name, station }) =>
      button(name, h("img", { src: station ? pictureOf("workstations", station) : portraitOf(name), alt: "" }), [...shown.changed.values()].length > 0 && shown.data.changes.some((c) => c.who === name) && h("i", { class: "dot", title: "Changed in this version" })),
    ),
    ...(shown.data.changes ? [button(CHANGES, icon("activity"), shown.data.changes.length > 0 && h("span", { class: "count" }, h("i", { class: "dot" }), String(shown.data.changes.length)))] : []),
  );
}

// An experiment is a second set of trades for a release, so it is a switch and not a version of its own.
const releaseOf = (edition, version) => (version.experiment ? edition.versions.find((v) => v.file === version.base) : version);
const experimentOf = (edition, release) => edition.versions.find((v) => v.experiment && v.base === release.file);

function listOptions(edition, release) {
  const experiment = experimentOf(edition, release);
  const on = shown.version === experiment;
  $("#options").replaceChildren(
    ...(experiment
      ? [
          h(
            "label",
            { class: "switch" },
            h("input", { type: "checkbox", role: "switch", checked: on, onchange: (e) => open(edition, e.target.checked ? experiment : release, shown.villager).then(() => $("#options input")?.focus({ preventScroll: true })) }),
            h("span", {}, h("b", {}, experiment.experiment), `An experiment in ${span(experiment)} that you can turn on when you create a world.`),
          ),
          on && h("button", { type: "button", class: "button button-plain", onclick: () => choose(CHANGES) }, "See what it changes"),
        ].filter(Boolean)
      : []),
  );
}

const lastSeen = new Map();
let asked = 0;

async function open(edition, version, villager) {
  const file = `${version.file}.json`;
  const turn = ++asked;
  if (!loaded.has(file)) loaded.set(file, get(file));
  const data = await loaded.get(file);
  if (turn !== asked) return; // Something else was chosen while this one loaded.
  const changed = new Map((data.changes ?? []).filter((c) => c.now).map((c) => [JSON.stringify(c.now), c]));
  const names = [...data.villagers.map((v) => v.name), ...(data.changes ? [CHANGES] : [])];
  Object.assign(shown, { edition, version, data, changed, villager: names.find((n) => slug(n) === slug(villager ?? "")) ?? names[0] });
  for (const b of $("#editions").children) b.setAttribute("aria-pressed", b.dataset.id === edition.id);
  const release = releaseOf(edition, version);
  lastSeen.set(edition, version);
  showVersion(edition, release);
  listOptions(edition, release);
  listVillagers();
  draw();
}

const latest = (edition) => edition.versions.find((v) => !v.experiment);

// Trade Rebalance stays on from one version to the next where both have it.
const showVersion = versionPicker($("#versions"), (release) => open(shown.edition, (shown.version.experiment && experimentOf(shown.edition, release)) || release, shown.villager));

function fromAddress() {
  const [id, version, villager] = decodeURIComponent(location.hash.slice(1)).split("/");
  const edition = editions.find((e) => e.id === id) ?? editions[0];
  return open(edition, edition.versions.find((v) => v.file === `${edition.id}-${version}`) ?? latest(edition), villager);
}

$("#editions").append(...editions.map((e) => h("button", { type: "button", "data-id": e.id, onclick: () => open(e, lastSeen.get(e) ?? latest(e), shown.villager) }, e.name)));
$("#find").prepend(icon("search"));
$("#search").addEventListener("input", () => {
  draw();
  if ($("#result").getBoundingClientRect().top < 0) toTop();
});
addEventListener("hashchange", fromAddress);
await fromAddress();
