// The game: a word of the day, and as many practice words as you like.
import { h, $, plural } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";
import { makeBoard, makeKeyboard, ROWS } from "./board.js";
import { LENGTH, colours, fitting, missedClue, rank } from "./solver.js";

const ANSWERS = 1400; // how far down the common words the answers go
const STRIDE = 619; // shares no factor with ANSWERS, so every word comes up once before any repeats
const FIRST_DAY = Date.UTC(2025, 0, 11);
const DAY = 864e5;
const PRAISE = ["Genius", "Magnificent", "Impressive", "Splendid", "Great", "Phew"];
const SQUARES = { correct: "🟩", present: "🟨", absent: "⬛" };
const KEEP = "wordle";

const now = new Date();
const today = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - FIRST_DAY) / DAY);
const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "long" });

const blank = { played: 0, won: 0, streak: 0, best: 0, last: -1, spread: Array(ROWS).fill(0), hard: false, day: -1, guesses: [] };
function recall() {
  try {
    return { ...blank, ...JSON.parse(localStorage.getItem(KEEP)) };
  } catch {
    return { ...blank };
  }
}
const saved = recall();
const save = () => {
  try {
    localStorage.setItem(KEEP, JSON.stringify(saved));
  } catch {
    // Storage can be switched off. The game still works, it just forgets.
  }
};

