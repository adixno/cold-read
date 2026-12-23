// Cold Read data contract (DRAFT, for agreement with the estimates/data owner).
// All coordinates are normalised 0..1, origin top-left. All data in this prototype is fabricated.

export type Side = 'attack' | 'defence';
export type Label = 'habit' | 'standard' | 'too_few';
export type Category = 'sentinel' | 'recon' | 'smoke' | 'mollie' | 'flash';
export type TimeBucket = 'buy' | 't0_20' | 't20_40' | 't40p';
/** Sentinel abilities: placed and left (setup) or fired in the moment (used). Set by the ingest only. */
export type Use = 'setup' | 'used';
export type LogoShape = 'shield' | 'hex' | 'circle' | 'diamond' | 'square';

export const TIME_BUCKETS: { id: TimeBucket; label: string }[] = [
  { id: 'buy', label: 'Buy phase' },
  { id: 't0_20', label: '0–20 s' },
  { id: 't20_40', label: '20–40 s' },
  { id: 't40p', label: '40 s+' },
];

export const CATEGORY_LABELS: Record<Category, string> = {
  sentinel: 'Sentinel (trips, cams, alarmbots, turrets)',
  recon: 'Recon',
  smoke: 'Smokes',
  mollie: 'Mollies',
  flash: 'Flashes',
};

export interface MapInfo {
  id: string;
  name: string;
  sites: string[];
  image?: string; // official minimap (valorant-api displayIcon); positions are then in that image's 0..1 frame
}

export interface TeamBrand {
  tag: string;
  color: string;
  shape: LogoShape;
}

export interface OpponentInfo extends TeamBrand {
  id: string;
  name: string;
  gamesOnMap: Record<string, number>;
}

export interface MatchInfo {
  id: string;
  opponentId: string;
  mapId: string;
  date: string;
  scoreHome: number;
  scoreAway: number;
  note: string; // what this demo match is for, shown in the Demo Guide
}

export interface CostTestFeature {
  enabled: boolean;
  note: string;
}

export interface Index {
  /** true = fabricated demo data; false = derived locally from the hackathon GRID data (never committed). */
  demo: boolean;
  source?: { kind: 'local-grid'; scope: string; series: number; games: number; rounds: number; casts: number; note: string };
  homeTeam: string;
  homeBrand: TeamBrand;
  opponents: OpponentInfo[];
  maps: MapInfo[];
  matches: MatchInfo[];
  features: { costTest: CostTestFeature };
}

// ---------- Before match ----------

/** One cast from a spot in one round: the "rounds behind it". */
export interface SpotCast {
  g: number; // game number in GameInfo
  r: number; // round number in that game
  player: string;
  agent: string;
  ability: string;
  time: TimeBucket;
  t: number; // seconds into the round (negative = buy phase)
  x: number | null; // where the player stood when they cast (0..1 of the minimap); null = unknown
  y: number | null;
  use?: Use; // sentinel casts only
}

export interface LeagueRow {
  agent: string;
  ability: string;
  time: TimeBucket;
  share: number; // share of league rounds
}

export interface Spot {
  id: string;
  name: string;
  side: Side;
  category: Category;
  x: number;
  y: number;
  label: Label; // supplied by the estimates owner; the frontend never computes it
  rounds: number; // supporting round count (unfiltered) = casts.length
  totalRounds: number; // rounds this team played on this map + side
  leagueShare: number; // sum of leagueRows
  leagueRows: LeagueRow[];
  casts: SpotCast[];
}

export interface OperatorPlayer {
  name: string;
  agent: string;
  rounds: number;
  share: number;
  attackShare: number;
  defenceShare: number;
  byMap: Record<string, { share: number; rounds: number }>;
}

export interface Operator {
  teamRate: { attack: number; defence: number };
  totalRounds: number;
  players: OperatorPlayer[];
  holds: OperatorHold[];
}

/** Where an Operator holder stood in one round and time window: whoever had it when the buy phase ended, until they died. */
export interface OperatorHold {
  g: number;
  r: number;
  side: Side;
  player: string;
  time: Exclude<TimeBucket, 'buy'>;
  x: number; // 0..1 of the minimap
  y: number;
  spot: string; // nearest callout
}

export interface GameInfo {
  g: number;
  date: string;
  vs: string;
  score: string;
  result: 'W' | 'L';
}

