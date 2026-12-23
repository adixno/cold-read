#!/usr/bin/env python3
"""Cold Read ingest: builds the frontend's JSON contract from the local GRID data clone.

LICENCE: the GRID data must never enter this repository, a cloud-synced folder or any upload.
  * input  : STL_DATA_DIR  (default ~/stl-hackathon-2026-grid-starter)
  * output : STL_OUT_DIR   (default ~/stl-derived), outside the project and outside OneDrive.
The Vite dev/preview server serves STL_OUT_DIR/data at /local/. Nothing here is committed or published.

Scope: VCT Americas 2025 (Kickoff, Stage 1, Stage 2). Home team = Cloud9. Opponents = every other team in scope.
Run:  python scripts/ingest.py            (needs: pip install zstandard)
"""
import bisect, csv, json, math, os, random, re, subprocess, sys, time, collections, hashlib
from datetime import datetime
from pathlib import Path

import zstandard

DATA = Path(os.environ.get('STL_DATA_DIR', Path.home() / 'stl-hackathon-2026-grid-starter'))
OUT = Path(os.environ.get('STL_OUT_DIR', Path.home() / 'stl-derived'))
DATA_OUT = OUT / 'data'
CACHE = OUT / 'cache'
HOME_ID = '79'  # Cloud9 (VCT Americas)
SCOPE_PREFIX = 'VCT Americas'
R = 0.04            # spot radius, normalised map units
MAX_PER_SIDE = 14
MAX_PER_CAT = 4

for p in (DATA_OUT / 'scouting', DATA_OUT / 'matches', CACHE):
    p.mkdir(parents=True, exist_ok=True)

# --------------------------------------------------------------------------- helpers
def rd(path):
    with zstandard.open(str(path), 'rt', encoding='utf-8') as f:
        for line in f:
            yield line

def ts(s):
    return datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()

def r2(x): return round(x, 2)
def r3(x): return round(x, 3)
def r4(x): return round(x, 4)

def titleize(s):
    if s.lower() == 'kay/o': return 'KAY/O'
    return ' '.join(w.capitalize() for w in s.replace('-', ' ').split())

BUCKETS = ['buy', 't0_20', 't20_40', 't40p']
def bucket(t):
    if t < 0: return 'buy'
    if t < 20: return 't0_20'
    if t < 40: return 't20_40'
    return 't40p'

sys.path.insert(0, str(Path(__file__).resolve().parent))  # -I leaves the script's folder off the path
from ingest_rules import CAT, SENTINEL_USED, use_of, pick_cast, position_or_none, load_repo_callouts, spot_cast  # noqa: E402
CAT_NAME = {'sentinel': 'Sentinel', 'recon': 'Recon', 'smoke': 'Smoke', 'mollie': 'Molly', 'flash': 'Flash'}
SITES_PER_MAP = {'haven': 3, 'lotus': 3}

# Official minimaps from valorant-api.com (public; cached in OUT/cache): image, game-to-image transform, callouts.
VAPI = {}
def load_vapi():
    f = CACHE / 'vapi_maps.json'
    if not f.exists():
        import urllib.request
        req = urllib.request.Request('https://valorant-api.com/v1/maps', headers={'User-Agent': 'cold-read-ingest'})
        f.write_bytes(urllib.request.urlopen(req, timeout=30).read())
    for mp in json.loads(f.read_text(encoding='utf-8'))['data']:
        if not mp.get('callouts') or mp.get('xMultiplier') is None: continue
        t = (mp['xMultiplier'], mp['yMultiplier'], mp['xScalarToAdd'], mp['yScalarToAdd'])
        calls = load_repo_callouts(mp['displayName'].lower().replace(' ', '-')) or [
            (c['location']['y'] * t[0] + t[2], c['location']['x'] * t[1] + t[3], c['superRegionName'], f"{c['superRegionName']} {c['regionName']}")
            for c in mp['callouts']]  # repo files first, so spot names and map tape labels always agree
        VAPI[mp['displayName'].lower()] = {'t': t, 'image': mp['displayIcon'], 'callouts': calls,
                                           'sites': sorted({c[2] for c in calls if len(c[2]) == 1})}
try:
    load_vapi()
except Exception as e:  # offline: fall back to the traced shape and the lettered grid
    print(f'valorant-api maps unavailable ({e}); using the reference grid')

def callout(m, x, y):
    """Nearest official callout (normalised coords), or None when the map is not in valorant-api."""
    v = VAPI.get(m)
    return min(v['callouts'], key=lambda c: (c[0] - x) ** 2 + (c[1] - y) ** 2) if v else None

def cell(x, y, m=None):
    c = callout(m, x, y)
    if c: return c[3]
    return f"{'ABCDEFGHIJ'[min(9, int(x * 10))]}{min(10, int(y * 10) + 1)}"

def brand(team_id, name):
    h = int(hashlib.sha1(f'{team_id}'.encode()).hexdigest(), 16)
    colors = ['#c0392b', '#2a6fdb', '#5b7f1a', '#7a3fb5', '#d9772b', '#0f6b66', '#a8324f', '#3d5a80', '#8a6d00', '#2f7d5b']
    shapes = ['shield', 'hex', 'circle', 'diamond', 'square']
    words = [w for w in ''.join(ch if ch.isalnum() or ch == ' ' else ' ' for ch in name).split() if not w.isdigit()]
    tag = (''.join(w[0] for w in words[:3]) if len(words) > 1 else (words[0][:3] if words else '??')).upper()
    return {'tag': tag, 'color': colors[h % len(colors)], 'shape': shapes[(h >> 8) % len(shapes)]}

# --------------------------------------------------------------------------- meta
t0 = time.time()
def csv_rows(p):
    with open(p, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))

series_all = csv_rows(DATA / 'val/series.csv')
series = [s for s in series_all if s['event'].startswith(SCOPE_PREFIX) and s['ability_supplement']]
sid_set = {s['series_id'] for s in series}
sinfo = {s['series_id']: s for s in series}

games_meta = {}
for g in csv_rows(DATA / 'meta/games.csv'):
    if g['title'] != 'val' or g['series_id'] not in sid_set or g['session_valid'] != 'True':
        continue
    games_meta[g['game_id']] = g
roster = collections.defaultdict(dict)  # game_id -> player_id -> info
for r in csv_rows(DATA / 'meta/rosters.csv'):
    if r['title'] != 'val' or r['game_id'] not in games_meta:
        continue
    roster[r['game_id']][r['player_id']] = {
        'name': r['player_name'], 'team': r['team_id'], 'agent': titleize(r['character_name']) if r['character_name'] else '?',
    }
