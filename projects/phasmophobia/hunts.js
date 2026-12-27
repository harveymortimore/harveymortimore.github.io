import { h, $, plural } from "../../assets/js/dom.js";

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
      speeds: numbers(g.technical.hunt_speed, /([\d.]+) m\/s/g),
    }))
    .filter((g) => g.speeds.length);

  const slider = $("#sanity");
  const chips = known
    .toSorted((a, b) => b.threshold - a.threshold || a.name.localeCompare(b.name))
    .map((g) => ({ ...g, el: h("li", {}, g.name, h("small", {}, `${g.threshold}%`)) }));
  $("#hunters").replaceChildren(...chips.map((c) => c.el));

  function draw() {
    const sanity = Number(slider.value);
    let n = 0;
    for (const c of chips) {
      const can = sanity <= c.threshold;
      c.el.dataset.on = can;
      if (can) n++;
    }
    $("#sanity-value").textContent = `${sanity}%`;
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
      .map((g) => {
        const low = Math.min(...g.speeds);
        const high = Math.max(...g.speeds);
        return h(
          "li",
          {},
          h("span", {}, g.name),
          h("span", { class: "speed-track" }, h("span", { class: "speed-bar", style: { left: at(low), width: `max(10px, ${at(high - low)})` } })),
          h("span", { class: "speed-value" }, low === high ? `${low}` : `${low} to ${high}`),
        );
      }),
  );
}
