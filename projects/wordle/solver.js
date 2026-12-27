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

// The same colours packed into one number from 0 to 242, for comparing thousands of pairs quickly.
const spare = new Int8Array(26);
function pattern(guess, answer) {
  let code = 0;
  for (let i = 0; i < LENGTH; i++) if (guess[i] !== answer[i]) spare[answer[i]]++;
  for (let i = 0, place = 1; i < LENGTH; i++, place *= 3) {
    if (guess[i] === answer[i]) code += 2 * place;
    else if (spare[guess[i]] > 0) {
      code += place;
      spare[guess[i]]--;
    }
  }
  for (let i = 0; i < LENGTH; i++) spare[answer[i]] = 0;
  return code;
}

const letters = (word) => Uint8Array.from(word, (c) => c.charCodeAt(0) - 97);

// Best first. A guess splits the remaining words into groups, one for each set
// of colours it could get. "leaves" is how many words would remain on average.
export function rank(words) {
  const packed = words.map(letters);
  const sizes = new Uint16Array(243);
  return words
    .map((word, i) => {
      sizes.fill(0);
      for (const answer of packed) sizes[pattern(packed[i], answer)]++;
      let sum = 0;
      for (const size of sizes) sum += size * size;
      return { word, leaves: sum / words.length };
    })
    .sort((a, b) => a.leaves - b.leaves);
}

// In hard mode a guess has to use every clue so far. Says what is missing, if anything.
export function missedClue(word, guesses) {
  const order = ["1st", "2nd", "3rd", "4th", "5th"];
  const last = guesses.at(-1);
  if (!last) return null;
  for (let i = 0; i < LENGTH; i++) if (last.colours[i] === "correct" && word[i] !== last.word[i]) return `The ${order[i]} letter has to be ${last.word[i].toUpperCase()}`;
  const count = (text, letter) => [...text].filter((c) => c === letter).length;
  for (const letter of new Set(last.word)) {
    const needed = [...last.word].filter((c, i) => c === letter && last.colours[i] !== "absent").length;
    if (count(word, letter) < needed) return `Your guess has to use ${letter.toUpperCase()}`;
  }
  return null;
}
