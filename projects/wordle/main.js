import { h, $, plural } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";
import { LENGTH, fitting, rank } from "./solver.js";

const ROWS = 6;
const SHOWN = 24;
const CYCLE = { absent: "present", present: "correct", correct: "absent" };
const COLOUR_NAMES = { absent: "grey", present: "yellow", correct: "green" };
const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const words = (await fetch("words.txt").then((r) => r.text())).split("\n").map((w) => w.trim()).filter((w) => w.length === LENGTH);
const known = new Set(words);

let guesses = [];
let typed = "";
let marks = Array(LENGTH).fill("absent");
let left = words;

const solved = () => guesses.at(-1)?.colours.every((c) => c === "correct");
const finished = () => solved() || guesses.length === ROWS;
const say = (text) => ($("#message").textContent = text);

function type(letter) {
  if (finished() || typed.length === LENGTH) return;
  // A letter already known to be green in this position starts green.
  const known = guesses.some((g) => g.word[typed.length] === letter && g.colours[typed.length] === "correct");
  marks[typed.length] = known ? "correct" : "absent";
  typed += letter;
  say("");
  drawBoard();
}

function erase() {
  typed = typed.slice(0, -1);
  say("");
  drawBoard();
}

function submit() {
  if (finished()) return;
  if (typed.length < LENGTH) return say("Enter all five letters first.");
  if (!known.has(typed)) return say(`“${typed.toUpperCase()}” isn’t in the word list.`);
  guesses.push({ word: typed, colours: marks });
  clearRow();
  say("");
  update();
}

function clearRow() {
  typed = "";
  marks = Array(LENGTH).fill("absent");
}

function tile(row, column) {
  const guess = guesses[row];
  if (guess) return h("span", { class: "tile", "data-colour": guess.colours[column] }, guess.word[column]);
  const letter = row === guesses.length ? typed[column] : undefined;
  if (!letter) return h("span", { class: "tile", "data-active": row === guesses.length && !finished() });
  return h("button", {
    type: "button",
    class: "tile",
    "data-key": `tile-${column}`,
    "data-colour": marks[column],
    "aria-label": `${letter.toUpperCase()}, ${COLOUR_NAMES[marks[column]]}. Change colour`,
    onclick: () => {
      marks[column] = CYCLE[marks[column]];
      drawBoard();
    },
  }, letter);
}

function drawBoard() {
  const key = document.activeElement?.dataset.key;
  $("#board").replaceChildren(
    ...Array.from({ length: ROWS }, (_, row) => h("div", { class: "row" }, Array.from({ length: LENGTH }, (_, column) => tile(row, column)))),
  );
  $("#hint").hidden = finished();
  $("#submit").disabled = typed.length < LENGTH || finished();
  $("#undo").disabled = guesses.length === 0;
  if (key) $(`[data-key="${key}"]`)?.focus({ preventScroll: true });
}

function update() {
  left = fitting(words, guesses);
  drawBoard();

  const best = {};
  const order = ["absent", "present", "correct"];
  for (const g of guesses) {
    [...g.word].forEach((letter, i) => {
      if (order.indexOf(g.colours[i]) > order.indexOf(best[letter] ?? "")) best[letter] = g.colours[i];
    });
  }
  for (const b of document.querySelectorAll("[data-letter]")) b.dataset.colour = best[b.dataset.letter] ?? "";

  const ranked = rank(left);
  $("#count").textContent = solved() ? "Solved" : left.length ? `${plural(left.length, "word")} still ${left.length === 1 ? "fits" : "fit"}` : "No words fit";
  $("#advice").textContent = solved()
    ? `It took ${plural(guesses.length, "guess", "guesses")}.`
    : !left.length
      ? "One of the colours must be wrong. Undo the last guess and check it."
      : guesses.length
        ? "Strongest guesses first. Select one to use it."
        : "These make good first guesses. Select one to use it.";
  $("#words").replaceChildren(
    ...(solved() ? [] : ranked.slice(0, SHOWN)).map((word) =>
      h("li", {}, h("button", { type: "button", onclick: () => use(word) }, word)),
    ),
  );
  $("#more").textContent = !solved() && ranked.length > SHOWN ? `and ${(ranked.length - SHOWN).toLocaleString("en-GB")} more` : "";
}

function use(word) {
  if (finished()) return;
  clearRow();
  for (const letter of word) type(letter);
}

$("#keyboard").append(
  ...KEYS.map((row, i) =>
    h(
      "div",
      { class: "keys" },
      [...row].map((letter) => h("button", { type: "button", class: "key", "data-letter": letter, onclick: () => type(letter) }, letter)),
      i === 2 && h("button", { type: "button", class: "key key-wide", "aria-label": "Delete letter", onclick: erase }, icon("backspace")),
    ),
  ),
);

addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[a-z]$/i.test(e.key)) type(e.key.toLowerCase());
  else if (e.key === "Backspace") erase();
  // Enter on a focused button should press that button, except on a letter.
  else if (e.key === "Enter" && !e.target.closest("a, button:not(.tile)")) {
    e.preventDefault();
    submit();
  }
});

$("#submit").addEventListener("click", submit);
$("#undo").prepend(icon("undo", 18));
$("#undo").addEventListener("click", () => {
  const last = guesses.pop();
  typed = last.word;
  marks = [...last.colours];
  say("");
  update();
});
$("#restart").prepend(icon("reset", 18));
$("#restart").addEventListener("click", () => {
  guesses = [];
  clearRow();
  say("");
  update();
});
update();
