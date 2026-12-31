import '../server/environment.js';
import supabase from './db-client.js';
import { actor, copyExamples, failure, problem } from '../server/context.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const who = await actor(req, supabase);
    const { db, id, userId } = who;
    if (req.method === 'GET') {
      const get = () => db.from('rc_workspaces').select('*').eq('id', id).maybeSingle();
      const found = await get();
      if (found.error) throw found.error;
      if (found.data) return res.status(200).json(found.data);
      const { data, error } = await db
        .from('rc_workspaces')
        .insert({
          id,
          user_id: userId,
          name: userId ? 'My workspace' : 'Demo workspace',
          target_days: 7,
        })
        .select('*')
        .single();
      if (error?.code === '23505') {
        const existing = await get();
        if (existing.data) return res.status(200).json(existing.data);
      }
      if (error) throw error;
      if (!userId || who.demo) {
        try {
          await copyExamples(who, supabase);
        } catch (err) {
          await db.from('rc_workspaces').delete().eq('id', id);
          throw err;
        }
      }
      return res.status(200).json(data);
    }
    if (req.method === 'POST') {
      const { count, error } = await db
        .from('rc_buildings')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', id);
      if (error) throw error;
      if (count) throw problem(409, 'Examples can only be imported into an empty workspace.');
      return res.status(201).json(await copyExamples(who, supabase));
    }
    if (req.method === 'PUT') {
      const name = String(req.body?.name || '').trim();
      const days = Number(req.body?.target_days);
      if (!name || name.length > 50) throw problem(400, 'Use a workspace name up to 50 characters.');
      if (!Number.isInteger(days) || days < 3 || days > 30)
        throw problem(400, 'Choose a reserve of 3 to 30 days.');
      const { data, error } = await db
        .from('rc_workspaces')
        .update({ name, target_days: days })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      return res.status(200).json(data);
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return failure(err, res);
  }
}
