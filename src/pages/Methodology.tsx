import { Link } from 'react-router-dom';
import type { MethodologyFile } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { Bar, Card, Empty, ErrorBox, LabelBadge, Loading, PageHeader } from '../components/ui';
import { ForestChart } from '../components/Charts';


export default function Methodology() {
  const index = useIndex();
  const { data, error, loading, retry } = useJson<MethodologyFile>('methodology.json');
  const forcedEmpty = useForcedEmpty();
  return (
    <>
      <PageHeader title="Methodology" sub="Every claim the app makes, its tested gain and 95% range, and the ideas we tested and dropped. Check us." />
      {loading && <Loading what="methodology" />}
      {error && <ErrorBox message={error} onRetry={retry} />}
      {data && forcedEmpty && <Empty title="No methodology data" />}
      {data && !forcedEmpty && (
        <>
          <Card title="How it works">
            <ol className="steps">
              {data.steps.map((s) => <li key={s.title}><strong>{s.title}.</strong> {s.body}</li>)}
            </ol>
          </Card>

          <Card title="Tested findings" aside={<span className="chip warn">Figures pending verification by the estimates owner</span>}>
            <div className="findings">
              {data.findings.map((f) => (
                <div className="finding" key={f.id}>
                  <h3>{f.title}</h3>
                  <p className="big">{f.value} {f.interval && <span className="muted small">{f.interval}</span>}</p>
                                    {f.id === 'reuse' && (
                    <div className="compare">
                      <span>Observed <strong>{data.persistence.observed}</strong></span><Bar value={0.51} label="Observed 51%" />
                      <span>League <strong>{data.persistence.league}</strong></span><Bar value={0.15} tone="muted" label="League 15%" />
                    </div>
                  )}
                  <p className="small">{f.detail}</p>
                </div>
              ))}
            </div>
            <ForestChart
              title="Tested gains in predicting top-5 sentinel spots (percentage points, 95% range)"
              unit="points" max={5}
              rows={[...data.findings.filter((f) => f.numbers).map((f) => ({ label: f.title.length > 38 ? `${f.title.slice(0, 36)}…` : f.title, ...f.numbers! })), ...data.dropped.filter((d) => d.numbers).map((d) => ({ label: `${d.name} (dropped)`, ...d.numbers! }))]}
            />
            <p className="notice"><strong>Limitation of the 51% vs 15% finding.</strong> {data.persistence.caveat}</p>
          </Card>

          <Card title="Tested and dropped" aside={<span className="chip">Not implemented</span>}>
            <ul className="plain">
              {data.dropped.map((d) => <li key={d.name}><strong>{d.name}.</strong> {d.result}</li>)}
            </ul>
          </Card>

          <Card title={index.demo ? 'What each label means (demo rules)' : 'What each label means (rule used in this build)'}>
            <ul className="plain">{data.labelRules.map((l) => <li key={l.label}><LabelBadge label={l.label} showCount={false} /> {l.rule}</li>)}</ul>
          </Card>

          <Card title="The data behind it">
            <table className="table compact"><tbody>{data.dataFacts.map((d) => <tr key={d.label}><th>{d.label}</th><td>{d.value}</td></tr>)}</tbody></table>
          </Card>

          <Card title="Limitations and what we don't claim">
            <ul className="plain">{data.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
          </Card>
          <p className="muted small">How well findings like these held up in past matches is on the <Link to="/track-record">Track record</Link> page.</p>
        </>
      )}
    </>
  );
}
