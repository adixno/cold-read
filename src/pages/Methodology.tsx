import './pages.css';
import { useEffect, useLayoutEffect, useState, type MouseEvent } from 'react';
import { arrive, countText, GROW, join, wave, whenSeen } from '../lib/entrance';
import { Count } from '../components/Count';
import { useLocation } from 'react-router-dom';
import type { MethodologyFile } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { IntervalBar } from '../components/IntervalBar';
import { TrackRecordSection } from './TrackRecord';
import { Empty, ErrorBox, LabelBadge, Loading, PageHeader } from '../components/ui';

/** "51%" -> 0.51 */
const share = (s: string) => parseFloat(s) / 100;

const SECTIONS = [
  { id: 'how', title: 'How it works' },
  { id: 'labels', title: 'What each label means' },
  { id: 'findings', title: 'Tested findings' },
  { id: 'track', title: 'Checked against past matches' },
  { id: 'dropped', title: 'Tested and dropped' },
  { id: 'data', title: 'The data behind it' },
  { id: 'limits', title: "Limitations and what we don't claim" },
];

/** The section being read: the last one whose heading has passed the top third of the window. */
function useCurrentSection(ready: boolean) {
  const [current, setCurrent] = useState(SECTIONS[0].id);
  useEffect(() => {
    if (!ready) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      let id = SECTIONS[0].id;
      for (const s of SECTIONS) { const el = document.getElementById(s.id); if (el && el.getBoundingClientRect().top <= innerHeight / 3) id = s.id; }
      setCurrent(atEnd ? SECTIONS[SECTIONS.length - 1].id : id);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); cancelAnimationFrame(frame); };
  }, [ready]);
  return current;
}

/** Jump to a section without adding a history entry, and move focus there for keyboard and screen reader users. */
function jump(e: MouseEvent, id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  el.querySelector('h2')?.focus({ preventScroll: true });
  history.replaceState(history.state, '', `#${id}`);
}

