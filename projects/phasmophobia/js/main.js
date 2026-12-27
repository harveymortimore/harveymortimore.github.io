import { h, $, plural, tabs } from "../../../assets/js/dom.js";
import { icon } from "../../../assets/js/icons.js";
import { possibleGhosts, possibleEvidence, standing, clashes } from "./deduce.js";
import { board } from "./board.js";
import { browser } from "./dossier.js";
import { intro } from "./intro.js";
import { startTimers } from "./timers.js";
import { showHuntData } from "./hunts.js";

const read = (name) => fetch(`data/${name}.json`).then((r) => r.json());
const picture = (name) => fetch(`portraits/${name}.webp`);
const loading = { ghosts: read("ghosts"), evidence: read("evidence") };
const steps = [
  { label: "Loading entity database", load: loading.ghosts },
  { label: "Calibrating evidence sensors", load: loading.evidence },
  { label: "Synchronising field media", load: Promise.all(["banshee", "demon", "revenant", "spirit"].map(picture)) },
  { label: "Compiling interface modules", load: document.fonts.ready },
];
intro(steps);

const ghosts = (await loading.ghosts).toSorted((a, b) => a.name.localeCompare(b.name));
const evidence = await loading.evidence;
const nameOf = (id) => evidence.find((e) => e.id === id).name;
const state = { marks: {}, dismissed: new Set() };

/* Evidence: each click moves on from unmarked to found to ruled out. */
const NEXT = { undefined: "found", found: "ruled-out", "ruled-out": undefined };
const NOTE = { found: "Found", "ruled-out": "Ruled out", blocked: "Not possible" };
const buttons = evidence.map((e, i) => {
  const note = h("small");
  const el = h(
    "button",
    { type: "button", class: "evidence", onclick: () => ((state.marks[e.id] = NEXT[state.marks[e.id]]), draw()) },
    h("span", { class: "evidence-ring" }, icon(e.icon), h("span", { class: "evidence-name" }, e.name)),
    note,
    h("kbd", { "aria-hidden": "true" }, i + 1),
  );
  return { ...e, el, note };
});
$("#evidence").append(...buttons.map((b) => h("li", {}, b.el)));
addEventListener("keydown", (e) => {
  if (e.target.closest("input, select, textarea") || e.ctrlKey || e.metaKey || e.altKey || $(".layout").inert || $("#investigate").hidden) return;
  buttons[Number(e.key) - 1]?.el.click();
});

function drawEvidence() {
  const possible = possibleEvidence(ghosts, state);
  for (const { id, el, note } of buttons) {
    const status = state.marks[id] ?? (possible.has(id) ? "" : "blocked");
    el.dataset.state = status;
    el.disabled = status === "blocked";
    note.textContent = NOTE[status] ?? "";
  }
}

/* The EMF reader climbs as the list gets shorter. */
const LEVELS = [27, 14, 7, 3, 1];
function drawReader(count) {
  const level = count ? LEVELS.filter((most) => count <= most).length : 0;
  $("#emf").dataset.level = level;
  $("#emf").replaceChildren(...LEVELS.map((_, i) => h("i", { "data-on": i < level, "data-top": i === level - 1 })));
}

const select = tabs($('[role="tablist"]'));
function openDossier(name) {
  select("tab-ghosts");
  suspects.open(name);
}
const showCards = board($("#ghosts-possible"), ghosts, { evidence, onDismiss: toggleDismissed, onOpen: openDossier });
const suspects = browser($("#ghosts"), { ghosts, evidence, state, onDismiss: toggleDismissed });
browser($("#library"), { ghosts, evidence });

function toggleDismissed(name) {
  if (!state.dismissed.delete(name)) state.dismissed.add(name);
  draw();
}

function drawOut() {
  const out = ghosts.filter((g) => standing(g, state) !== "possible");
  $("#out").hidden = out.length === 0;
  $("#out-title").textContent = `No longer possible (${out.length})`;
  $("#out-list").replaceChildren(
    ...out.map((g) => {
      const why = clashes(g, state.marks).map((id) => (g.evidence.includes(id) ? `leaves ${nameOf(id)}` : `no ${nameOf(id)}`));
      return why.length
        ? h("li", { class: "out" }, g.name, h("small", {}, why.join(", ")))
        : h("li", {}, h("button", { type: "button", class: "out", "data-key": `restore-${g.name}`, onclick: () => toggleDismissed(g.name) }, icon("undo", 15), g.name, h("small", {}, "put back")));
    }),
  );
}

let shownCount = null;
function drawCount(count) {
  if (count === shownCount) return;
  shownCount = count;
  const only = possibleGhosts(ghosts, state)[0];
  $("#count").replaceChildren(h("b", {}, count), count === 1 ? "match found" : "matches found");
  $("#verdict").textContent = count === 1 ? `It’s the ${only.name.replace("The ", "")}` : count ? "Potential entities" : "No ghost fits";
}

// Parts are redrawn after every change, so put the keyboard focus back where it was.
function draw() {
  const key = document.activeElement?.dataset.key;
  const possible = possibleGhosts(ghosts, state);
  drawEvidence();
  drawReader(possible.length);
  drawCount(possible.length);
  showCards(possible, state.marks);
  drawOut();
  suspects.draw();
  $("#none").hidden = possible.length > 0;
  $("#reader-text").textContent = `${plural(possible.length, "ghost")} of ${ghosts.length} still possible`;
  if (key) $(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

for (const [id, glyph] of [["investigate", "scan"], ["ghosts", "suspects"], ["timers", "timer"], ["hunts", "chart"], ["library", "library"]]) {
  $(`#tab-${id}`).prepend(icon(glyph, 18));
}
$("#reset").prepend(icon("reset", 18));
$("#reset").addEventListener("click", () => {
  state.marks = {};
  state.dismissed.clear();
  suspects.clear();
  draw();
});
$(".heading-actions").append(
  h("button", { type: "button", class: "button button-quiet", onclick: () => intro(steps, { replay: true }) }, icon("play", 15), "Replay start-up"),
);

draw();
startTimers();
showHuntData(ghosts);
