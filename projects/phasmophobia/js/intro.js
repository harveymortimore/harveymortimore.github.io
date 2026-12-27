// The start-up screen: a D.O.T.S. projector wakes up as the toolkit's files load,
// then the whole screen is torn away. Shown once per visit; it can be replayed.
import { h, $, stillness } from "../../../assets/js/dom.js";
import { play } from "../../../assets/js/scenes/play.js";
import projector from "../../../assets/js/scenes/phasmophobia.js";

const SEEN = "phasmophobia-intro";
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const seen = () => {
  try {
    return sessionStorage.getItem(SEEN) === "yes";
  } catch {
    return false;
  }
};

// steps: [{ label, load }] where load is a promise for that part of the toolkit.
export function intro(steps, { replay = false } = {}) {
  if (!replay && (seen() || stillness.matches)) return;

  const controls = { awake: 0.06, collapse: 0 };
  const canvas = h("canvas", { "aria-hidden": "true" });
  const spot = h("span", {}, "POS [0.0, 0.0]");
  const motion = h("span", { class: "hud-motion" }, "SCANNING_IDLE");
  const status = h("span", {}, "System status: booting");
  const lines = steps.map(({ label }, i) =>
    h("li", { style: { "--i": i } }, h("i"), h("span", {}, label), h("b", {}, "[ .. ]")),
  );
  const enter = h("button", { type: "button", class: "enter", onclick: leave }, "Enter terminal");
  const skip = h("button", { type: "button", class: "skip", onclick: leave }, "Skip");
  const screen = h(
    "div",
    { class: "boot", role: "dialog", "aria-modal": "true", "aria-label": "Phasmophobia toolkit is starting" },
    h("div", { class: "boot-top" }, h("strong", {}, "Phas toolkit"), status),
    h(
      "div",
      { class: "boot-middle" },
      h(
        "div",
        { class: "console" },
        canvas,
        h("div", { class: "hud", "aria-hidden": "true" }, h("span", {}, "MATRIX_STABILITY: 99.2%"), h("span", {}, "FREQ: 5.4GHz"), spot, motion),
      ),
      h("ul", { class: "boot-lines" }, lines),
      h("div", { class: "boot-enter" }, enter, skip),
    ),
    h("div", { class: "boot-bottom", "aria-hidden": "true" }, h("div", { class: "audio" }, [1, 2, 3, 4, 5, 6, 7].map((n) => h("i", { style: { "--i": n } }))), "Live audio flux"),
  );
  const page = $(".layout");
  const cameFrom = document.activeElement;
  page.inert = true;
  document.body.append(screen);
  document.documentElement.classList.add("is-booting");
  skip.focus({ preventScroll: true });
  play(canvas, projector, {
    gap: 7,
    height: 0.82,
    controls,
    onState: ({ state, text, x, y }) => {
      motion.textContent = text;
      motion.dataset.state = state;
      spot.textContent = `POS [${x.toFixed(1)}, ${y.toFixed(1)}]`;
    },
  });
  const onKey = (e) => e.key === "Escape" && leave();
  addEventListener("keydown", onKey);

  let left = false;
  async function leave() {
    if (left) return;
    left = true;
    removeEventListener("keydown", onKey);
    try {
      sessionStorage.setItem(SEEN, "yes");
    } catch {}
    screen.classList.add("is-leaving");
    const began = performance.now();
    const fall = () => {
      controls.collapse = Math.min(1, (performance.now() - began) / 620);
      if (controls.collapse < 1) requestAnimationFrame(fall);
    };
    fall();
    await wait(stillness.matches ? 0 : 640);
    page.inert = false;
    document.documentElement.classList.remove("is-booting");
    document.documentElement.classList.add("is-revealed");
    screen.classList.add("is-gone");
    cameFrom?.focus?.({ preventScroll: true });
    await wait(500);
    screen.remove();
  }

  (async () => {
    await wait(450);
    for (const [i, { load }] of steps.entries()) {
      lines[i].classList.add("is-loading");
      const [result] = await Promise.all([load.then(() => "done", () => "failed"), wait(230)]);
      lines[i].classList.replace("is-loading", `is-${result}`);
      $("b", lines[i]).textContent = result === "done" ? "[ DONE ]" : "[ FAIL ]";
      controls.awake = 0.1 + (0.9 * (i + 1)) / steps.length;
    }
    status.textContent = "System status: ready";
    screen.classList.add("is-ready");
    if (document.activeElement === skip) enter.focus({ preventScroll: true });
  })();
}
