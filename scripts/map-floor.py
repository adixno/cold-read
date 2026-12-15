#!/usr/bin/env python3
"""Per-map data for Cold Read, from valorant-api only (no GRID data, so it may live in the repo).

Writes, for every competitive map:
  src/data/maps/{id}.json  callouts moved onto the floor where valorant-api puts them off it, plus a 128 x 128 floor mask
  public/maps/{id}.png     the official minimap
  public/agents/{uuid}.png agent portraits, shrunk to 96 px
and src/data/agents.json   portrait path per playable agent.

Portraits only:  python3 -I -c "import runpy; runpy.run_path('scripts/map-floor.py', run_name='x')['write_agents']()"

Run when valorant-api changes:  pip install pillow && python3 -I scripts/map-floor.py
"""
import base64, io, json, urllib.request
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MAPS_OUT, IMG_OUT, AGENT_OUT = ROOT / 'src/data/maps', ROOT / 'public/maps', ROOT / 'public/agents'
AGENT_PX = 96      # agent portraits: 40 px at most, x2 for high-density screens, plus headroom
UA = {'User-Agent': 'cold-read-map-floor'}
FLOOR_ALPHA = 200   # minimap pixels at or above this alpha are floor
SNAP_RADIUS = 6     # a callout needs floor in its 13 x 13 px neighbourhood (on the 1024 px image)
MASK_N = 128
MAX_SNAP = 24      # px on the 1024 px image; a bigger miss is likely a coordinate error, so it is kept and listed


def get(url: str) -> bytes:
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read()


def snap(alpha, cells, w: int, h: int, px: int, py: int):
    """Nearest pixel whose whole neighbourhood is floor and whose mask cell is floor (so the page's onFloor agrees),
    searching outward ring by ring. None if none within 150 px."""
    def solid(x, y):
        if not (0 <= x < w and 0 <= y < h and cells[int(y * MASK_N / h) * MASK_N + int(x * MASK_N / w)]):
            return False
        return all(0 <= x + dx < w and 0 <= y + dy < h and alpha[x + dx, y + dy] >= FLOOR_ALPHA
                   for dx in (-SNAP_RADIUS, 0, SNAP_RADIUS) for dy in (-SNAP_RADIUS, 0, SNAP_RADIUS))
    if solid(px, py):
        return px, py
    for r in range(1, 150):
        for d in range(-r, r + 1):
            for x, y in ((px + d, py - r), (px + d, py + r), (px - r, py + d), (px + r, py + d)):
                if solid(x, y):
                    return x, y
    return None


def mask(alpha, w: int, h: int) -> list:
    """One flag per cell, row-major; a cell is floor when more than half its pixels are."""
    cells = [0] * (MASK_N * MASK_N)
    bw, bh = w / MASK_N, h / MASK_N
    for j in range(MASK_N):
        for i in range(MASK_N):
            xs, ys = range(int(i * bw), int((i + 1) * bw)), range(int(j * bh), int((j + 1) * bh))
            n = sum(1 for x in xs for y in ys if alpha[x, y] >= FLOOR_ALPHA)
            if n * 2 > len(xs) * len(ys):
                cells[j * MASK_N + i] = 1
    return cells


def pack(cells: list) -> str:
    """Row-major bitset, least significant bit first in each byte, base64."""
    bits = bytearray(len(cells) // 8)
    for k, v in enumerate(cells):
        if v:
            bits[k >> 3] |= 1 << (k & 7)
    return base64.b64encode(bytes(bits)).decode()


def main() -> None:
    MAPS_OUT.mkdir(parents=True, exist_ok=True)
    IMG_OUT.mkdir(parents=True, exist_ok=True)
    maps = json.loads(get('https://valorant-api.com/v1/maps'))['data']
    for m in maps:
        if not m.get('tacticalDescription') or not m.get('callouts') or m.get('xMultiplier') is None:
            continue  # not in the competitive pool (Range, TDM and Skirmish maps)
        mid = m['displayName'].lower().replace(' ', '-')
        png = get(m['displayIcon'])
        (IMG_OUT / f'{mid}.png').write_bytes(png)
        im = Image.open(io.BytesIO(png)).convert('RGBA')
        w, h = im.size
        alpha = im.getchannel('A').load()
        cells = mask(alpha, w, h)
        callouts, moved, off = [], [], []
        for c in m['callouts']:
            x = c['location']['y'] * m['xMultiplier'] + m['xScalarToAdd']
            y = c['location']['x'] * m['yMultiplier'] + m['yScalarToAdd']
            region = c['superRegionName'].replace(' Side', '')
            name = f"{region} {c['regionName']}"
            orig = (round(x * w), round(y * h))
            p = snap(alpha, cells, w, h, *orig)
            if p is None or (p[0] - orig[0]) ** 2 + (p[1] - orig[1]) ** 2 > MAX_SNAP ** 2:
                p = orig
                off.append(name)  # left in place: valorant-api's point is far from any floor
            elif p != orig:
                moved.append(name)
            callouts.append({'name': name, 'region': region, 'x': round(p[0] / w, 4), 'y': round(p[1] / h, 4)})
        out = {'id': mid, 'name': m['displayName'], 'image': f'maps/{mid}.png', 'callouts': callouts,
               'offFloor': off, 'floor': {'n': MASK_N, 'bits': pack(cells)}}
        (MAPS_OUT / f'{mid}.json').write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
        print(f'{mid}: {len(callouts)} callouts' + (f'; moved: {", ".join(moved)}' if moved else '') + (f'; OFF FLOOR, kept: {", ".join(off)}' if off else ''))
    write_agents()


def write_agents() -> None:
    # Portraits are drawn at 40 px at most; the API's 1024 px icons cost a 40-70 ms decode on every repaint (UHD 620).
    AGENT_OUT.mkdir(parents=True, exist_ok=True)
    agents = json.loads(get('https://valorant-api.com/v1/agents?isPlayableCharacter=true'))['data']
    out = {}
    for a in sorted(agents, key=lambda a: a['displayName']):
        img = Image.open(io.BytesIO(get(a['displayIcon']))).convert('RGBA')
        img.thumbnail((AGENT_PX, AGENT_PX), Image.LANCZOS)
        img.save(AGENT_OUT / f"{a['uuid']}.png", optimize=True)
        out[a['displayName']] = {'icon': f"agents/{a['uuid']}.png"}
    (ROOT / 'src/data/agents.json').write_text(json.dumps(out, indent=1), encoding='utf-8')
    print(f'agents: {len(agents)}')


if __name__ == '__main__':
    main()
