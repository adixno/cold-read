// Generates FABRICATED demo data into public/data. Nothing here is derived from GRID match data.
// Run: npm run mock
import fs from 'node:fs';
import path from 'node:path';
import { jitterOnFloor, loadMap } from './floor.mjs';

const OUT = path.resolve('public/data');
fs.rmSync(path.join(OUT, 'scouting'), { recursive: true, force: true });
fs.rmSync(path.join(OUT, 'matches'), { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'scouting'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'matches'), { recursive: true });

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const r4 = (n) => Math.round(n * 10000) / 10000;
const write = (rel, obj, indent) => fs.writeFileSync(path.join(OUT, rel), JSON.stringify(obj, null, indent));
const shuffle = (arr, rnd) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const MAPS = [
  { id: 'haven', name: 'Haven', sites: ['A', 'B', 'C'] },
  { id: 'bind', name: 'Bind', sites: ['A', 'B'] },
  { id: 'ascent', name: 'Ascent', sites: ['A', 'B'] },
];

// ---------------------------------------------------------------- abilities, rosters
const ABIL = [
  { agent: 'Cypher', ability: 'Trapwire', cat: 'sentinel' },
  { agent: 'Cypher', ability: 'Spycam', cat: 'sentinel' },
  { agent: 'Killjoy', ability: 'Alarmbot', cat: 'sentinel' },
  { agent: 'Killjoy', ability: 'Turret', cat: 'sentinel' },
  { agent: 'Chamber', ability: 'Trademark', cat: 'sentinel' },
  { agent: 'Sova', ability: 'Recon Bolt', cat: 'recon' },
  { agent: 'Sova', ability: 'Owl Drone', cat: 'recon' },
  { agent: 'Fade', ability: 'Haunt', cat: 'recon' },
  { agent: 'Omen', ability: 'Dark Cover', cat: 'smoke' },
  { agent: 'Brimstone', ability: 'Sky Smoke', cat: 'smoke' },
  { agent: 'Jett', ability: 'Cloudburst', cat: 'smoke' },
  { agent: 'Omen', ability: 'Paranoia', cat: 'flash' },
  { agent: 'Phoenix', ability: 'Curveball', cat: 'flash' },
  { agent: 'Breach', ability: 'Flashpoint', cat: 'flash' },
  { agent: 'Viper', ability: 'Snake Bite', cat: 'mollie' },
  { agent: 'Brimstone', ability: 'Incendiary', cat: 'mollie' },
  { agent: 'Phoenix', ability: 'Hot Hands', cat: 'mollie' },
  // sentinel abilities fired in the moment (spec §8.1 "used"); last, so awayCast's first pick per agent stays a setup
  { agent: 'Cypher', ability: 'Neural Theft', cat: 'sentinel', use: 'used' },
  { agent: 'Chamber', ability: 'Headhunter', cat: 'sentinel', use: 'used' },
];
const POP = { Cypher: 1, Killjoy: 1.1, Chamber: 0.5, Sova: 1.2, Fade: 0.8, Omen: 1.2, Brimstone: 0.6, Phoenix: 0.5, Breach: 0.6, Viper: 0.7, Jett: 1.1 };

const OPPS = [
  {
    id: 'alpha', name: 'Demo Team Alpha', tag: 'DTA', color: '#c0392b', shape: 'shield',
    roster: [['Nova', 'Cypher'], ['Quill', 'Killjoy'], ['Rook', 'Sova'], ['Sable', 'Omen'], ['Tarn', 'Viper']],
    gamesOnMap: { haven: 14, bind: 2, ascent: 1 },
  },
  {
    id: 'bravo', name: 'Demo Team Bravo', tag: 'DTB', color: '#2a6fdb', shape: 'hex',
    roster: [['Ember', 'Cypher'], ['Flint', 'Chamber'], ['Gale', 'Fade'], ['Haze', 'Brimstone'], ['Iris', 'Breach']],
    gamesOnMap: { haven: 9, bind: 4, ascent: 2 },
  },
  {
    id: 'charlie', name: 'Demo Team Charlie', tag: 'DTC', color: '#5b7f1a', shape: 'diamond',
    roster: [['Jax', 'Cypher'], ['Kestrel', 'Killjoy'], ['Lumen', 'Sova'], ['Moss', 'Omen'], ['Nyx', 'Phoenix']],
    gamesOnMap: { haven: 11, bind: 1, ascent: 3 },
  },
];
const HOME_BRAND = { tag: 'DHT', color: '#0f6b66', shape: 'circle' };
const FAKE_VS = ['Demo Team Delta', 'Demo Team Echo', 'Demo Team Foxtrot', 'Demo Team Golf', 'Demo Team Hotel', 'Demo Team India'];

