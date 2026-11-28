import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { admin, getCaller } from '../supabase.js';

const router = Router();

const EVENT_NAMES = new Set([
  'profile_view', 'product_view', 'save', 'message_start',
  'call_tap', 'website_tap', 'directions_tap', 'search', 'impression',
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT_UA = /bot|crawler|spider|curl|wget|python-requests|headless/i;
const isUuid = (v) => typeof v === 'string' && UUID.test(v);
const optUuid = (v) => (v == null || v === '' ? null : isUuid(v) ? v : undefined);
const shortText = (v, max = 64) => (typeof v === 'string' ? v.slice(0, max) : null);

// 120 batches per minute per IP is plenty for a real phone, and stops floods.
router.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }));

router.post('/', async (req, res) => {
  const events = Array.isArray(req.body?.events) ? req.body.events.slice(0, 50) : [];
  if (!events.length) return res.status(400).json({ error: 'events[] required' });

  if (BOT_UA.test(req.get('user-agent') ?? '')) return res.status(202).json({ accepted: 0, reason: 'automation' });

  const caller = await getCaller(req);
  // Staff/admin activity is kept but flagged so it never reaches seller reports.
  const isInternal = caller?.profile?.role === 'admin';
  const now = Date.now();

  const rows = [];
  for (const e of events) {
    const businessId = optUuid(e.business_id);
    const productId = optUuid(e.product_id);
    const campaignId = optUuid(e.campaign_id);
    const occurred = Date.parse(e.occurred_at);
    if (!isUuid(e.id) || !EVENT_NAMES.has(e.event_name)) continue;
    if (businessId === undefined || productId === undefined || campaignId === undefined) continue;
    // Reject clocks that are wildly off (older than 7 days or in the future).
    if (Number.isNaN(occurred) || occurred > now + 5 * 60_000 || occurred < now - 7 * 86_400_000) continue;
    rows.push({
      id: e.id,
      event_name: e.event_name,
      occurred_at: new Date(occurred).toISOString(),
      business_id: businessId,
      product_id: productId,
      campaign_id: campaignId,
      source: shortText(e.source),
      session_id: shortText(e.session_id),
      platform: shortText(e.platform, 16),
      user_id: caller?.user.id ?? null,
      is_internal: isInternal,
    });
  }
  if (!rows.length) return res.status(202).json({ accepted: 0 });

  // Drop events pointing at businesses/products that don't exist (would fail the foreign key).
  const businessIds = [...new Set(rows.map((r) => r.business_id).filter(Boolean))];
  const productIds = [...new Set(rows.map((r) => r.product_id).filter(Boolean))];
  const [{ data: bs }, { data: ps }] = await Promise.all([
    businessIds.length ? admin.from('businesses').select('id').in('id', businessIds) : { data: [] },
    productIds.length ? admin.from('products').select('id').in('id', productIds) : { data: [] },
  ]);
  const okB = new Set((bs ?? []).map((b) => b.id));
  const okP = new Set((ps ?? []).map((p) => p.id));
  const valid = rows.filter((r) => (!r.business_id || okB.has(r.business_id)) && (!r.product_id || okP.has(r.product_id)));

  // id is the primary key, so re-sent events are ignored instead of double-counted.
  const { error } = await admin.from('analytics_events').upsert(valid, { onConflict: 'id', ignoreDuplicates: true });
  if (error) {
    console.error('events insert failed', error);
    return res.status(500).json({ error: 'could not store events' });
  }
  res.status(202).json({ accepted: valid.length });
});

export default router;
