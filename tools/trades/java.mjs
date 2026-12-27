// Reads villager trades out of Java Edition's own data files (26.1 and later).
import { enchantmentName } from "./names.mjs";

const short = (id) => id.replace(/^#?minecraft:/, "");
// Before 26.3 every explorer map was the same item with a different name.
const MAPS = {
  explorer_jungle: "jungle_explorer_map", explorer_swamp: "swamp_explorer_map", village_desert: "desert_village_map", village_plains: "plains_village_map", village_savanna: "savanna_village_map",
  village_snowy: "snowy_village_map", village_taiga: "taiga_village_map", monument: "ocean_explorer_map", trial_chambers: "trial_explorer_map", mansion: "woodland_explorer_map",
};
const title = (id) => id[0].toUpperCase() + id.slice(1);
const range = (n) => {
  if (n === undefined) return 1;
  if (typeof n === "number") return Math.round(n);
  if (n.inputs) {
    const parts = n.inputs.map((x) => [range(x)].flat());
    const [min, max] = [0, -1].map((end) => parts.reduce((sum, part) => sum + part.at(end), 0));
    return min === max ? min : [min, max];
  }
  if (n.min !== undefined) return n.min === n.max ? n.min : [n.min, n.max];
  throw new Error(`Unknown amount ${JSON.stringify(n)}`);
};
const plus = (a, [min, max]) => [Math.min(64, a + min), Math.min(64, a + max)];

// files maps a path such as "villager_trade/farmer/1/wheat_emerald" to its contents.
export function table(files, profession) {
  const tag = (id) => files[`tags/villager_trade/${short(id)}`].values.flatMap((v) => (v.startsWith("#") ? tag(v) : [short(v)]));
  const sets = profession === "wandering_trader" ? ["buying", "uncommon", "common"] : [1, 2, 3, 4, 5].map((n) => `level_${n}`);
  return sets.map((set, i) => {
    const { amount, trades } = files[`trade_set/${profession}/${set}`];
    const list = (typeof trades === "string" ? tag(trades) : trades.map(short)).map((id) => trade(files[`villager_trade/${id}`], files));
    return { needs: profession === "wandering_trader" ? undefined : [0, 10, 70, 150, 250][i], groups: [{ pick: range(amount), trades: list }] };
  });
}

function stack({ id, count, components }) {
  const potion = components?.["minecraft:potion_contents"]?.potion;
  return { item: potion === "minecraft:water" ? "water_bottle" : short(id), count: range(count) };
}

function trade(raw, files) {
  const want = [stack(raw.wants)];
  if (raw.additional_wants) want.push(stack(raw.additional_wants));
  want.sort((a, b) => (b.item === "emerald") - (a.item === "emerald"));
  const give = stack(raw.gives);
  for (const f of [raw.given_item_modifiers ?? raw.given_item_modifier ?? []].flat()) {
    switch (short(f.type ?? f.function)) {
      case "enchant_with_levels": {
        const levels = range(f.levels);
        give.enchanted = levels;
        if (f.include_additional_cost_component) want[0].count = plus(want[0].count, levels);
        break;
      }
      case "enchant_randomly":
        // 2 + 3 x level, plus up to 5 + 10 x level, doubled for treasure. The most it can ask is a full stack.
        give.enchanted = true;
        want[0].count = [want[0].count + 5, 64];
        if (!f.options.startsWith("#")) {
          // Silk Touch and Mending, which only have one level.
          give.enchanted = [[enchantmentName(f.options), 1]];
          want[0].count = short(f.options) === "mending" ? [10, 38] : [5, 19];
        } else if (f.options.includes("trades/")) give.books = files[`tags/enchantment/${short(f.options)}`].values.map(enchantmentName);
        break;
      case "set_enchantments":
        give.enchanted = Object.entries(f.enchantments).map(([id, level]) => [enchantmentName(id), level]);
        break;
      case "set_potion":
        give.item = `potion_of_${short(f.id)}`;
        break;
      case "set_random_potion":
        give.random = true;
        break;
      case "set_random_dyes":
        give.dyed = true;
        break;
      case "set_stew_effect":
        give.random = true;
        break;
      case "set_name":
        if (f.name?.translate?.startsWith("filled_map.")) give.item = MAPS[f.name.translate.slice(11)];
        break;
      case "exploration_map":
      case "filtered":
        break;
      default:
        throw new Error(`Unknown modifier ${JSON.stringify(f)}`);
    }
  }
  const variants = JSON.stringify(raw.merchant_predicate ?? "").match(/minecraft:(plains|desert|jungle|savanna|snow|swamp|taiga)\b/g);
  return {
    want,
    give,
    uses: raw.max_uses ?? 4,
    xp: raw.xp ?? 1,
    multiplier: raw.reputation_discount,
    ...(variants && { biomes: [...new Set(variants.map((v) => title(short(v))))].sort() }),
  };
}
