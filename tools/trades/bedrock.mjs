// Reads villager trades out of Bedrock Edition's own behaviour pack.
import { bedrockItem } from "./items.mjs";

const BIOMES = ["Plains", "Desert", "Jungle", "Savanna", "Snow", "Swamp", "Taiga"];
const MAPS = {
  monument: "ocean_explorer_map", mansion: "woodland_explorer_map", trial_chambers: "trial_explorer_map", buriedtreasure: "buried_treasure_map",
  village_taiga: "taiga_village_map", village_snowy: "snowy_village_map", village_savanna: "savanna_village_map", village_plains: "plains_village_map",
  village_desert: "desert_village_map", swamp_hut: "swamp_explorer_map", jungle_temple: "jungle_explorer_map",
};

// The boat a Fisherman wants depends on where it lives.
const BOATS = [["oak", ["Plains"]], ["spruce", ["Snow", "Taiga"]], ["jungle", ["Desert", "Jungle"]], ["acacia", ["Savanna"]], ["dark_oak", ["Swamp"]]].map(([wood, biomes]) => ({ item: `${wood}_boat`, biomes }));

export const PROFESSIONS = {
  armorer: "Armorer", butcher: "Butcher", cartographer: "Cartographer", cleric: "Cleric", farmer: "Farmer", fisherman: "Fisherman", fletcher: "Fletcher",
  leather_worker: "Leatherworker", librarian: "Librarian", stone_mason: "Mason", shepherd: "Shepherd", tool_smith: "Toolsmith", weapon_smith: "Weaponsmith", wandering_trader: "Wandering trader",
};

export function parse(text) {
  const bare = text.replace(/^\uFEFF/, "").replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, string) => string ?? "");
  return JSON.parse(bare.replace(/,(\s*[\]}])/g, "$1"));
}

const count = (q) => {
  if (q === undefined || typeof q === "number") return q ?? 1;
  const { min = 1, max = min } = q;
  return min === max ? min : [min, max];
};

// Which villager outfits a choice is limited to. "self" tests on is_mark_variant are outfits.
function biomes(filter) {
  const found = [];
  (function walk(f) {
    if (!f) return;
    if (Array.isArray(f)) return f.forEach(walk);
    if (f.test === "is_mark_variant") found.push(BIOMES[f.value]);
    walk(f.any_of);
    walk(f.all_of);
  })(filter);
  return found.length ? found : undefined;
}

function one(raw) {
  const stack = { item: bedrockItem(raw.item), count: count(raw.quantity) };
  for (const f of raw.functions ?? []) {
    if (f.function === "enchant_with_levels") stack.enchanted = [f.levels.min, f.levels.max];
    else if (f.function === "enchant_random_gear") stack.enchanted = true;
    else if (f.function === "enchant_book_for_trading") {
      // price = base + random + level * 3 + random by level, over enchantment levels 1 to 5, doubled for treasure, at most 64
      stack.book = [f.base_cost + f.per_level_cost, 64];
    } else if (f.function === "exploration_map") stack.item = MAPS[f.destination.toLowerCase()] ?? `${f.destination}_map`;
    else if (f.function === "random_dye") stack.dyed = true;
    else if (f.function === "random_aux_value") {
      const { min, max } = f.values;
      const base = raw.item.replace("minecraft:", "").split(":")[0];
      if (base === "suspicious_stew" || max > 15) stack.random = true;
      else if (base === "tipped_arrow" || base === "arrow") stack.item = "tipped_arrow";
      else stack.options = Array.from({ length: max - min + 1 }, (_, i) => ({ item: bedrockItem(`${base}:${min + i}`) }));
    } else if (f.function === "set_potion") stack.item = `arrow_of_${f.id.replace("nightvision", "night_vision")}`;
    else if (f.function === "trader_material_type") stack.options = BOATS;
    else if (f.function === "random_block_state") {
      const base = raw.item.replace("minecraft:", "").split(":")[0].replace("white_", "");
      stack.options = Array.from({ length: f.values.max - f.values.min + 1 }, (_, i) => ({ item: bedrockItem(`${base}:${f.values.min + i}`) }));
    }
    else throw new Error(`Unknown function ${JSON.stringify(f)}`);
  }
  const where = biomes(raw.filters);
  if (where) stack.biomes = where;
  if (raw.price_multiplier !== undefined) stack.multiplier = raw.price_multiplier;
  return stack;
}

function side(entry) {
  if (!entry.choice) return one(entry);
  const choices = entry.choice.map(one);
  if (choices.length === 1) return choices[0];
  const { item, biomes: _, options, ...rest } = choices[0];
  return { item, ...rest, options: choices.flatMap((c) => c.options ?? [{ item: c.item, ...(c.biomes && { biomes: c.biomes }), ...(JSON.stringify(c.count) !== JSON.stringify(rest.count) && { count: c.count }) }]) };
}

function trade(raw, kind) {
  const economy = kind === "economy";
  const want = raw.wants.map(side);
  const give = side(raw.gives[0]);
  // Older files list a book and quill twice because it doesn't stack.
  if (want.length === 2 && want[0].item === want[1].item) want[0].count += want.pop().count;
  want.sort((a, b) => (b.item === "emerald") - (a.item === "emerald"));
  const multiplier = want.find((w) => w.multiplier !== undefined)?.multiplier;
  for (const w of want) delete w.multiplier;
  if (give.book) {
    want[0].count = give.book;
    delete give.book;
    give.enchanted = true;
    give.item = "enchanted_book";
  }
  // An enchanted item costs one more emerald for each level of its enchantment.
  if (kind !== "legacy" && Array.isArray(give.enchanted)) {
    const [low, high] = [want[0].count].flat();
    want[0].count = [low + give.enchanted[0], (high ?? low) + give.enchanted[1]].map((n) => Math.min(64, n));
  }
  delete give.multiplier;
  const where = give.biomes ?? want[0].biomes;
  for (const s of [...want, give]) delete s.biomes;
  return { want, give, uses: raw.max_uses, xp: economy ? (raw.trader_exp ?? 1) : undefined, multiplier, ...(where && { biomes: where }) };
}

const pick = (group) => {
  const n = group.num_to_select;
  return n === undefined || n < 0 || n >= group.trades.length ? group.trades.length : n;
};

// kind is "economy" (levels and experience), "legacy" (before 1.11) or "wandering".
export function table(text, kind) {
  const economy = kind === "economy";
  return parse(text).tiers.map((tier, i) => ({
    needs: economy ? (tier.total_exp_required ?? [0, 10, 70, 150, 250][i]) : undefined,
    groups: (tier.groups ?? [{ trades: tier.trades }]).map((g) => ({ pick: pick(g), trades: g.trades.map((t) => trade(t, kind)) })),
  }));
}
