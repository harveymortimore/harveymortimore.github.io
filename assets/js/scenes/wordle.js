// A wall of tiles that flips over, one guess at a time.
const GAMES = [
  ["CRANE", "SHARE", "SPARE", "SCARE"], ["AUDIO", "PIANO", "GIANT"], ["SLATE", "PLANT", "CLOAK", "BLACK"],
  ["HOUSE", "MOUTH", "YOUTH"], ["LIGHT", "NIGHT", "MIGHT"], ["TRAIN", "BRAIN", "GRAIN"],
];
const COLOURS = { correct: "#5aa35d", present: "#d9ab3c", absent: "rgba(0, 0, 0, 0.42)" };

function colours(guess, answer) {
  const left = [...answer];
  const out = [...guess].map((c, i) => (left[i] === c ? ((left[i] = null), "correct") : null));
  return out.map((o, i) => {
    if (o) return o;
    const at = left.indexOf(guess[i]);
    if (at < 0) return "absent";
    left[at] = null;
    return "present";
  });
}

export default function letters({ w, h }) {
  const rows = 4;
  const gap = 5;
  const size = Math.min(58, (h * 0.86) / rows - gap);
  const board = 5 * (size + gap) + size * 0.7;
  const boards = Math.max(1, Math.ceil(w / board));
  const top = (h - rows * (size + gap)) / 2;
  const pace = 1.5;

  return (ctx, t) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${size * 0.54}px Geist, sans-serif`;
    for (let b = 0; b < boards; b++) {
      const clock = t + b * 2.7;
      const length = rows * pace + 3;
      const game = GAMES[(b * 2 + Math.floor(clock / length)) % GAMES.length];
      const now = clock % length;
      const answer = game.at(-1);
      const left = w / 2 + (b - boards / 2) * board + size * 0.35;
      const fade = Math.min(1, Math.max(0, (length - now) / 0.5));
      for (let r = 0; r < rows; r++) {
        const marks = game[r] && colours(game[r], answer);
        for (let c = 0; c < 5; c++) {
          const flip = game[r] ? Math.min(1, Math.max(0, (now - r * pace - c * 0.13) / 0.5)) : 0;
          const hop = game[r] === answer ? Math.max(0, Math.sin(Math.min(1, Math.max(0, (now - r * pace - 1.1 - c * 0.09) / 0.4)) * Math.PI)) : 0;
          const tall = size * Math.abs(Math.cos(flip * Math.PI));
          const [x, y] = [left + c * (size + gap), top + r * (size + gap) + (size - tall) / 2 - hop * size * 0.3];
          ctx.globalAlpha = flip > 0.5 ? fade : 1;
          ctx.fillStyle = flip > 0.5 ? COLOURS[marks[c]] : "rgba(0, 0, 0, 0.2)";
          ctx.beginPath();
          ctx.roundRect(x, y, size, tall, 5);
          ctx.fill();
          if (flip > 0.5) {
            ctx.save();
            ctx.translate(x + size / 2, y + tall / 2);
            ctx.scale(1, tall / size);
            ctx.fillStyle = "#fff";
            ctx.fillText(game[r][c], 0, size * 0.03);
            ctx.restore();
          }
          ctx.globalAlpha = 1;
        }
      }
    }
  };
}
