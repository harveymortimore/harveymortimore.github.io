import { h, $ } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";

const LEVELS = ["Novice", "Apprentice", "Journeyman", "Expert", "Master"];
const EDITIONS = { java: "Java", bedrock: "Bedrock" };

const data = await fetch("trades.json").then((r) => r.json());
let villagers = {};

const itemImage = (name) =>
  h("img", { class: "item", src: `items/${name.toLowerCase().replaceAll(" ", "_")}.png`, alt: "", width: 32, height: 32, loading: "lazy" });

const quantity = (q) => q.replace("-", " to ");

function stack(name, amount) {
  return h("span", { class: "stack" }, itemImage(name), h("span", {}, h("b", {}, quantity(amount)), " ", name));
}

function note(text) {
  if (!text || text === "This item is enchanted.") return null;
  const [intro, ...items] = text.split("\n- ");
  if (!items.length && text.length < 60) return h("span", { class: "note" }, text);
  return h(
    "details",
    { class: "note" },
    h("summary", {}, items.length ? "Which arrows?" : "How is the price set?"),
    h("p", {}, items.length ? `${intro} ${items.map((i) => i.replace("Arrow of ", "")).join(", ")}.` : text),
  );
}

function tradeRow(trade, villager) {
  return h(
    "tr",
    {},
    villager &&
      h("td", { class: "who" }, h("button", { type: "button", class: "who-link", onclick: () => choose(villager.name) }, villager.name), h("span", { class: "note" }, villager.level)),
    h("td", { class: "wants" }, trade["Item Wanted"].map((i) => stack(i.name, i.quantity))),
    h("td", { class: "arrow" }, icon("arrow", 18)),
    h(
      "td",
      { class: "gives" },
      stack(trade["Item Given"], trade.Quantity),
      trade.Enchanted && h("span", { class: "enchanted" }, "Enchanted"),
      note(trade.Tooltip),
    ),
    h("td", { class: "number", "data-label": "Stock" }, trade["Trades Until Disabled"]),
    h("td", { class: "number", "data-label": "XP" }, trade["Villager XP"]),
    h("td", { class: "number", "data-label": "Price change" }, trade["Price Multiplier"]),
  );
}

function tradeTable(caption, rows, withVillager) {
  const column = (text, props) => h("th", { scope: "col", ...props }, text);
  return h(
    "table",
    { class: "trades" },
    h("caption", { class: "visually-hidden" }, caption),
    h(
      "thead",
      {},
      h(
        "tr",
        {},
        withVillager && column("Villager"),
        column("You give"),
        h("td", {}),
        column("You get"),
        column("Stock", { class: "number", title: "Trades before the villager has to restock" }),
        column("XP", { class: "number", title: "Experience the villager gains from each trade" }),
        column("Price change", { class: "number", title: "How strongly demand and reputation move the price" }),
      ),
    ),
    h("tbody", {}, rows),
  );
}

function showVillager(name) {
  const v = villagers[name];
  const [station, stationImage] = v["job-block"];
  $("#result").replaceChildren(
    h(
      "div",
      { class: "villager" },
      h("img", { src: v.image, alt: "", class: "portrait" }),
      h("div", {}, h("h2", {}, name), h("p", { class: "station" }, h("img", { src: stationImage, alt: "", width: 24, height: 24 }), `Works at a ${station.toLowerCase()}`)),
    ),
    ...LEVELS.filter((level) => v[level]).map((level) =>
      h(
        "section",
        { class: "level" },
        h("h3", {}, h("i", { class: "badge", "data-level": level }), level),
        tradeTable(`${name}, ${level.toLowerCase()} trades`, v[level].map((t) => tradeRow(t))),
      ),
    ),
  );
}

function showSearch(term) {
  const has = (name) => name.toLowerCase().includes(term);
  const all = Object.entries(villagers).flatMap(([name, v]) =>
    LEVELS.flatMap((level) => (v[level] ?? []).map((trade) => ({ trade, villager: { name, level } }))),
  );
  const sells = all.filter(({ trade }) => has(trade["Item Given"]));
  const buys = all.filter(({ trade }) => trade["Item Wanted"].some((i) => has(i.name)));
  const group = (title, list) =>
    list.length > 0 &&
    h("section", { class: "level" }, h("h3", {}, `${title} (${list.length})`), tradeTable(title, list.map((x) => tradeRow(x.trade, x.villager)), true));

  $("#result").replaceChildren(
    ...[
      h("h2", {}, sells.length + buys.length ? `Trades with “${term}”` : `No villager trades “${term}”`),
      group("Villagers selling it", sells),
      group("Villagers buying it", buys),
    ].filter(Boolean),
  );
}

let chosen = null;
function choose(name) {
  chosen = name;
  $("#search").value = "";
  history.replaceState(null, "", `#${name.toLowerCase()}`);
  draw();
}

function draw() {
  const term = $("#search").value.trim().toLowerCase();
  for (const b of $("#villagers").querySelectorAll("button")) b.setAttribute("aria-pressed", !term && b.dataset.name === chosen);
  if (term) showSearch(term);
  else showVillager(chosen);
}

function load(edition, version) {
  villagers = data[edition][version];
  const names = Object.keys(villagers);
  chosen = names.find((n) => n.toLowerCase() === location.hash.slice(1)) ?? names[0];
  $("#villagers").replaceChildren(
    ...names.map((name) =>
      h("li", {}, h("button", { type: "button", "data-name": name, onclick: () => choose(name) }, h("img", { src: villagers[name]["job-block"][1], alt: "", width: 28, height: 28 }), name)),
    ),
  );
  draw();
}

// Versions with no trades recorded yet are listed but can't be chosen.
const version = $("#version");
for (const [edition, versions] of Object.entries(data)) {
  for (const [name, trades] of Object.entries(versions)) {
    const empty = Object.keys(trades).length === 0;
    version.append(h("option", { value: `${edition}|${name}`, disabled: empty }, `${EDITIONS[edition]} ${name.replace(/-$/, " and earlier").replace(/(\d)-(\d)/, "$1 to $2")}${empty ? " (not added yet)" : ""}`));
  }
}
version.addEventListener("change", () => load(...version.value.split("|")));
$("#search").addEventListener("input", draw);
$(".search").prepend(icon("search"));
addEventListener("hashchange", () => load(...version.value.split("|")));
load(...version.value.split("|"));
