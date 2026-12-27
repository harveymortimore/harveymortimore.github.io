// The Fourier series of a square wave: odd harmonics, each 1/n the size of the first.
const harmonic = (i) => i * 2 + 1;
const sizeOf = (i, scale) => (scale * 4) / (harmonic(i) * Math.PI);

// Each circle's centre and radius, and the point on its edge where the next one sits.
export function circles(count, time, scale) {
  let x = 0;
  let y = 0;
  return Array.from({ length: count }, (_, i) => {
    const radius = sizeOf(i, scale);
    const circle = { x, y, radius };
    x += radius * Math.cos(harmonic(i) * time);
    y += radius * Math.sin(harmonic(i) * time);
    return { ...circle, endX: x, endY: y };
  });
}

export function waveHeight(count, time, scale) {
  let sum = 0;
  for (let i = 0; i < count; i++) sum += sizeOf(i, scale) * Math.sin(harmonic(i) * time);
  return sum;
}
