// Works out what is still possible. marks maps an evidence id to "found" or "ruled-out".
const marked = (marks, value) => Object.keys(marks).filter((id) => marks[id] === value);

// The marked evidence a ghost doesn't fit: found but never left by it, or ruled out but always left by it.
export function clashes(ghost, marks) {
  return [
    ...marked(marks, "found").filter((id) => !ghost.evidence.includes(id)),
    ...marked(marks, "ruled-out").filter((id) => ghost.evidence.includes(id)),
  ];
}

// "possible", "dismissed" (ruled out by hand) or "impossible" (doesn't fit the evidence).
export function standing(ghost, { marks, dismissed }) {
  if (clashes(ghost, marks).length) return "impossible";
  return dismissed.has(ghost.name) ? "dismissed" : "possible";
}

export const possibleGhosts = (ghosts, state) => ghosts.filter((g) => standing(g, state) === "possible");

// Evidence that at least one ghost matching everything found so far can leave.
export function possibleEvidence(ghosts, { marks, dismissed }) {
  const found = Object.fromEntries(marked(marks, "found").map((id) => [id, "found"]));
  return new Set(possibleGhosts(ghosts, { marks: found, dismissed }).flatMap((g) => g.evidence));
}
