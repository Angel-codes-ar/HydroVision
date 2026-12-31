import { useState } from 'react'
import { Download, FileChartColumn } from 'lucide-react'
import { useData } from './contexts/store'
import {
  type Column,
  atZone,
  condition,
  downloadCSV,
  forecast,
  gross,
  monthly,
  number,
  priority,
  remaining,
  sum,
  title,
  usable,
} from './lib/domain'
import { Notice } from './ui'
import { NoSites } from './Buildings'

const choices = {
  usage: 'Water consumption',
  harvest: 'Rainwater harvesting',
  shortage: 'Shortage forecast',
  risk: 'Environmental risk',
  locations: 'Location comparison',
}
export default function Reports() {
  const { areas, sites, zones, workspace, building, city, notify } = useData()
  const [choice, setChoice] = useState<keyof typeof choices>('usage')
  const [period, setPeriod] = useState('')
  const months = monthly(sites),
    filter = months.some((m) => m.key === period) ? period : ''
  const target = workspace.target_days
  let headings: string[], rows: Column[][], description: string
  const base = (b: (typeof sites)[number]) => [
    b.name,
    atZone(b, zones).city,
    b.sample ? 'Example' : 'Registered',
  ]
  const included = (b: (typeof sites)[number]) => b.records.filter((r) => r.date.startsWith(filter))
  if (choice === 'usage') {
    headings = [
      'Building',
      'City',
      'Record type',
      'Consumption (L)',
      'Daily baseline (L)',
      'Occupants',
      'Recorded days',
    ]
    rows = sites.map((b) => {
      const r = included(b).filter((l) => l.usage !== null)
      return [
        ...base(b),
        sum(r, (l) => l.usage || 0),
        b.consumption,
        b.occupants,
        sum(
          r.filter((l) => l.kind === 'summary'),
          (l) => l.days,
        ) + new Set(r.filter((l) => l.kind === 'usage').map((l) => l.date)).size,
      ]
    })
    description =
      'Recorded consumption totals for the selected period. The daily baseline comes from the building profile.'
  } else if (choice === 'harvest') {
    headings = [
      'Building',
      'City',
      'Record type',
      'Recorded rain (mm)',
      'Collected (L)',
      'Zone rain (mm, simulated)',
      'Event potential (L)',
      'Usable now (L)',
    ]
    rows = sites.map((b) => {
      const rain = atZone(b, zones).rainfall
      return [
        ...base(b),
        sum(included(b), (r) => r.rainfall || 0),
        sum(included(b), (r) => r.collected),
        rain,
        gross(b, rain),
        usable(b, rain),
      ]
    })
    description =
      'Recorded totals use the selected period. Event potential and usable water use the simulated 24-hour zone rainfall and current tank space.'
  } else if (choice === 'shortage') {
    headings = [
      'Building',
      'City',
      'Record type',
      'Available (L)',
      'Forecast (L/day)',
      `Demand (${target} days, L)`,
      'Days left',
      'Status',
    ]
    rows = sites.map((b) => [
      ...base(b),
      b.storage,
      forecast(b),
      forecast(b) * target,
      remaining(b),
      condition(remaining(b), target),
    ])
    description =
      'Moving average of up to seven logged days, or the registered baseline if readings are unavailable.'
  } else if (choice === 'risk') {
    headings = [
      'Zone',
      'City',
      'Inputs',
      'Rain (mm)',
      'Drainage (mm/h)',
      'Model risk',
      'Confidence (%)',
      'Inspection',
    ]
    rows = areas.map((z) => [
      z.name,
      z.city,
      'Simulated',
      z.rainfall,
      z.drainage,
      title(z.prediction.level),
      z.prediction.confidence * 100,
      priority(z.prediction.level),
    ])
    description =
      'Model-generated classifications from synthetic inputs, not observed events or warnings.'
  } else {
    headings = [
      'City',
      'Zones',
      'Low',
      'Moderate',
      'High',
      'Mean high probability (%)',
      'Buildings',
      'Available (L)',
      'Inputs',
    ]
    rows = [...new Set(areas.map((z) => z.city))].map((c) => {
      const places = areas.filter((z) => z.city === c),
        bs = sites.filter((b) => atZone(b, zones).city === c)
      return [
        c,
        places.length,
        places.filter((z) => z.prediction.level === 'low').length,
        places.filter((z) => z.prediction.level === 'moderate').length,
        places.filter((z) => z.prediction.level === 'high').length,
        (sum(places, (z) => z.prediction.probabilities.high) * 100) / places.length,
        bs.length,
        sum(bs, (b) => b.storage),
        'Simulated risk',
      ]
    })
    description =
      'Compare modelled risk counts and average high-class probabilities by city. Choose All cities for a national comparison.'
  }
  return (
    <div className="view-stack">
      <div className="card panel">
        <div className="row between wrap">
          <div className="site-line">
            <span className="tile blue">
              <FileChartColumn />
            </span>
            <div>
              <h2>Reports</h2>
              <small>
                {building?.name || city || 'All cities'} · {rows.length} rows
              </small>
            </div>
          </div>
          <button
            className="btn primary compact"
            disabled={!rows.length}
            onClick={() => {
              downloadCSV(
                choice + (filter && (choice === 'usage' || choice === 'harvest') ? '-' + filter : ''),
                [headings, ...rows],
              )
              notify('CSV export ready')
            }}
          >
            <Download />
            Export CSV
          </button>
        </div>
        <div className="report-tabs">
          {Object.entries(choices).map(([key, name]) => (
            <button
              key={key}
              className={choice === key ? 'current' : ''}
              onClick={() => setChoice(key as keyof typeof choices)}
            >
              {name}
            </button>
          ))}
        </div>
        <select
          aria-label="Report type"
          className="mobile-reports"
          value={choice}
          onChange={(e) => setChoice(e.target.value as keyof typeof choices)}
        >
          {Object.entries(choices).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {rows.length ? (
        <section className="card panel table-card">
          <div className="panel-head">
            <h2>{choices[choice]}</h2>
            {(choice === 'usage' || choice === 'harvest') && (
              <select
                className="small-select"
                aria-label="Report period"
                value={filter}
                onChange={(e) => setPeriod(e.target.value)}
              >
                <option value="">All records</option>
                {months.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="table-wrap report-list">
            <table>
              <thead>
                <tr>
                  {headings.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((v, k) => (
                      <td key={k} data-label={headings[k]}>
                        {typeof v === 'number' ? number(v, 2) : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <NoSites />
      )}
      <Notice>{description}</Notice>
    </div>
  )
}
