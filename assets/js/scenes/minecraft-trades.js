// Trades sliding past on two belts, drawn as the game's own inventory slots.
const TRADES = [
  ["wheat", 20, "emerald", 1], ["emerald", 1, "bread", 6], ["emerald", 13, "compass", 1], ["rotten_flesh", 32, "emerald", 1],
  ["emerald", 5, "ender_pearl", 1], ["diamond", 1, "emerald", 1], ["emerald", 3, "golden_carrot", 3], ["emerald", 1, "arrow", 16],
  ["book", 4, "emerald", 1], ["emerald", 36, "bell", 1], ["pumpkin", 6, "emerald", 1], ["emerald", 1, "bookshelf", 1],
];

// The guide's own sheet of item pictures: 20 across, in the order of items.json.
const DATA = new URL("../../../projects/minecraft-trades/data/", import.meta.url);
const ACROSS = 20;
const CELL = 64;
const sheet = new Image();
sheet.src = new URL("items.webp", DATA);
const [order] = await Promise.all([fetch(new URL("items.json", DATA)).then((r) => r.json()).then(Object.keys), sheet.decode()]);

export default function trades({ w, h }) {
  const rows = h > 200 ? 3 : 2;
  const slot = Math.min(64, (h * 0.8) / rows - 10);
  const card = slot * 2 + 46;
  const space = card + 34;
  const belts = Array.from({ length: rows }, (_, r) => TRADES.map((_, i) => TRADES[(i * 5 + r * 4) % TRADES.length]));

  function drawSlot(ctx, x, y, name, count) {
    const edge = Math.max(2, Math.round(slot / 18));
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(x, y, slot, slot);
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fillRect(x, y, slot, edge);
    ctx.fillRect(x, y, edge, slot);
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.fillRect(x, y + slot - edge, slot, edge);
    ctx.fillRect(x + slot - edge, y, edge, slot);
    const place = order.indexOf(name);
    const size = slot * 0.66;
    const inset = (slot - size) / 2;
    ctx.drawImage(sheet, (place % ACROSS) * CELL, Math.floor(place / ACROSS) * CELL, CELL, CELL, x + inset, y + inset, size, size);
    if (count > 1) {
      ctx.font = `700 ${Math.round(slot * 0.3)}px Geist, sans-serif`;
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.fillText(count, x + slot - edge - 1, y + slot - edge - 1);
      ctx.fillStyle = "#fff";
      ctx.fillText(count, x + slot - edge - 3, y + slot - edge - 3);
    }
  }

  return (ctx, t) => {
    ctx.imageSmoothingEnabled = false;
    belts.forEach((belt, r) => {
      const total = belt.length * space;
      const y = h / 2 + (r - (rows - 1) / 2) * (slot + 18) - slot / 2;
      const travel = (t * (r % 2 ? -20 : 26) + r * 120) % total;
      belt.forEach(([give, giveCount, get, getCount], i) => {
        const x = ((((i * space + travel) % total) + total) % total) - space;
        if (x > w || x < -space) return;
        drawSlot(ctx, x, y, give, giveCount);
        drawSlot(ctx, x + slot + 46, y, get, getCount);
        const [ax, ay] = [x + slot + 10, y + slot / 2];
        ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
        ctx.fillRect(ax, ay - 2, 18, 4);
        ctx.beginPath();
        ctx.moveTo(ax + 16, ay - 9);
        ctx.lineTo(ax + 27, ay);
        ctx.lineTo(ax + 16, ay + 9);
        ctx.fill();
      });
    });
  };
}
