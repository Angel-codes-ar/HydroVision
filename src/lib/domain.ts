export type Level = 'low' | 'moderate' | 'high'
export const factors = {
  intensity: { name: 'Rainfall intensity', unit: 'mm/h', min: 0, max: 3000 },
  rainfall: { name: '24-hour rainfall', unit: 'mm', min: 0, max: 3000 },
  frequency: { name: 'Past waterlogging', unit: 'events / 5 yrs', min: 0, max: 500 },
  drainage: { name: 'Drainage capacity', unit: 'mm/h', min: 0, max: 2000 },
  elevation: { name: 'Elevation', unit: 'm', min: -500, max: 9000 },
  vulnerability: { name: 'Drainage vulnerability', unit: '0–1', min: 0, max: 1 },
}
export type Factor = keyof typeof factors
export type Inputs = Record<Factor, number>
export type Sample = Record<Factor, number | null>
export type Prediction = {
  level: Level
  confidence: number
  probabilities: Record<Level, number>
  drivers: { key: Factor; contribution: number; value: number }[]
  imputed: Factor[]
  values: Inputs
}
export type Model = {
  features: Factor[]
  labels: Level[]
  train: number
  test: number
  trees: number
  importance: number[]
  accuracy: number
  confusion: number[][]
  scores: Record<string, { precision: number; recall: number; 'f1-score': number; support: number }>
}
export type ZoneRow = Inputs & {
  id: number
  name: string
  city: string
  lat: number
  lng: number
  pin_x: number | null
  pin_y: number | null
}
export type Zone = ZoneRow & { prediction: Prediction }
export const roofs = { concrete: 0.85, metal: 0.9, tiled: 0.8, other: 0.7 }
export type Roof = keyof typeof roofs
export type Reading = {
  date: string
  kind: 'storage' | 'summary' | 'usage' | 'harvest'
  days: number
  usage: number | null
  rainfall: number | null
  collected: number
  storage: number
}
export type Building = {
  id: number
  version: number
  name: string
  location: string
  zone_id: number
  lat: number
  lng: number
  area: number
  roof: Roof
  capacity: number
  storage: number
  consumption: number
  occupants: number
  records: Reading[]
  sample: boolean
}
export type Workspace = { id: string; name: string; target_days: number }
export const number = (n: number, digits = 1) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits }).format(n)
export const litres = (n: number) => `${number(n, 2)} L`
export const pct = (fraction: number) => `${number(fraction * 100, 1)}%`
export const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const dateLabel = (s: string, month = false) =>
  new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    ...(month
      ? { month: 'short', year: 'numeric' }
      : { day: 'numeric', month: 'short', year: 'numeric' }),
  })
export const message = (err: unknown) => (err instanceof Error ? err.message : 'Please try again.')
export const sum = <T>(rows: T[], field: (item: T) => number) =>
  rows.reduce((v, row) => v + field(row), 0)
export const gross = (b: Building, rain: number) => Math.round(b.area * roofs[b.roof] * rain * 100) / 100
export const usable = (b: Building, rain: number) => Math.min(gross(b, rain), b.capacity - b.storage)
export const atZone = (b: Building, zones: Zone[]) => zones.find((z) => z.id === b.zone_id)!
export const priority = (level: Level) =>
  ({ low: 'Routine', moderate: 'Elevated', high: 'Urgent' })[level]
export const inspection = (level: Level) =>
  ({
    low: 'Include in the next routine inlet and drainage check.',
    moderate: 'Inspect curb inlets and remove obstructions before the next heavy rain.',
    high: 'Prioritise a field check of low points, drain outlets and pump readiness.',
  })[level]
export function explain(p: Prediction) {
  const d = p.values.intensity - p.values.drainage
  const top = p.drivers
    .slice(0, 2)
    .map((x) => factors[x.key].name.toLowerCase())
    .join(' and ')
  return `Rain intensity ${d === 0 ? 'matches' : `is ${number(Math.abs(d))} mm/h ${d > 0 ? 'above' : 'below'}`} drainage capacity. The strongest signals for this ${p.level} classification are ${top}.`
}
export function dailyUsage(b: Building) {
  const days = new Map<string, number>()
  for (const r of b.records)
    if (r.usage !== null && r.kind === 'usage') days.set(r.date, (days.get(r.date) || 0) + r.usage)
  return [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([date, usage]) => ({ date, usage }))
}
export function forecast(b: Building) {
  const logs = dailyUsage(b)
  return logs.length ? sum(logs, (r) => r.usage) / logs.length : b.consumption
}
export const remaining = (b: Building) => b.storage / forecast(b)
export function condition(days: number, target: number) {
  return days < target / 2 ? 'Critical' : days < target ? 'Warning' : 'Sufficient'
}
export function monthly(sites: Building[]) {
  const grouped = new Map<
    string,
    {
      usage: number
      collected: number
      storage: Map<number, number>
      rainfall: number
      reporting: Set<number>
    }
  >()
  for (const b of sites)
    for (const r of b.records) {
      const key = r.date.slice(0, 7)
      const m = grouped.get(key) || {
        usage: 0,
        collected: 0,
        storage: new Map<number, number>(),
        rainfall: 0,
        reporting: new Set<number>(),
      }
      m.usage += r.usage || 0
      m.collected += r.collected
      m.rainfall += r.rainfall || 0
      m.storage.set(b.id, r.storage)
      if (r.rainfall !== null) m.reporting.add(b.id)
      grouped.set(key, m)
    }
  return [...grouped]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, m]) => ({
      key,
      label: dateLabel(key + '-01', true),
      month: dateLabel(key + '-01', true).split(' ')[0],
      usage: m.usage,
      collected: m.collected,
      storage: sum([...m.storage.values()], (v) => v),
      rainfall: m.rainfall / Math.max(1, m.reporting.size),
    }))
}
export type Column = string | number
export function downloadCSV(name: string, rows: Column[][]) {
  const escape = (value: Column) => {
    const text =
      typeof value === 'number'
        ? String(+value.toFixed(3))
        : /^\s*[=+\-@]/.test(value)
          ? "'" + value
          : value
    return `"${text.replaceAll('"', '""')}"`
  }
  const blob = new Blob(['\uFEFF' + rows.map((r) => r.map(escape).join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `HydroVision-${name}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 500)
}
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch('/api/' + path, init)
  const body = await res.json().catch(() => null)
  if (!res.ok || !body)
    throw new Error(body?.error || 'Could not connect to HydroVision. Please try again.')
  return body
}
export async function predict(samples: Sample[]) {
  const init = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ samples }),
  }
  type Result = { predictions: Prediction[]; meta: Model; engine: string }
  return request<Result>('predict', init)
}
