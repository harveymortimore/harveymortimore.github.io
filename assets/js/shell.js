// Builds the parts every page shares: the menu, and on a project page its heading.
// <body data-root="../../" data-project="wordle"> says where the page sits.
import { h, $ } from "./dom.js";
import { icon } from "./icons.js";
import { projects, projectUrl } from "./projects.js";
import { profile } from "./profile.js";
import { play, sceneFor } from "./scenes/play.js";

const { root = "./", project: current } = document.body.dataset;

const isDark = () => {
  const set = document.documentElement.dataset.theme;
  return set ? set === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
};

function themeButton() {
  const label = h("span");
  const button = h("button", { type: "button", class: "side-link", onclick: toggle });
  function draw() {
    label.textContent = isDark() ? "Light theme" : "Dark theme";
    button.replaceChildren(icon(isDark() ? "sun" : "moon"), label);
  }
  function toggle() {
    const next = isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
    draw();
  }
  draw();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);
  return button;
}

function sidebar() {
  const link = (href, on, ...content) =>
    h("a", { class: "side-link", href, "aria-current": on && "page" }, ...content);

  const menu = h(
    "div",
    { class: "side-menu", id: "menu" },
    h(
      "nav",
      { "aria-label": "Main" },
      link(`${root}index.html`, !current, icon("home"), h("span", {}, "Home")),
      h("p", { class: "side-label" }, "Projects"),
      projects.map((p) =>
        h(
          "a",
          { class: "side-link", href: projectUrl(root, p.id), "aria-current": p.id === current && "page", "data-project": p.id },
          h("span", { class: "chip" }, icon(p.icon, 16)),
          h("span", {}, p.name),
        ),
      ),
    ),
    h(
      "div",
      { class: "side-foot" },
      profile.links.map((l) => link(l.url, false, icon(l.icon), h("span", {}, l.label))),
      themeButton(),
    ),
  );

  const toggle = h("button", {
    type: "button",
    class: "icon-button side-toggle",
    "aria-controls": "menu",
    "aria-expanded": "false",
    "aria-label": "Menu",
    onclick: () => open(toggle.getAttribute("aria-expanded") !== "true"),
  });
  function open(on) {
    toggle.setAttribute("aria-expanded", on);
    toggle.replaceChildren(icon(on ? "close" : "menu"));
    menu.classList.toggle("is-open", on);
  }
  open(false);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      open(false);
      toggle.focus();
    }
  });

  $("#sidebar").append(
    h("div", { class: "side-top" }, h("a", { class: "side-name", href: `${root}index.html` }, profile.name), toggle),
    menu,
  );
}

function projectHeading() {
  const p = projects.find((x) => x.id === current);
  if (!p) return;
  const about = h("div", { class: "about", id: "about", hidden: true }, p.about.map((text) => h("p", {}, text)));
  const button = h("button", {
    type: "button",
    class: "button button-quiet",
    "aria-expanded": "false",
    "aria-controls": "about",
    onclick: () => {
      about.hidden = !about.hidden;
      button.setAttribute("aria-expanded", !about.hidden);
    },
  }, "How it works", icon("down", 16));

  const picture = h("canvas", { class: "heading-scene", "aria-hidden": "true" });
  $("#heading").append(
    h(
      "div",
      { class: "heading-band" },
      picture,
      h(
        "div",
        { class: "heading-text" },
        h("h1", {}, p.name),
        h("p", {}, p.summary),
        h("div", { class: "heading-actions" }, button),
      ),
    ),
    about,
  );
  sceneFor(p.id).then((scene) => scene && play(picture, scene));
}

sidebar();
projectHeading();
