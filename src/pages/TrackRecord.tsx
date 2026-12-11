import { Link } from 'react-router-dom';
import type { TrackRecordFile } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { fmtDate, LABELS, pct } from '../lib/format';
import { summariseTrack } from '../lib/track';
import { GroupedBars, Scatter } from '../components/Charts';
import { Bar, Card, Empty, ErrorBox, LabelBadge, Loading, PageHeader } from '../components/ui';

export default function TrackRecord() {
  const index = useIndex();
  const { data, error, loading, retry } = useJson<TrackRecordFile>('trackrecord.json');
  const forcedEmpty = useForcedEmpty();
  const sum = data ? summariseTrack(data) : undefined;
  return (
    <>
      <PageHeader title="Track record" sub="What Cold Read said before past matches, next to what happened. Misses included." />
      <p className="notice">{index.demo
        ? 'Placeholder demo numbers. They show how this page will look once real backtests are supplied.'
        : 'Computed from the local GRID data: for each Cloud9 game, the opponent\u2019s habits were rebuilt from earlier games only, then compared with what they did in that game.'}</p>
      {loading && <Loading what="track record" />}
      {error && <ErrorBox message={error} onRetry={retry} />}
      {data && forcedEmpty && <Empty title="No track record yet" />}
      {data && sum && !forcedEmpty && (
        <>
          <div className="statrow">
            <div className="stat"><span className="big">{pct(sum.rate)}</span><span>hit rate</span><span className="muted small">{sum.hits} of {sum.total} findings</span></div>
            {(['habit', 'standard', 'too_few'] as const).map((l) => (
              <div className="stat" key={l}>
                <span className="big">{sum.byLabel[l].total ? pct(sum.byLabel[l].hits / sum.byLabel[l].total) : '–'}</span>
                <span>{LABELS[l].text}</span>
                <span className="muted small">{sum.byLabel[l].hits} of {sum.byLabel[l].total}</span>
              </div>
            ))}
            <div className="stat"><span className="big">{data.matches.length}</span><span>matches</span><span className="muted small">small sample</span></div>
          </div>

          <Card title="How this was tested">
            <p>{data.howTested}</p>
            <p><strong>Hit rule.</strong> {data.hitRule}</p>
            <p className="muted small">Method and tested gains: <Link to="/methodology">Methodology</Link>.</p>
          </Card>

          <Card title="Charts">
            <div className="charts2">
              <Scatter
                title="Predicted vs actual share of rounds, every finding"
                tolerance={0.1}
                points={data.matches.flatMap((m) => m.findings.map((f) => ({ x: f.predictedShare, y: f.actualShare, hit: f.hit, tip: `${m.opponent}: ${f.text} (${f.side}), predicted ${pct(f.predictedShare)}, actual ${pct(f.actualShare)}` })))}
              />
              <GroupedBars
                title="Hit rate by label"
                orientation="vertical" max={1}
                rows={(['habit', 'standard', 'too_few'] as const).map((l) => ({
                  label: LABELS[l].text, note: `${sum.byLabel[l].hits} of ${sum.byLabel[l].total}`,
                  values: [sum.byLabel[l].total ? sum.byLabel[l].hits / sum.byLabel[l].total : 0],
                }))}
                series={[{ name: 'Share of findings that held up', color: '#0f6b66' }]}
              />
            </div>
          </Card>

          {data.matches.map((m) => {
            const map = index.maps.find((x) => x.id === m.mapId);
            const hits = m.findings.filter((f) => f.hit).length;
            return (
              <Card key={m.id} title={`${m.opponent} · ${map?.name}`} aside={<span className="muted small">{fmtDate(m.date)} · {hits} of {m.findings.length} held up</span>}>
                <table className="table">
                  <thead><tr><th>Finding</th><th>Side</th><th>Label</th><th>Predicted</th><th>Actual</th><th className="num">Rounds</th><th>Result</th></tr></thead>
                  <tbody>
                    {m.findings.map((f) => (
                      <tr key={f.text + f.side} className={f.hit ? '' : 'row-miss'}>
                        <td>{f.text}</td>
                        <td>{f.side}</td>
                        <td><LabelBadge label={f.label} showCount={false} /></td>
                        <td className="barcell"><Bar value={f.predictedShare} max={0.6} tone="muted" label={`Predicted ${pct(f.predictedShare)}`} /><span>{pct(f.predictedShare)}</span></td>
                        <td className="barcell"><Bar value={f.actualShare} max={0.6} label={`Actual ${pct(f.actualShare)}`} /><span>{pct(f.actualShare)}</span></td>
                        <td className="num">{f.rounds}</td>
                        <td>{f.hit ? <span className="res hit">✓ Hit</span> : <span className="res miss">✗ Miss</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            );
          })}
          <p className="muted small">Bars: grey = predicted, dark = actual (full scale = 60% of rounds).</p>
        </>
      )}
    </>
  );
}