// ---------------------------------------------------------------- scouting
const DEF_TEMPLATES = [
  { cat: 'sentinel', key: 'lane', dx: -0.03, y: 0.42, base: [0.14, 0.34] },
  { cat: 'sentinel', key: 'entry', dx: 0.0, y: 0.3, base: [0.1, 0.3] },
  { cat: 'sentinel', key: 'back', dx: -0.02, y: 0.13, base: [0.08, 0.22] },
  { cat: 'sentinel', key: 'corner', dx: 0.05, y: 0.2, base: [0.12, 0.3] },
  { cat: 'recon', key: 'retake recon', dx: 0.02, y: 0.24, base: [0.1, 0.25] },
  { cat: 'recon', key: 'lane recon', dx: 0.0, y: 0.5, base: [0.12, 0.3] },
  { cat: 'smoke', key: 'lane smoke', dx: -0.02, y: 0.38, base: [0.1, 0.25] },
  { cat: 'smoke', key: 'entry smoke', dx: 0.02, y: 0.3, base: [0.08, 0.2] },
  { cat: 'flash', key: 'retake flash', dx: 0.04, y: 0.22, base: [0.08, 0.2] },
  { cat: 'mollie', key: 'delay molly', dx: 0.0, y: 0.46, base: [0.06, 0.18] },
];
const ATT_TEMPLATES = [
  { cat: 'sentinel', key: 'flank', dx: -0.06, y: 0.62, base: [0.08, 0.22] },
  { cat: 'sentinel', key: 'lurk', dx: 0.06, y: 0.68, base: [0.06, 0.18] },
  { cat: 'recon', key: 'lane recon', dx: 0.0, y: 0.55, base: [0.18, 0.4] },
  { cat: 'recon', key: 'entry recon', dx: 0.02, y: 0.36, base: [0.12, 0.3] },
  { cat: 'smoke', key: 'entry smoke', dx: -0.02, y: 0.33, base: [0.22, 0.45] },
  { cat: 'smoke', key: 'cross smoke', dx: 0.04, y: 0.28, base: [0.12, 0.3] },
  { cat: 'flash', key: 'entry flash', dx: 0.04, y: 0.4, base: [0.1, 0.3] },
  { cat: 'flash', key: 'pop flash', dx: -0.03, y: 0.32, base: [0.08, 0.22] },
  { cat: 'mollie', key: 'site molly', dx: 0.03, y: 0.22, base: [0.08, 0.2] },
  { cat: 'mollie', key: 'default molly', dx: -0.03, y: 0.2, base: [0.06, 0.16] },
];
const TIME_DIST = {
  sentinel: { buy: 0.35, t0_20: 0.45, t20_40: 0.15, t40p: 0.05 },
  recon: { buy: 0.05, t0_20: 0.45, t20_40: 0.35, t40p: 0.15 },
  smoke: { buy: 0.02, t0_20: 0.3, t20_40: 0.5, t40p: 0.18 },
  mollie: { buy: 0.02, t0_20: 0.2, t20_40: 0.4, t40p: 0.38 },
  flash: { buy: 0.03, t0_20: 0.3, t20_40: 0.42, t40p: 0.25 },
};
const BUCKETS = ['buy', 't0_20', 't20_40', 't40p'];
const BUCKET_RANGE = { buy: [-30, 0], t0_20: [0, 20], t20_40: [20, 40], t40p: [40, 95] };

const pickWeighted = (items, weights, rnd) => {
  const total = weights.reduce((a, b) => a + b, 0);
  let u = rnd() * total;
  for (let i = 0; i < items.length; i++) {
    u -= weights[i];
    if (u <= 0) return items[i];
  }
  return items[items.length - 1];
};

const labelRule = (games) => ({
  minRounds: games >= 5 ? 8 : games >= 3 ? 12 : null,
  habitMinGapPts: 10,
  habitMinRatio: 1.4,
});

