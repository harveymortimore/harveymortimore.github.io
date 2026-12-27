// The one list of projects. The menu, the home page and each project's
// heading are all built from it. To add a project, add an entry here, a colour
// in assets/css/tokens.css, a scene in assets/js/scenes/ and a folder in projects/.
//
// summary  one line, shown under the name
// about    shown under "How it works" on the project page
// built    how it was made, shown on the home page
// tags     the techniques behind it, shown on the home page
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
    built: "Every tick checks all 27 ghosts again, so the suspects, their tallies and the evidence still worth looking for always agree. The start-up projector is a 3D cloud of points, turned and drawn by hand on a canvas.",
    tags: ["Deduction logic", "3D on canvas", "Interface design", "Data tables"],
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
    built: "Each circle is one term of a Fourier series: its radius is the size of the wave and its speed is the frequency. The same idea, run backwards on a font, draws the name at the top of this page.",
    tags: ["Fourier series", "Canvas animation", "Teaching by doing"],
  },
  {
    id: "minecraft-trades",
    name: "Minecraft trading guide",
    icon: "pickaxe",
    summary: "Every villager trade in Java and Bedrock, version by version.",
    about: [
      "Villagers in Minecraft trade according to their profession, which is set by the workstation they stand at. They unlock better trades as they level up from novice to master.",
      "Mojang has no trading API, so a script reads the trades out of the game’s own files, merges the versions that match, and works out what changed between the ones that don’t. It goes back to Java 1.3.1, the first release with trading, and Bedrock 1.0.6.",
    ],
    built: "Mojang has no trading API. A script reads the trades out of the game’s own files instead, merges the versions that match, and works out what changed between the rest.",
    tags: ["Data extraction", "Node.js", "Version history", "Search"],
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
    built: "Every shot, and every shell you’re told about, changes the odds for the others. Each step can be undone, so a slip never costs you the round.",
    tags: ["Probability", "State and undo", "Keyboard control"],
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
    built: "Hints test each possible guess against every word that still fits, and rank them by how few words they would leave. The same solver runs the game and the helper.",
    tags: ["Information theory", "Game logic", "Saved progress", "Animation"],
  },
];

const SOURCE = "https://github.com/harveymortimore/harveymortimore.github.io/tree/main/projects/";
export const sourceUrl = (id) => SOURCE + id;
export const projectUrl = (root, id) => `${root}projects/${id}/index.html`;