NAME_FIX = {'KR\ufffd Esports': 'KR\u00dc Esports', 'Leviat\ufffdn Esports': 'Leviat\u00e1n Esports'}
team_names = {}
for g in games_meta.values():
    team_names[g['team1_id']] = NAME_FIX.get(g['team1_name'], g['team1_name'])
    team_names[g['team2_id']] = NAME_FIX.get(g['team2_name'], g['team2_name'])
# GRID numbers repeated team names ("MIBR (1)"); drop the number when no other team in scope has that name
_bases = collections.Counter(re.sub(r' \(\d+\)$', '', n) for n in team_names.values())
team_names = {t: (b if _bases[b] == 1 else n) for t, n in team_names.items() for b in [re.sub(r' \(\d+\)$', '', n)]}
print(f'scope: {len(series)} series, {len(games_meta)} games, {len(team_names)} teams  ({time.time()-t0:.1f}s)')

# --------------------------------------------------------------------------- stage A: rounds from the feed
KEYS = ('game-started-round', 'round-ended-freezetime', 'team-won-round', 'game-ended-round',
        'player-completed-plantBomb', 'player-completed-defuseBomb', 'player-completed-explodeBomb')

def scan_rounds(sid):
    cp = CACHE / f'rounds_{sid}.json'
    if cp.exists():
        return json.loads(cp.read_text(encoding='utf-8'))
    games = {}   # gid -> {map, bounds, rounds{n:{...}}}
    cur = {}     # gid -> current round number
    cur_gid = None
    for line in rd(DATA / f'val/events_{sid}_grid.jsonl.zst'):
        if not any(k in line for k in KEYS):
            continue
        env = json.loads(line)
        t_env = ts(env['occurredAt'])
        for e in env['events']:
            ty = e['type']
            if ty == 'game-started-round':
                gid = e['actor']['id']; cur_gid = gid
                st = e['actor']['state']
                n = int(e['target']['id'].split('-')[1])
                g = games.setdefault(gid, {'map': st['map']['name'], 'bounds': st['map']['bounds'], 'rounds': {}})
                cur[gid] = n
                g['rounds'][str(n)] = {'n': n, 'start': t_env, 'live': None, 'end': None, 'sides': {t['id']: t['side'] for t in st.get('teams', []) if t.get('side')},
                                       'winner': None, 'winType': None, 'op': {}, 'plant': None, 'outcome': None}
            elif ty == 'round-ended-freezetime' and cur_gid:
                g = games.get(cur_gid)
                if not g: continue
                n = cur.get(cur_gid)
                rr = g['rounds'].get(str(n))
                if not rr: continue
                rr['live'] = t_env
                for gg in (e.get('seriesState') or {}).get('games', []):
                    if gg.get('id') != cur_gid: continue
                    for tm in gg.get('teams', []):
                        for pl in tm.get('players', []):
                            items = (pl.get('inventory') or {}).get('items', [])
                            if any(str(i.get('id', '')).lower() == 'operator' for i in items):
                                rr['op'].setdefault(tm['id'], []).append(pl['id'])
            elif ty == 'team-won-round' and cur_gid:
                g = games.get(cur_gid); n = int(e['target']['id'].split('-')[1])
                rr = g and g['rounds'].get(str(n))
                if rr:
                    rr['winner'] = e['actor']['id']
                    rd_ = (e['actor'].get('state') or {}).get('round') or (e['actor'].get('stateDelta') or {}).get('round') or {}
                    rr['winType'] = rd_.get('winType')
            elif ty == 'game-ended-round' and cur_gid:
                g = games.get(cur_gid); n = int(e['target']['id'].split('-')[1])
                rr = g and g['rounds'].get(str(n))
                if rr: rr['end'] = t_env
            elif ty == 'player-completed-plantBomb' and cur_gid:
                g = games.get(cur_gid); rr = g and g['rounds'].get(str(cur.get(cur_gid)))
                if rr:
                    st = e['actor'].get('state') or {}
                    pos = (st.get('game') or {}).get('position')
                    rr['plant'] = {'by': e['actor']['id'], 't': t_env, 'x': pos and pos['x'], 'y': pos and pos['y']}
            elif ty in ('player-completed-defuseBomb', 'player-completed-explodeBomb') and cur_gid:
                g = games.get(cur_gid); rr = g and g['rounds'].get(str(cur.get(cur_gid)))
                if rr: rr['outcome'] = 'defused' if 'defuse' in ty else 'detonated'
    cp.write_text(json.dumps(games), encoding='utf-8')
    return games

rounds_by_game = {}   # gid -> {map, bounds, rounds}
for i, s in enumerate(series):
    sid = s['series_id']
    for gid, g in scan_rounds(sid).items():
        if gid in games_meta:
            rounds_by_game[gid] = g
    if (i + 1) % 20 == 0:
        print(f'  stage A {i+1}/{len(series)}  ({time.time()-t0:.0f}s)')
print(f'stage A done: {len(rounds_by_game)} games with rounds ({time.time()-t0:.0f}s)')

# where each Operator holder stood (scripts/operator_tracks.py, several series at once)
op_file = {s['series_id']: CACHE / f"op_{s['series_id']}.json" for s in series}
todo = [[str(DATA / f'val/events_{sid}_grid.jsonl.zst'), str(f)] for sid, f in op_file.items() if not f.exists()]
if todo: subprocess.run([sys.executable, '-I', str(Path(__file__).resolve().parent / 'operator_tracks.py')], input=json.dumps(todo), text=True, check=True)
op_tracks = {}  # gid -> round -> player id -> window -> [x, y]
for f in op_file.values(): op_tracks.update(json.loads(f.read_text(encoding='utf-8')))
print(f'operator tracks: {len(todo)} series read ({time.time()-t0:.0f}s)')

# map frame: common square bounds per map (aspect preserved), median over games
map_frame = {}
tmp = collections.defaultdict(list)
for g in rounds_by_game.values():
    b = g['bounds']; tmp[g['map']].append((b['min']['x'], b['min']['y'], b['max']['x'], b['max']['y']))
