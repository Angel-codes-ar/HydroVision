import '../server/environment.js';
import supabase from './db-client.js';
import { evaluate } from '../server/model.js';

// Serving contract shared with ml.service. This handler is for the JavaScript host.
const ranges = {
  intensity: [0, 3000],
  rainfall: [0, 3000],
  frequency: [0, 500],
  drainage: [0, 2000],
  elevation: [-500, 9000],
  vulnerability: [0, 1],
};
function validate(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
  return Object.entries(ranges).every(([key, [min, max]]) => {
    const value = row[key];
    return value == null || (Number.isFinite(value) && value >= min && value <= max);
  });
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const zone = req.query?.zone;
      if (zone == null) {
        const { meta, engine } = evaluate([]);
        return res.status(200).json({ meta, engine });
      }
      if (!Number.isInteger(+zone) || +zone < 1) return res.status(400).json({ error: 'Invalid zone.' });
      const { data, error } = await supabase.from('rc_zones').select('*').eq('id', +zone).maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Monitoring zone not found.' });
      return res.status(200).json(evaluate([data]));
    }
    if (req.method === 'POST') {
      const samples = req.body?.samples;
      if (!Array.isArray(samples) || !samples.length || samples.length > 100)
        return res.status(400).json({ error: 'Provide 1 to 100 scenarios.' });
      if (!samples.every(validate))
        return res.status(422).json({ error: 'Check scenario inputs and allowed ranges.' });
      return res.status(200).json(evaluate(samples));
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Prediction API:', err);
    return res.status(500).json({ error: 'Unable to evaluate this scenario. Try again.' });
  }
}
