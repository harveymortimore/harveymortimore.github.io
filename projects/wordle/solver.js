export const LENGTH = 5;

// The colours Wordle would show for a guess: "correct", "present" or "absent" per letter.
export function colours(guess, answer) {
  const result = Array(LENGTH).fill("absent");
  const spare = {};
  for (let i = 0; i < LENGTH; i++) {
    if (guess[i] === answer[i]) result[i] = "correct";
    else spare[answer[i]] = (spare[answer[i]] ?? 0) + 1;
  }
  for (let i = 0; i < LENGTH; i++) {
    if (result[i] === "absent" && spare[guess[i]]) {
      result[i] = "present";
      spare[guess[i]]--;
    }
  }
  return result;
}

// Words that would have given exactly these colours for every guess.
export const fitting = (words, guesses) =>
  words.filter((word) => guesses.every((g) => colours(g.word, word).every((c, i) => c === g.colours[i])));

// Best first: words whose different letters appear in the most remaining words.
export function rank(words) {
  const found = {};
  for (const word of words) for (const letter of new Set(word)) found[letter] = (found[letter] ?? 0) + 1;
  const score = (word) => [...new Set(word)].reduce((sum, letter) => sum + found[letter], 0);
  return words
    .map((word) => [word, score(word)])
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word);
}
