// Rotating circles adding up to a square wave. The number of circles rises and falls.
import { circles, waveHeight } from "../../../projects/fourier/series.js";

export default function fourier({ w, h }) {
  const radius = Math.min(h * 0.27, w * 0.13);
  const [x0, y0] = [radius * 2, h / 2];
  const start = x0 + radius * 2.1;

  return (ctx, t) => {
    const n = 1 + Math.round(6 * (0.5 - 0.5 * Math.cos(t * 0.28)));
    const time = t * 1.3;
    const chain = circles(n, time, radius);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 1.25;
    for (const c of chain) {
      ctx.beginPath();
      ctx.arc(x0 + c.x, y0 + c.y, c.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (const c of chain) ctx.lineTo(x0 + c.endX, y0 + c.endY);
    ctx.stroke();

    const tip = chain.at(-1);
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + tip.endX, y0 + tip.endY);
    ctx.lineTo(start, y0 + tip.endY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let x = start; x <= w; x += 1.5) ctx.lineTo(x, y0 + waveHeight(n, time - (x - start) / (radius * 0.75), radius));
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(start, y0 + tip.endY, 5, 0, Math.PI * 2);
    ctx.fill();
  };
}
