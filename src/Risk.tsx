import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ChartColumn,
  FlaskConical,
  MapPin,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react'
import { useData } from './contexts/store'
import {
  type Prediction,
  type Sample,
  type Zone,
  explain,
  factors,
  inspection,
  message,
  number,
  pct,
  predict,
  priority,
  title,
} from './lib/domain'
import { ErrorLine, Field, Notice, Progress, RiskBadge } from './ui'

function Performance() {
  const { model: m, engine } = useData()
  const avg = m.scores['macro avg']
  return (
    <div className="view-stack">
      <Notice>
        These metrics measure an 80/20 stratified split of simulated examples only. They do not establish
        real-world predictive accuracy. The model is not calibrated against observed incidents.
      </Notice>
      <section className="card panel">
        <div className="panel-head">
          <h2>Random Forest Classifier</h2>
          <span className="badge sufficient">{engine}</span>
        </div>
        <p>
          scikit-learn · {m.trees} trees · {number(m.train)} training rows · {number(m.test)} holdout
          rows. Missing values are replaced with medians learned from the training partition.
        </p>
        <div className="stats four metric-scores">
          <div>
            Holdout accuracy<b>{pct(m.accuracy)}</b>
          </div>
          <div>
            Macro precision<b>{pct(avg.precision)}</b>
          </div>
          <div>
            Macro recall<b>{pct(avg.recall)}</b>
          </div>
          <div>
            Macro F1<b>{pct(avg['f1-score'])}</b>
          </div>
        </div>
      </section>
      <div className="grid-even">
        <section className="card panel">
          <h2>Confusion matrix</h2>
          <small>Rows: actual classes · Columns: predicted classes</small>
          <div className="table-wrap">
            <table className="matrix">
              <thead>
                <tr>
                  <th>Actual</th>
                  {m.labels.map((l) => (
                    <th key={l}>{title(l)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {m.confusion.map((row, i) => (
                  <tr key={i}>
                    <th>{title(m.labels[i])}</th>
                    {row.map((n, j) => (
                      <td className={i === j ? 'correct' : ''} key={j}>
                        {n}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card panel">
          <h2>Global feature importance</h2>
          <small>Mean decrease in impurity across trees</small>
          <div className="importance-list">
            {m.features
              .map((f, i) => ({ f, value: m.importance[i] }))
              .sort((a, b) => b.value - a.value)
              .map(({ f, value }) => (
                <div key={f}>
                  <span>{factors[f].name}</span>
                  <Progress ratio={value} />
                  <b>{pct(value)}</b>
                </div>
              ))}
          </div>
        </section>
      </div>
      <section className="card panel table-card">
        <div className="panel-head">
          <h2>Test performance by class</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Class</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1 score</th>
                <th>Samples</th>
              </tr>
            </thead>
            <tbody>
              {m.labels.map((l) => {
                const row = m.scores[l]
                return (
                  <tr key={l}>
                    <td>
                      <RiskBadge level={l} />
                    </td>
                    <td>{pct(row.precision)}</td>
                    <td>{pct(row.recall)}</td>
                    <td>{pct(row['f1-score'])}</td>
                    <td>{row.support}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
function Outcome({ p, scenario }: { p: Prediction; scenario: boolean }) {
  const { model } = useData()
  return (
    <section className="card panel stack outcome scroll-mt-20" aria-live="polite">
      <div className="row between">
        <h2>{scenario ? 'Scenario prediction' : 'Predicted risk'}</h2>
        <RiskBadge level={p.level} />
      </div>
      <div className="row between">
        <span>Model confidence</span>
        <strong>{pct(p.confidence)}</strong>
      </div>
      <div className="probabilities">
        {model.labels.map((l) => (
          <div key={l} className={l}>
            <span>{title(l)}</span>
            <Progress ratio={p.probabilities[l]} />
            <b>{pct(p.probabilities[l])}</b>
          </div>
        ))}
      </div>
      <p>{explain(p)}</p>
      {p.imputed.length > 0 && (
        <small>
          Median values used:{' '}
          {p.imputed.map((k) => `${factors[k].name} ${number(p.values[k], 2)}`).join(', ')}.
        </small>
      )}
      <div>
        <h3>Top contributing factors</h3>
        <small>Change in {p.level} probability along decision paths, in percentage points.</small>
        <div className="details mt-3">
          {p.drivers.slice(0, 3).map((d) => (
            <div key={d.key}>
              <span>{factors[d.key].name}</span>
              <b>
                {d.contribution >= 0 ? '+' : ''}
                {number(d.contribution * 100)} pp
              </b>
            </div>
          ))}
        </div>
      </div>
      <div className={'inspection ' + p.level}>
        <ShieldCheck />
        <div>
          <b>{priority(p.level)} inspection</b>
          <p>{inspection(p.level)}</p>
        </div>
      </div>
    </section>
  )
}
function Scenario({ zone }: { zone: Zone }) {
  const { model } = useData()
  const [result, setResult] = useState<Prediction | null>(null),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setErr('')
    const input = new FormData(e.currentTarget)
    const values = Object.fromEntries(
      model.features.map((k) => [k, input.get(k) === '' ? null : Number(input.get(k))]),
    ) as Sample
    try {
      const response = await predict([values])
      setResult(response.predictions[0])
      setDirty(false)
      if (window.innerWidth <= 900)
        requestAnimationFrame(() =>
          document.querySelector('.outcome')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        )
    } catch (e) {
      setErr(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="grid-even scenario">
      <form
        onSubmit={submit}
        onChange={() => setDirty(true)}
        onReset={() => {
          setResult(null)
          setErr('')
          setDirty(false)
        }}
        className="card panel stack"
      >
        <div className="row between">
          <h2>Scenario inputs</h2>
          <button type="reset" className="text-link" disabled={busy}>
            <RotateCcw />
            Reset
          </button>
        </div>
        <small>
          Simulated readings for {zone.name}, {zone.city}. Edit any value to test a scenario. Leave a
          field blank to use its training median.
        </small>
        <fieldset disabled={busy} className="form-grid">
          {model.features.map((key) => {
            const f = factors[key]
            return (
              <Field key={key} label={f.name} hint={f.unit}>
                <input
                  name={key}
                  type="number"
                  min={f.min}
                  max={f.max}
                  step={key === 'frequency' ? 1 : 0.01}
                  defaultValue={zone[key]}
                  placeholder="Use median"
                />
              </Field>
            )
          })}
        </fieldset>
        <small>
          Vulnerability runs from 0 (least vulnerable) to 1 (most vulnerable). This scenario does not
          alter the mapped zone.
        </small>
        <ErrorLine text={err} />
        <button className="btn primary" disabled={busy}>
          <ScanSearch />
          {busy ? 'Predicting…' : 'Predict risk'}
        </button>
        {dirty && <small>Inputs changed. Run the prediction to update the result.</small>}
        <Link to={'/app/map?zone=' + zone.id} className="text-link">
          <MapPin />
          View original zone on map
          <ArrowRight />
        </Link>
      </form>
      <Outcome p={result || zone.prediction} scenario={!!result} />
    </div>
  )
}
export default function Risk() {
  const { areas } = useData()
  const [params, setParams] = useSearchParams()
  const performance = params.get('tab') === 'model'
  const zone = areas.find((z) => z.id === Number(params.get('zone'))) || areas[0]
  return (
    <div className="view-stack">
      <div className="row between wrap">
        <div className="segmented">
          <button
            className={performance ? '' : 'chosen'}
            onClick={() => setParams({ zone: String(zone.id) })}
          >
            <FlaskConical />
            Predictor
          </button>
          <button
            className={performance ? 'chosen' : ''}
            onClick={() => setParams({ tab: 'model', zone: String(zone.id) })}
          >
            <ChartColumn />
            Model evaluation
          </button>
        </div>
        {!performance && (
          <select
            aria-label="Monitoring zone"
            value={zone.id}
            onChange={(e) => setParams({ zone: e.target.value })}
          >
            {areas.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}, {z.city}
              </option>
            ))}
          </select>
        )}
      </div>
      {performance ? (
        <Performance />
      ) : (
        <>
          <Notice>
            Random Forest trained on synthetic data. These model outputs are planning examples, not
            observed waterlogging or public warnings.
          </Notice>
          <Scenario key={zone.id} zone={zone} />
        </>
      )}
    </div>
  )
}
