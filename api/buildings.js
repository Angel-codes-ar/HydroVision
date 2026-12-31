import '../server/environment.js';
import supabase from './db-client.js';
import { actor, failure, problem, coefficient, rounded } from '../server/context.js';

function number(value, name, min, max, integer = false) {
  const n = Number(value);
  if (
    value === '' ||
    value == null ||
    !Number.isFinite(n) ||
    (integer && !Number.isInteger(n)) ||
    n < min ||
    n > max
  )
    throw problem(400, `${name} must be between ${min} and ${max}.`);
  return n;
}
function fields(body) {
  const name = String(body.name || '').trim();
  const location = String(body.location || '').trim();
  if (!name || name.length > 80 || !location || location.length > 140)
    throw problem(400, 'Enter a building name and location.');
  if (!Object.hasOwn(coefficient, body.roof)) throw problem(400, 'Choose a roof type.');
  const capacity = number(body.capacity, 'Tank capacity', 1, 1e10);
  return {
    name,
    location,
    capacity,
    storage: number(body.storage, 'Current storage', 0, capacity),
    area: number(body.area, 'Roof area', 0.01, 1e7),
    roof: body.roof,
    consumption: number(body.consumption, 'Daily consumption', 0.01, 1e9),
    occupants: number(body.occupants, 'Occupants', 1, 1e7, true),
    zone_id: number(body.zone_id, 'Monitoring zone', 1, 1e8, true),
    lat: number(body.lat, 'Latitude', -90, 90),
    lng: number(body.lng, 'Longitude', -180, 180),
  };
}
const reading = (storage, extra = {}) => ({
  date: new Date().toISOString().slice(0, 10),
  storage,
  days: 1,
  usage: null,
  rainfall: null,
  collected: 0,
  kind: 'storage',
  ...extra,
});
function updateFields(body, site) {
  if (body.action === 'edit') {
    const next = fields(body);
    if (next.storage !== site.storage) next.records = [...site.records, reading(next.storage)];
    return next;
  }
  let log;
  if (body.action === 'storage') log = reading(number(body.storage, 'Storage', 0, site.capacity));
  else if (body.action === 'usage' || body.action === 'harvest') {
    const usage = body.action === 'usage' ? number(body.usage, 'Usage', 0.01, 1e9) : null;
    const rainfall = number(body.rainfall, 'Rainfall', usage === null ? 0.01 : 0, 3000);
    const collected = rounded(
      Math.min(site.capacity - site.storage, site.area * rainfall * coefficient[site.roof]),
    );
    const calculated = Math.max(0, rounded(site.storage + collected - (usage || 0)));
    const storage =
      usage !== null && body.storage != null && body.storage !== ''
        ? number(body.storage, 'Storage', 0, site.capacity)
        : calculated;
    log = reading(storage, { usage, collected, rainfall, kind: body.action });
  } else throw problem(400, 'Choose a valid building action.');
  return { storage: log.storage, records: [...site.records, log] };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const { db, id: scope, userId } = await actor(req, supabase);
    const body = req.body || {};
    if (req.method === 'GET') {
      const { data, error } = await db
        .from('rc_buildings')
        .select('*')
        .eq('workspace_id', scope)
        .order('id');
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'POST') {
      const site = fields(body);
      const { data, error } = await db
        .from('rc_buildings')
        .insert({ ...site, workspace_id: scope, user_id: userId, records: [reading(site.storage)] })
        .select('*')
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }
    if (req.method === 'PUT' || req.method === 'DELETE') {
      const id = number(body.id, 'Building ID', 1, 2147483647, true);
      const version = number(body.version, 'Version', 1, 2147483647, true);
      const match = (q) => q.eq('id', id).eq('workspace_id', scope).eq('version', version);
      const old = await match(db.from('rc_buildings').select('*')).maybeSingle();
      if (old.error) throw old.error;
      if (!old.data) throw problem(409, 'This building changed. Refresh before editing it again.');
      const table = db.from('rc_buildings');
      const operation =
        req.method === 'PUT'
          ? table.update({ ...updateFields(body, old.data), version: version + 1 })
          : table.delete();
      const { data, error } = await match(operation).select('*').maybeSingle();
      if (error) throw error;
      if (!data) throw problem(409, 'Another update was saved. Refresh and try again.');
      return res.status(200).json(data);
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return failure(err, res);
  }
}
