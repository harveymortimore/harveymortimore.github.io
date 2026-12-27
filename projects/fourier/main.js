import { $ } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";
import { circles, waveHeight } from "./series.js";

const canvas = $("#drawing");
const pen = canvas.getContext("2d");
const count = $("#count");
const speed = $("#speed");
const toggle = $("#toggle");

let time = 0.9;
let running = !matchMedia("(prefers-reduced-motion: reduce)").matches;
let last = 0;
let size = { width: 0, height: 0 };
let colours = {};

function readColours() {
  const css = getComputedStyle(canvas);
  const value = (name) => {
    canvas.style.color = `var(${name})`;
    const colour = css.color;
    canvas.style.color = "";
    return colour;
  };
  colours = { circle: value("--line-strong"), arm: value("--ink"), wave: value("--accent"), axis: value("--line") };
}

function resize() {
  const box = canvas.getBoundingClientRect();
  const scale = devicePixelRatio || 1;
  size = { width: box.width, height: box.height };
  canvas.width = Math.round(box.width * scale);
  canvas.height = Math.round(box.height * scale);
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  draw();
}

function draw() {
  const { width, height } = size;
  if (!width) return;
  const n = Number(count.value);
  const radius = Math.min(width * 0.15, height * 0.3);
  const origin = { x: radius * 1.35 + 8, y: height / 2 };
  const waveStart = origin.x + radius * 2.5;

  pen.clearRect(0, 0, width, height);
  pen.lineJoin = "round";

  pen.strokeStyle = colours.axis;
  pen.lineWidth = 1;
  pen.beginPath();
  pen.moveTo(waveStart, 0);
  pen.lineTo(waveStart, height);
  pen.moveTo(waveStart, origin.y);
  pen.lineTo(width, origin.y);
  pen.stroke();

  const chain = circles(n, time, radius);
  pen.strokeStyle = colours.circle;
  for (const c of chain) {
    pen.beginPath();
    pen.arc(origin.x + c.x, origin.y + c.y, c.radius, 0, Math.PI * 2);
    pen.stroke();
  }

  pen.strokeStyle = colours.arm;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(origin.x, origin.y);
  for (const c of chain) pen.lineTo(origin.x + c.endX, origin.y + c.endY);
  pen.stroke();

  const tip = chain.at(-1);
  pen.strokeStyle = colours.circle;
  pen.lineWidth = 1;
  pen.setLineDash([4, 5]);
  pen.beginPath();
  pen.moveTo(origin.x + tip.endX, origin.y + tip.endY);
  pen.lineTo(waveStart, origin.y + tip.endY);
  pen.stroke();
  pen.setLineDash([]);

  pen.strokeStyle = colours.wave;
  pen.lineWidth = 3;
  pen.beginPath();
  const cycle = Math.max(170, (width - waveStart) / 2.5);
  for (let x = 0; waveStart + x <= width; x++) {
    pen.lineTo(waveStart + x, origin.y + waveHeight(n, time + (x / cycle) * Math.PI * 2, radius));
  }
  pen.stroke();
}

function tick(now) {
  if (!running) return;
  // Speed 1 is one turn of the largest circle every ten seconds.
  time -= (Math.min(50, now - last) / 1000) * Number(speed.value) * (Math.PI / 5);
  last = now;
  draw();
  requestAnimationFrame(tick);
}

function setRunning(on) {
  running = on;
  toggle.replaceChildren(icon(on ? "pause" : "play", 18), on ? "Pause" : "Play");
  if (on) {
    last = performance.now();
    requestAnimationFrame(tick);
  }
}

function showValues() {
  $("#count-value").textContent = count.value;
  $("#speed-value").textContent = `${speed.value}×`;
  if (!running) draw();
}

toggle.addEventListener("click", () => setRunning(!running));
count.addEventListener("input", showValues);
speed.addEventListener("input", showValues);

const recolour = () => {
  readColours();
  draw();
};
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolour);
new MutationObserver(recolour).observe(document.documentElement, { attributeFilter: ["data-theme"] });

readColours();
new ResizeObserver(resize).observe(canvas);
showValues();
setRunning(running);