function buildScouting(opp, map) {
  const rnd = mulberry32(hash(`${opp.id}-${map.id}-scouting`));
  const games = opp.gamesOnMap[map.id];
  const rule = labelRule(games);
  const R = { attack: games * 12, defence: games * 12 };
  const roster = opp.roster.map(([name, agent]) => ({ name, agent }));
  const md = loadMap(map.id);
  // each template sits on a real callout of its side's half, near its site letter, so spots and their rounds are on the floor
  // one callout per spot within a side and utility type, so no two spots share a name; null when the side runs out
  const used = new Set();
  const calloutFor = (side, zone, k, cat) => {
    const pool = side === 'defence' ? md.defenceSide : md.attackSide;
    const free = (list) => list.filter((c) => !used.has(`${side}-${cat}-${c.name}`));
    const near = free(pool.filter((c) => c.name.startsWith(`${zone} `)));
    const list = near.length ? near : free(pool);
    if (!list.length) return null;
    const c = list[k % list.length];
    used.add(`${side}-${cat}-${c.name}`);
    return c;
  };

  const gameList = Array.from({ length: games }, (_, i) => {
    const g = i + 1;
    const win = rnd() < 0.55;
    const other = Math.floor(rnd() * 11);
    return {
      g, date: new Date(Date.UTC(2026, 8, 2) + i * 5 * 86400000).toISOString().slice(0, 10),
      vs: FAKE_VS[i % FAKE_VS.length], score: win ? `13-${other}` : `${other}-13`, result: win ? 'W' : 'L',
    };
  });

  const slots = (side) => {
    const out = [];
    for (let g = 1; g <= games; g++) {
      const first = (side === 'attack') === (g % 2 === 1);
      for (let k = 0; k < 12; k++) out.push({ g, r: (first ? 1 : 13) + k });
    }
    return out;
  };

  const candidates = [];
  for (const side of ['defence', 'attack']) {
    for (const z of map.sites) {
      (side === 'defence' ? DEF_TEMPLATES : ATT_TEMPLATES).forEach((t, k) => {
        const L = r3(t.base[0] + rnd() * (t.base[1] - t.base[0])); // drawn even when skipped, so other values stay put
        const callout = calloutFor(side, z, k, t.cat);
        if (callout) candidates.push({ side, zone: z, t, callout, L });
      });
    }
  }
  const habitPool = shuffle(candidates.filter((c) => c.L >= 0.15), rnd);
  const habits = new Set();
  let d = 0;
  let a = 0;
  for (const c of habitPool) {
    const k = `${c.side}-${c.zone}-${c.t.key}`;
    if (c.side === 'defence' && d < 4) { habits.add(k); d++; }
    else if (c.side === 'attack' && a < 3) { habits.add(k); a++; }
  }

  const spots = [];
  for (const c of candidates) {
    const id = `${c.side[0]}-${c.zone}-${c.t.key.replace(/ /g, '-')}`;
    const f = habits.has(`${c.side}-${c.zone}-${c.t.key}`) ? 2.4 : 0.75 + 0.5 * rnd();
    const total = R[c.side];
    const rounds = Math.min(total, Math.round(total * Math.min(0.9, c.L * f)));
    if (rounds < 1) continue;

    const combos = roster.flatMap((p) =>
      ABIL.filter((x) => x.agent === p.agent && x.cat === c.t.cat).map((x) => ({ player: p.name, agent: x.agent, ability: x.ability, use: x.use })));
    if (combos.length === 0) continue;
    const weights = combos.map((_, i) => (i === 0 ? 3 : 1) + rnd() * 2);
    const dist = TIME_DIST[c.t.cat];
    const chosen = shuffle(slots(c.side), rnd).slice(0, rounds).sort((p, q) => p.g - q.g || p.r - q.r);
    const at = jitterOnFloor(md, c.callout.x, c.callout.y, rnd, 0.01);
    const casts = chosen.map((s) => {
      const { use, ...combo } = pickWeighted(combos, weights, rnd);
      const time = pickWeighted(BUCKETS, BUCKETS.map((b) => dist[b]), rnd);
      const [lo, hi] = BUCKET_RANGE[time];
      const stood = jitterOnFloor(md, at.x, at.y, rnd, 0.014);
      return { g: s.g, r: s.r, ...combo, time, t: r2(lo + rnd() * (hi - lo)), x: stood.x, y: stood.y,
        ...(c.t.cat === 'sentinel' ? { use: use ?? 'setup' } : {}) };
    });

    // league rows: every league ability of this category, split by agent popularity and time of round
    const leagueAbil = ABIL.filter((x) => x.cat === c.t.cat);
    const wsum = leagueAbil.reduce((acc, x) => acc + POP[x.agent], 0);
    const leagueRows = [];
    for (const x of leagueAbil) {
      for (const b of BUCKETS) {
        const share = r4((c.L * POP[x.agent] * dist[b]) / wsum);
        if (share >= 0.0002) leagueRows.push({ agent: x.agent, ability: x.ability, time: b, share });
      }
    }
    const leagueShare = r4(leagueRows.reduce((acc, x) => acc + x.share, 0));
    const oppShare = rounds / total;
    let label = 'standard';
    if (rule.minRounds === null || rounds < rule.minRounds) label = 'too_few';
    else if (oppShare >= leagueShare + rule.habitMinGapPts / 100 && oppShare >= rule.habitMinRatio * leagueShare) label = 'habit';

    spots.push({
      id, name: c.callout.name, side: c.side, category: c.t.cat,
      x: at.x, y: at.y,
      label, rounds, totalRounds: total, leagueShare, leagueRows, casts,
    });
  }

  const standard = spots
    .filter((s) => s.label === 'standard')
    .sort((p, q) => q.rounds - p.rounds)
    .slice(0, 6)
    .map((s) => `${s.name} (${s.side}, ${s.category}): ${Math.round((s.rounds / s.totalRounds) * 100)}% of rounds vs ${Math.round(s.leagueShare * 100)}% league, in line with everyone else (${s.rounds} rounds).`);

  return { gamesOnMap: games, games: gameList, rounds: R, roster, rule, spots, standard };
}

