"""Rules the Cold Read ingest applies to casts and positions, kept apart so they can be tested without running the ingest."""
import json
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent

# ability id -> category (abilities not listed here are movement / ultimates / damage and are not mapped)
CAT = {}
for c, ids in {
    # every ability of every sentinel agent (Cypher, Killjoy, Sage, Chamber, Deadlock, Vyse, Veto)
    'sentinel': ('trapwire spycam cyber-cage neural-theft  alarmbot turret nanoswarm lockdown  barrier-orb slow-orb healing-orb resurrection  '
                 'trademark rendezvous headhunter tour-de-force  sonic-sensor barrier-mesh gravnet annihilation  razorvine arc-rose shear steel-garden  '
                 'crosscut chokehold interceptor evolution'),
    'recon': 'recon-bolt owl-drone haunt prowler stealth-drone zero-point trailblazer boom-bot relay-bolt wingman meddle',
    'smoke': 'dark-cover sky-smoke toxic-screen poison-cloud nebula-dissipate cove high-tide cascade ruse fast-lane regrowth',
    'mollie': 'incendiary snake-bite hot-hands blaze paint-shells frag-ment mosh-pit aftershock shock-bolt',
    'flash': 'flashpoint flash-drive blindside curveball guiding-light dizzy paranoia undercut leer nova-pulse seekers',
}.items():
    for a in ids.split(): CAT[a] = c
# sentinel abilities fired at the moment rather than placed and left; every other sentinel ability is a setup
SENTINEL_USED = set('neural-theft healing-orb resurrection headhunter tour-de-force annihilation steel-garden evolution'.split())
def use_of(ability): return 'used' if ability.lower().replace(' ', '-') in SENTINEL_USED else 'setup'  # accepts 'neural-theft' or 'Neural Theft'


def pick_cast(casts, player_id):
    """The round's spot for a player: their earliest sentinel setup cast, or None (then the standing position is used).
    Used abilities (Healing Orb, Headhunter, ultimates) never count as a setup."""
    own = [c for c in casts if c['player'] == player_id and c['category'] == 'sentinel' and c.get('use') == 'setup']
    return min(own, key=lambda c: c['t']) if own else None


def position_or_none(p):
    """A known position, or None. Unknown positions are never replaced by the map centre."""
    return p if p else None


def load_repo_callouts(map_id):
    """Callouts from src/data/maps/{map}.json (scripts/map-floor.py), as (x, y, region, name); [] if the map has no file."""
    f = REPO / 'src' / 'data' / 'maps' / f'{map_id}.json'
    if not f.exists():
        return []
    return [(c['x'], c['y'], c['region'], c['name']) for c in json.loads(f.read_text(encoding='utf-8'))['callouts']]


def spot_cast(c, game_no):
    """One round behind a Before-page spot: where the player stood when they cast, and the sentinel use (spec §8.5)."""
    out = {'g': game_no[c['gid']], 'r': c['r'], 'player': c['player'], 'agent': c['agent'], 'ability': c['ability'],
           'time': c['time'], 't': round(c['t'], 2), 'x': round(c['x'], 4), 'y': round(c['y'], 4)}
    if c['cat'] == 'sentinel': out['use'] = use_of(c['aid'])
    return out
