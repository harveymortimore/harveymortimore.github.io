// The version control in the toolbar: a button that opens every version at once,
// a box to type one into, and a step either side to the next older or newer version.
import { h, $, plural } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";

export const span = ({ from, to }) => (to && to !== from ? `${from} to ${to}` : from);

const EXAMPLES = { java: "1.16.5", bedrock: "1.20.50" };
const HOW = { levels: "Villagers level up, novice to master", tiers: "Trades unlock in tiers", flat: "New trades come one at a time" };

/* ---------- Finding a typed version ---------- */

const parts = (version) => version.split(".").map(Number);
function compare(a, b) {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

// Versions are newest first, so the first one that starts at or before the typed number covers it.
// Half-typed numbers such as "1.2" also match every version that begins that way.
export function find(versions, typed) {
  const wanted = typed.replace(/[^\d.]/g, "").replace(/^\.+|\.+$/g, "");
  if (!wanted) return { wanted, matches: [], exact: undefined };
  const exact = wanted.includes(".") ? versions.find((v) => compare(v.from, wanted) <= 0) : undefined;
  const matches = versions.filter((v) => v === exact || [v.from, v.to ?? v.from].some((end) => end.startsWith(wanted)));
  return { wanted, matches, exact };
}

/* ---------- The control ---------- */

export function versionPicker(root, choose) {
  let versions = [];
  let current = null;
  let edition = "";

  const older = h("button", { type: "button", class: "step", onclick: () => step(1) }, icon("down"));
  const newer = h("button", { type: "button", class: "step", onclick: () => step(-1) }, icon("down"));
  const name = h("span", { class: "current" });
  const button = h("button", { type: "button", class: "open", "aria-expanded": false, "aria-controls": "version-panel", onclick: () => toggle() }, name, icon("down", 18));
  const input = h("input", { class: "input", type: "text", inputmode: "decimal", id: "version-typed", autocomplete: "off", spellcheck: "false", oninput: filter });
  const hint = h("p", { class: "hint", role: "status" });
  const groups = h("div", { class: "eras" });
  const panel = h("div", { class: "versions", id: "version-panel", role: "group", "aria-label": "Choose a version", hidden: true },
    h("div", { class: "search" }, icon("search"), h("label", { class: "visually-hidden", for: "version-typed" }, "Type your version"), input),
    hint,
    groups,
  );
  root.append(h("div", { class: "stepper" }, older, button, newer), panel);

  const isOpen = () => !panel.hidden;
  const choices = () => [...groups.querySelectorAll("button")].filter((b) => !b.closest("[hidden]"));

  function toggle(open = !isOpen()) {
    if (open === isOpen()) return;
    panel.hidden = !open;
    button.setAttribute("aria-expanded", open);
    if (!open) return;
    input.value = "";
    filter();
    // On a touch screen the keyboard would cover the list, so leave the box alone there.
    (matchMedia("(pointer: fine)").matches ? input : groups.querySelector('[aria-pressed="true"]')).focus({ preventScroll: true });
    // Bring the whole panel into view, or line up the top of it where the screen is too short.
    if (panel.offsetHeight > innerHeight - 160) root.scrollIntoView({ block: "start" });
    else panel.scrollIntoView({ block: "nearest" });
  }

  function pick(version) {
    toggle(false);
    button.focus({ preventScroll: true });
    choose(version);
  }

  function step(by) {
    const next = versions[versions.indexOf(current) + by];
    if (next) choose(next);
  }

  function filter() {
    const { wanted, matches, exact } = find(versions, input.value);
    const typed = input.value.trim();
    for (const b of groups.querySelectorAll("button")) {
      const version = versions[b.dataset.index];
      b.parentElement.hidden = typed !== "" && !matches.includes(version);
      b.dataset.best = typed !== "" && version === (exact ?? matches[0]);
    }
    for (const group of groups.children) group.hidden = !group.querySelector("li:not([hidden])");
    const oldest = versions.at(-1);
    hint.textContent = !typed
      ? "Versions with the same trades share a button."
      : exact
        ? `Press Enter for ${span(exact)}.`
        : matches.length
          ? "Keep typing, or pick one of these."
          : wanted.includes(".") && compare(wanted, oldest.from) < 0
            ? `The oldest trades here are from ${edition} ${oldest.from}.`
            : `No ${edition} version matches “${typed}”.`;
  }

  // Arrow keys move around the grid the way it looks on screen.
  function move(key) {
    const all = choices();
    const at = all.indexOf(document.activeElement);
    if (at < 0) return key === "ArrowDown" ? all[0] : undefined;
    if (key === "ArrowRight") return all[at + 1];
    if (key === "ArrowLeft") return all[at - 1];
    const here = all[at].getBoundingClientRect();
    const down = key === "ArrowDown";
    const beyond = all.map((b) => [b, b.getBoundingClientRect()]).filter(([, r]) => (down ? r.top > here.top + 4 : r.top < here.top - 4));
    if (!beyond.length) return down ? undefined : input;
    const row = down ? Math.min(...beyond.map(([, r]) => r.top)) : Math.max(...beyond.map(([, r]) => r.top));
    return beyond.filter(([, r]) => Math.abs(r.top - row) < 4).sort(([, a], [, b]) => Math.abs(a.left - here.left) - Math.abs(b.left - here.left))[0][0];
  }

  root.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") {
      e.preventDefault();
      toggle(false);
      button.focus();
    } else if (e.key === "Enter" && e.target === input) {
      e.preventDefault(); // Or the same key press would open the panel again.
      groups.querySelector('[data-best="true"]')?.click();
    } else if (e.key.startsWith("Arrow") && !(e.target === input && e.key !== "ArrowDown")) {
      const next = move(e.key);
      if (next) next.focus();
      e.preventDefault();
    }
  });
  root.addEventListener("focusout", (e) => e.relatedTarget && !root.contains(e.relatedTarget) && toggle(false));
  document.addEventListener("pointerdown", (e) => !root.contains(e.target) && toggle(false));

  // Call this whenever the page shows a different version.
  return function show({ id, name: title, versions: all }, version) {
    edition = title;
    input.placeholder = `Type yours, such as ${EXAMPLES[id]}`;
    versions = all.filter((v) => !v.experiment);
    current = version;
    const at = versions.indexOf(version);
    const latest = (v) => v === versions[0] && h("small", { class: "latest" }, "Latest");
    name.replaceChildren(h("span", { class: "visually-hidden" }, "Version"), h("b", {}, span(version)), latest(version) || "");
    for (const [b, word, to] of [[older, "Older", versions[at + 1]], [newer, "Newer", versions[at - 1]]]) {
      b.disabled = !to;
      const text = to ? `${word}: ${span(to)}` : `Nothing ${word.toLowerCase()}`;
      b.title = text;
      b.setAttribute("aria-label", text);
    }
    groups.replaceChildren(
      ...[...Map.groupBy(versions, (v) => v.era)].map(([era, list]) =>
        h(
          "section",
          {},
          h("h3", {}, list[0] === versions[0] ? `${list.at(-1).from} and later` : span({ from: list.at(-1).from, to: list[0].to }), h("span", { class: "quiet" }, HOW[era])),
          h(
            "ul",
            {},
            list.map((v) =>
              h("li", {}, h("button", { type: "button", "data-index": versions.indexOf(v), "aria-pressed": v === version, onclick: () => pick(v) }, h("b", {}, span(v)), latest(v) || h("small", {}, plural(v.trades, "trade")))),
            ),
          ),
        ),
      ),
    );
    filter();
  };
}