function operatorFor(opp) {
  const rnd = mulberry32(hash(`${opp.id}-op`));
  const shares = [0.42 + rnd() * 0.1, 0.14 + rnd() * 0.06, 0.06, 0.03, 0.01];
  const order = shuffle([0, 1, 2, 3, 4], rnd);
  const mapRounds = {};
  let totalRounds = 0;
  for (const m of MAPS) {
    mapRounds[m.id] = opp.gamesOnMap[m.id] * 24;
    totalRounds += mapRounds[m.id];
  }
  const players = order.map((pi, rank) => {
    const share = r3(shares[rank]);
    const byMap = {};
    for (const m of MAPS) {
      const s = Math.max(0, Math.min(1, share + (rnd() - 0.5) * 0.12));
      byMap[m.id] = { share: r3(s), rounds: Math.round(s * mapRounds[m.id]) };
    }
    const skew = (rnd() - 0.5) * 0.1;
    return {
      name: opp.roster[pi][0], agent: opp.roster[pi][1], rounds: Math.round(share * totalRounds), share,
      attackShare: r3(Math.max(0, share + skew)), defenceShare: r3(Math.max(0, share - skew)), byMap,
    };
  });
  return { teamRate: { attack: r3(0.55 + rnd() * 0.1), defence: r3(0.62 + rnd() * 0.1) }, totalRounds, players };
}

for (const opp of OPPS) {
  const operator = operatorFor(opp);
  for (const map of MAPS) {
    write(`scouting/${opp.id}_${map.id}.json`, { opponentId: opp.id, mapId: map.id, ...buildScouting(opp, map), operator });
  }
}

// ---------------------------------------------------------------- matches
const HOME = [
  { id: 'h1', name: 'Ash', agent: 'Cypher', kind: 'utility' },
  { id: 'h2', name: 'Bex', agent: 'Sova', kind: 'position' },
  { id: 'h3', name: 'Cleo', agent: 'Omen', kind: 'position' },
  { id: 'h4', name: 'Dara', agent: 'Jett', kind: 'position' },
  { id: 'h5', name: 'Eli', agent: 'Killjoy', kind: 'utility' },
];

/** Spots are the map's real callouts (src/data/maps), split by which side's half of the map they are on. */
function matchSpots(md) {
  const spot = (c, kind) => (kind === 'utility'
    ? { id: `u-sentinel-${c.name}`, name: `Sentinel ${c.name}`, x: c.x, y: c.y }
    : { id: `p-${c.name}`, name: `Position ${c.name}`, x: c.x, y: c.y });
  const pool = (side, kind) => (side === 'attack' ? md.attackSide : md.defenceSide).map((c) => spot(c, kind)).sort((a, b) => a.name.localeCompare(b.name));
  const all = [...md.attackSide, ...md.defenceSide];
  return { pool, allSpots: [...all.map((c) => spot(c, 'position')), ...all.map((c) => spot(c, 'utility'))] };
}

/** One spot per round. Only a locked spot reaches 3+ uses in the half; every other spot is used at most twice. */
function halfSequence(pool, H, rnd, lockedSpot, lockedRounds, halfStart) {
  const others = shuffle(pool.filter((x) => x !== lockedSpot), rnd);
  const free = Array.from({ length: H }, (_, i) => halfStart + i).filter((n) => !(lockedSpot && lockedRounds.includes(n)));
  if (others.length * 2 < free.length) throw new Error(`pool of ${others.length} spots is too small for ${free.length} rounds`);
  let k = 0;
  return Array.from({ length: H }, (_, i) => (lockedSpot && lockedRounds.includes(halfStart + i) ? lockedSpot : others[k++ % others.length]));
}

const halfOf = (n) => (n <= 12 ? 1 : n <= 24 ? 2 : 3);
const WEAPONS = ['Vandal', 'Phantom', 'Sheriff', 'Ghost', 'Spectre', 'Guardian'];
const homeCast = {
  Cypher: ['Trapwire', 'sentinel'], Killjoy: ['Alarmbot', 'sentinel'], Sova: ['Recon Bolt', 'recon'],
  Omen: ['Dark Cover', 'smoke'], Jett: ['Cloudburst', 'smoke'],
};
const awayCast = (agent) => {
  const a = ABIL.find((x) => x.agent === agent);
  return [a.ability, a.cat];
};

