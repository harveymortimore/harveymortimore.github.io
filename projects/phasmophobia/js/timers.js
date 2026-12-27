import { $ } from "../../../assets/js/dom.js";
import { icon } from "../../../assets/js/icons.js";

const two = (n) => String(Math.floor(n)).padStart(2, "0");
const clock = (ms) => `${two(ms / 60000)}:${two((ms / 1000) % 60)}.${two((ms % 1000) / 10)}`;

// A panel holding .time, .status, .start and .reset. It sets --progress (0 to 1)
// on the panel for the dial or bar. stages lists what is true from each second on.
function timer(panel, seconds, stages) {
  const total = seconds * 1000;
  let elapsed = 0;
  let startedAt = null;
  let shown = null;
  const start = $(".start", panel);
  const now = () => (startedAt === null ? elapsed : Math.min(total, performance.now() - startedAt));

  function draw() {
    const ms = now();
    $(".time", panel).textContent = clock(ms);
    panel.style.setProperty("--progress", ms / total);
    const stage = ms === 0 ? { text: "Ready", level: "" } : stages.findLast((s) => ms >= s.from * 1000);
    if (stage !== shown && stage.text !== shown?.text) {
      shown = stage;
      $(".status", panel).textContent = stage.text;
      panel.dataset.level = stage.level;
    }
    if (ms >= total && startedAt !== null) pause();
    if (startedAt !== null) requestAnimationFrame(draw);
  }
  function label() {
    const running = startedAt !== null;
    const text = running ? "Pause" : elapsed >= total ? "Start again" : elapsed ? "Resume" : "Start";
    start.replaceChildren(icon(running ? "pause" : "play", 18), text);
    panel.dataset.running = running;
  }
  function play() {
    if (startedAt !== null) return;
    if (elapsed >= total) elapsed = 0;
    startedAt = performance.now() - elapsed;
    label();
    requestAnimationFrame(draw);
  }
  function pause() {
    elapsed = now();
    startedAt = null;
    label();
  }
  function reset() {
    elapsed = 0;
    startedAt = null;
    label();
    draw();
  }

  start.addEventListener("click", () => (startedAt === null ? play() : pause()));
  $(".reset", panel).prepend(icon("reset", 18));
  $(".reset", panel).addEventListener("click", reset);
  reset();
  return { play, reset };
}

export function startTimers() {
  const all = [
    timer($("#incense"), 180, [
      { from: 0, text: "Safe: no ghost can hunt", level: "safe" },
      { from: 60, text: "A Demon can hunt", level: "warn" },
      { from: 90, text: "Any ghost but a Spirit can hunt", level: "danger" },
      { from: 180, text: "Any ghost can hunt", level: "danger" },
    ]),
    timer($("#cooldown"), 25, [
      { from: 0, text: "Hunt on cooldown", level: "safe" },
      { from: 25, text: "Another hunt can start", level: "danger" },
    ]),
  ];
  $("#start-all").addEventListener("click", () => all.forEach((t) => t.play()));
  $("#reset-all").addEventListener("click", () => all.forEach((t) => t.reset()));
}
