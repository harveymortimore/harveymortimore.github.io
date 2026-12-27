import { h, $, plural, tabs } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";
import { possibleGhosts, possibleEvidence } from "./deduce.js";
import { startTimers } from "./timers.js";
import { showHuntData } from "./hunts.js";

const PORTRAITS = ["Banshee", "Demon", "Revenant", "Spirit"];

const [evidence, ghosts] = await Promise.all(
  ["evidence", "ghosts"].map((name) => fetch(`data/${name}.json`).then((r) => r.json())),
);
ghosts.sort((a, b) => a.name.localeCompare(b.name));
const evidenceName = Object.fromEntries(evidence.map((e) => [e.id, e.name]));

const state = { marks: {}, dismissed: new Set(), open: null, search: "" };

// Text in the data marks its key phrases with **double asterisks**.
const rich = (text) => text.split("**").map((part, i) => (i % 2 ? h("strong", {}, part) : part));
const figures = (text, unit) => [...text.matchAll(unit)].map((m) => m[0]).join(" / ");

function mark(id, value) {
  state.marks[id] = state.marks[id] === value ? undefined : value;
  draw();
}

function drawEvidence() {
  const possible = possibleEvidence(ghosts, state);
  $("#evidence").replaceChildren(
    ...evidence.map((e) => {
      const value = state.marks[e.id];
      const blocked = !value && !possible.has(e.id);
      const choice = (kind, name, glyph) =>
        h("button", {
          type: "button",
          class: `mark mark-${kind}`,
          "data-key": `${e.id}-${kind}`,
          "aria-pressed": value === kind,
          "aria-label": `${e.name}: ${name}`,
          title: name,
          disabled: blocked,
          onclick: () => mark(e.id, kind),
        }, icon(glyph, 18));
      return h(
        "li",
        { class: "evidence", "data-value": value ?? (blocked ? "blocked" : "") },
        icon(e.icon),
        h("span", { class: "evidence-name" }, e.name, blocked && h("small", {}, "Not possible now")),
        choice("found", "Found", "check"),
        choice("ruled-out", "Ruled out", "close"),
      );
    }),
  );
}

function evidenceTags(ghost) {
  return h(
    "ul",
    { class: "tags" },
    ghost.evidence.map((id) => {
      const fake = ghost.name === "The Mimic" && id === "ghost_orb";
      return h("li", { class: "tag", "data-found": state.marks[id] === "found" }, evidenceName[id], fake && " (fake)");
    }),
  );
}

function ghostDetails(ghost) {
  const t = ghost.technical;
  const fact = (title, ...content) => h("div", {}, h("dt", {}, title), h("dd", {}, ...content));
  return h(
    "div",
    { class: "ghost-details", id: `details-${ghost.name.replace(/\W/g, "")}` },
    h(
      "div",
      { class: "ghost-lore" },
      PORTRAITS.includes(ghost.name) && h("img", { src: `portraits/${ghost.name.toLowerCase()}.webp`, alt: "", width: 72, height: 72 }),
      h("p", {}, ghost.lore),
    ),
    h(
      "dl",
      { class: "facts" },
      fact("Strength", rich(ghost.strength)),
      fact("Weakness", rich(ghost.weakness)),
      fact("Hunts at", t.hunt_threshold),
      fact("Speed", t.hunt_speed),
      fact("Behaviour", rich(t.behavioral_quirk)),
      fact("Evidence", rich(t.evidence_quirk)),
    ),
    h("button", { type: "button", class: "button button-plain", onclick: () => dismiss(ghost.name) }, "Rule out this ghost"),
  );
}

function dismiss(name, on = true) {
  if (on) state.dismissed.add(name);
  else state.dismissed.delete(name);
  if (on && state.open === name) state.open = null;
  draw();
}

function ghostRow(ghost) {
  const open = state.open === ghost.name;
  const t = ghost.technical;
  return h(
    "li",
    { class: "ghost", "data-open": open },
    h(
      "button",
      {
        type: "button",
        class: "ghost-row",
        "data-key": ghost.name,
        "aria-expanded": open,
        onclick: () => {
          state.open = open ? null : ghost.name;
          draw();
        },
      },
      h("span", { class: "ghost-name" }, ghost.name),
      evidenceTags(ghost),
      h("span", { class: "ghost-figure" }, h("small", {}, "Hunts at"), figures(t.hunt_threshold, /\d+%/g) || "Varies"),
      h("span", { class: "ghost-figure" }, h("small", {}, "Speed, m/s"), figures(t.hunt_speed, /[\d.]+(?= m\/s)/g) || "Varies"),
      icon("down", 18),
    ),
    open && ghostDetails(ghost),
  );
}

function drawGhosts() {
  const possible = possibleGhosts(ghosts, state);
  const matches = (g) => g.name.toLowerCase().includes(state.search);
  const shown = possible.filter(matches);
  const out = ghosts.filter((g) => !possible.includes(g));

  $("#count").textContent =
    possible.length === 1 ? `It’s the ${possible[0].name.replace("The ", "")}` : `${plural(possible.length, "possible ghost")}`;
  $("#ghosts").replaceChildren(...shown.map(ghostRow));
  $("#none").hidden = shown.length > 0;
  $("#none").textContent = possible.length
    ? "No possible ghost has that name."
    : "No ghost fits all of this evidence. Check what you’ve marked.";

  $("#out").hidden = out.length === 0;
  $("#out-title").textContent = `No longer possible (${out.length})`;
  $("#out-list").replaceChildren(
    ...out.map((g) =>
      state.dismissed.has(g.name)
        ? h("li", {}, h("button", { type: "button", class: "restore", "data-key": `restore-${g.name}`, onclick: () => dismiss(g.name, false) }, icon("undo", 15), g.name, h("span", { class: "visually-hidden" }, " (put back)")))
        : h("li", { class: "out" }, g.name),
    ),
  );
}

// Lists are redrawn after every change, so put the keyboard focus back where it was.
function draw() {
  const key = document.activeElement?.dataset.key;
  drawEvidence();
  drawGhosts();
  if (key) $(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

$("#ghost-search").addEventListener("input", (e) => {
  state.search = e.target.value.trim().toLowerCase();
  drawGhosts();
});
$("#reset").prepend(icon("reset", 18));
$("#reset").addEventListener("click", () => {
  Object.assign(state, { marks: {}, dismissed: new Set(), open: null, search: "" });
  $("#ghost-search").value = "";
  draw();
});
$(".search").prepend(icon("search"));

tabs($('[role="tablist"]'));
draw();
startTimers();
showHuntData(ghosts);