function buildMatch(cfg) {
  const map = MAPS.find((m) => m.id === cfg.mapId);
  const md = loadMap(cfg.mapId);
  const opp = OPPS.find((o) => o.id === cfg.oppId);
  const rnd = mulberry32(hash(cfg.id));
  const { pool, allSpots } = matchSpots(md);
  const sideOf = (half, n) => ((half === 1 ? cfg.homeAttacksFirst : half === 2 ? !cfg.homeAttacksFirst : n % 2 === 1 ? cfg.homeAttacksFirst : !cfg.homeAttacksFirst) ? 'attack' : 'defence');
  const nRounds = cfg.scoreHome + cfg.scoreAway;
  const away = opp.roster.map(([name, agent], i) => ({ id: `a${i + 1}`, name, agent, team: 'away' }));
  const players = [...HOME.map((p) => ({ id: p.id, name: p.name, agent: p.agent, team: 'home' })), ...away];

  const segs = [{ half: 1, start: 1, end: Math.min(12, nRounds) }];
  if (nRounds >= 13) segs.push({ half: 2, start: 13, end: Math.min(24, nRounds) });
  if (nRounds > 24) segs.push({ half: 3, start: 25, end: nRounds });

  const seq = {};
  for (const p of HOME) {
    seq[p.id] = [];
    for (const h of segs) {
      const H = h.end - h.start + 1;
      if (h.half === 3) { // overtime: sides swap every round
        for (let n = h.start; n <= h.end; n++) { const ps = pool(sideOf(3, n), p.kind); seq[p.id].push(ps[Math.floor(rnd() * ps.length)].id); }
        continue;
      }
      const ids = pool(sideOf(h.half, h.start), p.kind).map((x) => x.id);
      const lock = (cfg.locks ?? []).find((l) => l.player === p.id && l.half === h.half);
      const lockId = lock && (p.kind === 'utility' ? `u-sentinel-${lock.spot}` : `p-${lock.spot}`);
      if (lock && !ids.includes(lockId)) throw new Error(`${cfg.id}: ${lock.spot} is not on the ${sideOf(h.half, h.start)} side of ${cfg.mapId}`);
      seq[p.id].push(...halfSequence(ids, H, rnd, lockId, lock?.rounds ?? [], h.start));
    }
  }

  const timeline = {};
  for (const p of HOME) {
    const cells = [];
    for (const h of segs) {
      const counts = {};
      for (let n = h.start; n <= h.end; n++) {
        const spot = seq[p.id][n - 1];
        const prior = counts[spot] ?? 0;
        counts[spot] = prior + 1;
        cells.push({ round: n, spot, spotType: p.kind, flag: prior >= 3 ? { type: p.kind, nth: prior + 1 } : null });
      }
    }
    timeline[p.id] = cells;
  }

  // winners: regulation wins first, overtime wins after
  const reg = Math.min(nRounds, 24);
  const regHome = nRounds > 24 ? 12 : cfg.scoreHome;
  const homeWins = new Set(shuffle([...Array(reg).keys()], rnd).slice(0, regHome));
  for (let n = 25; n <= nRounds; n++) {
    const needed = cfg.scoreHome - 12;
    if (n - 25 < needed) homeWins.add(n - 1);
  }

  const spotXY = Object.fromEntries(allSpots.map((s) => [s.id, s]));
  const near = (x, y, sigma = 0.012) => jitterOnFloor(md, x, y, rnd, sigma);
  const anywhere = (side) => { const ps = pool(side, 'position'); const q = ps[Math.floor(rnd() * ps.length)]; return near(q.x, q.y, 0.015); };

  const rounds = [];
  for (let n = 1; n <= nRounds; n++) {
    const half = halfOf(n);
    const homeSide = sideOf(half, n);
    const awaySide = homeSide === 'attack' ? 'defence' : 'attack';
    const winner = homeWins.has(n - 1) ? 'home' : 'away';
    const posOf = {};
    for (const p of HOME) {
      const s = spotXY[timeline[p.id][n - 1].spot];
      posOf[p.id] = p.kind === 'position' ? near(s.x, s.y) : anywhere(homeSide);
    }
    for (const a of away) posOf[a.id] = anywhere(awaySide);

    const operator = {
      home: rnd() < 0.55 ? HOME[Math.floor(rnd() * 5)].id : null,
      away: rnd() < 0.6 ? away[Math.floor(rnd() * 5)].id : null,
    };

    const attackersAreHome = homeSide === 'attack';
    const planted = rnd() < 0.72;
    const attackerWon = (winner === 'home') === attackersAreHome;
    const spikeOutcome = planted ? (attackerWon ? 'detonated' : 'defused') : null;

    const aliveH = HOME.map((p) => p.id);
    const aliveA = away.map((p) => p.id);
    const loserAlive = winner === 'home' ? aliveA : aliveH;
    const winAlive = winner === 'home' ? aliveH : aliveA;
    const target = spikeOutcome ? 3 + Math.floor(rnd() * 4) : 99;
    const kills = [];
    let t = 14 + rnd() * 8;
    while (loserAlive.length > 0 && kills.length < Math.min(9, target)) {
      const winnerKills = rnd() < 0.68 || winAlive.length <= 1;
      const killers = winnerKills ? winAlive : loserAlive;
      const victims = winnerKills ? loserAlive : winAlive;
      const killer = killers[Math.floor(rnd() * killers.length)];
      const vi = Math.floor(rnd() * victims.length);
      const victim = victims[vi];
      victims.splice(vi, 1);
      const isOp = killer === operator.home || killer === operator.away;
      kills.push({
        killer, victim, ...near(posOf[victim].x, posOf[victim].y, 0.02), kx: posOf[killer].x, ky: posOf[killer].y, t: r2(t),
        weapon: isOp && rnd() < 0.7 ? 'Operator' : WEAPONS[Math.floor(rnd() * WEAPONS.length)],
      });
      t += 5 + rnd() * 12;
    }

    let spike = null;
    if (planted) {
      const attackerIds = attackersAreHome ? HOME.map((p) => p.id) : away.map((p) => p.id);
      const z = map.sites[Math.floor(rnd() * map.sites.length)];
      const site = md.callouts.find((c) => c.name === `${z} Site`);
      spike = { site: z, by: attackerIds[Math.floor(rnd() * 5)], t: r2(50 + rnd() * 35), ...near(site.x, site.y, 0.01), outcome: spikeOutcome };
    }
    const endReason = spikeOutcome ?? 'elimination';

    const diedBy20 = new Set(kills.filter((k) => k.t < 20).map((k) => k.victim));
    const positions = players.map((p) => ({ player: p.id, x: posOf[p.id].x, y: posOf[p.id].y, alive: !diedBy20.has(p.id) }));

    const casts = [];
    for (const p of HOME) {
      const [ability, category] = homeCast[p.agent];
      if (p.kind === 'utility') {
        const s = spotXY[timeline[p.id][n - 1].spot];
        casts.push({ player: p.id, ability, category, use: 'setup', ...near(s.x, s.y, 0.03), t: r2(-25 + rnd() * 20) }); // real repeated setups spread ~0.06
      } else if (rnd() < 0.8) {
        casts.push({ player: p.id, ability, category, ...(category === 'sentinel' ? { use: 'setup' } : {}), ...near(posOf[p.id].x, posOf[p.id].y, 0.02), t: r2(10 + rnd() * 30) });
      }
    }
    for (const a of away) {
      if (rnd() < 0.6) {
        const [ability, category] = awayCast(a.agent);
        casts.push({ player: a.id, ability, category, ...(category === 'sentinel' ? { use: 'setup' } : {}), ...near(posOf[a.id].x, posOf[a.id].y, 0.02), t: r2(6 + rnd() * 35) });
      }
    }
    casts.sort((x, y) => x.t - y.t);
    rounds.push({
      n, half, homeSide, winner, endReason, operator, spike, positions, casts, kills,
      firstDeath: kills.length ? kills[0].victim : null,
    });
  }

  // placeholder cost numbers (only shown if features.costTest.enabled)
  const cost = HOME.filter((p) => timeline[p.id].some((c) => c.flag)).map((p) => {
    const flaggedRounds = timeline[p.id].filter((c) => c.flag).length;
    return {
      player: p.id, flaggedRounds,
      firstDeathFlagged: r2(0.28 + rnd() * 0.1), firstDeathOther: r2(0.14 + rnd() * 0.05),
      roundWinFlagged: r2(0.38 + rnd() * 0.08), roundWinOther: r2(0.5 + rnd() * 0.05),
    };
  });

  return {
    id: cfg.id, opponentId: cfg.oppId, mapId: cfg.mapId, date: cfg.date,
    scoreHome: cfg.scoreHome, scoreAway: cfg.scoreAway, players, spots: allSpots, rounds, timeline, cost,
  };
}

