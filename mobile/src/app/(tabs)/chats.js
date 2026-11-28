import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { colors, radius, spacing } from '../../lib/theme';
import { Button, EmptyState, Loading } from '../../components/ui';

export default function Chats() {
  const { session, loading: authLoading } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      let active = true;
      supabase
        .from('conversations')
        .select('id, last_message_at, buyer_id, business:businesses(id, name), buyer:profiles(display_name)')
        .order('last_message_at', { ascending: false })
        .then(({ data }) => {
          if (!active) return;
          setConversations(data ?? []);
          setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [session])
  );

  if (authLoading) return <Loading />;
  if (!session) {
    return (
      <EmptyState icon="chatbubbles-outline" title="Sign in to chat with sellers" body="Ask about availability, prices and pickup times.">
        <Button title="Sign in" onPress={() => router.push('/sign-in')} />
      </EmptyState>
    );
  }
  if (loading) return <Loading />;

  const me = session.user.id;
  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: spacing.lg, flexGrow: 1 }}
      data={conversations}
      keyExtractor={(c) => c.id}
      ListEmptyComponent={<EmptyState icon="chatbubbles-outline" title="No conversations yet" body="Open a seller's profile and tap Message to start one." />}
      renderItem={({ item }) => {
        // Buyers see the business name; sellers see the buyer's name.
        const title = item.buyer_id === me ? item.business?.name : `${item.buyer?.display_name ?? 'Customer'} · ${item.business?.name}`;
        return (
          <Pressable style={styles.row} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id, title } })}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>{title}</Text>
              <Text style={styles.time}>{new Date(item.last_message_at).toLocaleString()}</Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  row: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  title: { color: colors.text, fontWeight: '700', fontSize: 15 },
  time: { color: colors.muted, fontSize: 12, marginTop: 2 },
});