for m, v in tmp.items():
    v.sort()
    x0, y0, x1, y1 = v[len(v) // 2]
    side = max(x1 - x0, y1 - y0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    map_frame[m] = (cx - side / 2, cy - side / 2, side)

def norm(m, x, y):
    if m in VAPI:  # the official minimap's own frame, so markers line up with the image
        xm, ym, xa, ya = VAPI[m]['t']
        return min(1, max(0, y * xm + xa)), min(1, max(0, x * ym + ya))
    x0, y0, side = map_frame[m]
    # VALORANT radar convention: horizontal follows world y, vertical follows world x (inverted)
    u = (y - y0) / side
    v = 1 - (x - x0) / side
    return min(1, max(0, u)), min(1, max(0, v))

# --------------------------------------------------------------------------- stage B: casts
def sup_pos(c):
    ip = c.get('interpolated')
    if c['quality'] in ('ok', 'missing_after', 'missing_before') and ip and ip.get('position'):
        return ip['position']
    fr = [f for f in (c.get('frame_before'), c.get('frame_after')) if f]
    if not fr: return None
    return min(fr, key=lambda f: abs(f['offset_ms']))['position']

TERRAIN_N = 80
terrain = collections.defaultdict(lambda: [0] * (TERRAIN_N * TERRAIN_N))  # map -> density of every cast position (any ability)
casts_by_game = collections.defaultdict(list)   # gid -> list of cast dicts (normalised, with round info)
all_casts_raw = 0
for i, s in enumerate(series):
    sid = s['series_id']
    per_game_index = {}
    for line in rd(DATA / s['ability_supplement']):
        c = json.loads(line)
        gid = c['game_id']
        g = rounds_by_game.get(gid)
        cat = CAT.get(c['ability'])
        if g:
            tp = sup_pos(c)
            if tp:
                tx, ty = norm(g['map'], tp['x'], tp['y'])
                terrain[g['map']][min(TERRAIN_N - 1, int(ty * TERRAIN_N)) * TERRAIN_N + min(TERRAIN_N - 1, int(tx * TERRAIN_N))] += 1
        if not g or not cat: continue
        if gid not in per_game_index:
            rs = sorted((r for r in g['rounds'].values() if r['start'] and r['end']), key=lambda r: r['start'])
            per_game_index[gid] = (rs, [r['start'] for r in rs])
        rs, starts = per_game_index[gid]
        t_c = ts(c['occurred_at'])
        k = bisect.bisect_right(starts, t_c) - 1
        if k < 0 or t_c > rs[k]['end'] + 0.5: continue
        rr = rs[k]
        pos = sup_pos(c)
        pl = roster[gid].get(c['player_id'])
        if not pos or not pl: continue
        side = rr['sides'].get(pl['team'])
        if not side: continue
        x, y = norm(g['map'], pos['x'], pos['y'])
        live = rr['live'] or rr['start']
        t = t_c - live
        casts_by_game[gid].append({
            'gid': gid, 'r': rr['n'], 'player': pl['name'], 'pid': c['player_id'], 'team': pl['team'], 'agent': pl['agent'],
            'ability': titleize(c['ability']), 'aid': c['ability'], 'cat': cat, 'side': 'attack' if side == 'attacker' else 'defence',
            'x': x, 'y': y, 't': t, 'time': bucket(t), 'ts': t_c,
        })
        all_casts_raw += 1
def terrain_out():
    out = {}
    for m, d in terrain.items():
        mx = max(d) or 1
        out[m] = {'n': TERRAIN_N, 'd': [min(255, int(255 * (v / mx) ** 0.5)) for v in d]}
    (DATA_OUT / 'terrain.json').write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
terrain_out()
print(f'stage B done: {all_casts_raw} categorised casts in rounds ({time.time()-t0:.0f}s)')

# --------------------------------------------------------------------------- per game bookkeeping
gstart = {gid: g['started_at'] for gid, g in games_meta.items()}
def game_teams(gid):
    g = games_meta[gid]
    return (g['team1_id'], g['team1_name'], int(g['team1_score'] or 0)), (g['team2_id'], g['team2_name'], int(g['team2_score'] or 0))

games_of_team = collections.defaultdict(list)    # (team, map) -> [gid sorted by start]
for gid, g in games_meta.items():
    if gid not in rounds_by_game: continue
    m = rounds_by_game[gid]['map']
    for tid in (g['team1_id'], g['team2_id']):
        games_of_team[(tid, m)].append(gid)
for v in games_of_team.values():
    v.sort(key=lambda gid: gstart[gid])

def team_rounds(gid, team):
    """list of (round dict, side) for a team in a game"""
    out = []
    for rr in rounds_by_game[gid]['rounds'].values():
        s = rr['sides'].get(team)
        if s and rr['end']:
            out.append((rr, 'attack' if s == 'attacker' else 'defence'))
    return out

# league indexes per (map): all casts bucketed by (cat, side) -> grid
class Grid:
    def __init__(self): self.b = collections.defaultdict(list)
    def add(self, c): self.b[(int(c['x'] / R), int(c['y'] / R))].append(c)
    def near(self, x, y):
        cx, cy = int(x / R), int(y / R)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for c in self.b.get((cx + dx, cy + dy), ()):
                    if (c['x'] - x) ** 2 + (c['y'] - y) ** 2 <= R * R:
                        yield c

league_grid = collections.defaultdict(Grid)      # (map, cat, side) -> Grid  (all teams; exclude own via filter)
league_team_rounds = collections.Counter()        # (map, side, team) -> rounds
for gid, g in rounds_by_game.items():
    if gid not in games_meta: continue
    m = g['map']
    for cc in casts_by_game.get(gid, ()):
        league_grid[(m, cc['cat'], cc['side'])].add(cc)
    gm = games_meta[gid]
    for tid in (gm['team1_id'], gm['team2_id']):
        for rr, side in team_rounds(gid, tid):
            league_team_rounds[(m, side, tid)] += 1

# for backtests: each game's rounds per (side, team), and each map's games by start, so the league can be cut at a date
side_rounds_by_game = {}
league_games_by_map = collections.defaultdict(list)
for gid, g in rounds_by_game.items():
    if gid not in games_meta: continue
    gm = games_meta[gid]
    c = collections.Counter()
    for tid in (gm['team1_id'], gm['team2_id']):
        for rr, side in team_rounds(gid, tid): c[(side, tid)] += 1
    side_rounds_by_game[gid] = c
    league_games_by_map[g['map']].append((gstart[gid], gid))

def label_rule(n_games):
    if n_games >= 5: return 8
    if n_games >= 3: return 12
    return None

RULE_GAP, RULE_RATIO = 10, 1.4

def build_spots(team, m, gids, game_no, before=None):
    """Cluster a team's casts (from gids) into spots, with league rows from every other team. game_no: gid -> g number.
    before: for backtests, the league side uses only games that started before it too (no future data anywhere)."""
    spots = []
    n_games = len(gids)
    min_rounds = label_rule(n_games)
    total = {'attack': 0, 'defence': 0}
    for gid in gids:
        for _, side in team_rounds(gid, team): total[side] += 1
    if before is None:
        league_rounds = {s: sum(v for (mm, ss, tt), v in league_team_rounds.items() if mm == m and ss == s and tt != team) for s in ('attack', 'defence')}
    else:
        league_rounds = {s: sum(v for s0, g0 in league_games_by_map[m] if s0 < before for (sd, t), v in side_rounds_by_game[g0].items() if sd == s and t != team) for s in ('attack', 'defence')}
    own = collections.defaultdict(list)
    for gid in gids:
        for cc in casts_by_game.get(gid, ()):
            if cc['team'] == team: own[(cc['cat'], cc['side'])].append(cc)
    for (cat, side), pts in own.items():
        remaining = pts[:]
        made = 0
        while remaining and made < MAX_PER_CAT:
            grid = Grid()
            for p in remaining: grid.add(p)
            best, bestn = None, 0
            for p in remaining:
                n = len({(c['gid'], c['r']) for c in grid.near(p['x'], p['y'])})
                if n > bestn: best, bestn = p, n
            if bestn < 2: break
            members = list(grid.near(best['x'], best['y']))
            cx = sum(c['x'] for c in members) / len(members); cy = sum(c['y'] for c in members) / len(members)
            members = [c for c in remaining if (c['x'] - cx) ** 2 + (c['y'] - cy) ** 2 <= R * R]
            remaining = [c for c in remaining if c not in members]
            first = {}
            for c in sorted(members, key=lambda c: c['ts']):
                first.setdefault((c['gid'], c['r']), c)
            casts = [spot_cast(c, game_no) for c in first.values()]
            casts.sort(key=lambda c: (c['g'], c['r']))
            made += 1
            # league rows from other teams within the radius
            rows = collections.defaultdict(set)
            for lc in league_grid[(m, cat, side)].near(cx, cy):
                if lc['team'] == team: continue
                if before is not None and gstart[lc['gid']] >= before: continue
                rows[(lc['agent'], lc['ability'], lc['time'])].add((lc['gid'], lc['r'], lc['team']))
            # true league share = distinct league team-rounds with a cast in this spot; rows split it by agent/ability/time
            uniq = set().union(*rows.values()) if rows else set()
            league_share = r4(len(uniq) / max(1, league_rounds[side]))
            tot_cnt = sum(len(v) for v in rows.values()) or 1
            lr = []
            for (ag, ab, tm), v in rows.items():
                share = r4(league_share * len(v) / tot_cnt)
                if share >= 0.0002: lr.append({'agent': ag, 'ability': ab, 'time': tm, 'share': share})
            lr.sort(key=lambda x: -x['share'])
            tot = max(1, total[side]); rounds = len(casts)
            share = rounds / tot
            label = 'standard'
            if min_rounds is None or rounds < min_rounds: label = 'too_few'
            elif share >= league_share + RULE_GAP / 100 and share >= RULE_RATIO * league_share: label = 'habit'
            top_ab = collections.Counter(c['ability'] for c in casts).most_common(1)[0][0]
            spots.append({
                'cat': cat, 'side': side, 'x': cx, 'y': cy, 'label': label, 'rounds': rounds, 'totalRounds': total[side],
                'leagueShare': league_share, 'leagueRows': lr, 'casts': casts, 'top': top_ab,
            })
    out = []
    seen_names = collections.Counter()
    for side in ('attack', 'defence'):
        sp = sorted([s for s in spots if s['side'] == side], key=lambda s: (-({'habit': 2, 'standard': 1, 'too_few': 0}[s['label']]), -s['rounds']))[:MAX_PER_SIDE]
        for k, s in enumerate(sp, 1):
            s['id'] = f"{side[:1]}{k}"
            base = f"{s['top']} · {cell(s['x'], s['y'], m)}"
            seen_names[base] += 1
            s['name'] = base if seen_names[base] == 1 else f"{base} ({seen_names[base]})"
            out.append(s)
    return out, total, min_rounds

# --------------------------------------------------------------------------- scouting files
opponents = sorted([t for t in team_names if t != HOME_ID], key=lambda t: team_names[t])
maps_present = sorted({g['map'] for g in rounds_by_game.values()})
scouting_counts = {}
operator_by_team = collections.defaultdict(lambda: collections.defaultdict(lambda: collections.defaultdict(lambda: {'att': 0, 'def': 0, 'agent': collections.Counter()})))
team_rounds_by_map = collections.defaultdict(lambda: {'attack': 0, 'defence': 0})
team_op_rounds = collections.defaultdict(lambda: {'attack': 0, 'defence': 0})
for gid, g in rounds_by_game.items():
    m = g['map']; gm = games_meta[gid]
    for tid in (gm['team1_id'], gm['team2_id']):
        for rr, side in team_rounds(gid, tid):
            team_rounds_by_map[(tid, m)][side] += 1
            holders = rr['op'].get(tid, [])
            if holders: team_op_rounds[(tid, m)][side] += 1
            for pid in holders:
                pl = roster[gid].get(pid)
                if not pl: continue
                d = operator_by_team[tid][pl['name']][m]
                d['att' if side == 'attack' else 'def'] += 1
                d['agent'][pl['agent']] += 1

def operator_block(team, m, gids):
    tr = team_rounds_by_map[(team, m)]
    A, D = max(1, tr['attack']), max(1, tr['defence'])
    totals = tr['attack'] + tr['defence']
    players = []
    for name, per_map in operator_by_team[team].items():
        d = per_map.get(m)
        rounds_all = {mm: v['att'] + v['def'] for mm, v in per_map.items()}
        rnd = (d['att'] + d['def']) if d else 0
        if not any(rounds_all.values()): continue
        d = d or {'att': 0, 'def': 0, 'agent': collections.Counter(per_map[next(iter(rounds_all))]['agent']) if rounds_all else collections.Counter()}
        players.append({
            'name': name, 'agent': d['agent'].most_common(1)[0][0], 'rounds': rnd, 'share': r3(rnd / max(1, totals)),
            'attackShare': r3(d['att'] / A), 'defenceShare': r3(d['def'] / D),
            'byMap': {mm: {'share': r3(v / max(1, sum(team_rounds_by_map[(team, mm)].values()))), 'rounds': v} for mm, v in rounds_all.items() if v},
        })
    players.sort(key=lambda p: (-p['rounds'], -sum(v['rounds'] for v in p['byMap'].values())))
    top = team_op_rounds[(team, m)]
    return {'teamRate': {'attack': r3(top['attack'] / A), 'defence': r3(top['defence'] / D)}, 'totalRounds': sum(sum(v.values()) for (t_, m_), v in team_rounds_by_map.items() if t_ == team), 'players': players[:5]}

def operator_holds(team, m, gids, gno):
    """One row per Operator round, player and time window: where the holder stood."""
    out = []
    for gid in gids:
        for rr, side in team_rounds(gid, team):
            for pid, windows in op_tracks.get(gid, {}).get(str(rr['n']), {}).items():
                pl = roster[gid].get(pid)
                if not pl or pl['team'] != team: continue
                for w, (px, py) in windows.items():
                    x, y = norm(m, px, py)
                    out.append({'g': gno[gid], 'r': rr['n'], 'side': side, 'player': pl['name'], 'time': w, 'x': r3(x), 'y': r3(y), 'spot': cell(x, y, m)})
    return out

def dstr(gid): return gstart[gid][:10]

def games_list(team, gids, gno):
    out = []
    for gid in gids:
        (t1, n1, s1), (t2, n2, s2) = game_teams(gid)
        mine, theirs, vs = (s1, s2, n2) if t1 == team else (s2, s1, n1)
        out.append({'g': gno[gid], 'date': dstr(gid), 'vs': NAME_FIX.get(vs, vs), 'score': f'{mine}-{theirs}', 'result': 'W' if mine > theirs else 'L'})
    return out

def scouting_for(team, m, gids):
    gno = {gid: i + 1 for i, gid in enumerate(gids)}
    spots, total, min_rounds = build_spots(team, m, gids, gno)
    pcount = collections.Counter(); pagent = collections.defaultdict(collections.Counter)
    for gid in gids:
        for pid, pl in roster[gid].items():
            if pl['team'] == team:
                pcount[pl['name']] += 1; pagent[pl['name']][pl['agent']] += 1
    rost = [{'name': n, 'agent': pagent[n].most_common(1)[0][0]} for n, _ in pcount.most_common(5)]
    std = [f"{s['name']} ({s['side']}, {CAT_NAME[s['cat']].lower()}): {round(s['rounds'] / max(1, s['totalRounds']) * 100)}% of rounds vs {round(s['leagueShare'] * 100)}% league, in line with everyone else ({s['rounds']} rounds)."
           for s in sorted([x for x in spots if x['label'] == 'standard'], key=lambda x: -x['rounds'])[:6]]
    return {
        'gamesOnMap': len(gids), 'games': games_list(team, gids, gno), 'rounds': {'attack': total['attack'], 'defence': total['defence']}, 'roster': rost,
        'rule': {'minRounds': min_rounds, 'habitMinGapPts': RULE_GAP, 'habitMinRatio': RULE_RATIO},
        'spots': [{'id': s['id'], 'name': s['name'], 'side': s['side'], 'category': s['cat'], 'x': r3(s['x']), 'y': r3(s['y']), 'label': s['label'],
                   'rounds': s['rounds'], 'totalRounds': s['totalRounds'], 'leagueShare': s['leagueShare'], 'leagueRows': s['leagueRows'], 'casts': s['casts']} for s in spots],
        'standard': std,
    }

opp_games_on_map = {}
n_files = 0
for tid in opponents:
    opp_games_on_map[tid] = {}
    for m in maps_present:
        gids = games_of_team.get((tid, m), [])
        opp_games_on_map[tid][m] = len(gids)
        if not gids: continue
        body = scouting_for(tid, m, gids)
        body.update({'opponentId': f'team-{tid}', 'mapId': m, 'operator': {**operator_block(tid, m, gids), 'holds': operator_holds(tid, m, gids, {gid: i + 1 for i, gid in enumerate(gids)})}})
        (DATA_OUT / 'scouting' / f'team-{tid}_{m}.json').write_text(json.dumps(body, separators=(',', ':')), encoding='utf-8')
        n_files += 1
print(f'scouting files: {n_files} ({time.time()-t0:.0f}s)')

# --------------------------------------------------------------------------- stage C: Cloud9 games (after match)
# site clusters per map from every plant in scope
def kmeans(points, k, iters=30):
    pts = sorted(points)
    cents = [pts[int((i + 0.5) * len(pts) / k)] for i in range(k)]
    for _ in range(iters):
        groups = [[] for _ in range(k)]
        for p in pts:
            j = min(range(k), key=lambda j: (p[0] - cents[j][0]) ** 2 + (p[1] - cents[j][1]) ** 2)
            groups[j].append(p)
        cents = [(sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g)) if g else cents[j] for j, g in enumerate(groups)]
    return sorted(cents)

plant_pts = collections.defaultdict(list)
for gid, g in rounds_by_game.items():
    for rr in g['rounds'].values():
        p = rr.get('plant')
        if p and p['x'] is not None:
            plant_pts[g['map']].append(norm(g['map'], p['x'], p['y']))
site_centres = {m: kmeans(pts, SITES_PER_MAP.get(m, 2)) for m, pts in plant_pts.items() if len(pts) >= 4}
def site_of(m, x, y):
    if m in VAPI:  # nearest callout's site letter (A/B/C); mid and spawn callouts don't count
        return min((c for c in VAPI[m]['callouts'] if len(c[2]) == 1), key=lambda c: (c[0] - x) ** 2 + (c[1] - y) ** 2)[2]
    cs = site_centres.get(m)
    if not cs: return 'S1'
    j = min(range(len(cs)), key=lambda j: (x - cs[j][0]) ** 2 + (y - cs[j][1]) ** 2)
    return f'S{j + 1}'

c9_series = [s for s in series if HOME_ID in {g['team1_id'] for g in games_meta.values() if g['series_id'] == s['series_id']} | {g['team2_id'] for g in games_meta.values() if g['series_id'] == s['series_id']}]
print(f'cloud9 series: {len(c9_series)}')

def parse_series_detail(sid):
    """per game, per round: kills, last known positions at ~20 s"""
    cp = CACHE / f'detail_{sid}.json'
    if cp.exists(): return json.loads(cp.read_text(encoding='utf-8'))
    det = {}
    cur = {}; live = {}; pos = {}
    for line in rd(DATA / f'val/events_{sid}_grid.jsonl.zst'):
        env = json.loads(line); t_env = ts(env['occurredAt'])
        for e in env['events']:
            ty = e['type']
            if ty == 'game-started-round':
                gid = e['actor']['id']; n = int(e['target']['id'].split('-')[1])
                cur[gid] = n; live[gid] = None
                det.setdefault(gid, {})[str(n)] = {'kills': [], 'pos': {}, 'start': t_env}
                pos[gid] = {}
                continue
            if ty == 'round-ended-freezetime':
                for gid in cur: live[gid] = t_env
                continue
            # which game? positions/kills belong to the latest started round
            gid = next(reversed(cur), None) if cur else None
            if gid is None: continue
            rec = det[gid].get(str(cur[gid]))
            if rec is None: continue
            lv = live.get(gid) or rec['start']
            t = t_env - lv
            for side in ('actor', 'target'):
                o = e.get(side) or {}
                if o.get('type') == 'player':
                    p = ((o.get('state') or {}).get('game') or {}).get('position')
                    if p and t <= 20:
                        rec['pos'][o['id']] = [p['x'], p['y']]
            if ty == 'player-killed-player':
                a = e['actor']; v = e['target']
                wk = (((a.get('stateDelta') or {}).get('round') or {}).get('weaponKills')) or {}
                vp = ((v.get('state') or {}).get('game') or {}).get('position')
                kp = ((a.get('state') or {}).get('game') or {}).get('position')
                rec['kills'].append({'killer': a['id'], 'victim': v['id'], 't': t, 'weapon': next(iter(wk), 'unknown'), 'vp': vp and [vp['x'], vp['y']], 'kp': kp and [kp['x'], kp['y']]})
    cp.write_text(json.dumps(det), encoding='utf-8')
    return det

END = {'opponentEliminated': 'elimination', 'detonate': 'detonated', 'defuse': 'defused', 'timeExpired': 'time', 'defused': 'defused', 'detonated': 'detonated'}
matches_index = []
track_matches = []
c9_games = []
for s in c9_series:
    gl = [g for g in games_meta.values() if g['series_id'] == s['series_id'] and g['game_id'] in rounds_by_game]
    gl.sort(key=lambda g: int(g['game_number']))
    c9_games += [(s, g) for g in gl]
c9_games.sort(key=lambda sg: sg[1]['started_at'])

def weapon_name(w): return titleize(w)

for si, s in enumerate(c9_series):
    detail = parse_series_detail(s['series_id'])
    for (s2, g) in [x for x in c9_games if x[0] is s]:
        gid = g['game_id']; m = rounds_by_game[gid]['map']
        home_is_1 = g['team1_id'] == HOME_ID
        opp = g['team2_id'] if home_is_1 else g['team1_id']
        sh, sa = (int(g['team1_score']), int(g['team2_score'])) if home_is_1 else (int(g['team2_score']), int(g['team1_score']))
        pl_ids = roster[gid]
        players = [{'id': pid, 'name': p['name'], 'agent': p['agent'], 'team': 'home' if p['team'] == HOME_ID else 'away'} for pid, p in pl_ids.items()]
        home_players = [p for p in players if p['team'] == 'home']
        away_players = [p for p in players if p['team'] == 'away']
        rmap = rounds_by_game[gid]['rounds']
        ordered = sorted((r for r in rmap.values() if r['end'] and r['winner']), key=lambda r: r['n'])
        cs = collections.defaultdict(list)
        for c in casts_by_game.get(gid, ()): cs[c['r']].append(c)
        rounds = []
        for rr in ordered:
            n = rr['n']; hs = rr['sides'].get(HOME_ID)
            if not hs: continue
            home_side = 'attack' if hs == 'attacker' else 'defence'
            live = rr['live'] or rr['start']
            d = detail.get(gid, {}).get(str(n), {'kills': [], 'pos': {}})
            kills = []
            dead_by20 = set()
            for k in d['kills']:
                vp = k['vp']
                vxy = position_or_none(norm(m, vp[0], vp[1]) if vp else None)
                kp = k.get('kp')
                kills.append({'killer': k['killer'], 'victim': k['victim'], 'x': r3(vxy[0]) if vxy else None, 'y': r3(vxy[1]) if vxy else None, 't': r2(k['t']), 'weapon': weapon_name(k['weapon']),
                              **({'kx': r3(norm(m, kp[0], kp[1])[0]), 'ky': r3(norm(m, kp[0], kp[1])[1])} if kp else {})})
                if k['t'] < 20: dead_by20.add(k['victim'])
            positions = []
            for p in players:
                pp = d['pos'].get(p['id'])
                xy = position_or_none(norm(m, pp[0], pp[1]) if pp else None)
                positions.append({'player': p['id'], 'x': r3(xy[0]) if xy else None, 'y': r3(xy[1]) if xy else None, 'alive': p['id'] not in dead_by20})
            rc = []
            for c in sorted(cs.get(n, ()), key=lambda c: c['t']):
                rc.append({'player': c['pid'], 'ability': c['ability'], 'category': c['cat'], 'use': use_of(c['ability']) if c['cat'] == 'sentinel' else None, 'x': r3(c['x']), 'y': r3(c['y']), 't': r2(c['t'])})
            op_h = rr['op'].get(HOME_ID, []); op_a = [pid for t_, v in rr['op'].items() if t_ != HOME_ID for pid in v]
            plant = rr['plant']
            spike = None
            outcome = rr.get('outcome')
            if plant and plant['x'] is not None:
                x, y = norm(m, plant['x'], plant['y'])
                spike = {'site': site_of(m, x, y), 'by': plant['by'], 't': r2(plant['t'] - live), 'x': r3(x), 'y': r3(y), 'outcome': outcome or ('detonated' if rr['winType'] == 'detonate' else 'defused')}
            wt = END.get(rr['winType'] or '', 'elimination')
            rounds.append({
                'n': n, 'half': 1 if n <= 12 else (2 if n <= 24 else 3), 'homeSide': home_side,
                'winner': 'home' if rr['winner'] == HOME_ID else 'away', 'endReason': wt,
                'operator': {'home': op_h[0] if op_h else None, 'away': op_a[0] if op_a else None},
                'spike': spike, 'positions': positions, 'casts': rc, 'kills': kills, 'firstDeath': kills[0]['victim'] if kills else None,
            })
        # timeline: one spot per home player-round (utility if cast, else position)
        cast_first = {}
        for r in rounds:
            for pl in home_players:
                c = pick_cast(r['casts'], pl['id'])  # first sentinel setup; used abilities never count
                if c: cast_first[(r['n'], pl['id'])] = ('utility', f"u-sentinel-{cell(c['x'], c['y'], m)}", c['x'], c['y'], f"Sentinel {cell(c['x'], c['y'], m)}")
                else:
                    ps = next((p for p in r['positions'] if p['player'] == pl['id']), None)
                    if ps and ps['x'] is not None:
                        cast_first[(r['n'], pl['id'])] = ('position', f"p-{cell(ps['x'], ps['y'], m)}", ps['x'], ps['y'], f"Position {cell(ps['x'], ps['y'], m)}")
        spotdefs = {}
        timeline = {}
        use_count = collections.defaultdict(int)
        for pl in home_players:
            cells = []
            for r in rounds:
                info = cast_first.get((r['n'], pl['id']))
                if not info:
                    cells.append({'round': r['n'], 'spot': None, 'spotType': None, 'flag': None}); continue
                kind, sid_, x, y, nm = info
                spotdefs.setdefault(sid_, {'id': sid_, 'name': nm, 'x': x, 'y': y})
                key = (pl['id'], r['half'], sid_)
                use_count[key] += 1; nth = use_count[key]
                flag = {'type': kind, 'nth': nth} if nth >= 4 else None
                cells.append({'round': r['n'], 'spot': sid_, 'spotType': kind, 'flag': flag})
            timeline[pl['id']] = cells
        cost = []
        for pl in home_players:
            fl = [c for c in timeline[pl['id']] if c['flag']]
            ot = [c for c in timeline[pl['id']] if not c['flag'] and c['spot']]
            def rate(cells, fn):
                rs = [r for r in rounds if r['n'] in {c['round'] for c in cells}]
                return r2(sum(1 for r in rs if fn(r)) / len(rs)) if rs else 0
            if fl:
                cost.append({'player': pl['id'], 'flaggedRounds': len(fl),
                             'firstDeathFlagged': rate(fl, lambda r: r['firstDeath'] == pl['id']), 'firstDeathOther': rate(ot, lambda r: r['firstDeath'] == pl['id']),
                             'roundWinFlagged': rate(fl, lambda r: r['winner'] == 'home'), 'roundWinOther': rate(ot, lambda r: r['winner'] == 'home')})
        mid = f"m-{s['series_id']}-g{g['game_number']}"
        body = {'id': mid, 'opponentId': f'team-{opp}', 'mapId': m, 'date': dstr(gid), 'scoreHome': sh, 'scoreAway': sa,
                'players': players, 'spots': list(spotdefs.values()), 'rounds': rounds, 'timeline': timeline, 'cost': cost}
        (DATA_OUT / 'matches' / f'{mid}.json').write_text(json.dumps(body, separators=(',', ':')), encoding='utf-8')
        matches_index.append({'id': mid, 'opponentId': f'team-{opp}', 'mapId': m, 'date': dstr(gid), 'scoreHome': sh, 'scoreAway': sa,
                              'note': f"{s['event'].replace('VCT Americas - ', '')} · {s['stage']} · {team_names[HOME_ID]} vs {team_names[opp]} · map {g['game_number']} of the series ({m.capitalize()})"})
    print(f'  stage C {si+1}/{len(c9_series)}  ({time.time()-t0:.0f}s)')
matches_index.sort(key=lambda x: x['date'], reverse=True)

# --------------------------------------------------------------------------- track record (only data from before each match)
def prior_findings(opp, m, before_start):
    gids = [g for g in games_of_team.get((opp, m), []) if gstart[g] < before_start]
    if not gids: return None, gids
    gno = {gid: i + 1 for i, gid in enumerate(gids)}
    spots, total, mr = build_spots(opp, m, gids, gno, before=before_start)
    return spots, gids

def score_game(gid, team):
    """Findings for one team in one game, rebuilt from its earlier games on the map only, each scored against what it did."""
    m = rounds_by_game[gid]['map']
    spots, _ = prior_findings(team, m, gstart[gid])
    if not spots: return []
    tot = {'attack': 0, 'defence': 0}
    for rr, side in team_rounds(gid, team): tot[side] += 1
    finds = []
    pick = sorted(spots, key=lambda x: (-({'habit': 2, 'standard': 1, 'too_few': 0}[x['label']]), -x['rounds']))[:5]
    for sp in pick:
        hit_rounds = set()
        for c in casts_by_game.get(gid, ()):
            if c['team'] == team and c['cat'] == sp['cat'] and c['side'] == sp['side'] and (c['x'] - sp['x']) ** 2 + (c['y'] - sp['y']) ** 2 <= R * R:
                hit_rounds.add(c['r'])
        actual = len(hit_rounds) / max(1, tot[sp['side']])
        pred = sp['rounds'] / max(1, sp['totalRounds'])
        # lazy baseline: guess the league share for the same spot, scored with the same rule
        lg = sp['leagueShare']
        finds.append({'text': f"{sp['name']} ({CAT_NAME[sp['cat']].lower()})", 'side': sp['side'], 'label': sp['label'],
                      'predictedShare': r2(pred), 'actualShare': r2(actual), 'leagueShare': r2(lg), 'rounds': sp['rounds'],
                      'hit': abs(actual - pred) <= 0.10, 'leagueHit': abs(actual - lg) <= 0.10})
    return finds

for (s, g) in c9_games:
    gid = g['game_id']
    opp = g['team2_id'] if g['team1_id'] == HOME_ID else g['team1_id']
    finds = score_game(gid, opp)
    if not finds: continue
    track_matches.append({'id': f"tr-{s['series_id']}-{g['game_number']}", 'opponent': team_names[opp], 'mapId': rounds_by_game[gid]['map'], 'date': dstr(gid), 'findings': finds})

# Every scouted team in every game (not only Cloud9's opponents): same method, nothing tuned. The 95% range of the
# gap over the league guess resamples whole games (2,000 draws, fixed seed), since findings in one game move together.
per_game = []
for gid, gm in games_meta.items():
    if gid not in rounds_by_game: continue
    for team in (gm['team1_id'], gm['team2_id']):
        if team == HOME_ID: continue
        fs = score_game(gid, team)
        if not fs: continue
        per_game.append({'gid': gid, 'team': team, 'h': sum(f['hit'] for f in fs), 'l': sum(f['leagueHit'] for f in fs), 'n': len(fs),
                         'e': sum(abs(f['actualShare'] - f['predictedShare']) for f in fs), 'le': sum(abs(f['actualShare'] - f['leagueShare']) for f in fs),
                         'ha': sum(f['actualShare'] > f['leagueShare'] for f in fs if f['label'] == 'habit'), 'hn': sum(f['label'] == 'habit' for f in fs)})

def gap_range(groups, draws=2000, seed=7):
    """95% range of the hit-rate gap (points), resampling whole groups: findings in one group move together."""
    rng = random.Random(seed)
    out = []
    for _ in range(draws):
        pick = [groups[rng.randrange(len(groups))] for _ in groups]
        H = sum(g['h'] for g in pick); L = sum(g['l'] for g in pick); N = sum(g['n'] for g in pick)
        out.append((H - L) / N * 100)
    out.sort()
    return round(out[int(draws * 0.025) - 1], 1), round(out[int(draws * 0.975) - 1], 1)

by_game = collections.defaultdict(lambda: collections.Counter())
by_team = collections.defaultdict(lambda: collections.Counter())
for r in per_game:
    for k in ('h', 'l', 'n'): by_game[r['gid']][k] += r[k]; by_team[r['team']][k] += r[k]
H = sum(r['h'] for r in per_game); L = sum(r['l'] for r in per_game); N = sum(r['n'] for r in per_game)
g_lo, g_hi = gap_range(list(by_game.values()))
t_lo, t_hi = gap_range(list(by_team.values()))
all_teams = {'hits': H, 'leagueHits': L, 'total': N, 'games': len(by_game), 'teams': len(by_team),
             'gap': round((H - L) / N * 100, 1), 'gapLo': g_lo, 'gapHi': g_hi, 'teamLo': t_lo, 'teamHi': t_hi,
             'err': round(sum(r['e'] for r in per_game) / N * 100, 1), 'leagueErr': round(sum(r['le'] for r in per_game) / N * 100, 1),
             'habitAbove': sum(r['ha'] for r in per_game), 'habits': sum(r['hn'] for r in per_game)}
print(f"track record, every team: {H}/{N} vs league {L}/{N}, gap {all_teams['gap']} [{g_lo}, {g_hi}] by game, [{t_lo}, {t_hi}] by team ({all_teams['teams']} teams, {all_teams['games']} games); "
      f"mean error {all_teams['err']} vs {all_teams['leagueErr']}; habits above league {all_teams['habitAbove']}/{all_teams['habits']}")
track_matches.sort(key=lambda x: x['date'], reverse=True)
(DATA_OUT / 'trackrecord.json').write_text(json.dumps({
    'howTested': 'For every game in VCT Americas 2025 we rebuilt each scouted team\'s habits from its games before that day only, then compared the predicted share of rounds with what the team actually did in that game. Misses are counted. Built from the local GRID data; not for redistribution.',
    'hitRule': 'A finding counts as a hit when the actual share of rounds fell within 10 percentage points of the predicted share.',
    'allTeams': all_teams,
    'matches': track_matches}, separators=(',', ':')), encoding='utf-8')
print(f'track record: {len(track_matches)} matches ({time.time()-t0:.0f}s)')

# --------------------------------------------------------------------------- index + methodology
n_rounds = sum(len([r for r in g['rounds'].values() if r['end']]) for g in rounds_by_game.values())
index = {
    'demo': False,
    'source': {'kind': 'local-grid', 'scope': 'VCT Americas 2025 (Kickoff, Stage 1, Stage 2)', 'series': len(series), 'games': len(rounds_by_game), 'rounds': n_rounds, 'casts': all_casts_raw,
               'note': 'Derived on this machine from the local GRID data. Not for redistribution; licence ends with the hackathon.'},
    'homeTeam': team_names[HOME_ID], 'homeBrand': brand(HOME_ID, team_names[HOME_ID]),
    'opponents': [{'id': f'team-{t}', 'name': team_names[t], **brand(t, team_names[t]), 'gamesOnMap': {m: n for m, n in opp_games_on_map[t].items() if n}} for t in opponents],
    'maps': [{'id': m, 'name': m.capitalize(), **({'sites': VAPI[m]['sites'], 'image': VAPI[m]['image']} if m in VAPI else {'sites': [f'S{i + 1}' for i in range(SITES_PER_MAP.get(m, 2))]})}
             for m in maps_present if any(opp_games_on_map[t].get(m) for t in opponents)],
    'matches': matches_index,
    'features': {'costTest': {'enabled': False, 'note': 'The pre-registered cost test has not passed (or has not been run), so this view stays descriptive.'}},
}
(DATA_OUT / 'index.json').write_text(json.dumps(index, separators=(',', ':')), encoding='utf-8')

# methodology: reuse the document-based text from the demo file, replace the data facts with what was really ingested
mp = Path(__file__).resolve().parent.parent / 'public/data/methodology.json'
meth = json.loads(mp.read_text(encoding='utf-8'))
meth['dataFacts'] = [
    {'label': 'Scope of this build', 'value': f"VCT Americas 2025: {len(series)} series, {len(rounds_by_game)} maps, {n_rounds:,} rounds"},
    {'label': 'Categorised ability casts used', 'value': f'{all_casts_raw:,} (sentinel, recon, smoke, molly, flash) with position from the ability supplement'},
    {'label': 'Teams', 'value': f'{len(team_names)} (home team: {team_names[HOME_ID]}; the rest are scouted as opponents)'},
    {'label': 'Cloud9 games reviewed', 'value': f'{len(matches_index)} maps in the After match view'},
    {'label': 'Position sampling', 'value': 'VCT Americas 2025 positions are recorded once per second, so casts are approximate'},
    {'label': 'Not in the data', 'value': 'Where utility lands, player roles (IGL, entry), site names and buy events'},
]
meth['labelRules'][0]['rule'] = 'Rule used in this build: enough rounds (8 with 5+ games on the map, 12 with 3-4 games), at least 10 points above the league share and at least 1.4 times the league share.'
(DATA_OUT / 'methodology.json').write_text(json.dumps(meth, separators=(',', ':')), encoding='utf-8')
print(f'done in {time.time()-t0:.0f}s -> {DATA_OUT}')
