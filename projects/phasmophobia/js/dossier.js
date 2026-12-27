// Everything known about one ghost, and the two lists you can open it from:
// Ghosts, grouped by what the evidence says, and Library, which ignores it.
import { h, $ } from "../../../assets/js/dom.js";
import { icon } from "../../../assets/js/icons.js";
import { play } from "../../../assets/js/scenes/play.js";
import projector from "../../../assets/js/scenes/phasmophobia.js";
import { evidencePills, labels, rich, threat } from "./parts.js";
import { clashes, standing } from "./deduce.js";

const PORTRAITS = ["Banshee", "Demon", "Revenant", "Spirit"];

function portrait(ghost) {
  if (PORTRAITS.includes(ghost.name)) {
    return h("div", { class: "portrait" }, h("img", { src: `portraits/${ghost.name.toLowerCase()}.webp`, alt: `The ${ghost.name}`, width: 220, height: 220 }));
  }
  const canvas = h("canvas", { "aria-hidden": "true" });
  play(canvas, projector, { gap: 5, height: 0.84, standing: true });
  return h("div", { class: "portrait" }, canvas);
}

const VERDICT = { possible: "Still possible", dismissed: "Ruled out by you", impossible: "Doesn’t fit the evidence" };

function verdict(ghost, state, evidence) {
  const status = standing(ghost, state);
  const name = (id) => evidence.find((e) => e.id === id).name;
  const why = clashes(ghost, state.marks).map((id) => (ghost.evidence.includes(id) ? `it leaves ${name(id)}` : `it never leaves ${name(id)}`));
  return h("p", { class: "verdict", "data-standing": status }, VERDICT[status], why.length > 0 && h("span", {}, `: ${why.join(", ")}`));
}

function dossier(ghost, { evidence, state, onDismiss }) {
  const t = ghost.technical;
  const reading = (glyph, title, text) => h("div", {}, h("dt", {}, icon(glyph, 16), title), h("dd", {}, rich(text)));
  const dismissed = state?.dismissed.has(ghost.name);
  return h(
    "article",
    { class: "dossier" },
    h(
      "div",
      { class: "dossier-side" },
      portrait(ghost),
      evidencePills(ghost, evidence, state?.marks, true),
      state && h("button", { type: "button", class: "button button-plain", "data-key": `dossier-${ghost.name}`, onclick: () => onDismiss(ghost.name) }, dismissed ? "Put it back" : "Rule it out"),
    ),
    h(
      "div",
      { class: "dossier-main" },
      h("div", { class: "card-head" }, h("h2", {}, ghost.name), threat(ghost)),
      state && verdict(ghost, state, evidence),
      labels(ghost),
      h("blockquote", {}, ghost.lore),
      h(
        "div",
        { class: "traits" },
        h("section", { class: "trait trait-strength" }, h("h3", {}, "Strengths"), h("p", {}, rich(ghost.strength))),
        h("section", { class: "trait trait-weakness" }, h("h3", {}, "Weaknesses"), h("p", {}, rich(ghost.weakness))),
      ),
      h(
        "dl",
        { class: "readings" },
        reading("brain", "Hunts at", t.hunt_threshold),
        reading("footprints", "Speed", t.hunt_speed),
        reading("activity", "Behaviour", t.behavioral_quirk),
        reading("search", "Evidence", t.evidence_quirk),
      ),
    ),
  );
}

const GROUPS = [
  ["possible", "Possible"],
  ["dismissed", "Ruled out"],
  ["impossible", "Impossible"],
];

// root holds .browser-search, .browser-list and .browser-reader. Leave out state for the library.
export function browser(root, { ghosts, evidence, state, onDismiss }) {
  const search = $(".browser-search", root);
  const list = $(".browser-list", root);
  const reader = $(".browser-reader", root);
  const closed = new Set();
  let current = null;

  const item = (ghost) =>
    h("li", {}, h("button", { type: "button", "data-key": `${root.id}-${ghost.name}`, "aria-pressed": ghost.name === current, onclick: () => open(ghost.name) }, ghost.name));

  function drawList() {
    const matches = ghosts.filter((g) => g.name.toLowerCase().includes(search.value.trim().toLowerCase()));
    if (!state) {
      list.replaceChildren(matches.length ? h("ul", { class: "names" }, matches.map(item)) : h("p", { class: "muted" }, "No ghost has that name."));
      return;
    }
    const groups = GROUPS.map(([id, title]) => ({ id, title, all: ghosts.filter((g) => standing(g, state) === id) }));
    list.replaceChildren(
      h("dl", { class: "tally" }, groups.map((g) => h("div", { "data-standing": g.id }, h("dt", {}, g.title), h("dd", {}, g.all.length)))),
      ...groups.map((g) => {
        const shown = g.all.filter((x) => matches.includes(x));
        const box = h(
          "details",
          { class: "group", "data-standing": g.id, open: shown.length > 0 && !closed.has(g.id) },
          h("summary", { "data-key": `group-${g.id}` }, g.title, h("span", {}, g.all.length), icon("down", 16)),
          h("ul", { class: "names" }, shown.map(item)),
        );
        $("summary", box).addEventListener("click", () => (box.open ? closed.add(g.id) : closed.delete(g.id)));
        return box;
      }),
    );
  }
  function drawReader() {
    const ghost = ghosts.find((g) => g.name === current);
    reader.replaceChildren(
      ghost
        ? dossier(ghost, { evidence, state, onDismiss })
        : h("div", { class: "waiting" }, icon("suspects", 44), h("p", {}, "Awaiting selection"), h("small", {}, "Choose a ghost to open its dossier.")),
    );
  }
  function open(name) {
    current = name;
    const key = document.activeElement?.dataset.key;
    drawList();
    drawReader();
    if (key) $(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
    if (reader.getBoundingClientRect().top > innerHeight * 0.7) reader.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function draw() {
    const scene = $(".dossier", reader);
    drawList();
    drawReader();
    if (scene) $(".dossier", reader)?.classList.add("is-still"); // only play the reveal for a new ghost
  }

  $(".search", root).prepend(icon("search"));
  search.addEventListener("input", drawList);
  draw();
  return { open, draw, clear: () => ((current = null), (search.value = ""), closed.clear(), draw()) };
}