export interface ScoutingFile {
  opponentId: string;
  mapId: string;
  gamesOnMap: number;
  games: GameInfo[];
  rounds: { attack: number; defence: number };
  roster: { name: string; agent: string }[];
  /** Demo label rule so the page can explain it. Real definitions come from the estimates owner. */
  rule: { minRounds: number | null; habitMinGapPts: number; habitMinRatio: number };
  spots: Spot[];
  standard: string[];
  operator: Operator;
}

// ---------- After match ----------

export interface PlayerRef {
  id: string;
  name: string;
  agent: string;
  team: 'home' | 'away';
}

export interface RoundPosition {
  player: string;
  x: number | null; // null = position unknown (never drawn)
  y: number | null;
  alive: boolean;
}

export interface RoundCast {
  player: string;
  ability: string;
  category: Category;
  use?: Use; // sentinel casts only
  x: number; // where it was CAST FROM (landing point is not in the data)
  y: number;
  t: number;
}

export interface RoundKill {
  killer: string;
  victim: string;
  x: number | null; // victim position; null = unknown
  y: number | null;
  kx?: number | null; // killer position, for the kill line (optional: older files have none)
  ky?: number | null;
  t: number;
  weapon: string;
}

export interface Spike {
  site: string;
  by: string;
  t: number;
  x: number;
  y: number;
  outcome: 'detonated' | 'defused';
}

export type EndReason = 'elimination' | 'detonated' | 'defused' | 'time';

export interface RoundData {
  n: number;
  half: 1 | 2 | 3; // 3 = overtime
  homeSide: Side;
  winner: 'home' | 'away';
  endReason: EndReason;
  operator: { home: string | null; away: string | null }; // who held the Operator after the buy phase
  spike: Spike | null;
  positions: RoundPosition[]; // snapshot ~20 s in
  casts: RoundCast[];
  kills: RoundKill[];
  firstDeath: string | null;
}

export interface TimelineCell {
  round: number;
  spot: string | null;
  spotType: 'position' | 'utility' | null;
  flag: null | { type: 'position' | 'utility'; nth: number };
}

export interface SpotDef {
  id: string;
  name: string;
  x: number;
  y: number;
}

export interface CostRow {
  player: string;
  flaggedRounds: number;
  firstDeathFlagged: number;
  firstDeathOther: number;
  roundWinFlagged: number;
  roundWinOther: number;
}

export interface MatchFile {
  id: string;
  opponentId: string;
  mapId: string;
  date: string;
  scoreHome: number;
  scoreAway: number;
  players: PlayerRef[];
  spots: SpotDef[];
  rounds: RoundData[];
  timeline: Record<string, TimelineCell[]>;
  cost: CostRow[];
}

// ---------- Methodology + Track record ----------

export interface MethodFinding {
  id: string;
  title: string;
  value: string;
  interval?: string;
  detail: string;
  status: 'pending_verification' | 'verified';
  numbers?: { lo: number; hi: number; point: number; bar?: number };
}

export interface DroppedIdea {
  name: string;
  result: string;
  numbers?: { lo: number; hi: number; point: number; bar?: number };
}

export interface MethodologyFile {
  findings: MethodFinding[];
  dropped: DroppedIdea[];
  limitations: string[];
  steps: { title: string; body: string }[];
  dataFacts: { label: string; value: string }[];
  labelRules: { label: Label; rule: string }[];
  persistence: { observed: string; league: string; caveat: string };
}

export interface TrackFinding {
  text: string;
  side: Side;
  label: Label;
  predictedShare: number;
  actualShare: number;
  /** Lazy baseline: the league's share for the same spot, scored with the same rule. */
  leagueShare: number;
  rounds: number;
  hit: boolean;
  leagueHit: boolean;
}

export interface TrackMatch {
  id: string;
  opponent: string;
  mapId: string;
  date: string;
  findings: TrackFinding[];
}

export interface TrackRecordFile {
  howTested: string;
  hitRule: string;
  matches: TrackMatch[];
  /** Every scouted team in every game, same method; gap = points over the league guess, 95% range by game resampling. */
  allTeams?: {
    hits: number; leagueHits: number; total: number; games: number; teams: number;
    gap: number; gapLo: number; gapHi: number; teamLo: number; teamHi: number; // 95% ranges resampling games, then teams
    err: number; leagueErr: number; // mean miss, points
    habitAbove: number; habits: number; // habit findings used above the league rate in the game
  };
}
