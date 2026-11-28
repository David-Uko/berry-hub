import { Router } from 'express';
import { admin, getCaller } from '../supabase.js';

const router = Router();

// Every /admin route requires a signed-in user whose profile role is 'admin'.
router.use(async (req, res, next) => {
  const caller = await getCaller(req);
  if (!caller) return res.status(401).json({ error: 'sign in required' });
  if (caller.profile?.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  req.caller = caller;
  next();
});

// Sellers waiting for approval
router.get('/businesses/pending', async (_req, res) => {
  const { data, error } = await admin
    .from('businesses')
    .select('id, name, city, contact_email, phone, created_at, owner:profiles!businesses_owner_id_fkey(display_name)')
    .eq('status', 'pending')
    .order('created_at');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Approve / reject / pause a seller
router.post('/businesses/:id/status', async (req, res) => {
  const status = req.body?.status;
  if (!['active', 'rejected', 'paused', 'pending'].includes(status)) return res.status(400).json({ error: 'invalid status' });
  const { data, error } = await admin.from('businesses').update({ status }).eq('id', req.params.id).select('id, name, status').single();
  if (error) return res.status(400).json({ error: error.message });
  console.log(`[admin] ${req.caller.user.email} set ${data.name} -> ${status}`);
  res.json(data);
});

// Open reports
router.get('/reports', async (_req, res) => {
  const { data, error } = await admin.from('reports').select('*').in('status', ['open', 'reviewing']).order('created_at');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

router.post('/reports/:id/resolve', async (req, res) => {
  const status = req.body?.status === 'dismissed' ? 'dismissed' : 'resolved';
  const { data, error } = await admin
    .from('reports')
    .update({ status, resolved_by: req.caller.user.id, resolved_at: new Date().toISOString() })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

export default router;
