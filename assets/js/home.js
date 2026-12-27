import { h, $ } from "./dom.js";
import { icon } from "./icons.js";
import { projects, projectUrl, sourceUrl } from "./projects.js";
import { profile } from "./profile.js";
import { skills } from "./skills.js";
import { play, sceneFor } from "./scenes/play.js";
import { signature } from "./signature.js";

const { root } = document.body.dataset;

/* ---------- The name ---------- */

const canvas = $("#signature");
const outlines = await fetch(`${root}assets/js/name.json`).then((r) => r.json());
play(canvas, signature(outlines), { ink: () => getComputedStyle(canvas).color });

/* ---------- Projects ---------- */

function study(p) {
  const picture = h("canvas", { "aria-hidden": "true" });
  sceneFor(p.id).then((scene) => scene && play(picture, scene));
  return h(
    "li",
    { class: "study", "data-project": p.id },
    h("a", { class: "study-scene", href: projectUrl(root, p.id), tabindex: "-1", "aria-hidden": "true" }, picture),
    h(
      "div",
      { class: "study-text" },
      h("h3", {}, h("a", { href: projectUrl(root, p.id) }, p.name)),
      h("p", { class: "study-summary" }, p.summary),
      h("p", {}, p.built),
      h("ul", { class: "tags", "aria-label": "Techniques" }, p.tags.map((t) => h("li", {}, t))),
      h(
        "div",
        { class: "study-links" },
        h("a", { class: "button", href: projectUrl(root, p.id), "aria-label": `Open ${p.name}` }, "Open it", icon("arrow", 18)),
        h("a", { class: "button button-quiet", href: sourceUrl(p.id), "aria-label": `Source code for ${p.name}` }, icon("code", 18), "Source"),
      ),
    ),
  );
}
$("#projects").append(...projects.map(study));

/* ---------- Skills ---------- */

const named = (id) => projects.find((p) => p.id === id);
$("#skills").append(
  ...skills.map((s) =>
    h(
      "div",
      { class: "skill" },
      h("dt", {}, s.name),
      h("dd", {}, s.text),
      h("dd", { class: "skill-links" }, s.projects.map(named).map((p) => h("a", { href: projectUrl(root, p.id), "data-project": p.id }, h("span", { class: "chip" }, icon(p.icon, 14)), p.name))),
    ),
  ),
);

/* ---------- Contact ---------- */

const contacts = () => [
  profile.email && h("a", { class: "button", href: `mailto:${profile.email}` }, icon("mail", 18), "Email me"),
  profile.cv && h("a", { class: "button button-plain", href: profile.cv }, icon("file", 18), "Download CV"),
  ...profile.links.map((l) => h("a", { class: "button button-plain", href: l.url }, icon(l.icon, 18), l.label)),
].filter(Boolean);

$("#links").append(...contacts());
if (profile.about) $("#contact").append(h("p", {}, profile.about));
$("#contact").append(h("div", { class: "intro-links" }, contacts()));
