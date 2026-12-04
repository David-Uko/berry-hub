import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { colors, radius, spacing } from '../../lib/theme';
import { Loading } from '../../components/ui';

export default function ChatScreen() {
  const { id, title, productId } = useLocalSearchParams();
  const { session } = useAuth();
  const [messages, setMessages] = useState([]);
  const [conversation, setConversation] = useState(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const listRef = useRef(null);
  const me = session?.user.id;

  useEffect(() => {
    if (!session) return;
    (async () => {
      const [{ data: convo }, { data: msgs }] = await Promise.all([
        supabase.from('conversations').select('id, buyer_id, business:businesses(id, owner_id, name)').eq('id', id).single(),
        supabase.from('messages').select('id, sender_id, body, created_at, read_at').eq('conversation_id', id).order('created_at'),
      ]);
      setConversation(convo);
      setMessages(msgs ?? []);
      setLoading(false);
      // Mark the other side's messages as read.
      await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('conversation_id', id).neq('sender_id', session.user.id).is('read_at', null);
    })();

    // Live updates: new messages appear without refreshing.
    const channel = supabase
      .channel(`messages:${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, (payload) => {
        setMessages((prev) => (prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]));
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, session]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setText('');
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: id, sender_id: me, body, product_id: productId || null })
      .select('id, sender_id, body, created_at, read_at')
      .single();
    if (error) {
      setText(body);
      return Alert.alert('Message not sent', 'This conversation may be blocked, or you are offline.');
    }
    setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]));
  }

  function blockOrReport() {
    if (!conversation) return;
    // The other person is the buyer (if I'm the seller) or the business owner (if I'm the buyer).
    const otherId = conversation.buyer_id === me ? conversation.business?.owner_id : conversation.buyer_id;
    if (!otherId) return Alert.alert('Unavailable', 'This seller is no longer listed.');
    Alert.alert('Safety', 'What would you like to do?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report conversation',
        onPress: async () => {
          await supabase.from('reports').insert({ reporter_id: me, target_type: 'user', target_id: otherId, reason: 'chat_report', details: `conversation ${id}` });
          Alert.alert('Thanks', 'We received your report.');
        },
      },
      {
        text: 'Block',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('blocks').insert({ blocker_id: me, blocked_id: otherId });
          Alert.alert('Blocked', 'Neither of you can send new messages in this conversation.');
        },
      },
    ]);
  }

  if (loading) return <Loading />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          title: title || 'Chat',
          headerRight: () => (
            <Pressable onPress={blockOrReport} hitSlop={10}>
              <Ionicons name="shield-outline" size={20} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={<Text style={styles.hint}>Say hello and ask about availability or pickup.</Text>}
        renderItem={({ item }) => {
          const mine = item.sender_id === me;
          return (
            <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <Text style={{ color: mine ? colors.onPrimary : colors.text, fontSize: 15 }}>{item.body}</Text>
              <Text style={[styles.time, mine && { color: 'rgba(255,255,255,0.8)' }]}>
                {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          );
        }}
      />
      <View style={styles.composer}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write a message..."
          placeholderTextColor={colors.muted}
          style={styles.input}
          multiline
          maxLength={4000}
        />
        <Pressable onPress={send} style={styles.send} disabled={!text.trim()}>
          <Ionicons name="send" size={18} color={colors.onPrimary} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.muted, textAlign: 'center', marginTop: 40 },
  bubble: { maxWidth: '80%', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.lg },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
  time: { color: colors.muted, fontSize: 10, marginTop: 2, alignSelf: 'flex-end' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  input: { flex: 1, minHeight: 42, maxHeight: 120, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, color: colors.text, paddingHorizontal: spacing.md, paddingTop: 10, paddingBottom: 10, fontSize: 15 },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
