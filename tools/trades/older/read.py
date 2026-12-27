#!/usr/bin/env python3
"""Reads the villager trades out of Java Edition 1.3.1 to 1.21.11, where they are part of the code.

    python3 read.py <work folder>

It downloads each version's server from Mojang, starts just enough of the game to fill its trade tables,
and writes them to <work folder>/raw. convert.mjs turns those into ../java-old. Needs Java 21.
"""
import concurrent.futures
import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK = Path(sys.argv[1]).resolve()
JARS, LIBRARIES, CLASSES, RAW = (WORK / name for name in ("jars", "libraries", "classes", "raw"))
MANIFEST = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"
DECOMPILER = "https://repo1.maven.org/maven2/org/benf/cfr/0.152/cfr-0.152.jar"


def number(version):
    return [int(part) for part in version.split(".")]


def fetch(url, path, sha1=None):
    if path.exists() and (not sha1 or hashlib.sha1(path.read_bytes()).hexdigest() == sha1):
        return path
    # Older versions still link to a host that has been replaced.
    data = urllib.request.urlopen(url.replace("launcher.mojang.com", "piston-data.mojang.com"), timeout=120).read()
    if sha1 and hashlib.sha1(data).hexdigest() != sha1:
        raise OSError(f"{path.name} did not arrive whole")
    path.write_bytes(data)
    return path


def java(*args, **options):
    return subprocess.run(["java", "-Xmx1500m", *map(str, args)], capture_output=True, text=True, timeout=180, **options)


def decompile(jar, name, version):
    out = WORK / "source" / version
    java("-jar", WORK / "cfr.jar", jar, "--jarfilter", f"^{name}$", "--silent", "true", "--outputdir", out)
    return (out / f"{name}.java").read_text()


def classes(jar):
    """Every class in the game's own package, as (name, bytes)."""
    with zipfile.ZipFile(jar) as z:
        return {n[:-6]: z.read(n) for n in z.namelist() if n.endswith(".class") and "/" not in n}


def unpack(jar, version):
    """From 1.18 the download is a bundle: the game and its libraries, each in a jar of its own."""
    with zipfile.ZipFile(jar) as z:
        inner = [n for n in z.namelist() if n.startswith("META-INF/versions/") and n.endswith(".jar")]
        if not inner:
            return [jar]
        paths = []
        for name in inner + [n for n in z.namelist() if n.startswith("META-INF/libraries/") and n.endswith(".jar")]:
            path = LIBRARIES / name.rsplit("/", 1)[1]
            if not path.exists():
                part = path.with_suffix(f".{version}")
                part.write_bytes(z.read(name))
                part.replace(path)
            paths.append(path)
        return paths


# ---------- 1.14 to 1.21.11: ask the game for its tables ----------

SHORT = {
    "net.minecraft.world.item.ItemStack": "ItemStack",
    "net.minecraft.world.effect.MobEffect": "MobEffect",
    "net.minecraft.world.item.trading.ItemCost": "ItemCost",
    "net.minecraft.world.level.levelgen.feature.StructureFeature": "StructureFeature",
    "net.minecraft.server.Bootstrap": "Bootstrap",
    "net.minecraft.SharedConstants": "SharedConstants",
}


def published_names(path):
    """The real names Mojang publishes for each version from 1.14.4, for the few classes needed here."""
    found, current, scrambled = {}, None, None
    for line in path.read_text().splitlines():
        if line.lstrip().startswith("#"):
            continue
        name, to = line.strip().rstrip(":").split(" -> ")
        if not line.startswith(" "):
            trades = re.search(r"\.(VillagerTrades(\$\w+)?)$", name)
            current, scrambled = trades.group(1) if trades else SHORT.get(name), to
            if current:
                found[f"class {current}"], found[f"name {to}"] = to, current
        elif current and "(" not in name:
            found[f"{current}.{to}"] = name.split()[-1]
        elif current and (method := re.search(r"(\w+)\(\)$", name)):
            found[f"{current}#{method.group(1)}"] = to
            if (current, method.group(1)) == ("Bootstrap", "bootStrap"):
                found["bootstrap"] = f"{scrambled}.{to}"
            if (current, method.group(1)) == ("SharedConstants", "tryDetectVersion"):
                found["shared"] = f"{scrambled}.{to}"
    return found


def strings(data):
    """The text in a class file, which stays the same when its names are scrambled."""
    at, left, found = 10, int.from_bytes(data[8:10], "big") - 1, set()
    while left > 0:
        kind = data[at]
        if kind == 1:
            size = int.from_bytes(data[at + 1 : at + 3], "big")
            found.add(data[at + 3 : at + 3 + size])
            at += 3 + size
        else:
            at += {7: 3, 8: 3, 16: 3, 19: 3, 20: 3, 15: 4, 5: 9, 6: 9}.get(kind, 5)
            left -= kind in (5, 6)
        left -= 1
    return {text for text in found if len(text) > 5}


def borrowed_names(jar, later, later_names):
    """1.14 to 1.14.3 have no published names, so match their classes to the ones in 1.14.4."""
    ours, theirs = classes(jar), classes(later)
    trades = next(n for n, b in ours.items() if b"Int2ObjectMap" in b and b"ImmutableMap" in b and all(f"{n}${x}" in ours for x in "abcdefghijk"))
    match = {}
    for short in ("ItemStack", "MobEffect", "StructureFeature", "Bootstrap"):
        want = strings(theirs[later_names[f"class {short}"]])
        match[short] = max(ours, key=lambda n: len(want & (have := strings(ours[n]))) / len(want | have))
    found = {}
    for key, value in later_names.items():
        if key.startswith("class "):
            short = key[6:]
            to = trades + value[len(value.split("$")[0]) :] if short.startswith("VillagerTrades") else match.get(short)
            if to:
                found[key], found[f"name {to}"] = to, short
        elif key == "bootstrap":
            found[key] = f"{match['Bootstrap']}.{value.split('.')[1]}"
        elif not key.startswith("name ") and key != "shared":
            found[key] = value
    return found


