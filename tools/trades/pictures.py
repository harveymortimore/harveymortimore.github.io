"""Draws every traded item onto one sheet, projects/minecraft-trades/data/items.webp.

A picture in projects/minecraft-trades/items is used where there is one. The
rest come from the game's own textures. Run it after build.mjs:

    python3 pictures.py <folder holding the game's assets/minecraft>
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[1] / "projects" / "minecraft-trades"
ASSETS = Path(sys.argv[1])
CELL, ACROSS = 64, 20

DYES = dict(white="F9FFFE", orange="F9801D", magenta="C74EBD", light_blue="3AB3DA", yellow="FED83D", lime="80C71F", pink="F38BAA", gray="474F52", light_gray="9D9D97",
            cyan="169C9C", purple="8932B8", blue="3C44AA", brown="835432", green="5E7C16", red="B02E26", black="1D1D21")
EFFECTS = dict(night_vision="C2FF66", invisibility="F6F6F6", leaping="FDFF84", fire_resistance="FF9900", swiftness="33EBFF", slowness="8BAFE0", water_breathing="98DAC0", healing="F82423",
               harming="A9656A", poison="87A363", regeneration="CD5CAB", strength="FFC700", weakness="484D48", wither="736156", turtle_master="8E7EE5", slow_falling="F3CFB9")
LEAF = "71A74D"
LIKE = dict(jungle_explorer_map="jungle_pyramid_map", swamp_explorer_map="swamp_hut_map", flower_charge_banner_pattern="flower_banner_pattern", tipped_arrow="arrow_of_healing")


def rgb(code):
    return tuple(int(code[i:i + 2], 16) for i in (0, 2, 4))


def texture(name):
    image = Image.open(ASSETS / "textures" / f"{name.replace('minecraft:', '')}.png").convert("RGBA")
    return image.crop((0, 0, image.width, image.width))  # the first frame of an animated texture


def tint(image, code):
    red, green, blue = rgb(code)
    colour = Image.merge("RGBA", [Image.new("L", image.size, v) for v in (red, green, blue, 255)])
    return ImageChops.multiply(image, colour)


def model(name):
    """A model's textures, following its parents."""
    kind, textures = None, {}
    while name:
        data = json.loads((ASSETS / "models" / f"{name.replace('minecraft:', '')}.json").read_text())
        textures = {**data.get("textures", {}), **textures}
        name = data.get("parent")
        kind = kind or name or "none"
        if name and name.startswith("builtin"):
            break
    def find(key):
        value = textures.get(key)
        if isinstance(value, dict):
            value = value.get("sprite")
        return find(value[1:]) if value and value.startswith("#") else value
    return kind, find, textures


