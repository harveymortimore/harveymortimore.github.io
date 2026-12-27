// Writes projects/wordle/common.txt: everyday five-letter words, commonest first.
// Today's word is picked from this list, and the helper suggests from it first.
//
//   npm pack subtlex-word-frequencies   (ISC licence), unpack it, then
//   node common.mjs <path to its index.json>
import { readFileSync, writeFileSync } from "node:fs";

const SIZE = 2300;
const project = new URL("../../projects/wordle/", import.meta.url);
const allowed = new Set(readFileSync(new URL("words.txt", project), "utf8").split(/\s+/));
const avoid = new Set(readFileSync(new URL("avoid.txt", import.meta.url), "utf8").split(/\s+/));
const heard = JSON.parse(readFileSync(process.argv[2], "utf8"));
const known = new Set(heard.filter((w) => w.count > 20).map((w) => w.word.toLowerCase()));

// Like the real game, leave out plurals and past tenses of shorter words.
const derived = (w) =>
  (w.endsWith("ies") && known.has(`${w.slice(0, -3)}y`)) ||
  (w.endsWith("s") && !w.endsWith("ss") && known.has(w.slice(0, -1))) ||
  (w.endsWith("es") && known.has(w.slice(0, -2))) ||
  (w.endsWith("ed") && (known.has(w.slice(0, -1)) || known.has(w.slice(0, -2)) || (w[2] === w[1] && known.has(w.slice(0, 2)))));

const words = heard
  .map((w) => w.word)
  .filter((w) => /^[a-z]{5}$/.test(w) && allowed.has(w) && !avoid.has(w) && !derived(w))
  .slice(0, SIZE);
writeFileSync(new URL("common.txt", project), `${words.join("\n")}\n`);
console.log(words.length);
