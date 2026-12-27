// Merges trades that only differ in colour, wood or effect, and works out what changed between versions.
import { COLOURS } from "./items.mjs";

// Java 26.3 turned the explorer maps into items of their own, with new names.
const SAME = {
  jungle_pyramid_map: "jungle_explorer_map", swamp_hut_map: "swamp_explorer_map", ocean_monument_map: "ocean_explorer_map", buried_trial_chambers_map: "trial_explorer_map", woodland_mansion_map: "woodland_explorer_map",
};
const ORDER = [...COLOURS, "oak", "spruce", "birch", "jungle", "acacia", "dark_oak", "mangrove", "cherry", "pale_oak", "poplar", "tube", "brain", "bubble", "fire", "horn"];
const COLOUR = /^(white|orange|magenta|light_blue|yellow|lime|pink|gray|light_gray|cyan|purple|blue|brown|green|red|black)_(wool|carpet|bed|banner|terracotta|glazed_terracotta|dye|candle)$/;
const WOOD = /^(oak|spruce|birch|jungle|acacia|dark_oak|mangrove|cherry|pale_oak|poplar)_(sapling|propagule|log|boat)$/;
const CORAL = /^(tube|brain|bubble|fire|horn)_(coral_block)$/;
const EFFECT = /^(arrow)_of_/;

const family = (item) => {
  const m = item.match(COLOUR) ?? item.match(WOOD) ?? item.match(CORAL);
  if (m) return `any ${m[2].replace("propagule", "sapling")}`;
  return EFFECT.test(item) ? "any arrow" : item;
};
const place = (item) => ORDER.indexOf((item.match(COLOUR) ?? item.match(WOOD) ?? item.match(CORAL))?.[1]);
const familyOf = (stack) => (stack.options ? family(stack.options[0].item) : family(stack.item));
const optionsOf = (stack, biomes) => stack.options ?? [{ item: stack.item, ...(biomes && { biomes }) }];

function signature({ want, give, uses, xp, multiplier, biomes }) {
  const plain = ({ item, options, ...rest }) => rest;
  // Banners and boats that differ by biome still belong on one row. Each option keeps its own biomes.
  if ([...want, give].some((s) => familyOf(s).startsWith("any "))) biomes = Boolean(biomes);
  return JSON.stringify([[...want, give].map((s) => [familyOf(s), plain(s)]), uses, xp, multiplier, biomes]);
}

function merge(trades) {
  const kept = new Map();
  for (const t of trades) {
    const copy = structuredClone(t);
    const key = signature(t);
    const first = kept.get(key);
    if (!first) {
      kept.set(key, copy);
      continue;
    }
    first.of = (first.of ?? 1) + 1;
    const stacks = [...first.want, first.give];
    const where = first.biomes;
    [...copy.want, copy.give].forEach((s, i) => {
      const options = optionsOf(stacks[i], where);
      for (const o of optionsOf(s, copy.biomes)) if (!options.some((x) => x.item === o.item)) options.push(o);
      if (options.length < 2) return;
      stacks[i].options = options;
      delete first.biomes;
    });
  }
  for (const { want, give } of kept.values()) {
    for (const { options } of [...want, give]) {
      if (options && family(options[0].item).startsWith("any ")) options.sort((a, b) => place(a.item) - place(b.item));
    }
  }
  return [...kept.values()];
}

export function tidy(tiers) {
  return tiers.map((tier) => ({
    ...tier,
    groups: tier.groups.map(({ pick, trades, ...rest }) => ({ ...rest, pick, from: trades.length, trades: merge(trades) })),
  }));
}

/* What changed since the version before: trades that arrived, went, or have new numbers. */
export function compare(before, after) {
  const list = (tables) =>
    Object.entries(tables).flatMap(([who, tiers]) => tiers.flatMap((tier) => tier.groups.flatMap((g) => g.trades.map((trade) => ({ who, tier: tier.name, trade })))));
  const items = ({ who, trade }) => JSON.stringify([who, trade.want.map(familyOf), SAME[trade.give.item] ?? familyOf(trade.give), trade.biomes, Boolean(trade.give.enchanted)]);
  // How many times a trade is listed only changes its odds, and the order of its options changes nothing.
  const plain = (s) => (s.options ? { ...s, item: "", options: s.options.map((o) => JSON.stringify([o.item, o.biomes?.toSorted(), o.count])).sort() } : s);
  const whole = ({ who, tier, trade }) => JSON.stringify([who, tier, trade.want.map(plain), plain(trade.give), trade.uses, trade.xp, trade.multiplier, trade.biomes?.toSorted()]);
  const same = new Set(list(before).map(whole));
  const kept = new Set(list(after).map(whole));
  const gone = list(before).filter((x) => !kept.has(whole(x)));
  const added = list(after).filter((x) => !same.has(whole(x)));
  const changes = [];
  for (const now of added) {
    const at = gone.findIndex((was) => items(was) === items(now));
    changes.push(at < 0 ? { who: now.who, now } : { who: now.who, was: gone.splice(at, 1)[0], now });
  }
  changes.push(...gone.map((was) => ({ who: was.who, was })));
  return changes.map(({ who, was, now }) => ({ who, was: was && { tier: was.tier, ...was.trade }, now: now && { tier: now.tier, ...now.trade } }));
}