export default function Methodology() {
  const index = useIndex();
  const { data, error, loading, retry } = useJson<MethodologyFile>('methodology.json');
  const forcedEmpty = useForcedEmpty();
  // one scale for every interval bar on the page, so the gains compare by length
  const max = data ? Math.max(1, Math.ceil(Math.max(...[...data.findings, ...data.dropped].flatMap((f) => (f.numbers ? [f.numbers.hi, f.numbers.bar ?? 0] : [0]))))) : 1;
  const ready = !!data && !forcedEmpty;
  const current = useCurrentSection(ready);
  // Method's entrance (lib/entrance.ts): the title rises; then, the first time the tested findings scroll into view,
  // each range grows out of zero, its dot travels to the estimate and the value counts up with it. Text stays still.
  useLayoutEffect(() => {
    if (!ready) return;
    const play = join('/methodology');
    play?.(document.querySelector('.method-main .page-header'), [{ opacity: 0, transform: arrive() }, { opacity: 1, transform: 'none' }], { duration: 560 });
    return whenSeen(document.getElementById('findings'), 'findings', (run, onStart) => {
      const figs = [...document.querySelectorAll<HTMLElement>('#findings .mfind')];
      const at = wave(figs.length, 80, 200, 40, 100);
      figs.forEach((fig, i) => {
        const zero = fig.querySelector('.iv-zero'), x0 = Number(zero?.getAttribute('x1') ?? 0);
        const pt = fig.querySelector('.iv-pt'), cx = Number(pt?.getAttribute('cx') ?? x0);
        const origin = { transformBox: 'view-box', transformOrigin: `${x0}px 12px` } as Keyframe;
        run(fig.querySelector('.iv-range'), [{ ...origin, transform: 'scaleX(0)' }, { ...origin, transform: 'none' }], { duration: 1000, delay: at[i], easing: GROW });
        run(pt, [{ transform: `translateX(${x0 - cx}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1000, delay: at[i], easing: GROW });
        countText(run, fig.querySelector<HTMLElement>('.mval .count-run'), at[i], 1000, onStart);
        fig.querySelectorAll('.pair i').forEach((bar) => run(bar, [{ transformOrigin: 'left center', transform: 'scaleX(0)' }, { transformOrigin: 'left center', transform: 'none' }], { duration: 900, delay: at[i] + 120, easing: GROW }));
      });
    });
  }, [ready]);
  const { hash } = useLocation();
  useEffect(() => { // a link to a section (#track from the old Track record page) lands on it once the page has drawn
    if (!ready || !hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
    document.getElementById(`${hash.slice(1)}-h`)?.focus({ preventScroll: true }); // a screen reader starts where the screen is
  }, [ready, hash]);
  const title = (id: string) => (id === 'labels' && index.demo ? 'What each label means (demo rules)' : SECTIONS.find((x) => x.id === id)!.title);
  const head = (id: string) => <h2 id={`${id}-h`} tabIndex={-1}>{title(id)}</h2>;
  return (
    <div className="doc method">
      <div className="method-body">
        {ready && (
          <nav className="toc" aria-label="On this page">
            <p className="toc-h">On this page</p>
            <ol>
              {SECTIONS.map((x) => (
                <li key={x.id}><a href={`#${x.id}`} aria-current={current === x.id ? 'location' : undefined} onClick={(e) => jump(e, x.id)}>{title(x.id)}</a></li>
              ))}
            </ol>
          </nav>
        )}
        <div className="method-main">
          <PageHeader title="Method" sub="How the labels are made, the gains we tested with their 95% ranges, the ideas we tested and dropped, and what we do not claim." />
          {loading && <Loading what="the method" />}
          {error && <ErrorBox message={error} onRetry={retry} />}
          {data && forcedEmpty && <Empty title="No method data" body="The method file is empty." />}
          {data && !forcedEmpty && (
            <>
            <section id="how" aria-labelledby="how-h">
              {head('how')}
              <ol className="steps">
                {data.steps.map((x, i) => (
                  <li key={x.title}><span className="step-n cond" aria-hidden="true">{i + 1}</span><div><h3>{x.title}</h3><p>{x.body}</p></div></li>
                ))}
              </ol>
            </section>

            <section id="labels" aria-labelledby="labels-h">
              {head('labels')}
              <dl className="rules">
                {data.labelRules.map((l) => <div key={l.label}><dt><LabelBadge label={l.label} showCount={false} /></dt><dd>{l.rule}</dd></div>)}
              </dl>
            </section>

            <section id="findings" aria-labelledby="findings-h">
              {head('findings')}
              {data.findings.map((f) => (
                <article className="mfind" key={f.id}>
                  <div className="mfind-text">
                    <h3>{f.title}</h3>
                    <p>{f.detail}</p>
                    {f.id === 'reuse' && <p className="muted">{data.persistence.caveat}</p>}
                  </div>
                  <div className="mfind-fig">
                    <p className="mval"><b className="cond"><Count text={f.value} /></b>{f.interval && <span className="muted">{f.interval}</span>}</p>
                    {f.numbers && <IntervalBar {...f.numbers} max={max} />}
                    {f.id === 'reuse' && (
                      <div className="pair">
                        <span className="pair-row"><span className="pair-k">Observed</span><span className="pair-bar" aria-hidden="true"><i className="act" style={{ width: `${share(data.persistence.observed) * 100}%` }} /></span><span className="pair-v cond">{data.persistence.observed}</span></span>
                        <span className="pair-row"><span className="pair-k">League</span><span className="pair-bar" aria-hidden="true"><i className="pred" style={{ width: `${share(data.persistence.league) * 100}%` }} /></span><span className="pair-v cond">{data.persistence.league}</span></span>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </section>

            <section id="track" aria-labelledby="track-h">
              {head('track')}
              <TrackRecordSection />
            </section>

            <section id="dropped" aria-labelledby="dropped-h">
              {head('dropped')}
              {data.dropped.map((d) => (
                <article className="mfind" key={d.name}>
                  <div className="mfind-text">
                    <h3>{d.name}</h3>
                    <p>{d.result}</p>
                  </div>
                  {d.numbers && <div className="mfind-fig"><IntervalBar {...d.numbers} max={max} /></div>}
                </article>
              ))}
            </section>

            <section id="data" aria-labelledby="data-h">
              {head('data')}
              <dl className="facts">
                {data.dataFacts.map((d) => <div key={d.label}><dt>{d.label}</dt><dd>{d.value}</dd></div>)}
              </dl>
            </section>

            <section id="limits" aria-labelledby="limits-h">
              {head('limits')}
              <ul className="lims">{data.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
            </section>

            </>
          )}
        </div>
      </div>
    </div>
  );
}
