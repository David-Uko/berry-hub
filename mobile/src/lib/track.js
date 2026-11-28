import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Analytics events go to our Node API (not straight to Supabase) so the server can
// dedupe, drop bots/staff tests and keep the table private. Each event gets a unique id
// here, so a retried send is never counted twice.
const API_URL = process.env.EXPO_PUBLIC_API_URL;
const sessionId = randomUUID();
let queue = [];
let timer = null;

export function track(eventName, { businessId, productId, source, campaignId } = {}) {
  if (!API_URL) return; // API not running yet: skip silently in development
  queue.push({
    id: randomUUID(),
    event_name: eventName,
    occurred_at: new Date().toISOString(),
    business_id: businessId ?? null,
    product_id: productId ?? null,
    campaign_id: campaignId ?? null,
    source: source ?? null,
    session_id: sessionId,
    platform: Platform.OS,
  });
  if (!timer) timer = setTimeout(flush, 3000);
}

async function flush() {
  timer = null;
  const batch = queue.splice(0, 50);
  if (!batch.length) return;
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    const res = await fetch(`${API_URL}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ events: batch }),
    });
    if (!res.ok && res.status >= 500) queue.unshift(...batch); // retry later; ids keep it deduped
  } catch {
    queue.unshift(...batch);
  }
  if (queue.length && !timer) timer = setTimeout(flush, 10000);
}
