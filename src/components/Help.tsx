import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SHORTCUTS_KEY } from '../after/shortcuts';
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
        <p>A finding is one of your players using the same setup or standing spot in 3 or more rounds of one half. Pick a finding to see every round of that half on the map: yellow dots are the rounds it counts, grey dots the rest. Pick a round on the ladder to see where everyone was by about 20 s, and replay its events in order.</p>
        <p className="small">Positions are snapshots, not movement. A repeated spot is a readable pattern, not proof of a mistake.</p>
        <AfterShortcuts />
      </>
    ),
  },
  '/report': { title: 'About the scouting report', body: <p>One A4 page per map: maps, habits, Operator and what is standard. Use your browser's Print and choose “Save as PDF”.</p> },
  '/methodology': { title: 'About the methodology page', body: <p>Every claim the app makes, with its tested gain and 95% range, plus the ideas we tested and dropped. Figures marked “pending verification” still need the estimates owner's sign-off.</p> },
  '/track-record': { title: 'About the track record', body: <p>For past matches: what Cold Read said using only earlier data, next to what happened. A hit means the actual share was within 10 points of the prediction.</p> },
  '/demo': { title: 'About the demo guide', body: <p>Links to every combination and state in the prototype, so nothing needs hunting for.</p> },
};

/** Single-key shortcuts and their on/off switch (WCAG 2.1.4), stored in localStorage so the After page reads it per key press. */
function AfterShortcuts() {
  const [on, setOn] = useState(() => localStorage.getItem(SHORTCUTS_KEY) !== 'off');
  const flip = () => { localStorage.setItem(SHORTCUTS_KEY, on ? 'off' : 'on'); setOn(!on); };
  return (
    <>
      <h3>Keyboard shortcuts</h3>
      <button type="button" role="switch" aria-checked={on} className="btn" onClick={flip}>Keyboard shortcuts: {on ? 'on' : 'off'}</button>
      <dl className="keys small">
        <dt>1 to 6</dt><dd>Open that finding</dd>
        <dt>R</dt><dd>Replay the round, or stop the replay</dd>
        <dt>C</dt><dd>Show or hide every callout on narrow screens</dd>
        <dt>Esc</dt><dd>Back to the finding</dd>
        <dt>↑ ↓ Home End</dt><dd>Move along the round ladder</dd>
      </dl>
    </>
  );
}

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
