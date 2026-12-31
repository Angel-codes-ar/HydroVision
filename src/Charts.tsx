import { useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { type Building, monthly, number, forecast, dailyUsage } from './lib/domain'

const metrics = {
  usage: { name: 'Consumption', color: '#2563EB' },
  collected: { name: 'Collection', color: '#43A878' },
  rainfall: { name: 'Rainfall', color: '#329BD9' },
  storage: { name: 'Tank storage', color: '#173B72' },
}
const axis = { axisLine: false, tickLine: false, tick: { fill: '#718096', fontSize: 11 }, tickMargin: 9 }
const tick = (v: number) =>
  v >= 1e6 ? number(v / 1e6) + 'M' : v >= 1e3 ? number(v / 1e3) + 'k' : number(v)
const tooltip = {
  contentStyle: {
    border: '1px solid #E3EBF2',
    borderRadius: 12,
    fontSize: 12,
    boxShadow: '0 8px 24px #173b7212',
  },
  cursor: { stroke: '#BDD4F4', strokeDasharray: '4 4' },
}
export function WaterChart({ sites }: { sites: Building[] }) {
  const [metric, setMetric] = useState<'both' | keyof typeof metrics>('both')
  const data = monthly(sites).slice(-6)
  const keys = metric === 'both' ? (['usage', 'collected'] as const) : [metric]
  const unit = metric === 'rainfall' ? 'mm' : 'L'
  return (
    <section className="panel card trend-card">
      <div className="panel-head">
        <div>
          <h2>Monthly trends</h2>
          <small>Up to six months of records</small>
        </div>
        <select
          className="small-select"
          aria-label="Chart metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value as typeof metric)}
        >
          <option value="both">Usage vs collection</option>
          {Object.entries(metrics).map(([k, v]) => (
            <option key={k} value={k}>
              {v.name}
            </option>
          ))}
        </select>
      </div>
      <div className="legend">
        {keys.map((k) => (
          <span key={k}>
            <i style={{ background: metrics[k].color }} />
            {metrics[k].name} ({unit})
          </span>
        ))}
      </div>
      <div className="chart-space">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ left: -6, right: 18, top: 12, bottom: 4 }}>
            <defs>
              {keys.map((k) => (
                <linearGradient key={k} id={'fill-' + k} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={metrics[k].color} stopOpacity={0.2} />
                  <stop offset="98%" stopColor={metrics[k].color} stopOpacity={0.01} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke="#E5EDF4" vertical={false} strokeDasharray="4 4" />
            <XAxis dataKey="month" {...axis} />
            <YAxis {...axis} width={56} tickFormatter={tick} />
            <Tooltip
              {...tooltip}
              labelFormatter={(_, items) => items[0]?.payload?.label}
              formatter={(v) => number(Number(v), 2) + ' ' + unit}
            />
            {keys.map((k) => (
              <Area
                type="monotone"
                key={k}
                name={metrics[k].name}
                dataKey={k}
                stroke={metrics[k].color}
                strokeWidth={2.6}
                fill={'url(#fill-' + k + ')'}
                dot={{ r: 3.6, fill: '#fff', strokeWidth: 2 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {metric === 'rainfall' ? (
        <small>Recorded monthly rain, averaged across reporting buildings.</small>
      ) : metric === 'storage' ? (
        <small>Sum of the last recorded levels in each month.</small>
      ) : !sites.some((b) => b.records.some((r) => r.usage !== null || r.rainfall !== null)) ? (
        <small>Log consumption or collection to start your trend.</small>
      ) : null}
    </section>
  )
}
export function DemandChart({ site }: { site: Building }) {
  const logs = dailyUsage(site)
  const average = forecast(site)
  const data = [
    ...logs.map((log, i) => ({
      label: log.date.slice(5),
      usage: log.usage,
      estimate: i === logs.length - 1 ? average : null,
    })),
    ...Array.from({ length: 7 }, (_, i) => ({
      label: '+' + (i + 1) + 'd',
      usage: null,
      estimate: average,
    })),
  ]
  return (
    <section className="card panel trend-card">
      <h2>Demand outlook</h2>
      <small>
        {site.name} ·{' '}
        {logs.length ? 'last ' + logs.length + ' logged days (MM-DD)' : 'registered baseline'} and next 7
        days
      </small>
      <div className="legend mt-5">
        <span>
          <i className="bg-blue-500" />
          Actual use (L)
        </span>
        <span>
          <i className="bg-emerald-500" />
          Forecast (L)
        </span>
      </div>
      <div className="chart-space">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ left: -5, right: 14, top: 12, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="#E5EDF4" strokeDasharray="4 4" />
            <XAxis dataKey="label" {...axis} />
            <YAxis {...axis} tickFormatter={tick} />
            <Tooltip {...tooltip} formatter={(v) => number(Number(v)) + ' L'} />
            <Bar
              dataKey="usage"
              name="Consumption"
              maxBarSize={25}
              fill="#76AAFA"
              radius={[5, 5, 0, 0]}
            />
            <Line
              name="Forecast"
              dataKey="estimate"
              stroke="#229767"
              strokeDasharray="5 3"
              strokeWidth={2.6}
              dot={{ r: 3 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
