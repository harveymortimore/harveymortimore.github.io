import { h, $, plural } from "../../../assets/js/dom.js";
import { drawPursuit } from "./pursuit.js";

const numbers = (text, pattern) => [...text.matchAll(pattern)].map((m) => Number(m[1]));
const WALK = 1.6;
const SPRINT = 2.2;
const TOP_SPEED = 3.2;

export function showHuntData(ghosts) {
  // The highest sanity at which each ghost can hunt, leaving out special abilities.
  const known = ghosts
    .map((g) => ({
      name: g.name,
      threshold: Math.max(...numbers(g.technical.hunt_threshold.replace(/\([^)]*(via)[^)]*\)/g, ""), /(\d+)%/g)),
      ability: /via/.test(g.technical.hunt_threshold),
      speeds: numbers(g.technical.hunt_speed, /([\d.]+) m\/s/g),
    }))
    .filter((g) => g.speeds.length);

  const slider = $("#sanity");
  const cells = known
    .toSorted((a, b) => b.threshold - a.threshold || a.name.localeCompare(b.name))
    .map((g) => ({
      ...g,
      el: h("li", { title: g.ability && "Has an ability that can start a hunt at any sanity" }, g.name, g.ability && h("b", { "aria-label": "can hunt early with an ability" }, "!"), h("small", {}, `${g.threshold}%`)),
    }));
  $("#hunters").replaceChildren(...cells.map((c) => c.el));

  function draw() {
    const sanity = Number(slider.value);
    let n = 0;
    for (const c of cells) {
      const can = sanity <= c.threshold;
      c.el.dataset.on = can;
      if (can) n++;
    }
    slider.style.setProperty("--at", `${sanity}%`);
    $("#sanity-value").textContent = `${sanity}%`;
    $("#threshold").style.setProperty("--danger", n / cells.length);
    $("#hunt-count").textContent = n ? `${plural(n, "ghost")} can hunt at this sanity.` : "No ghost can hunt yet without a special ability.";
  }
  slider.addEventListener("input", draw);
  draw();

  const at = (speed) => `${(speed / TOP_SPEED) * 100}%`;
  $("#speeds").style.setProperty("--walk", at(WALK));
  $("#speeds").style.setProperty("--sprint", at(SPRINT));
  $("#speeds").replaceChildren(
    ...known
      .toSorted((a, b) => Math.max(...b.speeds) - Math.max(...a.speeds) || a.name.localeCompare(b.name))
      .map((g, i) => {
        const low = Math.min(...g.speeds);
        const high = Math.max(...g.speeds);
        return h(
          "li",
          { style: { "--i": i } },
          h("span", {}, g.name),
          h("span", { class: "speed-track" }, h("span", { class: "speed-bar", style: { left: at(low), width: `max(10px, ${at(high - low)})` } })),
          h("span", { class: "speed-value" }, low === high ? `${low}` : `${low} to ${high}`),
        );
      }),
  );

  drawPursuit($("#pursuit"), { walk: WALK, sprint: SPRINT });
}