const MATCH_CFGS = [
  {
    id: 'demo-m1', oppId: 'alpha', mapId: 'haven', date: '2026-11-14', scoreHome: 13, scoreAway: 11, homeAttacksFirst: true,
    note: 'Win with three flagged players (utility and position) across both halves.',
    locks: [
      { player: 'h5', half: 1, spot: 'C Lobby', rounds: [2, 3, 4, 5, 7, 8] },
      { player: 'h1', half: 2, spot: 'C Link', rounds: [13, 14, 15, 16, 17, 19] },
      { player: 'h2', half: 2, spot: 'B Site', rounds: [14, 15, 16, 17, 18, 20] },
    ],
  },
  { id: 'demo-m2', oppId: 'bravo', mapId: 'bind', date: '2026-11-21', scoreHome: 13, scoreAway: 9, homeAttacksFirst: false,
    note: 'Clean win: nothing flagged (empty readability summary), 22 rounds.' },
  {
    id: 'demo-m3', oppId: 'charlie', mapId: 'ascent', date: '2026-11-28', scoreHome: 14, scoreAway: 12, homeAttacksFirst: true,
    note: 'Overtime win (26 rounds) with flags in both halves.',
    locks: [
      { player: 'h1', half: 1, spot: 'B Lobby', rounds: [1, 2, 3, 4, 6, 7] },
      { player: 'h4', half: 1, spot: 'Mid Top', rounds: [2, 3, 5, 6, 8, 9] },
      { player: 'h2', half: 2, spot: 'A Site', rounds: [14, 15, 16, 17, 19, 20] },
      { player: 'h5', half: 2, spot: 'B Main', rounds: [13, 15, 16, 17, 18, 21] },
    ],
  },
  {
    id: 'demo-m4', oppId: 'bravo', mapId: 'haven', date: '2026-12-02', scoreHome: 9, scoreAway: 13, homeAttacksFirst: false,
    note: 'Loss with six flagged patterns: the "most readable" case.',
    locks: [
      { player: 'h1', half: 1, spot: 'A Link', rounds: [1, 2, 3, 4, 5, 8] },
      { player: 'h1', half: 2, spot: 'C Long', rounds: [13, 14, 15, 16, 18, 19] },
      { player: 'h2', half: 1, spot: 'B Site', rounds: [2, 3, 4, 6, 7, 9] },
      { player: 'h3', half: 2, spot: 'Mid Courtyard', rounds: [14, 16, 17, 18, 20, 22] },
      { player: 'h4', half: 1, spot: 'C Site', rounds: [1, 3, 4, 5, 6, 10] },
      { player: 'h5', half: 2, spot: 'A Lobby', rounds: [13, 14, 15, 16, 17, 19] },
    ],
  },
  {
    id: 'demo-m5', oppId: 'alpha', mapId: 'ascent', date: '2026-12-06', scoreHome: 13, scoreAway: 2, homeAttacksFirst: true,
    note: 'Short win (15 rounds): partial second half, one flagged player.',
    locks: [{ player: 'h3', half: 1, spot: 'Mid Top', rounds: [1, 2, 3, 4, 5, 9] }],
  },
];
const matches = MATCH_CFGS.map(buildMatch);
for (const m of matches) write(`matches/${m.id}.json`, m);

