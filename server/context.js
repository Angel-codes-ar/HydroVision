import { createClient } from '@supabase/supabase-js';

export const coefficient = { concrete: 0.85, metal: 0.9, tiled: 0.8, other: 0.7 };
export const rounded = (value) => Math.round(value * 100) / 100;
export const problem = (statusCode, message) => Object.assign(new Error(message), { statusCode });
export function failure(err, res) {
  if (!err.statusCode) console.error('HydroVision API:', err);
  return res
    .status(err.statusCode || 500)
    .json({ error: err.statusCode ? err.message : 'Could not access your data. Please try again.' });
}

export async function actor(req, service) {
  const authorization = req.headers.authorization || '';
  const scoped = (headers) =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      global: { headers },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  if (
    /^Guest [a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(authorization)
  ) {
    const key = authorization.slice(6);
    return { id: 'guest-' + key, userId: null, db: scoped({ 'x-rc-workspace': key }) };
  }
  if (!authorization.startsWith('Bearer ')) throw problem(401, 'Sign in or open a demo workspace.');
  const {
    data: { user },
    error,
  } = await service.auth.getUser(authorization.slice(7));
  if (error || !user) throw problem(401, 'Please sign in again to reopen your workspace.');
  const db = scoped({ Authorization: authorization });
  return { id: user.id, userId: user.id, db, demo: user.email === 'demo@raincheck.example' };
}

// The starter portfolio stores six simulated monthly profiles and a week of daily readings.
function sampleHistory(building) {
  const { months, week } = building.records;
  const now = new Date();
  const date = (delta, day) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + delta, day));
  const iso = (d) => d.toISOString().slice(0, 10);
  const cutoff = date(0, now.getUTCDate() - week.length - 1);
  const records = [];
  let previous = building.capacity / 2;
  function add(d, days, usage, rainfall, storage) {
    const gross = rainfall * building.area * coefficient[building.roof];
    const collected = rounded(Math.min(gross, building.capacity - previous + (days > 1 ? usage : 0)));
    records.push({
      date: iso(d),
      days,
      usage,
      rainfall,
      collected,
      storage,
      kind: days > 1 ? 'summary' : 'usage',
    });
    previous = storage;
  }
  months.forEach(([daily, rain, storage], i) => {
    const shift = i + 1 - months.length;
    if (date(shift, 1) > cutoff) return;
    const end = date(shift + 1, 0);
    const d = cutoff < end ? cutoff : end;
    const days = d.getUTCDate();
    add(d, days, daily * days, rounded((rain * days) / end.getUTCDate()), storage);
  });
  week.forEach(([used, rain, stored], i) =>
    add(date(0, now.getUTCDate() + i - week.length), 1, used, rain, stored),
  );
  return records;
}

export async function copyExamples(who, service) {
  const { data, error } = await service
    .from('rc_buildings')
    .select('*')
    .eq('workspace_id', 'starter')
    .order('id');
  if (error) throw error;
  const rows = data.map((row) => {
    const item = {
      ...row,
      workspace_id: who.id,
      user_id: who.userId,
      records: sampleHistory(row),
      sample: true,
    };
    delete item.id;
    return item;
  });
  const result = await who.db.from('rc_buildings').insert(rows).select('*');
  if (result.error) throw result.error;
  return result.data;
}
