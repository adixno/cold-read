"""Rules the ingest applies to every cast and position. Run: python3 -I -m unittest discover -s scripts -p 'test_*.py'"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ingest_rules import CAT, load_repo_callouts, pick_cast, position_or_none, spot_cast, use_of  # noqa: E402

SENTINEL_IN_DATA = ('trapwire spycam cyber-cage neural-theft alarmbot turret nanoswarm lockdown barrier-orb slow-orb healing-orb '
                    'resurrection trademark rendezvous headhunter tour-de-force sonic-sensor barrier-mesh gravnet annihilation '
                    'razorvine arc-rose shear steel-garden crosscut chokehold interceptor').split()


class Rules(unittest.TestCase):
    def test_spot_cast_carries_position_and_use(self):
        base = {'gid': 'g1', 'r': 5, 'player': 'Ash', 'agent': 'Cypher', 'ability': 'Trapwire', 'aid': 'trapwire', 'cat': 'sentinel',
                'x': 0.123456, 'y': 0.654321, 't': -12.345, 'time': 'buy'}
        c = spot_cast(base, {'g1': 2})
        self.assertEqual((c['g'], c['r'], c['x'], c['y'], c['t'], c['use']), (2, 5, 0.1235, 0.6543, -12.35, 'setup'))
        self.assertEqual(spot_cast({**base, 'ability': 'Neural Theft', 'aid': 'neural-theft'}, {'g1': 2})['use'], 'used')
        smoke = spot_cast({**base, 'cat': 'smoke', 'ability': 'Dark Cover', 'aid': 'dark-cover'}, {'g1': 2})
        self.assertNotIn('use', smoke)

    def test_every_sentinel_ability_is_sentinel(self):
        self.assertEqual(len(SENTINEL_IN_DATA), 27)
        for a in SENTINEL_IN_DATA:
            self.assertEqual(CAT.get(a), 'sentinel', a)

    def test_use_accepts_ids_and_display_names(self):
        self.assertEqual(use_of('Neural Theft'), 'used')
        self.assertEqual(use_of('neural-theft'), 'used')
        self.assertEqual(use_of('Healing Orb'), 'used')
        self.assertEqual(use_of('Trapwire'), 'setup')
        self.assertEqual(use_of('Nanoswarm'), 'setup')

    def test_pick_cast_takes_the_first_setup_only(self):
        casts = [
            {'player': 'p1', 'category': 'sentinel', 'use': 'used', 't': -10},
            {'player': 'p1', 'category': 'smoke', 'use': None, 't': -8},
            {'player': 'p2', 'category': 'sentinel', 'use': 'setup', 't': -9},
            {'player': 'p1', 'category': 'sentinel', 'use': 'setup', 't': 3},
            {'player': 'p1', 'category': 'sentinel', 'use': 'setup', 't': -2},
        ]
        self.assertEqual(pick_cast(casts, 'p1')['t'], -2)
        self.assertIsNone(pick_cast([c for c in casts if c['use'] != 'setup'], 'p1'))

    def test_unknown_position_is_none_not_the_map_centre(self):
        self.assertIsNone(position_or_none(None))
        self.assertEqual(position_or_none((0.25, 0.5)), (0.25, 0.5))

    def test_callouts_come_from_the_repo_map_files(self):
        calls = load_repo_callouts('haven')
        names = {c[3] for c in calls}
        self.assertIn('C Long', names)
        self.assertIn('Attacker Spawn', names)


if __name__ == '__main__':
    unittest.main()
