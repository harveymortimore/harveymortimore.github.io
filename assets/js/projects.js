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
    summary: "Every villager trade in Java and Bedrock, version by version.",
    about: [
      "Villagers in Minecraft trade according to their profession, which is set by the workstation they stand at. They unlock better trades as they level up from novice to master.",
      "Mojang has no trading API, so a script reads the trades out of the game’s own files, merges the versions that match, and works out what changed between the ones that don’t.",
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
    name: "Wordle",
    icon: "grid",
    summary: "A new word every day, and help for when you’re stuck.",
    about: [
      "The game picks one of 1,400 everyday words a day and keeps your streak in this browser. Practice words are unlimited. Every guess shows how many words are still possible.",
      "The helper works on any Wordle. Enter a guess and its colours, and it removes every word that could not have given that result.",
      "Suggestions are ranked by trying each word against every other one that still fits. The best guess is the one that leaves the fewest words behind on average.",
    ],
  },
];

export const projectUrl = (root, id) => `${root}projects/${id}/index.html`;
