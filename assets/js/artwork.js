// The picture on each home page tile. A project without one shows its icon instead.
import { h } from "./dom.js";
import { circles, waveHeight } from "../../projects/fourier/series.js";

function svg(width, height, content) {
  const box = h("div", { style: { width: "100%", height: "100%", display: "grid" } });
  box.innerHTML = `<svg viewBox="0 0 ${width} ${height}" fill="none">${content}</svg>`;
  return box;
}

// A ghost picked out by a D.O.T.S. projector: bright dots on its body, faint ones around it.
function ghost() {
  const inside = (x, y) => {
    const dx = Math.abs(x);
    if (Math.hypot((dx - 21) / 9, (y + 20) / 13) < 1) return false; // eyes
    if (y < -16) return Math.hypot(x, y + 16) < 56; // rounded head
    return dx < 56 && y < 66 + 14 * Math.cos((x / 56) * Math.PI * 3); // body, with a wavy hem
  };
  let dots = "";
  for (let row = 0; row < 21; row++) {
    for (let column = 0; column < 66; column++) {
      const x = 8 + column * 9 + (row % 2) * 4.5;
      const y = 6 + row * 9;
      const lit = inside(x - 300, y - 94);
      dots += `<circle cx="${x}" cy="${y}" r="${lit ? 3 : 1.4}" fill="#fff" opacity="${lit ? 1 : 0.28}"/>`;
    }
  }
  return svg(600, 192, dots);
}

function wave() {
  const [time, radius, x0, y0, start] = [0.9, 44, 62, 80, 178];
  const chain = circles(7, time, radius);
  const rings = chain.map((c) => `<circle cx="${x0 + c.x}" cy="${y0 + c.y}" r="${c.radius}" stroke="#fff" opacity="0.5"/>`).join("");
  const arm = chain.map((c) => `${x0 + c.endX} ${y0 + c.endY}`).join("L");
  const points = Array.from({ length: 163 }, (_, i) => `${start + i} ${y0 + waveHeight(7, time + i / 15, radius)}`).join("L");
  return svg(346, 160, `${rings}<path d="M${x0} ${y0}L${arm}" stroke="#fff" stroke-width="2"/><path d="M${points}" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>`);
}

function trade(root) {
  const slot = (name) => h("span", {}, h("img", { src: `${root}projects/minecraft-trades/items/${name}.png`, alt: "" }));
  const arrow = svg(34, 24, '<path d="M2 12h28M20 3l10 9-10 9" stroke="#fff" stroke-width="4"/>');
  arrow.style.width = "34px";
  return h("div", { class: "art-slots" }, slot("emerald"), slot("book"), arrow, slot("enchanted_book"));
}

const shells = () =>
  h("div", { class: "art-shells" }, ["#e2675f", "#7fa9d6", "#e2675f", "#e8e3df", "#e8e3df", "#e8e3df"].map((hull) => h("i", { style: { "--hull": hull } })));

const word = () =>
  h("div", { class: "art-word" }, [..."CRANESHARE"].map((letter, i) => h("b", { class: ["", "present", "correct", "", "correct", "", "", "correct", "correct", "correct"][i] }, letter)));

export const artwork = {
  phasmophobia: ghost,
  fourier: wave,
  "minecraft-trades": trade,
  "buckshot-roulette": shells,
  wordle: word,
};