// ---------------------------------------------------------------- index
write('index.json', {
  demo: true,
  homeTeam: 'Demo Home Team',
  homeBrand: HOME_BRAND,
  opponents: OPPS.map(({ id, name, tag, color, shape, gamesOnMap }) => ({ id, name, tag, color, shape, gamesOnMap })),
  // every competitive map (spec §8.6); maps with no demo games are listed so the picker can show them disabled
  maps: [...MAPS, ...fs.readdirSync('src/data/maps').map((f) => f.replace('.json', '')).filter((id) => !MAPS.some((m) => m.id === id)).map((id) => {
    const md = loadMap(id);
    return { id, name: md.name, sites: md.callouts.filter((c) => / Site$/.test(c.name)).map((c) => c.name[0]).sort() };
  })],
  matches: MATCH_CFGS.map((c) => ({
    id: c.id, opponentId: c.oppId, mapId: c.mapId, date: c.date, scoreHome: c.scoreHome, scoreAway: c.scoreAway, note: c.note,
  })),
  features: {
    costTest: {
      enabled: false,
      note: 'The pre-registered cost test has not passed (or has not been run), so this view stays descriptive.',
    },
  },
}, 1);

// ---------------------------------------------------------------- methodology
write('methodology.json', {
  findings: [
    {
      id: 'blend', title: 'League average + team history beats league average alone',
      value: '+3.2 pts', interval: '95% range +2.7 to +3.7',
      detail: 'Share of a team’s sentinel casts landing in the predicted top 5 spots: 34.2% vs 31.0% (5,386 cases). Tuned on 2025 games, scored once on 2026 games (all series in the GRID data).',
      status: 'pending_verification', numbers: { lo: 2.7, hi: 3.7, point: 3.2 },
    },
    {
      id: 'thin', title: 'Same, for teams with under 5 earlier games on the map',
      value: '+2.3 pts', interval: '95% range +1.8 to +2.9',
      detail: '32.6% vs 30.2% (3,554 cases).',
      status: 'pending_verification', numbers: { lo: 1.8, hi: 2.9, point: 2.3 },
    },
    {
      id: 'reuse', title: 'A spot used in 4+ of a half’s first 6 rounds is used again later that half',
      value: '51% vs 15%', detail: 'Observed reuse rate vs the league rate for the same spot. Drives the After Match flags.',
      status: 'pending_verification',
    },
  ],
  dropped: [
    { name: 'Style twins (teams that play alike)', result: 'Worse than the league average, and no better than picking 3 random teams.' },
    { name: 'Player history from old teams', result: '+0.7 pts [+0.4, +0.9] on top of team history. Real but below the +1 pt bar set before testing.', numbers: { lo: 0.4, hi: 0.9, point: 0.7, bar: 1 } },
    { name: 'Guess First drill', result: 'A team’s own usual answer predicted its next game worse than the league’s on 9 of 10 questions.' },
    { name: 'Weighting recent games more', result: 'Tested and dropped.' },
    { name: 'Per-player lock-in score', result: 'Tested and dropped.' },
  ],
  limitations: [
    'No in-match use. The 2026 Game Changers rules lock the coach’s view and ban notes and devices from the match area. Cold Read is for prep and review only.',
    'Positions exist only when something happens (an ability, damage, a kill), so the minimap shows dots, not movement.',
    'We know where an ability was cast from, not where it landed.',
    'The Operator panel only describes. A team’s usual Op spot predicted the next game worse than the league average, so there are no Op angle claims.',
    'VCT Americas 2025 positions are recorded once per second instead of five times.',
    'Repeating a spot is not automatically a mistake. Cold Read flags the pattern; it does not claim it caused a loss unless the cost test passes.',
  ],
  steps: [
    { title: 'League average', body: 'What most teams do on a map and side. The default guess.' },
    { title: 'Team history', body: 'This team’s own past rounds on this map and side.' },
    { title: 'Blend', body: 'Start from the league average and adjust it with the team’s history instead of replacing it.' },
    { title: 'Labels', body: 'Their habit, Standard or Too few rounds, always shown with the round count.' },
    { title: 'Backtest', body: 'Pretend it is the day before each past match and use only earlier data. Tuned on 2025 games and scored once on 2026 games, across all 857 series in the GRID data (Game Changers and VCT). Attack and defence are kept separate.' },
  ],
  dataFacts: [
    { label: 'Matches in the source data', value: '857 (about 2,000 maps), 2025 and 2026' },
    { label: 'Circuits', value: 'About 85% Game Changers; the rest VCT Americas 2025 and Masters Toronto' },
    { label: 'Position snapshots', value: 'About 78 per round, on every ability, damage and kill event' },
    { label: 'Not in the data', value: 'Where utility lands, player roles (IGL, entry) and buy events' },
    { label: 'Rounds used in the Guess First test', value: '40,635' },
    { label: 'Maps with a thin opponent history', value: '18 of 21 Cloud9 GC maps and 31 of 45 Cloud9 VCT maps had fewer than 5 earlier games' },
  ],
  labelRules: [
    { label: 'habit', rule: 'Demo rule: enough rounds (8 with 5+ games on the map, 12 with 3-4 games), at least 10 points above the league share and at least 1.4 times the league share.' },
    { label: 'standard', rule: 'Enough rounds, but the team’s share is within the league’s range.' },
    { label: 'too_few', rule: 'Fewer rounds than the minimum, or fewer than 3 earlier games on the map: not enough of their own rounds to say.' },
  ],
  persistence: {
    observed: '51%', league: '15%',
    caveat: 'This shows that spot choice persists within a half. A player with a strong personal favourite would show it too, so the 15% league rate may overstate how surprising it is. It does not show an opponent could read it live.',
  },
}, 1);