def cube(top, left, right, height=16):
    """An isometric block, drawn large and then scaled down."""
    n = 16 * 12
    out = Image.new("RGBA", (n * 2, n * 2 + n // 8))
    half, drop = n * 0.866, n * 0.5
    x0, y0 = n - half, (n * 2 - (drop * 2 + n * height / 16)) / 2
    def face(image, origin, across, down, shade):
        image = image.resize((n, n), Image.NEAREST)
        ax, ay = across
        dx, dy = down
        det = ax * dy - ay * dx
        ox, oy = origin
        a, b = dy / det * n, -dx / det * n
        d, e = -ay / det * n, ax / det * n
        part = image.transform(out.size, Image.AFFINE, (a, b, -(a * ox + b * oy), d, e, -(d * ox + e * oy)), Image.BILINEAR)
        colour = Image.merge("RGB", part.split()[:3]).point(lambda v: int(v * shade))
        out.paste(colour, (0, 0), part.getchannel("A"))
    tall = n * height / 16
    crop = lambda image: image.crop((0, image.height - image.height * height // 16, image.width, image.height))
    face(crop(left), (x0, y0 + drop), (half, drop), (0, tall), 0.8)
    face(crop(right), (x0 + half, y0 + drop * 2), (half, -drop), (0, tall), 0.62)
    face(top, (x0 + half, y0), (half, drop), (-half, drop), 1)
    return out


def banner(code):
    image = Image.new("RGBA", (16, 16))
    draw = ImageDraw.Draw(image)
    colour = rgb(code)
    shade = tuple(int(v * 0.78) for v in colour)
    draw.rectangle((7, 0, 8, 15), fill=(110, 84, 48))
    draw.rectangle((3, 1, 12, 1), fill=(134, 104, 62))
    draw.rectangle((4, 2, 11, 12), fill=colour)
    draw.line((11, 2, 11, 12), fill=shade)
    draw.line((4, 12, 11, 12), fill=shade)
    return image


def bed(name):
    """The two halves of a bed, side by side from above, on their legs."""
    top = [texture(f"block/{name}_{half}_up") for half in ("head", "foot")]
    front = texture(f"block/{name}_foot_south").crop((0, 0, 16, 16))
    long = Image.new("RGBA", (16, 32))
    long.paste(top[0], (0, 0))
    long.paste(top[1], (0, 16))
    n = 8
    out = Image.new("RGBA", (16 * 3 * n, 16 * 3 * n))
    long = long.resize((16 * n, 32 * n), Image.NEAREST)
    # Across goes down to the right, along goes down to the left.
    h, d = 0.866, 0.5
    ox, oy = 32 * h * n, 5 * n
    det = h * d + h * d
    out = long.transform((int(48 * h * n), int(24 * n + 16 * n)), Image.AFFINE, (d / det, h / det, -(d * ox + h * oy) / det, -d / det, h / det, (d * ox - h * oy) / det), Image.BILINEAR)
    side = Image.new("RGBA", out.size)
    draw = ImageDraw.Draw(side)
    left, bottom, right = (0, oy + 16 * n), (16 * h * n, oy + 24 * n), (48 * h * n, oy + 8 * n)
    wood, cloth = (120, 90, 52, 255), front.convert("RGB").getpixel((8, 8)) + (255,)
    dark = lambda c, by: tuple(int(v * by) for v in c[:3]) + (255,)
    t = 4 * n
    draw.polygon([left, bottom, (bottom[0], bottom[1] + t), (left[0], left[1] + t)], fill=dark(cloth, 0.85))
    draw.polygon([bottom, right, (right[0], right[1] + t), (bottom[0], bottom[1] + t)], fill=dark(cloth, 0.65))
    for x, y in (left, (bottom[0] - 2 * n, bottom[1] - n), (right[0] - 3 * n, right[1] + n)):
        draw.rectangle((x, y + t, x + 3 * n, y + t + 3 * n), fill=dark(wood, 0.8))
    side.alpha_composite(out)
    return side


def draw(item):
    item = LIKE.get(item, item)
    if item.startswith("arrow_of_"):
        effect = item[9:].removeprefix("long_").removeprefix("strong_")
        image = tint(texture("item/tipped_arrow_head"), EFFECTS[effect])
        image.alpha_composite(texture("item/tipped_arrow_base"))
        return image
    if item in ("water_bottle", "potion_of_long_invisibility"):
        image = tint(texture("item/potion_overlay"), "385DC6" if item == "water_bottle" else "F6F6F6")
        image.alpha_composite(texture("item/potion"))
        return image
    colour, _, thing = item.rpartition("_")
    if thing == "banner":
        return banner(DYES[colour])
    if thing == "bed":
        return bed(item)
    if item == "small_dripleaf":
        image = texture("block/small_dripleaf_stem_top")
        image.alpha_composite(texture("block/small_dripleaf_top").crop((0, 0, 8, 8)).resize((10, 6), Image.NEAREST), (3, 0))
        return image
    if item == "shelf_mushroom":
        cap = texture("block/shelf_mushroom_stage0")
        return cube(cap, cap, cap, 5)
    for flat in (f"item/{item}", f"block/{item}_top" if item in ("tall_grass", "large_fern", "rose_bush", "peony", "lilac") else ""):
        if flat and (ASSETS / "textures" / f"{flat}.png").exists():
            image = texture(flat)
            return tint(image, LEAF) if item in ("tall_grass", "large_fern") else image
    kind, find, textures = model(json.loads((ASSETS / "items" / f"{item}.json").read_text())["model"]["model"])
    if "generated" in kind:
        image = texture(find("layer0"))
        return tint(image, LEAF) if item in ("fern", "lily_pad", "vine") else image
    if "carpet" in kind:
        wool = texture(find("wool"))
        return cube(wool, wool, wool, 2)
    end = find("end") or find("top") or find("all") or find("pattern")
    side = find("side") or find("all") or find("pattern")
    return cube(texture(end), texture(side), texture(side)) if end and side else texture(next(iter(textures.values())))


def fit(image):
    """Scales a picture to a cell, keeping pixel art crisp."""
    image = image.convert("RGBA")
    if image.width == image.height and image.width % 16 == 0:
        small = image.resize((16, 16), Image.NEAREST)
        if ImageChops.difference(small.resize(image.size, Image.NEAREST), image).getbbox() is None:
            return small.resize((CELL, CELL), Image.NEAREST)
    image = image.crop(image.getbbox())
    image.thumbnail((CELL, CELL), Image.LANCZOS)
    cell = Image.new("RGBA", (CELL, CELL))
    cell.paste(image, ((CELL - image.width) // 2, (CELL - image.height) // 2))
    return cell


items = json.loads((PROJECT / "data" / "items.json").read_text())
sheet = Image.new("RGBA", (ACROSS * CELL, -(-len(items) // ACROSS) * CELL))
for place, (item, name) in enumerate(items.items()):
    own = PROJECT / "items" / f"{name.lower().replace(' ', '_')}.png"
    sheet.paste(fit(Image.open(own) if own.exists() else draw(item)), (place % ACROSS * CELL, place // ACROSS * CELL))
sheet.save(PROJECT / "data" / "items.webp", quality=85, method=6)
print(len(items), "pictures", sheet.size)
