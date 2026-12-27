// Shells drop into a row, then are fired one at a time and thrown clear.
const LIVE = "#e8574e";
const BLANK = "#6aa3dc";
const ROUNDS = [[1, 0, 1, 1, 0, 0], [0, 1, 1, 0, 1], [1, 1, 0, 0, 1, 0, 1], [0, 1, 0, 1]];
const LOAD = 0.16;
const SHOT = 0.85;

const settle = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

export default function shells({ w, h }) {
  const tall = Math.min(120, h * 0.52);
  const wide = tall * 0.38;
  const step = wide * 1.35;
  const lengths = ROUNDS.map((r) => r.length * LOAD + 1.4 + r.length * SHOT + 0.8);
  const total = lengths.reduce((a, b) => a + b);

  function drawShell(ctx, x, y, turn, hull, fade) {
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y);
    ctx.rotate(turn);
    const [l, top] = [-wide / 2, -tall / 2];
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.roundRect(l, top, wide, tall * 0.74, [wide * 0.18, wide * 0.18, 0, 0]);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(l + wide * 0.16, top + tall * 0.05, wide * 0.14, tall * 0.62);
    ctx.fillStyle = "#e0b560";
    ctx.fillRect(l, top + tall * 0.74, wide, tall * 0.2);
    ctx.fillStyle = "#b98a37";
    ctx.fillRect(l - wide * 0.05, top + tall * 0.94, wide * 1.1, tall * 0.06);
    ctx.restore();
  }

  return (ctx, seconds) => {
    let t = seconds % total;
    let round = 0;
    while (t > lengths[round]) t -= lengths[round++];
    const order = ROUNDS[round];
    const firing = t - order.length * LOAD - 1.4;
    const shot = Math.floor(firing / SHOT);
    const since = firing - shot * SHOT;

    if (firing > 0 && shot < order.length && order[shot]) {
      const flash = Math.max(0, 0.3 - since) / 0.3;
      ctx.fillStyle = `rgba(255, 214, 170, ${flash * 0.16})`;
      ctx.fillRect(0, 0, w, h);
    }
    const moved = Math.max(0, Math.min(order.length, shot + settle(since / 0.4)));
    order.forEach((live, i) => {
      const drop = settle((t - i * LOAD) / 0.45);
      if (drop <= 0) return;
      let x = w / 2 + (i - (order.length - 1) / 2) * step;
      let y = h / 2 - (1 - drop) * h;
      let turn = 0;
      let fade = 1;
      const age = firing - i * SHOT;
      const fired = firing > 0 && age > 0;
      if (fired) {
        x += age * w * 0.12 * (i % 2 ? 1 : -1);
        y += -age * h * 1.5 + age * age * h * 2.4;
        turn = age * 7 * (i % 2 ? 1 : -1);
        fade = Math.max(0, 1.2 - age);
      } else if (firing > 0 && i === Math.ceil(moved - 0.01)) {
        y -= Math.sin(t * 9) * 3;
      }
      if (fade > 0) drawShell(ctx, x, y, turn, fired ? (live ? LIVE : BLANK) : firing > -0.9 ? "#d9d2cd" : live ? LIVE : BLANK, fade);
    });
  };
}
