import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { colors, radius, spacing } from '../../lib/theme';
import { Button, EmptyState, Loading, SearchBar } from '../../components/ui';

// Downtown Edmonton: used when the user declines location access (the plan requires a manual option).
const EDMONTON = { lat: 53.5461, lng: -113.4938, label: 'Edmonton' };
const RADII = [10, 25, 50];

export default function Sellers() {
  const [origin, setOrigin] = useState(null);
  const [radiusKm, setRadiusKm] = useState(25);
  const [query, setQuery] = useState('');
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const useMyLocation = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setPermissionDenied(true);
      setOrigin(EDMONTON);
      return;
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setPermissionDenied(false);
    setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'your location' });
  }, []);

  async function searchPlace(text) {
    if (!text.trim()) return;
    try {
      const results = await Location.geocodeAsync(`${text}, Alberta, Canada`);
      if (results[0]) setOrigin({ lat: results[0].latitude, lng: results[0].longitude, label: text });
    } catch {
      // Geocoding isn't available on every platform; keep the current origin.
    }
  }

  useEffect(() => {
    useMyLocation();
  }, [useMyLocation]);

  useEffect(() => {
    if (!origin) return;
    setLoading(true);
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('nearby_businesses', {
        lat: origin.lat,
        lng: origin.lng,
        radius_km: radiusKm,
        search: query.trim() || null,
      });
      setSellers(data ?? []);
      setLoading(false);
    }, 300);
    return () => clearTimeout(t);
  }, [origin, radiusKm, query]);

  return (
    <View style={styles.container}>
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search sellers or products..." />
      <View style={styles.row}>
        <Ionicons name="location" size={14} color={colors.primary} />
        <Text style={styles.muted} numberOfLines={1}>Near {origin?.label ?? '...'}</Text>
        <View style={{ flex: 1 }} />
        {RADII.map((r) => (
          <Pressable key={r} onPress={() => setRadiusKm(r)} style={[styles.pill, radiusKm === r && styles.pillActive]}>
            <Text style={[styles.pillText, radiusKm === r && { color: colors.onPrimary }]}>{r} km</Text>
          </Pressable>
        ))}
      </View>
      {permissionDenied ? (
        <PlaceInput onSubmit={searchPlace} />
      ) : null}

      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={sellers}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ paddingBottom: 40, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyState icon="people-outline" title="No sellers nearby yet" body="Try a wider radius, or check back soon as local sellers join.">
              {permissionDenied ? null : <Button title="Refresh my location" variant="ghost" onPress={useMyLocation} />}
            </EmptyState>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => router.push({ pathname: '/business/[id]', params: { id: item.id, source: query ? 'search' : 'nearby' } })}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.name.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.muted} numberOfLines={1}>{item.pickup_info || item.city || 'Pickup details on profile'}</Text>
              </View>
              <Text style={styles.distance}>{item.distance_km} km</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

function PlaceInput({ onSubmit }) {
  const [text, setText] = useState('');
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={[styles.muted, { marginBottom: 6 }]}>Location is off. Enter a town or postal code instead:</Text>
      <SearchBar value={text} onChangeText={setText} placeholder="e.g. Sherwood Park or T5J 0N3" />
      <View style={{ height: 8 }} />
      <Button title="Use this location" variant="ghost" onPress={() => onSubmit(text)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg, paddingTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: spacing.md },
  muted: { color: colors.muted, fontSize: 13, flexShrink: 1 },
  pill: { paddingHorizontal: 10, height: 26, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, justifyContent: 'center' },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontWeight: '800', fontSize: 18 },
  name: { color: colors.text, fontWeight: '700', fontSize: 15 },
  distance: { color: colors.primary, fontWeight: '700', fontSize: 13 },
});
