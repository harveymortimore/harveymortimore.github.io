// Works out what is still possible. marks maps an evidence id to "found" or "ruled-out".
const marked = (marks, value) => Object.keys(marks).filter((id) => marks[id] === value);

export function possibleGhosts(ghosts, { marks, dismissed }) {
  const found = marked(marks, "found");
  const ruledOut = marked(marks, "ruled-out");
  return ghosts.filter(
    (g) =>
      !dismissed.has(g.name) &&
      found.every((id) => g.evidence.includes(id)) &&
      !ruledOut.some((id) => g.evidence.includes(id)),
  );
}

// Evidence that at least one ghost matching everything found so far can leave.
export function possibleEvidence(ghosts, { marks, dismissed }) {
  const found = Object.fromEntries(marked(marks, "found").map((id) => [id, "found"]));
  return new Set(possibleGhosts(ghosts, { marks: found, dismissed }).flatMap((g) => g.evidence));
}