export function startGame(words, common, openers) {
  const known = new Set([...words, ...common]);
  let daily = true;
  let answer = "";
  let guesses = [];
  let counts = [];
  let typed = "";
  let busy = false;
  let hinted = false;

  const board = makeBoard($("#play-board"));
  const keyboard = makeKeyboard($("#play-keys"), press);
  const solved = () => guesses.at(-1)?.word === answer;
  const finished = () => solved() || guesses.length === ROWS;

  let quiet;
  function say(text) {
    clearTimeout(quiet);
    const toast = $("#play-toast");
    toast.textContent = text;
    toast.dataset.shown = Boolean(text);
    if (text) quiet = setTimeout(() => (toast.dataset.shown = false), 1900);
  }

  function press(key) {
    if (busy || finished()) return;
    const row = guesses.length;
    if (key === "enter") return enter();
    if (key === "back") {
      if (!typed) return;
      typed = typed.slice(0, -1);
      board.write(row, typed.length);
    } else if (typed.length < LENGTH) {
      board.write(row, typed.length, key);
      typed += key;
    }
  }

  async function enter() {
    const row = guesses.length;
    const problem = typed.length < LENGTH ? "Not enough letters" : !known.has(typed) ? `${typed.toUpperCase()} isn’t in the word list` : saved.hard && missedClue(typed, guesses);
    if (problem) {
      say(problem);
      return board.shake(row);
    }
    busy = true;
    say("");
    const guess = { word: typed, colours: colours(typed, answer) };
    guesses.push(guess);
    typed = "";
    if (daily) {
      Object.assign(saved, { day: today, guesses: guesses.map((g) => g.word) });
      if (finished()) record();
      save();
    }
    await board.reveal(row, guess.colours);
    keyboard.paint(guesses);
    count();
    busy = false;
    if (solved()) {
      board.dance(row);
      say(PRAISE[row]);
    } else if (finished()) say(answer.toUpperCase());
    draw();
  }

  function record() {
    saved.played++;
    if (solved()) {
      saved.won++;
      saved.spread[guesses.length - 1]++;
      saved.streak = saved.last === today - 1 ? saved.streak + 1 : 1;
      saved.best = Math.max(saved.best, saved.streak);
      saved.last = today;
    } else saved.streak = 0;
  }

  // How many everyday words were still possible after each guess.
  function count() {
    let left = common;
    counts = guesses.map((g) => (left = fitting(left, [g])).length);
    return left;
  }

  function draw() {
    const left = count();
    $("#which").replaceChildren(daily ? "Word of the day" : "Practice word", h("small", {}, daily ? date : "Doesn’t count towards your record"));
    $("#switch").replaceChildren(icon(daily ? "play" : finished() ? "reset" : "undo", 18), daily ? "Practice" : finished() ? "New word" : "Word of the day");
    board.active(finished() ? -1 : guesses.length);

    $("#left").textContent = solved() ? "Solved" : left.length.toLocaleString("en-GB");
    $("#left-note").textContent = solved() ? `in ${plural(guesses.length, "guess", "guesses")}` : guesses.length ? `everyday ${left.length === 1 ? "word fits" : "words fit"} your clues` : "everyday words to choose from";
    $("#funnel").replaceChildren(
      ...guesses.map((g, i) => {
        const before = i ? counts[i - 1] : common.length;
        const share = (n) => Math.max(2, (Math.log(n + 1) / Math.log(common.length + 1)) * 100);
        const done = g.word === answer;
        return h("li", {}, h("span", {}, g.word), h("i", { style: { "--from": `${share(before)}%`, "--to": `${done ? 2 : share(counts[i])}%` } }), h("b", {}, done ? "Got it" : `${counts[i].toLocaleString("en-GB")} left`));
      }),
    );

    $("#hint").hidden = finished();
    $("#hint").setAttribute("aria-expanded", hinted);
    $("#hint").textContent = hinted ? "Hide the hints" : "Give me a hint";
    $("#hints").hidden = !hinted || finished();
    if (hinted && !finished()) {
      const best = (guesses.length ? rank(left) : openers).slice(0, 5);
      $("#hints").replaceChildren(
        h("p", {}, "Strongest guesses, and how many words each would leave on average."),
        h("ul", { class: "words" }, best.map(({ word, leaves }) => h("li", {}, h("button", { type: "button", onclick: () => use(word) }, word, h("small", {}, leaves < 1.05 ? "1" : leaves < 10 ? leaves.toFixed(1) : Math.round(leaves)))))),
      );
    }
    drawResult();
    drawRecord();
  }

  function use(word) {
    if (busy || finished()) return;
    document.activeElement?.blur(); // so that Enter submits the word
    while (typed) press("back");
    for (const letter of word) press(letter);
  }

  function drawResult() {
    const panel = $("#result");
    panel.hidden = !finished();
    if (!finished()) return panel.replaceChildren();
    const grid = guesses.map((g) => g.colours.map((c) => SQUARES[c]).join("")).join("\n");
    const text = `${daily ? `Word of the day, ${date}` : "Practice word"}: ${solved() ? guesses.length : "X"}/${ROWS}\n\n${grid}`;
    const share = h("button", { type: "button", class: "button", onclick: () => copy(text, share) }, icon("share", 18), h("span", {}, "Copy result"));
    panel.replaceChildren(
      h("h3", {}, solved() ? `${PRAISE[guesses.length - 1]}!` : "Out of guesses"),
      h("p", {}, "The word was ", h("b", { class: "answer" }, answer), "."),
      h("pre", { class: "squares", "aria-hidden": true }, grid),
      h("div", { class: "game-actions" }, share, h("button", { type: "button", class: "button button-plain", onclick: () => begin(false) }, daily ? "Play a practice word" : "Another word")),
      daily ? h("p", { class: "quiet" }, "A new word arrives at midnight.") : "",
    );
  }

  async function copy(text, button) {
    const label = $("span", button);
    try {
      await navigator.clipboard.writeText(text);
      label.textContent = "Copied";
    } catch {
      label.textContent = "Couldn’t copy here";
    }
    setTimeout(() => (label.textContent = "Copy result"), 1800);
  }

  function drawRecord() {
    const figure = (name, value) => h("div", {}, h("dd", {}, String(value)), h("dt", {}, name));
    const most = Math.max(1, ...saved.spread);
    const streak = saved.last >= today - 1 ? saved.streak : 0;
    $("#record").replaceChildren(figure("Played", saved.played), figure("Won", `${saved.played ? Math.round((saved.won / saved.played) * 100) : 0}%`), figure("Streak", streak), figure("Best", saved.best));
    $("#spread").replaceChildren(...saved.spread.map((n, i) => h("li", { "data-now": daily && solved() && guesses.length === i + 1 }, h("span", {}, String(i + 1)), h("i", { style: { "--share": `${(n / most) * 100}%` } }, String(n)))));
    $("#hard").checked = saved.hard;
    $("#hard").disabled = guesses.length > 0 && !finished();
  }

  function begin(asDaily) {
    daily = asDaily;
    typed = "";
    hinted = false;
    board.clear();
    say("");
    const pick = daily ? (((today * STRIDE) % ANSWERS) + ANSWERS) % ANSWERS : Math.floor(Math.random() * ANSWERS);
    answer = common[pick];
    guesses = daily && saved.day === today ? saved.guesses.map((word) => ({ word, colours: colours(word, answer) })) : [];
    guesses.forEach((g, row) => [...g.word].forEach((letter, i) => board.write(row, i, letter, g.colours[i])));
    keyboard.paint(guesses);
    draw();
  }

  $("#switch").addEventListener("click", (e) => {
    e.currentTarget.blur();
    begin(!daily && !finished());
  });
  $("#hint").addEventListener("click", (e) => {
    e.currentTarget.blur();
    hinted = !hinted;
    draw();
  });
  $("#hard").addEventListener("change", (e) => {
    saved.hard = e.target.checked;
    save();
    e.target.blur();
  });
  begin(true);
  return { press };
}
