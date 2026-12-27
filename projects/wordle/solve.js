// The helper: enter the guesses and colours from someone else's Wordle.
import { h, $, plural } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";
import { makeBoard, makeKeyboard, ROWS } from "./board.js";
import { LENGTH, fitting, rank } from "./solver.js";

const SHOWN = 24;
const CYCLE = { absent: "present", present: "correct", correct: "absent" };

export function startHelper(words, common, openers) {
  const known = new Set([...words, ...common]);
  const everyday = new Set(common);
  const rare = words.filter((w) => !everyday.has(w));
  let guesses = [];
  let typed = "";
  let marks = [];

  const board = makeBoard($("#solve-board"), {
    onTile(row, column) {
      marks[column] = CYCLE[marks[column]];
      board.colour(row, column, marks[column]);
    },
  });
  const keyboard = makeKeyboard($("#solve-keys"), press, { enter: false });
  const solved = () => guesses.at(-1)?.colours.every((c) => c === "correct");
  const finished = () => solved() || guesses.length === ROWS;

  let quiet;
  function say(text) {
    clearTimeout(quiet);
    const toast = $("#solve-toast");
    toast.textContent = text;
    toast.dataset.shown = Boolean(text);
    if (text) quiet = setTimeout(() => (toast.dataset.shown = false), 2200);
  }

  function press(key) {
    if (finished()) return;
    if (key === "enter") return enter();
    const row = guesses.length;
    if (key === "back") {
      if (!typed) return;
      typed = typed.slice(0, -1);
      marks.pop();
      board.write(row, typed.length);
    } else if (typed.length < LENGTH) {
      // A letter already known to be right in this place starts green.
      const green = guesses.some((g) => g.word[typed.length] === key && g.colours[typed.length] === "correct");
      marks.push(green ? "correct" : "absent");
      board.write(row, typed.length, key, marks.at(-1));
      typed += key;
    }
    ready();
  }

  function ready() {
    board.active(finished() ? -1 : guesses.length, typed.length);
    $("#enter").disabled = typed.length < LENGTH || finished();
    $("#undo").disabled = guesses.length === 0;
  }

  function enter() {
    if (finished()) return;
    if (typed.length < LENGTH || !known.has(typed)) {
      say(typed.length < LENGTH ? "Enter all five letters first" : `${typed.toUpperCase()} isn’t in the word list`);
      return board.shake(guesses.length);
    }
    guesses.push({ word: typed, colours: marks });
    typed = "";
    marks = [];
    say("");
    draw();
  }

  function use(word) {
    document.activeElement?.blur(); // so that Enter submits the word
    while (typed) press("back");
    for (const letter of word) press(letter);
  }

  function draw() {
    ready();
    keyboard.paint(guesses);
    const likely = guesses.length ? rank(fitting(common, guesses)) : openers;
    const unlikely = guesses.length ? fitting(rare, guesses) : rare;
    const shown = [...likely, ...(likely.length < SHOWN ? unlikely.map((word) => ({ word, rare: true })) : [])].slice(0, SHOWN);
    const total = guesses.length ? likely.length : common.length;
    $("#count").textContent = solved() ? "Solved" : total ? `${plural(total, "everyday word")} ${total === 1 ? "fits" : "fit"}` : unlikely.length ? "Only rare words fit" : "No words fit";
    $("#advice").textContent = solved()
      ? `It took ${plural(guesses.length, "guess", "guesses")}.`
      : !shown.length
        ? "One of the colours must be wrong. Undo the last guess and check it."
        : "Strongest first. The number is how many words that guess would leave on average. Select a word to use it.";
    $("#words").replaceChildren(
      ...(solved() ? [] : shown).map(({ word, leaves, rare: unusual }) =>
        h("li", {}, h("button", { type: "button", "data-rare": Boolean(unusual), onclick: () => use(word) }, word, h("small", {}, unusual ? "rare" : leaves < 1.05 ? "1" : leaves < 10 ? leaves.toFixed(1) : Math.round(leaves)))),
      ),
    );
    const hidden = [
      [Math.max(0, total - SHOWN), "everyday"],
      [unlikely.length - shown.filter((s) => s.rare).length, "rare"],
    ].filter(([n]) => n > 0);
    $("#more").textContent = !solved() && hidden.length ? `And ${hidden.map(([n, kind]) => `${n.toLocaleString("en-GB")} more ${kind}`).join(" and ")} ones.` : "";
  }

  $("#enter").addEventListener("click", enter);
  $("#undo").prepend(icon("undo", 18));
  $("#undo").addEventListener("click", () => {
    while (typed) press("back");
    const last = guesses.pop();
    typed = last.word;
    marks = [...last.colours];
    draw();
  });
  $("#restart").prepend(icon("reset", 18));
  $("#restart").addEventListener("click", () => {
    guesses = [];
    typed = "";
    marks = [];
    board.clear();
    say("");
    draw();
  });
  draw();
  return { press };
}
