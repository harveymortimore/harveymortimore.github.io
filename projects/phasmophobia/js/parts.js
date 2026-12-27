// Small pieces that the cards and the dossiers share.
import { h } from "../../../assets/js/dom.js";
import { icon } from "../../../assets/js/icons.js";

// Text in the data marks its key phrases with **double asterisks**.
export const rich = (text) => text.split("**").map((part, i) => (i % 2 ? h("strong", {}, part) : part));

export const figures = (text, unit) => [...text.matchAll(unit)].map((m) => m[0]);
export const thresholds = (ghost) => figures(ghost.technical.hunt_threshold, /\d+%/g);
export const speeds = (ghost) => figures(ghost.technical.hunt_speed, /[\d.]+(?= m\/s)/g);

export const labels = (ghost) => h("ul", { class: "labels" }, ghost.tags.map((tag) => h("li", {}, tag)));

const THREAT = { low: 1, medium: 2, high: 3 };
export const threat = (ghost) =>
  h(
    "span",
    { class: "threat", title: `Danger: ${ghost.dangerLevel}` },
    h("span", { class: "visually-hidden" }, `Danger: ${ghost.dangerLevel}`),
    [1, 2, 3].map((n) => h("i", { "data-on": n <= THREAT[ghost.dangerLevel] })),
  );

// The Mimic always shows Ghost Orbs as well as its three real pieces of evidence.
const isFake = (ghost, id) => ghost.name === "The Mimic" && id === "ghost_orb";

const STATUS = { found: "Found", "ruled-out": "Ruled out" };
export function evidencePills(ghost, evidence, marks = {}, showStatus = false) {
  return h(
    "ul",
    { class: "pills" },
    ghost.evidence.map((id) => {
      const item = evidence.find((e) => e.id === id);
      const status = STATUS[marks[id]];
      return h(
        "li",
        { "data-mark": marks[id] ?? "" },
        icon(item.icon, 15),
        item.name,
        isFake(ghost, id) && h("em", {}, "fake"),
        showStatus && status && h("small", {}, status),
      );
    }),
  );
}
