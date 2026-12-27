import { $ } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";

const clock = (ms) => {
  const s = ms / 1000;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((ms % 1000) / 100)}`;
};

// A panel holding .time, .fill, .status, .start and .reset. stages lists what is
// true from each second onwards.
function timer(panel, seconds, stages) {
  const total = seconds * 1000;
  let elapsed = 0;
  let startedAt = null;
  let shownStage = null;
  const start = $(".start", panel);
  const now = () => (startedAt === null ? elapsed : Math.min(total, performance.now() - startedAt));

  function draw() {
    const ms = now();
    $(".time", panel).textContent = clock(ms);
    $(".fill", panel).style.width = `${(ms / total) * 100}%`;
    const stage = ms === 0 ? { text: "Not started" } : stages.findLast((s) => ms >= s.from * 1000);
    if (stage.text !== shownStage) {
      shownStage = stage.text;
      $(".status", panel).textContent = stage.text;
      panel.dataset.level = stage.level ?? "";
    }
    if (ms >= total && startedAt !== null) pause();
    if (startedAt !== null) requestAnimationFrame(draw);
  }
  function label() {
    const running = startedAt !== null;
    const text = running ? "Pause" : elapsed >= total ? "Start again" : elapsed ? "Resume" : "Start";
    start.replaceChildren(icon(running ? "pause" : "play", 18), text);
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
      { from: 0, text: "Safe: no ghost can hunt" },
      { from: 60, text: "A Demon can hunt", level: "warn" },
      { from: 90, text: "Any ghost but a Spirit can hunt", level: "danger" },
      { from: 180, text: "Any ghost can hunt", level: "danger" },
    ]),
    timer($("#cooldown"), 25, [
      { from: 0, text: "Hunt on cooldown" },
      { from: 25, text: "Another hunt can start", level: "danger" },
    ]),
  ];
  $("#start-all").addEventListener("click", () => all.forEach((t) => t.play()));
  $("#reset-all").addEventListener("click", () => all.forEach((t) => t.reset()));
}
