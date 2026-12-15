import './pages.css';
import { Link } from 'react-router-dom';
import type { MethodologyFile } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { IntervalBar } from '../components/IntervalBar';
import { Empty, ErrorBox, LabelBadge, Loading, PageHeader } from '../components/ui';

/** "51%" -> 0.51 */
const share = (s: string) => parseFloat(s) / 100;

export default function Methodology() {
  const index = useIndex();
  const { data, error, loading, retry } = useJson<MethodologyFile>('methodology.json');
  const forcedEmpty = useForcedEmpty();
  // one scale for every interval bar on the page, so the gains compare by length
  const max = data ? Math.max(1, Math.ceil(Math.max(...[...data.findings, ...data.dropped].flatMap((f) => (f.numbers ? [f.numbers.hi, f.numbers.bar ?? 0] : [0]))))) : 1;
  const pending = data?.findings.some((f) => f.status === 'pending_verification');
  return (
    <div className="doc method">
      <PageHeader title="Method" sub="How the labels are made, the gains we tested with their 95% ranges, the ideas we tested and dropped, and what we do not claim." />
      {loading && <Loading what="the method" />}
      {error && <ErrorBox message={error} onRetry={retry} />}
      {data && forcedEmpty && <Empty title="No method data" body="The method file is empty." />}
      {data && !forcedEmpty && (
        <>
          <section className="doc-sec">
            <h2>How it works</h2>
            <ol className="steps">
              {data.steps.map((s) => <li key={s.title}><b>{s.title}.</b> {s.body}</li>)}
            </ol>
          </section>

          <section className="doc-sec">
            <h2>{index.demo ? 'What each label means (demo rules)' : 'What each label means'}</h2>
            <dl className="rules">
              {data.labelRules.map((l) => <div key={l.label}><dt><LabelBadge label={l.label} showCount={false} /></dt><dd>{l.rule}</dd></div>)}
            </dl>
          </section>

          <section className="doc-sec">
            <h2>Tested findings</h2>
            {pending && <p className="muted">Figures marked here are still being checked by the estimates owner.</p>}
            {data.findings.map((f) => (
              <article className="mfind" key={f.id}>
                <h3>{f.title}</h3>
                <p className="mval"><b className="cond">{f.value}</b>{f.interval && <span className="muted"> {f.interval}</span>}</p>
                {f.numbers && <IntervalBar {...f.numbers} max={max} />}
                {f.id === 'reuse' && (
                  <div className="pair">
                    <span className="pair-row"><span className="pair-k">Observed</span><span className="pair-bar" aria-hidden="true"><i className="act" style={{ width: `${share(data.persistence.observed) * 100}%` }} /></span><span className="pair-v cond">{data.persistence.observed}</span></span>
                    <span className="pair-row"><span className="pair-k">League</span><span className="pair-bar" aria-hidden="true"><i className="pred" style={{ width: `${share(data.persistence.league) * 100}%` }} /></span><span className="pair-v cond">{data.persistence.league}</span></span>
                  </div>
                )}
                <p>{f.detail}</p>
                {f.id === 'reuse' && <p className="muted">{data.persistence.caveat}</p>}
              </article>
            ))}
          </section>

          <section className="doc-sec">
            <h2>Tested and dropped</h2>
            {data.dropped.map((d) => (
              <article className="mfind" key={d.name}>
                <h3>{d.name}</h3>
                {d.numbers && <IntervalBar {...d.numbers} max={max} />}
                <p>{d.result}</p>
              </article>
            ))}
          </section>

          <section className="doc-sec">
            <h2>The data behind it</h2>
            <dl className="facts">
              {data.dataFacts.map((d) => <div key={d.label}><dt>{d.label}</dt><dd>{d.value}</dd></div>)}
            </dl>
          </section>

          <section className="doc-sec">
            <h2>Limitations and what we don't claim</h2>
            <ul className="lims">{data.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
          </section>

          <section className="doc-sec">
            <h2>What changed</h2>
            <p>Every ability of Cypher, Killjoy, Sage, Chamber, Deadlock, Vyse and Veto now counts as Sentinel in the app. Cyber Cage moved from Smokes, Nanoswarm from Mollies and Arc Rose from Flashes, so some spots, shares and labels on Before the match and Track record moved. The tested findings above already counted these three abilities as Sentinel.</p>
            <p>How findings like these held up in past matches: <Link to="/track-record">Track record</Link>.</p>
          </section>
        </>
      )}
    </div>
  );
}
