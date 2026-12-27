import { $, tabs } from "../../assets/js/dom.js";
import { startGame } from "./play.js";
import { startHelper } from "./solve.js";

const read = (file) => fetch(file).then((r) => r.text()).then((text) => text.split(/\s+/).filter(Boolean));
const [words, common] = await Promise.all([read("words.txt"), read("common.txt")]);

// The best first words, worked out once with rank(common) because it takes a moment.
const OPENERS = Object.entries({
  raise: 61, arise: 63, arose: 65, irate: 69, saner: 69, snare: 71, stare: 72, slate: 73, laser: 75, aisle: 76, later: 77, stale: 77,
  alter: 77, crate: 78, snore: 78, store: 78, alert: 79, trace: 79, atone: 79, scare: 80, least: 80, siren: 80, alone: 80, solar: 81,
}).map(([word, leaves]) => ({ word, leaves }));

const game = startGame(words, common, OPENERS);
const helper = startHelper(words, common, OPENERS);
tabs($('[role="tablist"]'));

addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea")) return;
  const { press } = $("#play").hidden ? helper : game;
  if (/^[a-z]$/i.test(e.key)) press(e.key.toLowerCase());
  else if (e.key === "Backspace") press("back");
  // Enter on a focused button should press that button, except on a letter.
  else if (e.key === "Enter" && !e.target.closest("a, button:not(.tile, .key)")) {
    e.preventDefault();
    press("enter");
  }
});
