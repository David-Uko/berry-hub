import { useEffect, useState } from 'react';
import { Alert, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { track } from '../../lib/track';
import { useAuth } from '../../providers/AuthProvider';
import { colors, formatPrice, radius, spacing } from '../../lib/theme';
import { EmptyState, Loading, ui } from '../../components/ui';

const BUSINESS_FIELDS =
  'id, name, story, phone, website, contact_email, address_line, city, province, postal_code, pickup_info, hours, cover_url, logo_url, lat, lng, status';

export default function BusinessProfile() {
  const { id, productId, source = 'direct' } = useLocalSearchParams();
  const { session } = useAuth();
  const [business, setBusiness] = useState(null);
  const [products, setProducts] = useState([]);
  const [saved, setSaved] = useState(false);
  const [isMember, setIsMember] = useState(false);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data: b }, { data: p }] = await Promise.all([
        supabase.from('businesses').select(BUSINESS_FIELDS).eq('id', id).maybeSingle(),
        supabase.from('products').select('id, name, description, price_cents, unit, in_stock, image_urls').eq('business_id', id).eq('is_active', true).order('name'),
      ]);
      setBusiness(b);
      setProducts(p ?? []);
      setLoading(false);
      if (b) track('profile_view', { businessId: id, source });
    })();
  }, [id, source]);

  useEffect(() => {
    if (!session) return;
    supabase.from('saved_businesses').select('business_id').eq('business_id', id).maybeSingle().then(({ data }) => setSaved(!!data));
    supabase.from('business_members').select('user_id').eq('business_id', id).eq('user_id', session.user.id).maybeSingle().then(({ data }) => setIsMember(!!data));
  }, [id, session]);

  const requireSignIn = () => {
    if (session) return true;
    router.push('/sign-in');
    return false;
  };

  async function toggleSave() {
    if (!requireSignIn()) return;
    if (saved) {
      await supabase.from('saved_businesses').delete().eq('business_id', id).eq('user_id', session.user.id);
      setSaved(false);
    } else {
      await supabase.from('saved_businesses').insert({ business_id: id, user_id: session.user.id });
      setSaved(true);
      track('save', { businessId: id, source });
    }
  }

  async function startChat(fromProductId) {
    if (!requireSignIn()) return;
    setStarting(true);
    const buyerId = session.user.id;
    // One conversation per buyer per business; reuse it if it already exists.
    await supabase
      .from('conversations')
      .upsert({ business_id: id, buyer_id: buyerId, product_id: fromProductId ?? null }, { onConflict: 'business_id,buyer_id', ignoreDuplicates: true });
    const { data, error } = await supabase.from('conversations').select('id').eq('business_id', id).eq('buyer_id', buyerId).single();
    setStarting(false);
    if (error || !data) return Alert.alert('Could not start chat', error?.message ?? 'Please try again.');
    track('message_start', { businessId: id, productId: fromProductId, source });
    router.push({ pathname: '/chat/[id]', params: { id: data.id, title: business.name, productId: fromProductId ?? '' } });
  }

  function openDirections() {
    track('directions_tap', { businessId: id, source });
    const label = encodeURIComponent(business.name);
    const query = business.lat != null ? `${business.lat},${business.lng}` : encodeURIComponent([business.address_line, business.city, business.province].filter(Boolean).join(', '));
    const url = Platform.select({
      ios: `http://maps.apple.com/?daddr=${query}&q=${label}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${query}`,
    });
    Linking.openURL(url);
  }

  function report() {
    if (!requireSignIn()) return;
    Alert.alert('Report this seller?', 'Our team will review this listing.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('reports').insert({ reporter_id: session.user.id, target_type: 'business', target_id: id, reason: 'user_report' });
          Alert.alert('Thanks', 'We received your report.');
        },
      },
    ]);
  }

  if (loading) return <Loading />;
  if (!business) return <EmptyState icon="storefront-outline" title="Seller not available" body="This profile may be paused or no longer listed." />;

  const actions = [
    !isMember && { icon: 'chatbubble-ellipses', label: 'Message', onPress: () => startChat(productId) },
    business.phone && { icon: 'call', label: 'Call', onPress: () => { track('call_tap', { businessId: id, source }); Linking.openURL(`tel:${business.phone}`); } },
    business.website && { icon: 'globe-outline', label: 'Website', onPress: () => { track('website_tap', { businessId: id, source }); Linking.openURL(business.website.startsWith('http') ? business.website : `https://${business.website}`); } },
    (business.lat != null || business.address_line) && { icon: 'navigate', label: 'Directions', onPress: openDirections },
  ].filter(Boolean);

  return (
    <>
      <Stack.Screen
        options={{
          title: business.name,
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Pressable onPress={toggleSave} hitSlop={10}>
                <Ionicons name={saved ? 'heart' : 'heart-outline'} size={22} color={saved ? colors.primary : colors.text} />
              </Pressable>
              <Pressable onPress={report} hitSlop={10}>
                <Ionicons name="flag-outline" size={20} color={colors.text} />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 48 }}>
        <View style={styles.cover}>
          {business.cover_url ? <Image source={{ uri: business.cover_url }} style={StyleSheet.absoluteFill} /> : <Ionicons name="leaf" size={40} color={colors.primary} />}
        </View>

        <View style={{ padding: spacing.lg, gap: spacing.lg }}>
          <View>
            <Text style={ui.h1}>{business.name}</Text>
            {business.city ? <Text style={ui.muted}>{business.city}{business.province ? `, ${business.province}` : ''}</Text> : null}
          </View>

          <View style={styles.actions}>
            {actions.map((a) => (
              <Pressable key={a.label} onPress={a.onPress} disabled={starting} style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}>
                <Ionicons name={a.icon} size={20} color={colors.primary} />
                <Text style={styles.actionText}>{a.label}</Text>
              </Pressable>
            ))}
          </View>

          {business.pickup_info ? (
            <View style={ui.card}>
              <Text style={styles.sectionLabel}>Pickup</Text>
              <Text style={ui.body}>{business.pickup_info}</Text>
            </View>
          ) : null}

          {business.story ? (
            <View>
              <Text style={styles.sectionLabel}>Our story</Text>
              <Text style={ui.body}>{business.story}</Text>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <Text style={styles.sectionLabel}>Products</Text>
            {products.length === 0 ? <Text style={ui.muted}>No products listed yet.</Text> : null}
            {products.map((p) => (
              <View key={p.id} style={[ui.card, styles.product, p.id === productId && { borderColor: colors.primary }]}>
                <View style={styles.thumb}>
                  {p.image_urls?.[0] ? <Image source={{ uri: p.image_urls[0] }} style={StyleSheet.absoluteFill} /> : <Ionicons name="leaf-outline" size={20} color={colors.accent} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.productName}>{p.name}</Text>
                  <Text style={styles.price}>{formatPrice(p.price_cents, p.unit)}</Text>
                  {!p.in_stock ? <Text style={ui.muted}>Out of stock</Text> : null}
                </View>
                {!isMember ? (
                  <Pressable onPress={() => startChat(p.id)} hitSlop={8}>
                    <Text style={styles.ask}>Ask</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  cover: { height: 160, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: spacing.md, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  actionText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  sectionLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
  product: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  productName: { color: colors.text, fontWeight: '600', fontSize: 15 },
  price: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  ask: { color: colors.primary, fontWeight: '700' },
});
