// Turns each version's own item ids into one shared set, using the current Java names.
export const COLOURS = ["white", "orange", "magenta", "light_blue", "yellow", "lime", "pink", "gray", "light_gray", "cyan", "purple", "blue", "brown", "green", "red", "black"];
const DYES = ["ink_sac", "red_dye", "green_dye", "cocoa_beans", "lapis_lazuli", "purple_dye", "cyan_dye", "light_gray_dye", "gray_dye", "pink_dye", "lime_dye", "yellow_dye", "light_blue_dye", "magenta_dye", "orange_dye", "bone_meal", "black_dye", "brown_dye", "blue_dye", "white_dye"];
const STONES = ["stone", "granite", "polished_granite", "diorite", "polished_diorite", "andesite", "polished_andesite"];
const WOODS = ["oak", "spruce", "birch", "jungle", "acacia", "dark_oak"];
// Tipped arrows count from 6. Each effect has its plain, long and strong versions side by side.
const ARROWS = {
  6: "night_vision", 7: "long_night_vision", 8: "invisibility", 9: "long_invisibility", 10: "leaping", 11: "long_leaping", 12: "strong_leaping", 13: "fire_resistance",
  14: "long_fire_resistance", 15: "swiftness", 16: "long_swiftness", 17: "strong_swiftness", 18: "slowness", 19: "long_slowness", 20: "water_breathing", 21: "long_water_breathing",
  22: "healing", 23: "strong_healing", 24: "harming", 25: "strong_harming", 26: "poison", 27: "long_poison", 28: "strong_poison", 29: "regeneration", 30: "long_regeneration",
  31: "strong_regeneration", 32: "strength", 33: "long_strength", 34: "strong_strength", 35: "weakness", 36: "long_weakness", 37: "wither", 38: "turtle_master", 39: "long_turtle_master",
  40: "strong_turtle_master", 41: "slow_falling", 42: "long_slow_falling", 43: "strong_slowness",
};
const CORALS = ["tube", "brain", "bubble", "fire", "horn"];
const FLOWERS = ["poppy", "blue_orchid", "allium", "azure_bluet", "red_tulip", "orange_tulip", "white_tulip", "pink_tulip", "oxeye_daisy", "cornflower", "lily_of_the_valley"];

// Bedrock ids that need the number after the colon to say which item they are.
const NUMBERED = {
  wool: (n) => `${COLOURS[n]}_wool`,
  carpet: (n) => `${COLOURS[n]}_carpet`,
  bed: (n) => `${COLOURS[n]}_bed`,
  banner: (n) => `${COLOURS[15 - n]}_banner`,
  stained_hardened_clay: (n) => `${COLOURS[n]}_terracotta`,
  dye: (n) => DYES[n],
  stone: (n) => STONES[n],
  coal: (n) => ["coal", "charcoal"][n],
  bucket: (n) => ({ 0: "bucket", 1: "milk_bucket", 2: "cod_bucket", 3: "salmon_bucket", 4: "tropical_fish_bucket", 5: "pufferfish_bucket", 8: "water_bucket", 10: "lava_bucket" })[n],
  potion: (n) => ({ 0: "water_bottle", 8: "potion_of_long_invisibility" })[n],
  stonebrick: (n) => (n === 3 ? "chiseled_stone_bricks" : "stone_bricks"),
  quartz_block: (n) => (n === 2 ? "quartz_pillar" : "quartz_block"),
  sapling: (n) => `${WOODS[n]}_sapling`,
  log: (n) => `${WOODS[n]}_log`,
  log2: (n) => `${WOODS[n + 4]}_log`,
  boat: (n) => `${WOODS[n]}_boat`,
  coral_block: (n) => `${CORALS[n]}_coral_block`,
  red_flower: (n) => FLOWERS[n],
  tallgrass: (n) => (n === 2 ? "fern" : "short_grass"),
  sand: (n) => ["sand", "red_sand"][n],
  suspicious_stew: () => "suspicious_stew",
  banner_pattern: (n) => `${["creeper_charge", "skull_charge", "flower_charge", "thing", "field_masoned", "bordure_indented", "snout", "globe"][n]}_banner_pattern`,
  double_plant: (n) => ["sunflower", "lilac", "tall_grass", "large_fern", "rose_bush", "peony"][n],
  arrow: (n) => (n ? `arrow_of_${ARROWS[n]}` : "arrow"),
};
const RENAMED = {
  muttoncooked: "cooked_mutton", nametag: "name_tag",
  beef: "beef", muttonraw: "mutton", fish: "cod", cooked_fish: "cooked_cod", clownfish: "tropical_fish", emptymap: "map", empty_map: "map",
  map: "filled_map", frame: "item_frame", speckled_melon: "glistering_melon_slice", melon_block: "melon", waterlily: "lily_pad", yellow_flower: "dandelion",
  horsearmorleather: "leather_horse_armor", turtle_shell_piece: "turtle_scute", scute: "turtle_scute", dirt_with_roots: "rooted_dirt",
  small_dripleaf_block: "small_dripleaf", tall_dry_grass: "tall_dry_grass", shelf_mushroom: "shelf_mushroom", silver_glazed_terracotta: "light_gray_glazed_terracotta",
  concrete_powder: "concrete_powder", reeds: "sugar_cane", noteblock: "note_block", brick: "brick", grass: "grass_block", slimeball: "slime_ball",
};

export function bedrockItem(raw) {
  const [id, number] = raw.replace("minecraft:", "").split(":");
  const name = id.toLowerCase();
  const n = Number(number ?? 0);
  // Newer files name the wood or colour outright and only keep a leftover number.
  const numbered = NUMBERED[name]?.(n);
  if (NUMBERED[name] && !numbered) throw new Error(`Unknown number on ${raw}`);
  return numbered ?? RENAMED[name] ?? name;
}
