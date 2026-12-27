// The one list of projects. The menu, the home page and each project's
// heading are all built from it. To add a project, add an entry here, a colour
// in assets/css/tokens.css and a folder in projects/.
export const projects = [
  {
    id: "phasmophobia",
    name: "Phasmophobia toolkit",
    icon: "ghost",
    summary: "Mark the evidence you find and see which of the 27 ghosts it could still be.",
    about: [
      "A companion for the co-op ghost-hunting game Phasmophobia. Each ghost leaves a fixed set of evidence, so every piece you confirm or rule out shortens the list. Evidence that no remaining ghost can produce is switched off for you.",
      "Timers for incense and hunt cooldowns sit alongside, with hunt thresholds and ghost speeds for reference.",
    ],
  },
  {
    id: "fourier",
    name: "Fourier visualisation",
    icon: "wave",
    summary: "Watch rotating circles add up to a square wave.",
    about: [
      "A square wave can be built from sine waves whose frequencies are odd multiples of the first. Each circle here is one of those sine waves: its radius is the size of the wave and its speed is the frequency.",
      "The tip of the last circle traces the sum. More circles bring it closer to a true square wave, apart from a small overshoot at each corner that never fully goes away.",
    ],
  },
  {
    id: "minecraft-trades",
    name: "Minecraft trading guide",
    icon: "pickaxe",
    summary: "Every trade each villager offers, with prices, stock and experience.",
    about: [
      "Villagers in Minecraft trade according to their profession, which is set by the workstation they stand at. They unlock better trades as they level up from novice to master.",
      "The guide covers Java Edition 1.14 and later. Search for an item to find every villager that buys or sells it.",
    ],
  },
  {
    id: "buckshot-roulette",
    name: "Buckshot Roulette helper",
    icon: "target",
    summary: "Keep track of the shells left in the shotgun, and the odds on the next one.",
    about: [
      "In Buckshot Roulette the game tells you how many live and blank shells are loaded, but not their order. Enter the counts, then record each shot as it happens.",
      "If the burner phone tells you what a later shell is, mark it. The odds for the remaining shells take it into account.",
    ],
  },
  {
    id: "wordle",
    name: "Wordle helper",
    icon: "grid",
    summary: "Enter your guesses and their colours to see which words still fit.",
    about: [
      "Type the word you guessed, then click each letter until it matches the colour Wordle gave you. The helper removes every word that could not have produced that result.",
      "Suggestions are ranked by how common their letters are among the words that remain, so a good guess tends to rule out more of them.",
    ],
  },
];

export const projectUrl = (root, id) => `${root}projects/${id}/index.html`;