// ---------------------------------------------------------------- track record
{
  const rnd = mulberry32(2026);
  const names = ['Demo Team Alpha', 'Demo Team Bravo', 'Demo Team Charlie', 'Demo Team Delta', 'Demo Team Echo', 'Demo Team Foxtrot', 'Demo Team Golf', 'Demo Team Hotel'];
  const spotNames = ['C lane (sentinel)', 'B entry (sentinel)', 'A corner (sentinel)', 'A back (sentinel)', 'B lane recon', 'C entry smoke', 'A entry flash', 'B site molly'];
  const tm = names.map((opp, i) => {
    const mapId = MAPS[i % 3].id;
    const findings = [];
    for (let k = 0; k < 4; k++) {
      const label = ['habit', 'standard', 'too_few', 'habit'][(i + k) % 4];
      const predicted = r2(0.15 + rnd() * 0.35);
      const good = label === 'too_few' ? rnd() < 0.4 : rnd() < 0.72;
      const actual = Math.max(0, r2(good ? predicted + (rnd() - 0.5) * 0.14 : predicted + (rnd() < 0.5 ? -1 : 1) * (0.13 + rnd() * 0.15)));
      const leagueShare = r2(0.08 + ((i * 5 + k * 3) % 7) * 0.04); // no rnd(): keeps the seeded demo data unchanged
      findings.push({
        text: spotNames[(i * 3 + k) % spotNames.length], side: k % 2 ? 'attack' : 'defence', label,
        predictedShare: predicted, actualShare: actual, leagueShare,
        rounds: label === 'too_few' ? 3 + Math.floor(rnd() * 6) : 14 + Math.floor(rnd() * 60),
        hit: Math.abs(actual - predicted) <= 0.1, leagueHit: Math.abs(actual - leagueShare) <= 0.1,
      });
    }
    return { id: `tr-${i + 1}`, opponent: opp, mapId, date: `2026-${String(8 + Math.floor(i / 3)).padStart(2, '0')}-${String(3 + i * 3).padStart(2, '0')}`, findings };
  });
  write('trackrecord.json', {
    howTested: 'For each past match we used only data from before it to produce the findings, then compared the predicted share of rounds with what the team actually did. Misses are shown. All numbers on this page are placeholder demo data.',
    hitRule: 'A finding counts as a hit when the actual share of rounds fell within 10 percentage points of the predicted share.',
    matches: tm,
  }, 1);
}

console.log('mock data written to public/data');
