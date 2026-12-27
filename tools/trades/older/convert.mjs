// Turns the raw dumps made by read.py into ../java-old/*.json. Usage: node convert.mjs <dump folder>
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { COLOURS } from "../items.mjs";
import { enchantmentName } from "../names.mjs";

const from = process.argv[2];
const out = new URL("../java-old/", import.meta.url).pathname;
const read = (file) => JSON.parse(readFileSync(`${from}/${file}`, "utf8"));
const newer = (a, b) => a.localeCompare(b, "en", { numeric: true });
const atLeast = (version, other) => newer(version, other) >= 0;
const same = (min, max) => (min === max ? min : [min, max]);
const title = (id) => (id[0].toUpperCase() + id.slice(1)).replaceAll("_", " ");
const emeralds = (count) => ({ item: "emerald", count });

// Before 1.8 the villagers had no levels, and the priest and blacksmith had names of their own.
const FLAT = { 0: "Farmer", 1: "Librarian", 2: "Priest", 3: "Blacksmith", 4: "Butcher" };
const CAREERS = [["Farmer", "Fisherman", "Shepherd", "Fletcher"], ["Librarian", "Cartographer"], ["Cleric"], ["Armorer", "Weaponsmith", "Toolsmith"], ["Butcher", "Leatherworker"], []];
const LEVELS = ["Novice", "Apprentice", "Journeyman", "Expert", "Master"];
const NEEDS = [0, 10, 70, 150, 250];

const RENAMED = {
  fish: "cod", cooked_fish: "cooked_cod", cooked_fished: "cooked_cod", melon_block: "melon", redstone_wire: "redstone", speckled_melon: "glistering_melon_slice", scute: "turtle_scute", grass: "short_grass",
};
// The numbers items had before 1.7 gave them names.
const IDS = {
  20: "glass", 35: "white_wool", 47: "bookshelf", 89: "glowstone", 256: "iron_shovel", 257: "iron_pickaxe", 258: "iron_axe", 259: "flint_and_steel", 260: "apple", 262: "arrow", 263: "coal", 264: "diamond",
  265: "iron_ingot", 266: "gold_ingot", 267: "iron_sword", 276: "diamond_sword", 277: "diamond_shovel", 278: "diamond_pickaxe", 279: "diamond_axe", 292: "iron_hoe", 293: "diamond_hoe", 295: "wheat_seeds",
  296: "wheat", 297: "bread", 298: "leather_helmet", 299: "leather_chestplate", 300: "leather_leggings", 301: "leather_boots", 302: "chainmail_helmet", 303: "chainmail_chestplate", 304: "chainmail_leggings",
  305: "chainmail_boots", 306: "iron_helmet", 307: "iron_chestplate", 308: "iron_leggings", 309: "iron_boots", 310: "diamond_helmet", 311: "diamond_chestplate", 312: "diamond_leggings", 313: "diamond_boots",
  318: "flint", 319: "porkchop", 320: "cooked_porkchop", 329: "saddle", 331: "redstone", 339: "paper", 340: "book", 345: "compass", 347: "clock", 350: "cooked_cod", 357: "cookie", 359: "shears", 360: "melon_slice",
  361: "pumpkin_seeds", 362: "melon_seeds", 363: "beef", 364: "cooked_beef", 365: "chicken", 366: "cooked_chicken", 367: "rotten_flesh", 368: "ender_pearl", 381: "ender_eye", 384: "experience_bottle", 387: "written_book",
  388: "emerald",
};

/* ---------- 1.3.1 to 1.7.10: every trade has its own odds, written straight into the code ---------- */

