import { h, $ } from "../../assets/js/dom.js";
import { icon } from "../../assets/js/icons.js";
import { MAX_SHELLS, newRound, remaining, chanceLive, mark, fire } from "./round.js";

const setup = { live: 2, blank: 2 };
let round = null;
let history = [];
let selected = null; // a later shell being marked from the burner phone

const name = (kind) => (kind === "live" ? "Live" : "Blank");
const ordinal = (n) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;

function stepper(kind) {
  const change = (by) => () => {
    setup[kind] += by;
    draw();
  };
  const total = setup.live + setup.blank;
  return h(
    "div",
    { class: "stepper", role: "group", "aria-label": `${name(kind)} shells` },
    h("span", { class: `shell shell-${kind}`, "aria-hidden": "true" }),
    h("span", { class: "stepper-name" }, name(kind)),
    h("button", { type: "button", class: "icon-button", "data-key": `${kind}-less`, "aria-label": `One fewer ${kind} shell`, disabled: setup[kind] === 0, onclick: change(-1) }, icon("minus")),
    h("output", {}, setup[kind]),
    h("button", { type: "button", class: "icon-button", "data-key": `${kind}-more`, "aria-label": `One more ${kind} shell`, disabled: total === MAX_SHELLS, onclick: change(1) }, icon("plus")),
  );
}

function drawSetup() {
  const total = setup.live + setup.blank;
  $("#steppers").replaceChildren(stepper("live"), stepper("blank"));
  $("#load").disabled = total === 0;
  $("#load").textContent = round ? "Load a new round" : "Load the shotgun";
}

function update(next) {
  history.push(round);
  round = next;
  selected = null;
  draw();
}

function shellButton(kind, i) {
  const fired = i < round.next;
  const isNext = i === round.next;
  const what = kind ? name(kind).toLowerCase() : "not known";
  return h(
    "li",
    { "data-fired": fired, "data-next": isNext },
    h(
      "button",
      {
        type: "button",
        class: "shell-button",
        "data-key": `shell-${i}`,
        disabled: fired || Boolean(kind),
        "aria-pressed": selected === i,
        "aria-label": `${ordinal(i + 1)} shell, ${what}${fired ? ", fired" : ""}`,
        onclick: () => {
          selected = selected === i ? null : i;
          draw();
        },
      },
      h("span", { class: `shell shell-${kind ?? "unknown"}` }, !kind && "?"),
    ),
    h("span", { class: "shell-caption" }, isNext ? "Next" : fired ? "Fired" : i - round.next + 1),
  );
}

function drawRound() {
  const empty = !round;
  $("#empty").hidden = !empty;
  $("#round").hidden = empty;
  if (empty) return;

  const over = round.next === round.shells.length;
  const left = remaining(round);
  $("#shells").replaceChildren(...round.shells.map(shellButton));
  $("#left").textContent = over ? "The shotgun is empty" : `${left.live} live and ${left.blank} blank left`;
  $("#undo").disabled = history.length === 0;

  $("#odds").hidden = over;
  $("#actions").replaceChildren();
  $("#phone").hidden = true;
  if (over) return;

  const chance = chanceLive(round, round.next);
  const percent = Math.round(chance * 100);
  $("#odds-live").textContent = `${percent}% live`;
  $("#odds-blank").textContent = `${100 - percent}% blank`;
  $("#odds-bar").style.width = `${chance * 100}%`;

  const shot = (kind) =>
    h("button", { type: "button", class: `button shot-${kind}`, "data-key": `fire-${kind}`, disabled: kind === "live" ? chance === 0 : chance === 1, onclick: () => update(fire(round, kind)) }, `It was ${kind}`);
  $("#actions").replaceChildren(shot("live"), shot("blank"));

  const canMark = round.shells.some((s, i) => i >= round.next && !s);
  $("#phone").hidden = !canMark;
  $("#phone-hint").hidden = selected !== null;
  $("#phone-choice").hidden = selected === null;
  if (selected !== null) {
    $("#phone-text").textContent = selected === round.next ? "The next shell is" : `The ${ordinal(selected - round.next + 1)} shell from now is`;
    $("#phone-buttons").replaceChildren(
      ...["live", "blank"].map((kind) => h("button", { type: "button", class: "button button-plain", onclick: () => update(mark(round, selected, kind)) }, name(kind))),
    );
  }
}

function draw() {
  const key = document.activeElement?.dataset.key;
  drawSetup();
  drawRound();
  if (key) $(`[data-key="${key}"]`)?.focus({ preventScroll: true });
}

$("#load").addEventListener("click", () => {
  history = [];
  selected = null;
  round = newRound(setup.live, setup.blank);
  // A round with one kind of shell holds no surprises.
  if (!setup.live || !setup.blank) round.shells.fill(setup.live ? "live" : "blank");
  draw();
});
$("#undo").prepend(icon("undo", 18));
$("#undo").addEventListener("click", () => {
  round = history.pop();
  selected = null;
  draw();
});
draw();
