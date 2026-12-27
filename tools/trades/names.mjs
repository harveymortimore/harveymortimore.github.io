// English names for the items, taken from the game's own language file where it has one.
import { readFileSync } from "node:fs";

const lang = JSON.parse(readFileSync(new URL("en_us.json", import.meta.url), "utf8"));
const OWN = {
  water_bottle: "Water Bottle", potion_of_long_invisibility: "Potion of Invisibility (8:00)", empty_map: "Empty Map", map: "Empty Map", filled_map: "Map", trial_explorer_map: "Trial Explorer Map",
  ocean_explorer_map: "Ocean Explorer Map", woodland_explorer_map: "Woodland Explorer Map", ice_crystal: "Ice Crystal", tipped_arrow: "Tipped Arrow", banner_pattern: "Banner Pattern",
};
const words = (id) => id.split("_").map((w) => (w === "of" ? w : w[0].toUpperCase() + w.slice(1))).join(" ");

export function itemName(id) {
  if (OWN[id]) return OWN[id];
  if (id.startsWith("arrow_of_")) return `Arrow of ${words(id.slice(9))}`;
  if (id.endsWith("_banner_pattern")) return `${words(id.replace("_banner_pattern", ""))} Banner Pattern`;
  return lang[`item.minecraft.${id}`] ?? lang[`block.minecraft.${id}`] ?? words(id);
}

const ENCHANTMENTS = { binding_curse: "Curse of Binding", vanishing_curse: "Curse of Vanishing", sweeping: "Sweeping Edge" };
export const enchantmentName = (id) => {
  const name = id.replace(/^(minecraft:|enchantment\.minecraft\.)/, "");
  return ENCHANTMENTS[name] ?? words(name);
};
