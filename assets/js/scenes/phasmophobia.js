// A D.O.T.S. projector: a field of green laser dots with a ghost walking through it.
// You only ever see the ghost by the dots that land on it.
const TAU = Math.PI * 2;
const GREEN = "34, 214, 110";

function toCapsule(px, py, [ax, ay, bx, by, r]) {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy) - r;
}

// The ghost's body as capsules, one unit tall with its feet at 0, mid-stride at `step`.
export function body(step) {
  const parts = [
    [0.03, -0.91, 0.04, -0.89, 0.085],
    [0.01, -0.74, 0, -0.48, 0.1],
    [0, -0.5, 0, -0.44, 0.095],
  ];
  const limb = (x, y, upper, lower, a, b, r) => {
    const [kx, ky] = [x + Math.sin(a) * upper, y + Math.cos(a) * upper];
    parts.push([x, y, kx, ky, r], [kx, ky, kx + Math.sin(b) * lower, ky + Math.cos(b) * lower, r * 0.85]);
  };
  for (const side of [0, Math.PI]) {
    const swing = Math.sin(step + side);
    const bend = Math.max(0, Math.cos(step + side)) * 0.9;
    limb(0, -0.45, 0.23, 0.22, swing * 0.5, swing * 0.5 - bend, 0.05);
    limb(0, -0.75, 0.19, 0.19, -swing * 0.45 + 0.1, -swing * 0.45 + 0.5, 0.036);
  }
  return parts;
}

export const distance = (x, y, parts) => {
  let least = 9;
  for (const part of parts) least = Math.min(least, toCapsule(x, y, part));
  return least;
};

const STATES = {
  wander: { speed: 0.32, stride: 4.2, text: "SPECTRAL_MOTION_DETECTED" },
  dash: { speed: 1.25, stride: 11, text: "HIGH_VELOCITY_MOTION" },
  hidden: { speed: 0.2, stride: 3, text: "SCANNING_IDLE" },
};

// `controls` can be changed while it runs: awake (0 to 1, how many dots are lit)
// and collapse (0 to 1, how far the dots have fallen into the middle).
export default function projector({ w, h, gap = 7, height = 0.86, controls = {}, onState, standing = false }) {
  const dots = [];
  for (let y = gap / 2; y < h; y += gap) {
    for (let x = gap / 2; x < w; x += gap) {
      dots.push({
        x: x + (Math.random() - 0.5) * gap,
        y: y + (Math.random() - 0.5) * gap,
        turn: Math.random() * TAU,
        speed: 0.4 + Math.random() * 0.8,
        orbit: 0.6 + Math.random() * gap * 0.35,
        order: Math.random(),
      });
    }
  }
  const tall = h * height;
  const ghost = { x: standing ? w / 2 : w * 0.35, facing: 1, step: 0, state: "wander", until: 7, seen: 1 };
  let last = 0;

  function move(t, dt) {
    if (standing) {
      ghost.step = 0.35 + Math.sin(t * 0.7) * 0.12;
      return;
    }
    if (t > ghost.until) {
      const roll = Math.random();
      ghost.state = roll > 0.8 ? "dash" : roll > 0.65 ? "hidden" : "wander";
      ghost.until = t + (ghost.state === "wander" ? 7 + Math.random() * 5 : 2.2);
    }
    const { speed, stride, text } = STATES[ghost.state];
    ghost.x += ghost.facing * speed * tall * dt;
    ghost.step += stride * dt;
    if (ghost.x > w - tall * 0.2) ghost.facing = -1;
    if (ghost.x < tall * 0.2) ghost.facing = 1;
    ghost.seen += ((ghost.state === "hidden" ? 0 : 1) - ghost.seen) * Math.min(1, dt * 4);
    onState?.({ state: ghost.state, text, x: (ghost.x / w) * 10, y: (1 - height) * 10 });
  }

  return (ctx, t) => {
    const dt = Math.min(0.05, Math.max(0, t - last));
    last = t;
    move(t, dt);
    const { awake = 1, collapse = 0 } = controls;
    const parts = body(ghost.step);
    const ground = h - (h - tall) * 0.35 + Math.abs(Math.sin(ghost.step)) * tall * 0.012;
    const beam = ((t * 0.16) % 1.3) * w - w * 0.15;
    const pull = collapse * collapse;

    const faint = [];
    for (const dot of dots) {
      if (dot.order > awake) continue;
      const a = dot.turn + t * dot.speed;
      let x = dot.x + Math.cos(a) * dot.orbit;
      let y = dot.y + Math.sin(a) * dot.orbit;
      const near = Math.abs(x - ghost.x) < tall * 0.42 ? distance(((x - ghost.x) / tall) * ghost.facing, (y - ground) / tall, parts) : 9;
      if (pull) {
        const spin = pull * 5;
        const [dx, dy] = [(x - w / 2) * (1 - pull), (y - h / 2) * (1 - pull)];
        x = w / 2 + dx * Math.cos(spin) - dy * Math.sin(spin);
        y = h / 2 + dx * Math.sin(spin) + dy * Math.cos(spin);
      }
      if (near < 0.05 && ghost.seen > 0.05) {
        const inside = near < 0;
        const shake = inside ? 1.6 : 0.6;
        x += (Math.random() - 0.5) * shake;
        y += (Math.random() - 0.5) * shake;
        const size = inside ? 2.6 : 1.8;
        ctx.fillStyle = inside ? `rgba(225, 255, 236, ${0.95 * ghost.seen})` : `rgba(${GREEN}, ${0.85 * ghost.seen})`;
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      } else {
        faint.push(x, y, Math.abs(x - beam) < 26);
      }
    }
    for (const lit of [false, true]) {
      ctx.fillStyle = `rgba(${GREEN}, ${lit ? 0.9 : 0.42})`;
      for (let i = 0; i < faint.length; i += 3) if (faint[i + 2] === lit) ctx.fillRect(faint[i] - 0.75, faint[i + 1] - 0.75, 1.5, 1.5);
    }
    const glow = ctx.createLinearGradient(beam - 30, 0, beam + 30, 0);
    glow.addColorStop(0, `rgba(${GREEN}, 0)`);
    glow.addColorStop(0.5, `rgba(${GREEN}, ${0.16 * awake * (1 - collapse)})`);
    glow.addColorStop(1, `rgba(${GREEN}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(beam - 30, 0, 60, h);
  };
}
