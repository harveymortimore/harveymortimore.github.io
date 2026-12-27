// Draws the name on the home page with rotating circles, then fills it in.
// Every outline is a sum of circles turning at whole-number speeds, found with
// a Fourier transform. Pointing at a letter draws it again.
const CIRCLES = 34; // per outline, largest first
const STEPS = 260;
const SECONDS = 2.5; // to draw one letter
const STAGGER = 0.15;
const COLOURS = ["#6f8fd8", "#2f9aa1", "#6fa14d", "#d0625c", "#c4932e"];
const PAD = 130;

// points is [x0, y0, x1, y1, ...]. Returns circles as { speed, re, im, size }.
function transform(points) {
  const n = points.length / 2;
  const circles = [];
  for (let speed = -n / 2; speed < n / 2; speed++) {
    let [re, im] = [0, 0];
    for (let i = 0; i < n; i++) {
      const angle = (-2 * Math.PI * speed * i) / n;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      re += points[2 * i] * c - points[2 * i + 1] * s;
      im += points[2 * i] * s + points[2 * i + 1] * c;
    }
    circles.push({ speed, re: re / n, im: im / n, size: Math.hypot(re, im) / n });
  }
  const centre = circles.find((c) => c.speed === 0);
  const rest = circles.filter((c) => c !== centre).sort((a, b) => b.size - a.size).slice(0, CIRCLES);
  return { centre, circles: rest };
}

// Where the end of the chain is at time t, from 0 to 1. visit sees each circle on the way.
function tip({ centre, circles }, t, visit) {
  let [x, y] = [centre.re, centre.im];
  for (const { speed, re, im, size } of circles) {
    const angle = 2 * Math.PI * speed * t;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [nx, ny] = [x + re * c - im * s, y + re * s + im * c];
    visit?.(x, y, size, nx, ny);
    [x, y] = [nx, ny];
  }
  return [x, y];
}

const smooth = (x) => x * x * (3 - 2 * x);
const between = (x) => Math.min(1, Math.max(0, x));

export function signature({ top, words }) {
  const letters = words.flatMap((word, line) =>
    word.letters.map((outlines) => {
      const contours = outlines.map((points) => {
        const chain = transform(points);
        return { points, chain, trail: Array.from({ length: STEPS + 1 }, (_, i) => tip(chain, i / STEPS)) };
      });
      const xs = outlines[0].filter((_, i) => i % 2 === 0);
      return { line, contours, left: Math.min(...xs), right: Math.max(...xs), again: -Infinity };
    }),
  );
  const gap = 230;

  return ({ w, h, ink }) => {
    const stacked = w / h < 4;
    const wide = stacked ? Math.max(...words.map((word) => word.width)) : words.reduce((sum, word) => sum + word.width + gap, -gap);
    const scale = w / (wide + PAD * 2);
    const place = (line) => (stacked ? [0, line * 1000] : [words.slice(0, line).reduce((sum, word) => sum + word.width + gap, 0), 0]);

    return (ctx, seconds, pointer) => {
      const colour = ink();
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(PAD, PAD + top);
      letters.forEach((letter, i) => {
        const [x, y] = place(letter.line);
        const [px, py] = [pointer.x / scale - PAD - x, pointer.y / scale - PAD - top - y];
        const first = (seconds - i * STAGGER) / SECONDS;
        if (pointer.over && first > 1.3 && px > letter.left && px < letter.right && py > -top - 60 && py < 240 && seconds - letter.again > SECONDS * 1.4) letter.again = seconds;
        const progress = Math.min(first, (seconds - letter.again) / SECONDS);
        if (progress <= 0) return;

        ctx.save();
        ctx.translate(x, y);
        const filled = between((progress - 0.92) / 0.3);
        if (filled > 0) {
          ctx.globalAlpha = filled;
          ctx.fillStyle = colour;
          ctx.beginPath();
          for (const { points } of letter.contours) {
            for (let p = 0; p < points.length; p += 2) ctx[p ? "lineTo" : "moveTo"](points[p], points[p + 1]);
            ctx.closePath();
          }
          ctx.fill();
        }
        if (filled < 1) {
          const t = smooth(between(progress));
          const tone = COLOURS[i % COLOURS.length];
          for (const { chain, trail } of letter.contours) {
            ctx.strokeStyle = tone;
            ctx.globalAlpha = 1 - filled;
            ctx.lineWidth = 2.6 / scale;
            ctx.lineJoin = "round";
            ctx.beginPath();
            const end = t * STEPS;
            for (let p = 0; p <= end; p++) ctx[p ? "lineTo" : "moveTo"](...trail[p]);
            ctx.lineTo(...tip(chain, t));
            ctx.stroke();
            const faint = (1 - between((progress - 0.9) / 0.1)) * between(progress * 8);
            if (!faint) continue;
            ctx.lineWidth = 1 / scale;
            tip(chain, t, (cx, cy, size, nx, ny) => {
              if (size < 4) return;
              ctx.globalAlpha = 0.4 * faint;
              ctx.beginPath();
              ctx.arc(cx, cy, size, 0, 2 * Math.PI);
              ctx.stroke();
              ctx.globalAlpha = 0.9 * faint;
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(nx, ny);
              ctx.stroke();
            });
          }
        }
        ctx.restore();
      });
      ctx.restore();
    };
  };
}
