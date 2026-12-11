import { Link } from 'react-router-dom';
import { BeforeLegend } from './Legends';
import { Modal } from './Modal';

const SECTIONS: Record<string, { title: string; body: React.ReactNode }> = {
  '/': {
    title: 'About Cold Read',
    body: <p>Cold Read is for prep and review only, never for use during a match. Every number shows how many rounds it rests on. The Demo states menu shows whether you are looking at fabricated demo data or the local GRID data.</p>,
  },
  '/before': {
    title: 'How to read Before match',
    body: (
      <>
        <p>Pick an opponent, a map and a side. The heat shows where the team puts utility; shapes show how sure we are. Filters narrow the map, and the league map follows the same filters.</p>
        <BeforeLegend />
        <p className="small">Click a spot to see why it got its label and open the rounds behind it. “Too few rounds” means: do not trust the heat yet.</p>
      </>
    ),
  },
  '/after': {
    title: 'How to read After match',
    body: (
      <>
        <p>Each row is one of your players. ▲ means they reused a sentinel utility spot they had already used 3+ times that half; ◆ means they stood in the same spot 20 s into the round. Click a round to see where everyone stood, where utility was cast from and where kills happened.</p>
        <p className="small">Positions are snapshots when something happened, not movement. A reused spot is a readable pattern, not proof of a mistake.</p>
      </>
    ),
  },
  '/report': { title: 'About the scouting report', body: <p>One A4 page per map: maps, habits, Operator and what is standard. Use your browser's Print and choose “Save as PDF”.</p> },
  '/methodology': { title: 'About the methodology page', body: <p>Every claim the app makes, with its tested gain and 95% range, plus the ideas we tested and dropped. Figures marked “pending verification” still need the estimates owner's sign-off.</p> },
  '/track-record': { title: 'About the track record', body: <p>For past matches: what Cold Read said using only earlier data, next to what happened. A hit means the actual share was within 10 points of the prediction.</p> },
  '/demo': { title: 'About the demo guide', body: <p>Links to every combination and state in the prototype, so nothing needs hunting for.</p> },
};

export function HelpModal({ path, open, onClose }: { path: string; open: boolean; onClose: () => void }) {
  const key = Object.keys(SECTIONS).filter((k) => (k === '/' ? path === '/' : path.startsWith(k))).sort((a, b) => b.length - a.length)[0] ?? '/';
  const s = SECTIONS[key];
  return (
    <Modal open={open} onClose={onClose} title={s.title}>
      {s.body}
      <p className="small muted">More: <Link to="/methodology" onClick={onClose}>Methodology</Link> · <Link to="/demo" onClick={onClose}>Demo guide</Link></p>
    </Modal>
  );
}
