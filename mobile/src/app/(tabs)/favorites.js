import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { colors, radius, spacing } from '../../lib/theme';
import { Button, EmptyState, Loading } from '../../components/ui';

export default function Favorites() {
  const { session, loading: authLoading } = useAuth();
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      supabase
        .from('saved_businesses')
        .select('business:businesses(id, name, city, pickup_info)')
        .order('created_at', { ascending: false })
        .then(({ data }) => {
          // A paused/removed business comes back as null because of RLS: hide it.
          setSaved((data ?? []).map((r) => r.business).filter(Boolean));
          setLoading(false);
        });
    }, [session])
  );

  if (authLoading) return <Loading />;
  if (!session) {
    return (
      <EmptyState icon="heart-outline" title="Save your favourite sellers" body="Sign in to keep track of the farms and makers you love.">
        <Button title="Sign in" onPress={() => router.push('/sign-in')} />
      </EmptyState>
    );
  }
  if (loading) return <Loading />;

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: spacing.lg, flexGrow: 1 }}
      data={saved}
      keyExtractor={(b) => b.id}
      ListEmptyComponent={<EmptyState icon="heart-outline" title="No favourites yet" body="Tap the heart on a seller's profile to save it here." />}
      renderItem={({ item }) => (
        <Pressable style={styles.row} onPress={() => router.push({ pathname: '/business/[id]', params: { id: item.id, source: 'favorites' } })}>
          <Text style={styles.title}>{item.name}</Text>
          <Text style={styles.sub} numberOfLines={1}>{item.pickup_info || item.city || ''}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  title: { color: colors.text, fontWeight: '700', fontSize: 15 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 2 },
});
