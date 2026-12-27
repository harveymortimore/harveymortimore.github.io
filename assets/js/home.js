import { h, $ } from "./dom.js";
import { icon } from "./icons.js";
import { projects, projectUrl } from "./projects.js";
import { profile } from "./profile.js";
import { artwork } from "./artwork.js";

const { root } = document.body.dataset;

$("#projects").append(
  ...projects.map((p) =>
    h(
      "li",
      { "data-project": p.id },
      h(
        "a",
        { class: "tile-link", href: projectUrl(root, p.id) },
        h("div", { class: "tile-art", "aria-hidden": "true" }, artwork[p.id]?.(root) ?? icon(p.icon, 72)),
        h("div", { class: "tile-text" }, h("h2", {}, p.name), h("p", {}, p.summary)),
      ),
    ),
  ),
);

const actions = [
  profile.email && h("a", { class: "button", href: `mailto:${profile.email}` }, profile.email),
  profile.cv && h("a", { class: "button button-plain", href: profile.cv }, "Download CV"),
].filter(Boolean);
if (profile.about || actions.length) {
  $("#contact").hidden = false;
  if (profile.about) $("#contact").append(h("p", {}, profile.about));
  $("#contact").append(h("div", { class: "contact-links" }, actions));
}