def read_levels(version, jar):
    if number(version) >= [1, 14, 4]:
        names = published_names(JARS / f"{version}.txt")
    else:
        names = borrowed_names(jar, JARS / "1.14.4.jar", published_names(JARS / "1.14.4.txt"))
    paths = unpack(jar, version)
    (WORK / f"{version}.names").write_text("\n".join(f"{k}={v}" for k, v in names.items()))
    ran = java("-cp", os.pathsep.join(map(str, [CLASSES, *paths])), "dumper.Dump", WORK / f"{version}.names", WORK / "run" / f"{version}.json", cwd=WORK / "run")
    if ran.returncode:
        raise RuntimeError(ran.stderr[-600:])
    # The Trade Rebalance experiment keeps its enchantments in data files.
    data = json.loads((WORK / "run" / f"{version}.json").read_text())
    if "EXPERIMENTAL_TRADES" in data:
        with zipfile.ZipFile(paths[0]) as z:
            files = [(n, Path(n).stem) for n in z.namelist() if n.endswith(".json")]
            data["providers"] = {short: json.loads(z.read(n)) for n, short in files if "enchantment_provider/trades/" in n}
            data["tags"] = {short: json.loads(z.read(n))["values"] for n, short in files if "tags/enchantment/trades/" in n}
    return data


# ---------- 1.3.1 to 1.13.2: no names at all ----------

ITEM = r"[a-z]{1,3}\.[a-zA-Z]{1,2}(?:\([a-z]{1,3}\.[a-zA-Z]{1,2}\)|\.[a-zA-Z]{1,2})?"


def startup(jar, found):
    """The method that registers every block and item. From 1.8 its class also takes over the console."""
    likely = [n for n, b in found.items() if b"STDERR" in b and b"STDOUT" in b] or [n for n in found if "$" not in n]
    listing = subprocess.run(["javap", "-p", "-cp", str(jar), *likely], capture_output=True, text=True).stdout
    for name, body in re.findall(r"class (\w+) \{\n((?:  .*\n)*)\}", listing):
        lines = [line.strip() for line in body.splitlines()]
        if len(likely) < 9 and (method := re.search(r"public static void (\w+)\(\)", body)):
            return f"{name}.{method.group(1)}"
        if 3 <= len(lines) <= 5 and {"private static boolean a;", "static void a();", "public static void b();"} <= set(lines):
            return f"{name}.b"
    raise RuntimeError("no startup method")


def read_older(version, jar):
    found = classes(jar)
    villager = next(n for n, b in found.items() if b"Riches" in b)
    flat = number(version) < [1, 8]
    source, items = "", []
    if flat:
        source = decompile(jar, villager, version)
        body = source[source.index("switch (this") :]
        patterns = (rf"\.(?:a|b)\(\w+, ({ITEM}), this", rf"put\(({ITEM}), new", rf"new \w+\(({ITEM})[,)]")
        items = [item for pattern in patterns for item in re.findall(pattern, body)]
        items += [item.strip() for line in re.findall(r"\[\]\{([^}]*)\}", body) for item in line.split(",")]
    if number(version) >= [1, 7]:
        start = startup(jar, found)
    else:
        # Blocks have to exist before items do. The amounts are listed for both, items first.
        owners = list(dict.fromkeys(re.findall(r"put\((\w+)\.", source)))
        start = f"load:{owners[1]}"
    ran = java("-cp", f"{CLASSES}{os.pathsep}{jar}", "dumper.Old", villager, WORK / "run" / f"{version}.json", start, *dict.fromkeys(items), cwd=WORK / "run")
    if ran.returncode:
        raise RuntimeError(ran.stderr[-600:])
    data = json.loads((WORK / "run" / f"{version}.json").read_text())
    return {"items": data["items"], "source": source} if flat else data


def main():
    for folder in (JARS, LIBRARIES, CLASSES, RAW, WORK / "run"):
        folder.mkdir(parents=True, exist_ok=True)
    fetch(DECOMPILER, WORK / "cfr.jar")
    subprocess.run(["javac", "-d", CLASSES, *map(str, (HERE / "dumper").glob("*.java"))], check=True)
    listed = [v for v in json.loads(urllib.request.urlopen(MANIFEST).read())["versions"] if v["type"] == "release"][::-1]
    names = [v["id"] for v in listed]
    wanted = listed[names.index("1.3.1") : names.index("26.1")]

    def download(entry):
        version = entry["id"]
        files = json.loads(fetch(entry["url"], JARS / f"{version}.json").read_text())["downloads"]
        if "server_mappings" in files:
            fetch(files["server_mappings"]["url"], JARS / f"{version}.txt", files["server_mappings"]["sha1"])
        fetch(files["server"]["url"], JARS / f"{version}.jar", files["server"]["sha1"])

    def read(entry):
        version = entry["id"]
        if (RAW / f"{version}.json").exists():
            return
        data = (read_levels if number(version) >= [1, 14] else read_older)(version, JARS / f"{version}.jar")
        (RAW / f"{version}.json").write_text(json.dumps(data))
        print(version)

    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(download, wanted))
        list(pool.map(read, wanted))


main()
