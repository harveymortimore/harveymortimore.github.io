// One loaded shotgun. Shells are fired in order, and any of them can be known early.
export const MAX_SHELLS = 8;

export const newRound = (live, blank) => ({
  live,
  blank,
  next: 0,
  shells: Array.from({ length: live + blank }, () => null), // null, "live" or "blank"
});

// Shells of each kind not yet fired, and how many of those have an unknown position.
export function remaining({ live, blank, next, shells }) {
  const count = (list, kind) => list.filter((s) => s === kind).length;
  const fired = shells.slice(0, next);
  return {
    live: live - count(fired, "live"),
    blank: blank - count(fired, "blank"),
    unknownLive: live - count(shells, "live"),
    unknownBlank: blank - count(shells, "blank"),
  };
}

// The chance that the shell at an index is live, from 0 to 1.
export function chanceLive(round, index) {
  const shell = round.shells[index];
  if (shell) return shell === "live" ? 1 : 0;
  const { unknownLive, unknownBlank } = remaining(round);
  return unknownLive / (unknownLive + unknownBlank);
}

export function mark(round, index, kind) {
  const shells = round.shells.with(index, kind);
  // Once only one kind is left, every unknown shell must be that kind.
  const left = remaining({ ...round, shells });
  if (left.unknownLive === 0 || left.unknownBlank === 0) {
    const rest = left.unknownLive ? "live" : "blank";
    return { ...round, shells: shells.map((s) => s ?? rest) };
  }
  return { ...round, shells };
}

export const fire = (round, kind) => ({ ...mark(round, round.next, kind), next: round.next + 1 });
