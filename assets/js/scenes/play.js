// Runs an animated picture on a canvas. A scene is a function that is given its
// size and returns draw(ctx, seconds, pointer). It pauses off screen, and draws a
// single still frame for anyone who has asked their device for less motion.
import { stillness } from "../dom.js";

const STILL_AT = 6; // seconds into the scene, so the still frame shows something

export function play(canvas, scene, options = {}) {
  const ctx = canvas.getContext("2d");
  const pointer = { x: 0, y: 0, over: false };
  let draw = null;
  let visible = false;
  let frame = 0;
  let began = performance.now();

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw = scene({ w, h, ...options });
    if (stillness.matches) paint(STILL_AT);
  }
  function paint(seconds) {
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    draw(ctx, seconds, pointer);
  }
  function tick(now) {
    frame = 0;
    if (!visible || stillness.matches || !canvas.isConnected) return;
    if (draw) paint((now - began) / 1000);
    frame = requestAnimationFrame(tick);
  }
  const wake = () => (frame ||= requestAnimationFrame(tick));

  canvas.addEventListener("pointermove", (e) => {
    const box = canvas.getBoundingClientRect();
    Object.assign(pointer, { x: e.clientX - box.left, y: e.clientY - box.top, over: true });
  });
  canvas.addEventListener("pointerleave", () => (pointer.over = false));
  stillness.addEventListener("change", () => (stillness.matches ? draw && paint(STILL_AT) : wake()));
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(canvas);

  return { restart: () => (began = performance.now()) };
}

// The scene for a project, or null if it doesn't have one.
export const sceneFor = (id) => import(`./${id}.js`).then((m) => m.default, () => null);
