// How fast a ghost gets while it can see you. An ordinary ghost speeds up by 65%
// over about 13 seconds. A Revenant or Deogen that knows where you are is at top speed at once.
import { h, $ } from "../../../assets/js/dom.js";

const SECONDS = 15;
const CLIMB = 13;
const ordinary = (t) => 1.7 * (1 + 0.65 * Math.min(1, t / CLIMB));
const LINES = [
  { id: "ordinary", name: "Most ghosts", at: ordinary },
  { id: "fast", name: "Revenant, Deogen", at: () => 3 },
];
const [W, H, LEFT, RIGHT, TOP, BOTTOM] = [560, 300, 34, 14, 26, 30];
const x = (t) => LEFT + (t / SECONDS) * (W - LEFT - RIGHT);
const y = (v) => H - BOTTOM - (v / 3.2) * (H - TOP - BOTTOM);

export function drawPursuit(root, { walk, sprint }) {
  const path = (at) => Array.from({ length: SECONDS * 2 + 1 }, (_, i) => `${x(i / 2)} ${y(at(i / 2))}`).join("L");
  const you = [["Walking", walk], ["Sprinting", sprint]];
  const plot = h("div", { class: "pursuit-plot" });
  plot.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart. Most ghosts climb from 1.7 to 2.8 metres a second over 13 seconds of seeing you. A Revenant or Deogen moves at 3 from the start. You walk at 1.6 and sprint at 2.2.">
      ${[0, 1, 2, 3].map((v) => `<path class="grid" d="M${LEFT} ${y(v)}H${W - RIGHT}"/><text class="axis" x="${LEFT - 10}" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join("")}
      ${[0, 5, 10, 15].map((t) => `<text class="axis" x="${x(t)}" y="${H - 6}" text-anchor="${t === 15 ? "end" : t ? "middle" : "start"}">${t}s</text>`).join("")}
      ${you.map(([name, v]) => `<path class="you" d="M${LEFT} ${y(v)}H${W - RIGHT}"/><text class="you-label" x="${W - RIGHT}" y="${y(v) + 18}" text-anchor="end">You ${name.toLowerCase()}, ${v}</text>`).join("")}
      ${LINES.map((l) => `<path class="line line-${l.id}" pathLength="1" d="M${path(l.at)}"/>`).join("")}
      <text class="name" x="${x(0.4)}" y="${y(3) - 9}">Revenant, Deogen</text>
      <text class="name" x="${x(5.2)}" y="${y(ordinary(5.2)) - 14}" text-anchor="end">Most ghosts</text>
      <g class="cursor" hidden><path d="M0 ${TOP}V${H - BOTTOM}"/>${LINES.map((l) => `<circle class="dot-${l.id}" r="5"/>`).join("")}</g>
    </svg>`;
  const tip = h("div", { class: "pursuit-tip", hidden: true });
  plot.append(tip);
  root.append(plot);

  const cursor = $(".cursor", plot);
  const [first, second] = cursor.querySelectorAll("circle");
  plot.addEventListener("pointermove", (e) => {
    const box = plot.getBoundingClientRect();
    const t = Math.max(0, Math.min(SECONDS, (((e.clientX - box.left) / box.width) * W - LEFT) / ((W - LEFT - RIGHT) / SECONDS)));
    cursor.removeAttribute("hidden");
    cursor.setAttribute("transform", `translate(${x(t)} 0)`);
    first.setAttribute("cy", y(ordinary(t)));
    second.setAttribute("cy", y(3));
    tip.hidden = false;
    tip.style.left = `${(x(t) / W) * 100}%`;
    tip.classList.toggle("is-left", t > SECONDS * 0.6);
    tip.replaceChildren(h("b", {}, `After ${t.toFixed(1)}s`), ...LINES.map((l) => h("span", { class: `key-${l.id}` }, l.name, h("b", {}, l.at(t).toFixed(1)))));
  });
  plot.addEventListener("pointerleave", () => {
    cursor.setAttribute("hidden", "");
    tip.hidden = true;
  });
}