function flat(version, { source, items }) {
  const nameOf = (expression) => {
    const raw = items[expression];
    if (raw.startsWith("id:")) return IDS[raw.slice(3)];
    const id = raw.replace("minecraft:", "");
    return { wool: "white_wool", melon: "melon_slice" }[id] ?? RENAMED[id] ?? id;
  };
  const known = (expression) => nameOf(expression) ?? fail(`${version}: ${expression}`);
  const switchAt = source.indexOf("switch (this");
  const body = source.slice(switchAt, source.indexOf("Collections.shuffle"));
  // Two tables of amounts: what the villager asks for, then what it charges. The top number is never reached.
  const amounts = {};
  for (const [, table, item, min, max] of source.matchAll(/(\w+)\.put\((.+?), new \w+\((-?\d+), (-?\d+)\)\)/g)) (amounts[table] ??= {})[known(item)] = Number(min) >= Number(max) ? Number(min) : same(Number(min), max - 1);
  const [asks, charges] = Object.values(amounts);
  const chance = (text) => Math.round(Number(text) * 100);
  const simple = (which, item, odds) => {
    if (which === "a") return { want: [{ item, count: asks[item] ?? 1 }], give: emeralds(1), uses: 7, chance: odds };
    const price = charges[item] ?? 1;
    const [a, b] = [price].flat();
    return a < 0 ? { want: [emeralds(1)], give: { item, count: b === undefined ? -a : [-b, -a] }, uses: 7, chance: odds } : { want: [emeralds(price)], give: { item, count: 1 }, uses: 7, chance: odds };
  };

  const [cases, last] = body.split("isEmpty()");
  const trades = {};
  for (const part of cases.split(/case (?=\d: \{)/).slice(1)) {
    const list = [...part.matchAll(/\.([ab])\(\w+, (.+?), this\.\w+, (?:this\.\w+\()?(\d\.\d+)f/g)].map(([, which, item, odds]) => simple(which, known(item), chance(odds)));
    const flint = part.match(/nextFloat\(\) < (?:this\.\w+\()?(\d\.\d+)f\)+ break;\s+\w+\.add\(new \w+\(new \w+\([\w.]+, 10\), new \w+\([\w.]+\), new \w+\(.+?, (\d) \+ this\.\w+\.nextInt\((\d)\)/);
    if (flint) list.push({ want: [emeralds(1), { item: "gravel", count: 10 }], give: { item: "flint", count: [Number(flint[2]), flint[2] - 1 + Number(flint[3])] }, uses: 7, chance: chance(flint[1]) });
    const book = part.match(/nextFloat\(\) < this\.\w+\((0\.07)f\)/);
    if (book) list.push({ want: [emeralds([5, 71]), { item: "book", count: 1 }], give: { item: "enchanted_book", count: 1, enchanted: true, flatPrice: true }, uses: 7, chance: chance(book[1]) });
    const enchants = part.match(/\[\]\{(.+?)\}[^]+?nextFloat\(\) < (?:this\.\w+\()?(\d\.\d+)f/);
    if (enchants) for (const item of enchants[1].split(", ").map(known)) list.push({ want: [emeralds([2, 4]), { item, count: 1 }], give: { item, count: 1, enchanted: [5, 19] }, uses: 7, chance: chance(enchants[2]) });
    if (list.length === 0) continue;
    trades[FLAT[part[0]]] = list;
  }
  const spare = simple(...last.match(/\.([ab])\(\w+, (.+?), this/).slice(1).map((x, i) => (i ? known(x) : x)), undefined);
  return Object.fromEntries(
    Object.values(FLAT).map((name) => [
      name,
      [
        { name: "Trades", groups: [{ pick: 1, chance: true, trades: trades[name] }] },
        { name: "If nothing else comes up", groups: [{ pick: 1, trades: [spare] }] },
      ],
    ]),
  );
}

/* ---------- 1.8 to 1.13.2: careers and tiers ---------- */

const OLD_POTS = { MONUMENT: "ocean_explorer_map", MANSION: "woodland_explorer_map" };

function stackOf(stack) {
  const id = (stack.item ?? stack).replace(/^(minecraft:|(item|block)\.minecraft\.)/, "");
  const damage = stack.numbers?.[2] ?? 0;
  if (id === "wool") return `${COLOURS[damage]}_wool`;
  if (id === "dye") return { 4: "lapis_lazuli" }[damage] ?? fail(`dye ${damage}`);
  if (id === "fish" || id === "cooked_fish") return `${id === "fish" ? "" : "cooked_"}${["cod", "salmon"][damage]}`;
  return RENAMED[id] ?? id;
}

function career({ fields, makers }, doubled) {
  // When the first number is the higher one the game only ever uses the first.
  const amount = ([a, b]) => (a >= b ? a : [a, b]);
  if (fields.length === 0) return { want: [emeralds([5, 64]), { item: "book", count: 1 }], give: { item: "enchanted_book", count: 1, enchanted: true, ...(!doubled && { flatPrice: true }) }, uses: 7 };
  if (fields.length === 3) return { want: [emeralds(amount(fields[0])), { item: "compass", count: 1 }], give: { item: OLD_POTS[fields[2]] ?? fail(fields[2]), count: 1 }, uses: 7 };
  if (fields.length === 4) return { want: [emeralds(1), { item: stackOf(fields[0]), count: amount(fields[1]) }], give: { item: stackOf(fields[2]), count: amount(fields[3]) }, uses: 7 };
  const [item, price] = [stackOf(fields[0]), amount(fields[1])];
  if (typeof fields[0] === "string") return { want: [{ item, count: price }], give: emeralds(1), uses: 7 };
  if (makers === 1) return { want: [emeralds(price)], give: { item, count: 1, enchanted: [5, 19] }, uses: 7 };
  const [a, b] = [price].flat();
  return a < 0 ? { want: [emeralds(1)], give: { item, count: b === undefined ? -a : [-b, -a] }, uses: 7 } : { want: [emeralds(price)], give: { item, count: 1 }, uses: 7 };
}

const careers = (version, { trades }) =>
  Object.fromEntries(
    trades.flatMap((profession, p) =>
      profession.flatMap((tiers, c) => (tiers.length && CAREERS[p][c] ? [[CAREERS[p][c], tiers.map((tier, i) => ({ name: `Tier ${i + 1}`, groups: [{ pick: tier.length, trades: tier.map((t) => career(t, atLeast(version, "1.9"))) }] }))]] : [])),
    ),
  );

/* ---------- 1.14 to 1.21.11: the levels still used today ---------- */

const idOf = (text) => text.match(/minecraft[:.](?!villager|item |worldgen|enchantment |map_dec)([\w/]+)/)?.[1] ?? text;
const biomeOf = (key) => title(key.match(/(\w+)\]?$/)[1]);
const MAPS = { MONUMENT: "ocean_explorer_map", MANSION: "woodland_explorer_map" };
const NAMED_MAPS = {
  explorer_jungle: "jungle_explorer_map", explorer_swamp: "swamp_explorer_map", village_desert: "desert_village_map", village_plains: "plains_village_map", village_savanna: "savanna_village_map",
  village_snowy: "snowy_village_map", village_taiga: "taiga_village_map", monument: "ocean_explorer_map", trial_chambers: "trial_explorer_map", mansion: "woodland_explorer_map",
};

function stackIn(value) {
  if (typeof value === "string") return { item: RENAMED[idOf(value)] ?? idOf(value), count: 1 };
  const text = value.stack ?? value.itemStack.stack;
  const [, count, id] = text.match(/^(\d+) ?x?(?:(?:item|block)\.)?(?:minecraft[:.])?(\w+)$/) ?? fail(text);
  const extra = value.extra ?? value.itemStack?.extra ?? "";
  if (id === "potion") return { item: { water: "water_bottle", long_invisibility: "potion_of_long_invisibility" }[extra.match(/(?:minecraft:potion \/ |Potion:")minecraft:(\w+)/)[1]], count: Number(count) };
  const found = [...extra.matchAll(/id:"minecraft:(\w+)",lvl:(\d+)s?/g), ...extra.matchAll(/minecraft:enchantment \/ minecraft:(\w+)\][^>]*?=>(\d+)/g)].map(([, name, level]) => [enchantmentName(name), Number(level)]);
  return { item: RENAMED[id] ?? id, count: Number(count), ...(found.length && { enchanted: found }) };
}

// Mending, the curses and the like cost double.
const TREASURE = /mending|frost_walker|curse|soul_speed|swift_sneak/;

function book(raw, tags) {
  const choice = raw.tradeableEnchantments;
  const ids = typeof choice === "string" ? tags[choice.match(/trades\/(\w+)/)?.[1]] : choice;
  const plain = { want: [emeralds([5, 64]), { item: "book", count: 1 }], give: { item: "enchanted_book", count: 1, enchanted: true } };
  if (!ids || ids.length > 9) return plain;
  if (ids.length > 1) return { ...plain, give: { ...plain.give, books: ids.map(enchantmentName) } };
  // One enchantment at one level. Those with no level given only have the one.
  const level = raw.maxLevel > 10 ? 1 : raw.maxLevel;
  const price = [2 + 3 * level, 6 + 13 * level].map((n) => Math.min(64, TREASURE.test(ids[0]) ? n * 2 : n));
  return { want: [emeralds(price), { item: "book", count: 1 }], give: { item: "enchanted_book", count: 1, enchanted: [[enchantmentName(ids[0]), level]] } };
}

function listing(raw, version, { providers = {}, tags = {} }) {
  const terms = { uses: raw.maxUses, xp: raw.villagerXp ?? raw.xp, multiplier: raw.priceMultiplier };
  const provided = raw.enchantmentProvider && { enchanted: [providers[raw.enchantmentProvider.match(/trades\/(\w+)/)[1]]].map(({ enchantment, level }) => [enchantmentName(enchantment), level]) };
  const uses = atLeast(version, "1.14.4") ? 12 : 6;
  switch (raw.is) {
    case "EmeraldForItems":
      return raw.itemStack ? { want: [stackIn(raw.itemStack)], give: emeralds(raw.emeraldAmount), ...terms } : { want: [{ ...stackIn(raw.item), count: raw.cost }], give: emeralds(1), ...terms };
    case "ItemsForEmeralds":
      return { want: [emeralds(raw.emeraldCost)], give: { ...stackIn(raw.itemStack), ...(raw.numberOfItems && { count: raw.numberOfItems }), ...provided }, ...terms };
    case "ItemsAndEmeraldsToItems":
      return {
        want: [emeralds(raw.emeraldCost), { ...stackIn(raw.fromItem), ...(raw.fromCount && { count: raw.fromCount }) }],
        give: { ...stackIn(raw.toItem), ...(raw.toCount && { count: raw.toCount }), ...provided },
        ...terms,
      };
    case "EnchantedItemForEmeralds":
      return { want: [emeralds([raw.baseEmeraldCost + 5, Math.min(64, raw.baseEmeraldCost + 19)])], give: { ...stackIn(raw.itemStack), enchanted: [5, 19] }, ...terms };
    case "EnchantBookForEmeralds":
      return { ...book(raw, tags), ...terms, uses, multiplier: 0.2 };
    case "TreasureMapForEmeralds": {
      const item = raw.displayName ? NAMED_MAPS[raw.displayName.replace("filled_map.", "")] : MAPS[raw.destinationType];
      return { want: [emeralds(raw.emeraldCost), { item: "compass", count: 1 }], give: { item: item ?? fail(JSON.stringify(raw)), count: 1 }, ...terms, multiplier: 0.2 };
    }
    case "TippedArrowForItemsAndEmeralds":
      return { want: [emeralds(raw.emeraldCost), { ...stackIn(raw.fromItem), count: raw.fromCount }], give: { item: "tipped_arrow", count: raw.toCount, random: true }, ...terms };
    case "DyedArmorForEmeralds":
      return { want: [emeralds(raw.value)], give: { ...stackIn(raw.item), dyed: true }, ...terms, multiplier: 0.2 };
    case "SuspisciousStewForEmerald":
    case "SuspiciousStewForEmerald":
      return { want: [emeralds(1)], give: { item: "suspicious_stew", count: 1, random: true }, ...terms, uses };
    default:
      return fail(`Unknown trade ${raw.is}`);
  }
}

// Some trades depend on the villager's home. Homes with the same trade share a row.
function byHome(raw, version, extra) {
  const homes = (map, make) => {
    const found = new Map();
    for (const [key, value] of Object.entries(map)) {
      if (value.is === "FailureItemListing") continue;
      const t = make(value);
      const at = JSON.stringify(t);
      if (!found.has(at)) found.set(at, { ...t, biomes: [] });
      found.get(at).biomes.push(biomeOf(key));
    }
    const list = [...found.values()].map((t) => ({ ...t, biomes: t.biomes.sort() })).sort((a, b) => a.biomes[0].localeCompare(b.biomes[0]));
    if (list.length === 1 && list[0].biomes.length === 7) delete list[0].biomes;
    return list;
  };
  if (raw.is === "TypeSpecificTrade") return homes(raw.trades, (inner) => listing(inner, version, extra));
  if (raw.is === "EmeraldsForVillagerTypeItem") return homes(raw.trades, (item) => ({ want: [{ ...stackIn(item), count: raw.cost }], give: emeralds(1), uses: raw.maxUses, xp: raw.villagerXp, multiplier: 0.05 }));
  return [listing(raw, version, extra)];
}

function levels(version, raw, extra, experiment) {
  const all = (list) => list.flatMap((x) => byHome(x, version, extra));
  const tables = {};
  for (const [key, tiers] of [...Object.entries(raw.TRADES), ...(experiment ? Object.entries(raw.EXPERIMENTAL_TRADES) : [])])
    tables[title(key.match(/(\w+)\]?$/)[1])] = LEVELS.map((name, i) => ({ name, needs: NEEDS[i], groups: [{ pick: 2, trades: all(tiers[i + 1] ?? []) }] }));
  const travelling = (experiment && raw.EXPERIMENTAL_WANDERING_TRADER_TRADES) || raw.WANDERING_TRADER_TRADES;
  const wandering = Array.isArray(travelling)
    ? travelling.map(([list, pick], i) => ({ name: ["Buying", "Special", "Ordinary"][i], groups: [{ pick, trades: all(list) }] }))
    : [{ name: "Special", groups: [{ pick: 1, trades: all(travelling[2]) }] }, { name: "Ordinary", groups: [{ pick: 5, trades: all(travelling[1]) }] }];
  return { ...Object.fromEntries(Object.entries(tables).sort(([a], [b]) => a.localeCompare(b))), "Wandering trader": wandering };
}

function fail(why) {
  throw new Error(why);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const versions = readdirSync(from).filter((f) => /^1\.[\d.]+json$/.test(f)).map((f) => f.slice(0, -5)).sort(newer);
const save = (kept, name, entry) => {
  const last = kept.at(-1);
  if (last && last.era === entry.era && JSON.stringify(last.trades) === JSON.stringify(entry.trades)) last.to = name;
  else kept.push({ name, to: name, source: "jar", ...entry });
};
const normal = [];
const experiments = [];
for (const version of versions) {
  const raw = read(`${version}.json`);
  if (raw.source) save(normal, version, { era: "flat", trades: flat(version, raw) });
  else if (raw.trades) save(normal, version, { era: "tiers", trades: careers(version, raw) });
  else {
    save(normal, version, { era: "levels", trades: levels(version, raw, raw) });
    if (raw.EXPERIMENTAL_TRADES) save(experiments, version, { era: "levels", experiment: "Trade Rebalance", trades: levels(version, raw, raw, true) });
  }
}
for (const v of [...normal, ...experiments]) writeFileSync(`${out}${v.name}${v.experiment ? "-experiment" : ""}.json`, JSON.stringify(v));
console.log(normal.map((v) => `${v.name} to ${v.to} (${v.era})`).join("\n"), "\nTrade Rebalance:", experiments.map((v) => `${v.name} to ${v.to}`).join(", "));
