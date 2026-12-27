# harveymortimore.github.io

Harvey Mortimore's portfolio: a set of small web tools that share one design. It is plain HTML, CSS and JavaScript, with no build step.

## Run it locally

The pages load their data with `fetch`, so open them through a local server rather than as files:

```
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## How it is laid out

| Path | What it holds |
| --- | --- |
| `index.html` | Home page |
| `assets/js/projects.js` | The list of projects. The menu, home page and project headings are built from it |
| `assets/js/profile.js` | Name, about text, email, CV and links |
| `assets/css/tokens.css` | Every colour, for the light and dark themes, plus the font and sizes |
| `assets/css/` | Page frame (`shell.css`), shared pieces (`components.css`) and home page styles |
| `assets/js/shell.js` | Builds the menu and project headings |
| `assets/js/scenes/` | One animated picture for each project, run by `play.js` |
| `assets/js/skills.js` | The skills listed on the home page |
| `assets/js/signature.js`, `name.json` | Draws the name on the home page. `tools/name` makes the outlines |
| `projects/<id>/` | One folder for each project, with its own page, script, styles and data |
| `tools/` | Scripts that make data files. Nothing here is needed to run the site |
| `portfolio-works/`, `phasmophobia-cheat-sheet/` | Redirects, so old links keep working |

## Add a project

1. Add an entry to `assets/js/projects.js`.
2. Give it a colour in `assets/css/tokens.css`, next to the others.
3. Copy `projects/fourier/index.html` into `projects/<id>/`, then change the title, description, `data-project` and the content below the heading.
4. Draw its moving picture in `assets/js/scenes/<id>.js`. It is used on the home page and in the heading of the project page.

## Credits

The font is [Geist](https://vercel.com/font) (SIL Open Font License, see `assets/fonts/LICENSE.txt`). Icons are from [Lucide](https://lucide.dev) (ISC licence). The everyday words in Wordle are ranked with [subtlex-word-frequencies](https://github.com/words/subtlex-word-frequencies) (ISC licence). Minecraft names, pictures and trades belong to Mojang.
