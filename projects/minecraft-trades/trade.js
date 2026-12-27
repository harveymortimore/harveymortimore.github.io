// Draws one trade: the slots you fill, the slot you take from, and the terms.
import { h, stillness } from "../../assets/js/dom.js";

const ACROSS = 20;
let items = {};
const places = new Map();
let rows = 1;

export function useItems(list) {
  items = list;
  Object.keys(list).forEach((item, i) => places.set(item, [i % ACROSS, Math.floor(i / ACROSS)]));
  rows = Math.ceil(places.size / ACROSS);
}
export const nameOf = (item) => items[item];

const range = (n) => (Array.isArray(n) ? `${n[0]}–${n[1]}` : String(n));
const position = (item) => {
  const [x, y] = places.get(item);
  return `${(x / (ACROSS - 1)) * 100}% ${(y / Math.max(1, rows - 1)) * 100}%`;
};

/* A slot that stands for several items turns through them. */
function slot(stack) {
  const picture = h("i", { class: "picture", style: { "--at": position(stack.options?.[0].item ?? stack.item), "--sheet": `${ACROSS * 100}% ${rows * 100}%` } });
  picture.dataset.glint = Boolean(stack.enchanted);
  if (stack.options) picture.dataset.items = stack.options.map((o) => o.item).join();
  return h("span", { class: "slot" }, picture, stack.count !== 1 && !Array.isArray(stack.count) && h("em", { "aria-hidden": true }, String(stack.count)));
}

let turning;
export function turnSlots(area) {
  clearInterval(turning);
  const pictures = [...area.querySelectorAll("[data-items]")].map((el) => ({ el, list: el.dataset.items.split(",") }));
  if (!pictures.length || stillness.matches) return;
  let n = 0;
  turning = setInterval(() => {
    if (document.hidden) return;
    n++;
    for (const { el, list } of pictures) el.style.setProperty("--at", position(list[n % list.length]));
  }, 1100);
}

const KINDS = [
  [/_wool$/, "Wool", "colours"], [/_carpet$/, "Carpet", "colours"], [/_bed$/, "Bed", "colours"], [/_banner$/, "Banner", "colours"], [/_glazed_terracotta$/, "Glazed Terracotta", "colours"],
  [/_terracotta$/, "Terracotta", "colours"], [/_dye$/, "Dye", "colours"], [/_candle$/, "Candle", "colours"], [/_(sapling|propagule)$/, "Sapling", "trees"], [/_log$/, "Log", "trees"],
  [/_boat$/, "Boat", "woods"], [/_coral_block$/, "Coral Block", "corals"], [/^arrow_of_/, "Tipped Arrow", "effects"], [/_banner_pattern$/, "Banner Pattern", "designs"],
];
const family = (options) => KINDS.find(([test]) => options.every((o) => test.test(o.item)))?.slice(1);

function describe(stack) {
  const amount = h("b", {}, range(stack.count));
  if (stack.options) {
    return h(
      "details",
      { class: "kinds" },
      h("summary", {}, amount, " ", family(stack.options)?.[0] ?? "of these", h("small", {}, `one of ${stack.options.length} ${family(stack.options)?.[1] ?? "items"}`)),
      h("ul", {}, stack.options.map((o) => h("li", {}, h("i", { class: "picture", style: { "--at": position(o.item), "--sheet": `${ACROSS * 100}% ${rows * 100}%` } }), h("span", {}, o.count ? `${range(o.count)} ` : "", nameOf(o.item), o.biomes && h("small", {}, o.biomes.join(", ")))))),
    );
  }
  return h("span", {}, amount, " ", nameOf(stack.item));
}

export const stack = (s) => h("span", { class: "stack" }, slot(s), h("span", { class: "what" }, describe(s)));

/* What the plain numbers leave out. */
function notes({ want, give, biomes }) {
  const list = [];
  if (Array.isArray(give.enchanted) && typeof give.enchanted[0] === "number") {
    list.push(`Enchanted at level ${give.enchanted[0]} to ${give.enchanted[1]}. ${Array.isArray(want[0].count) ? "The higher the level, the more it costs." : ""}`);
  } else if (give.enchanted === true) {
    const which = give.books ? `${give.books.join(", ").replace(/, ([^,]*)$/, " or $1")}.` : "A random enchantment.";
    list.push(give.item === "enchanted_book" ? `${which} The price goes up with its level${give.flatPrice ? "." : ", and treasure enchantments cost double."}` : "Randomly enchanted.");
  } else if (Array.isArray(give.enchanted)) {
    list.push(`Comes with ${give.enchanted.map(([name, level]) => `${name}${level > 1 ? ` ${["", "I", "II", "III", "IV", "V"][level]}` : ""}`).join(", ")}.`);
  }
  if (give.dyed) list.push("Dyed a random colour.");
  if (give.random) list.push("With a random effect.");
  if (biomes) list.push(`Only from ${biomes.join(", ").replace(/, ([^,]*)$/, " and $1").toLowerCase()} villagers.`);
  return list.map((text) => h("p", { class: "note" }, text));
}

const arrow = () => {
  const el = h("span", { class: "arrow", "aria-label": "gets you", role: "img" });
  el.innerHTML = '<svg viewBox="0 0 22 15" aria-hidden="true"><path d="M0 5h13V0l9 7.5-9 7.5v-5H0z"/></svg>';
  return el;
};

export function trade(t, { place = 0, who, tier, choose, change, since, old } = {}) {
  const term = (name, value, title) => value !== undefined && h("div", { title }, h("dt", {}, name), h("dd", {}, value));
  return h(
    "li",
    { class: "trade", "data-old": Boolean(old), style: { "--n": Math.min(place, 12) } },
    (who || tier) && h("p", { class: "who" }, who && h("button", { type: "button", onclick: choose }, who), who && tier ? `, ${tier.toLowerCase()}` : tier),
    change && h("span", { class: "kind", "data-kind": change.was ? "changed" : "new" }, change.was ? `Changed ${since}` : `New ${since}`),
    h("div", { class: "deal" }, h("div", { class: "wants" }, t.want.map(stack)), arrow(), stack(t.give)),
    notes(t),
    h(
      "dl",
      { class: "terms" },
      term("Chance", t.chance && `${t.chance}%`, "How likely the villager is to offer it"),
      term("Stock", t.uses && range(t.uses), "Trades before the villager has to restock"),
      term("Villager XP", t.xp, "Experience the villager gains from each trade"),
      term("Price swing", t.multiplier && `×${t.multiplier}`, "How strongly demand and reputation move the price"),
    ),
  );
}
