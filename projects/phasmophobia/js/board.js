// The grid of ghosts that still fit. Cards are kept between changes so they can
// slide to their new place, and a ghost that stops fitting is torn away.
import { h, stillness } from "../../../assets/js/dom.js";
import { icon } from "../../../assets/js/icons.js";
import { evidencePills, labels, rich, speeds, thresholds, threat } from "./parts.js";

const onScreen = (box) => box.bottom > 0 && box.top < innerHeight && box.width > 0;

function card(ghost, { evidence, onDismiss, onOpen }) {
  const pills = h("div", { class: "card-evidence" });
  const el = h(
    "li",
    { class: "card", "data-danger": ghost.dangerLevel, onclick: (e) => !e.target.closest("button") && !getSelection().toString() && onDismiss(ghost.name) },
    h("div", { class: "card-head" }, h("h3", {}, ghost.name), threat(ghost)),
    labels(ghost),
    h("dl", {}, h("dt", {}, "Strengths"), h("dd", {}, rich(ghost.strength)), h("dt", {}, "Weaknesses"), h("dd", {}, rich(ghost.weakness))),
    h(
      "p",
      { class: "card-figures" },
      h("span", {}, "Hunts at ", h("b", {}, thresholds(ghost).join(" / ") || "any level")),
      h("span", {}, h("b", {}, speeds(ghost).join(" / ") || "Varied"), " m/s"),
    ),
    pills,
    h(
      "div",
      { class: "card-actions" },
      h("button", { type: "button", "data-key": `open-${ghost.name}`, onclick: () => onOpen(ghost.name) }, "Open dossier"),
      h("button", { type: "button", "data-key": `dismiss-${ghost.name}`, onclick: () => onDismiss(ghost.name) }, icon("close", 15), "Rule out"),
    ),
  );
  return { el, mark: (marks) => pills.replaceChildren(evidencePills(ghost, evidence, marks)) };
}

function tearAway(el, box) {
  const ghostly = el.cloneNode(true);
  ghostly.classList.add("card-torn");
  ghostly.setAttribute("aria-hidden", "true");
  ghostly.inert = true;
  Object.assign(ghostly.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, animationDelay: `${Math.random() * 140}ms` });
  document.querySelector(".main").append(ghostly);
  ghostly.addEventListener("animationend", () => ghostly.remove());
}

export function board(list, ghosts, options) {
  const cards = new Map(ghosts.map((g) => [g.name, card(g, options)]));

  return function show(possible, marks) {
    const before = new Map([...list.children].map((el) => [el, el.getBoundingClientRect()]));
    const next = possible.map((g) => cards.get(g.name).el);
    for (const { mark } of cards.values()) mark(marks);
    list.replaceChildren(...next);
    list.classList.toggle("is-identified", possible.length === 1);
    if (stillness.matches || !list.offsetParent) return;

    for (const [el, box] of before) if (!next.includes(el) && onScreen(box)) tearAway(el, box);
    next.forEach((el, i) => {
      const was = before.get(el);
      const now = el.getBoundingClientRect();
      if (!onScreen(now) && !(was && onScreen(was))) return;
      if (!was) {
        el.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 360, delay: Math.min(i, 12) * 28, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      } else if (was.left !== now.left || was.top !== now.top) {
        el.animate([{ transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)` }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
    });
  };
}
