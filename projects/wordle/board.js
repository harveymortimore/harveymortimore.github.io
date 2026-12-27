// The letter grid and the keyboard, shared by the game and the helper.
import { h, stillness } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";
import { LENGTH } from "./solver.js";

export const ROWS = 6;
const NAMES = { absent: "not in the word", present: "in the word, wrong place", correct: "right place" };
const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const ORDER = ["absent", "present", "correct"];
const FLIP = 230;
const GAP = 170;

const animate = (el, frames, options) => (stillness.matches ? Promise.resolve() : el.animate(frames, options).finished.catch(() => {}));

// onTile makes the letters clickable. It is called with the row and the column.
export function makeBoard(place, { onTile } = {}) {
  const tiles = Array.from({ length: ROWS }, (_, row) =>
    Array.from({ length: LENGTH }, (_, column) => h(onTile ? "button" : "span", { class: "tile", ...(onTile ? { type: "button", disabled: true, onclick: () => onTile(row, column) } : { role: "img", "aria-label": "Empty" }) })),
  );
  const rows = tiles.map((row) => h("div", { class: "row" }, row));
  place.classList.add("board");
  place.replaceChildren(...rows);

  const name = (tile, letter, colour) => tile.setAttribute("aria-label", letter ? `${letter.toUpperCase()}${colour ? `, ${NAMES[colour]}` : ""}` : "Empty");

  return {
    write(row, column, letter = "", colour = "") {
      const tile = tiles[row][column];
      const fresh = letter && tile.textContent !== letter;
      tile.textContent = letter;
      tile.dataset.colour = colour;
      name(tile, letter, colour);
      if (fresh) animate(tile, [{ scale: 0.86 }, { scale: 1.08 }, { scale: 1 }], { duration: 130 });
    },
    // Marks the row being typed on. Only its letters can be clicked.
    active(row, typed = 0) {
      tiles.forEach((list, r) =>
        list.forEach((tile, c) => {
          tile.dataset.active = r === row;
          if (onTile) tile.disabled = r !== row || c >= typed;
        }),
      );
    },
    colour(row, column, colour) {
      const tile = tiles[row][column];
      tile.dataset.colour = colour;
      name(tile, tile.textContent, colour);
      animate(tile, [{ transform: "rotateX(70deg)" }, { transform: "none" }], { duration: 180, easing: "ease-out" });
    },
    async reveal(row, colours) {
      await Promise.all(
        tiles[row].map(async (tile, i) => {
          await animate(tile, [{ transform: "none" }, { transform: "rotateX(90deg)" }], { duration: FLIP, delay: i * GAP, easing: "ease-in" });
          tile.dataset.colour = colours[i];
          name(tile, tile.textContent, colours[i]);
          await animate(tile, [{ transform: "rotateX(90deg)" }, { transform: "none" }], { duration: FLIP, easing: "ease-out" });
        }),
      );
    },
    shake: (row) => animate(rows[row], [0, -8, 8, -6, 6, -3, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 420 }),
    dance: (row) => tiles[row].forEach((tile, i) => animate(tile, [{ translate: "0 0" }, { translate: "0 -22px" }, { translate: "0 0" }, { translate: "0 -7px" }, { translate: "0 0" }], { duration: 620, delay: i * 90, easing: "ease-in-out" })),
    clear() {
      for (const tile of tiles.flat()) {
        tile.textContent = "";
        tile.dataset.colour = "";
        tile.dataset.active = false;
        name(tile);
      }
    },
  };
}

// press is called with a letter, "enter" or "back".
export function makeKeyboard(place, press, { enter = true } = {}) {
  const key = (value, label, content) => h("button", { type: "button", class: label ? "key key-wide" : "key", "data-letter": label ? undefined : value, "aria-label": label, onclick: () => press(value) }, content ?? value);
  place.append(
    ...KEYS.map((row, i) =>
      h("div", { class: "keys" }, i === 2 && enter && key("enter", "Enter guess", "Enter"), [...row].map((letter) => key(letter)), i === 2 && key("back", "Delete letter", icon("backspace"))),
    ),
  );
  return {
    // Each key takes the best colour its letter has had.
    paint(guesses) {
      const best = {};
      for (const g of guesses) [...g.word].forEach((letter, i) => ORDER.indexOf(g.colours[i]) > ORDER.indexOf(best[letter] ?? "") && (best[letter] = g.colours[i]));
      for (const b of place.querySelectorAll("[data-letter]")) b.dataset.colour = best[b.dataset.letter] ?? "";
    },
  };
}
