"""Where each Operator holder stood during the round, from the GRID feed. Run by ingest.py; results are cached per series.

The feed lists weapons only when the buy phase ends, so a holder is whoever has the Operator then, followed until they die
or the round ends. Mid-round swaps are not in the data (pickups are logged for the spike only).
"""
import io
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime
from pathlib import Path

WINDOWS = {'t0_20': (0, 20, 10), 't20_40': (20, 40, 30), 't40p': (40, 999, 50)}  # from, to, and the moment we want


def pick(samples):
    """One position per time window: the sample nearest the window's moment. samples: [(t, x, y)]."""
    out = {}
    for w, (lo, hi, mid) in WINDOWS.items():
        inside = [s for s in samples if lo <= s[0] < hi]
        if inside:
            out[w] = list(min(inside, key=lambda s: abs(s[0] - mid))[1:])
    return out


def track(events):
    """events: (time, event) in order -> {game: {round: {player: {window: [x, y]}}}}"""
    out, gid, rnd, live, held = {}, None, None, None, {}

    def close():
        for pid, samples in held.items():
            p = pick(samples)
            if p: out.setdefault(gid, {}).setdefault(rnd, {})[pid] = p
        held.clear()

    alive = set()
    for t, e in events:
        ty = e['type']
        if ty == 'game-started-round':
            close()
            gid, rnd, live = e['actor']['id'], e['target']['id'].split('-')[1], None
            continue
        players = [p for g in (e.get('seriesState') or {}).get('games', []) if g.get('id') == gid for tm in g.get('teams', []) for p in tm.get('players', [])]
        if ty == 'round-ended-freezetime':
            live = t
            alive = {p['id'] for p in players if any(i.get('id') == 'operator' for i in (p.get('inventory') or {}).get('items', []))}
            held.update({p: [] for p in alive})
        elif ty == 'team-won-round':
            close(); live = None; alive = set()
        if live is None or not alive: continue
        for p in players:
            pos = p.get('position')
            if p['id'] in alive and pos and p.get('alive') is not False:
                held[p['id']].append((t - live, pos['x'], pos['y']))
        if ty == 'player-killed-player': alive.discard(e['target']['id'])
    close()
    return out


def read(path):
    import zstandard
    holding = False  # skip parsing rounds with no Operator: most lines
    with zstandard.open(str(path), 'rb') as z, io.BufferedReader(z, 1 << 20) as f:
        for line in f:
            if b'"round-ended-freezetime"' in line: holding = b'"operator"' in line
            elif b'"game-started-round"' not in line and not (holding and b'"position"' in line): continue
            env = json.loads(line)
            t = datetime.fromisoformat(env['occurredAt'].replace('Z', '+00:00')).timestamp()
            for e in env['events']: yield t, e


def scan(job):
    src, dst = job
    tmp = Path(f'{dst}.tmp')
    tmp.write_text(json.dumps(track(read(src))), encoding='utf-8')
    os.replace(tmp, dst)  # a stopped run never leaves half a file behind


if __name__ == '__main__':  # stdin: [[feed file, cache file], ...]
    jobs = json.load(sys.stdin)
    with ProcessPoolExecutor(max(1, min(4, (os.cpu_count() or 2) // 2))) as pool:
        list(pool.map(scan, jobs))
