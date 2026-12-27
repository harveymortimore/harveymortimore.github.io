// h("button", { class: "button", onclick: save }, "Save") creates an element.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    // aria-* and data-* attributes need "true" and "false" spelled out.
    if (typeof value === "boolean" && /^(aria|data)-/.test(key)) {
      el.setAttribute(key, value);
      continue;
    }
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "style" && typeof value === "object") {
      for (const [name, v] of Object.entries(value)) el.style.setProperty(name, v);
    } else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

export const $ = (selector, from = document) => from.querySelector(selector);

export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

// stillness.matches is true for people who have asked their device for less motion.
export const stillness = matchMedia("(prefers-reduced-motion: reduce)");

// Turns a row of buttons marked role="tab" into working tabs, with arrow keys.
export function tabs(list) {
  const all = [...list.querySelectorAll('[role="tab"]')];
  const select = (tab, focus) => {
    for (const t of all) {
      const on = t === tab;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) tab.focus();
  };
  all.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) select(all[(i + step + all.length) % all.length], true);
    });
  });
  select(all[0]);
  return (id) => select(document.getElementById(id));
}
