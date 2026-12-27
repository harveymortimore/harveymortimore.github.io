# Trade data

These scripts make `projects/minecraft-trades/data`. The site doesn't need them to run. Use them when a new version of Minecraft comes out, or to check where a number came from.

Mojang has no API for villager trades, so each edition is read from its own files.

| Versions | Where the trades come from |
| --- | --- |
| Java 26.1 and later | Data files in the game, as collected in [misode/mcmeta](https://github.com/misode/mcmeta) |
| Java 1.3.1 to 1.21.11 | The game's code. `older/read.py` downloads each server from Mojang and reads its trade tables |
| Bedrock 1.19.40 and later | [Mojang/bedrock-samples](https://github.com/Mojang/bedrock-samples) |
| Earlier Bedrock | Copies of the behaviour pack in [yozakurastudios/mcbvanillabehaviorpack](https://github.com/yozakurastudios/mcbvanillabehaviorpack) and [bedrock-dot-dev/packs](https://github.com/bedrock-dot-dev/packs) |

## Build the data

Clone the four repositories above, then run:

```
node build.mjs --mcmeta <mcmeta> --samples <bedrock-samples> --packs <mcbvanillabehaviorpack> --stable <packs>
python3 pictures.py <folder with the game's assets/minecraft>
```

`build.mjs` writes one file for each version whose trades differ, along with the list of what changed. `pictures.py` draws every item onto one sheet. The `assets` branch of mcmeta has the game's assets. It uses the picture in `pictures/` when there is one, and the game's own textures when there isn't. It needs Pillow.

## Read the older Java versions again

The results are kept in `java-old/`, so this is only needed if the reader changes. It needs Java 21, downloads about 2 GB and takes a few minutes.

```
python3 older/read.py <work folder>
node older/convert.mjs <work folder>/raw
```

## Good to know

- An enchanted item costs its base price plus the level it was enchanted at, from 5 to 19.
- An enchanted book costs 2 emeralds, plus 3 for each level, plus a random amount that grows with the level. Since Java 1.9, treasure enchantments cost double. The game stops at 64.
- Before 1.8, each Java trade had its own chance of coming up. The chance shown is for a villager's first offer, and from 1.4.2 it shifts a little as the villager gains more.
