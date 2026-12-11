import { Link } from 'react-router-dom';
import { LABELS } from '../lib/format';
import { useIndex } from '../lib/data';
import { TeamLogo } from '../components/TeamLogo';
import { Card, LabelBadge } from '../components/ui';

export default function Home() {
  const index = useIndex();
  return (
    <>
      <section className="hero" aria-label="Cold Read">
        <div className="hero-sun" aria-hidden="true" />
        <div className="hero-title">
          <h1>Cold Read</h1>
          <p className="hero-sub">Scout the opponent before the match, and see where your own team got readable after it. Every spot shows the rounds behind it.</p>
        </div>
        <nav className="hero-menu" aria-label="Quick start">
          <Link to="/before">Scout</Link>
          <Link to="/after">Review</Link>
          <Link to="/report">Report</Link>
          <Link to="/methodology">Method</Link>
        </nav>
      </section>
      <div className="homecards">
        <Link className="bigcard" to="/before">
          <h2>Before match</h2>
          <p>Where an opponent puts trips and sentinel utility, who holds the Operator, and which habits are really theirs.</p>
          <span className="go">Scout an opponent →</span>
        </Link>
        <Link className="bigcard" to="/after">
          <h2>After match</h2>
          <p>A round-by-round timeline of your own match: who reused a spot an opponent could read, with a minimap per round.</p>
          <span className="go">Review a match →</span>
        </Link>
      </div>

      <Card title="Every spot says how sure we are">
        <ul className="plain nobullets">
          {(['habit', 'standard', 'too_few'] as const).map((l) => (
            <li key={l}><LabelBadge label={l} showCount={false} /> {LABELS[l].blurb}</li>
          ))}
        </ul>
        <p className="muted small">Labels always come with the number of rounds behind them.</p>
      </Card>

      <Card title={index.demo ? 'Demo teams' : 'Teams in this data set'}>
        <ul className="teamlist">
          <li><TeamLogo brand={index.homeBrand} size={30} /> {index.homeTeam} <span className="muted small">(your team)</span></li>
          {index.opponents.map((o) => <li key={o.id}><TeamLogo brand={o} size={30} /> {o.name}</li>)}
        </ul>
        <p className="muted small">{index.demo ? 'Fabricated teams and crests.' : 'Team crests are generated placeholders from team initials, not official logos.'} {index.opponents.length} opponents · {index.maps.length} maps · {index.matches.length} {index.demo ? 'demo ' : ''}matches.</p>
      </Card>

      <div className="linkrow">
        <Link className="btn primary" to="/demo">{index.demo ? 'Demo guide: every use case' : 'Every use case, one click away'}</Link>
        <Link to="/report">Scouting report (printable)</Link>
        <Link to="/methodology">Methodology</Link>
        <Link to="/track-record">Track record</Link>
      </div>
    </>
  );
}
