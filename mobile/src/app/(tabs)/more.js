import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { colors, radius, spacing } from '../../lib/theme';
import { Button, ui } from '../../components/ui';

const SUPPORT_EMAIL = 'caberryhub@gmail.com';

export default function More() {
  const { session, profile } = useAuth();

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
      {session ? (
        <View style={ui.card}>
          <Text style={ui.h2}>{profile?.display_name ?? 'Your account'}</Text>
          <Text style={ui.muted}>{session.user.email}</Text>
          {profile?.role && profile.role !== 'buyer' ? <Text style={[ui.muted, { color: colors.primary, marginTop: 4 }]}>{profile.role}</Text> : null}
        </View>
      ) : (
        <View style={[ui.card, { gap: spacing.md }]}>
          <Text style={ui.h2}>Welcome to Berry Hub</Text>
          <Text style={ui.muted}>Sign in to message sellers and save favourites.</Text>
          <Button title="Sign in" onPress={() => router.push('/sign-in')} />
        </View>
      )}

      <View style={styles.group}>
        <Row icon="storefront-outline" label="Sell on Berry Hub" hint="Coming next" onPress={() => Alert.alert('Seller tools', 'Seller sign-up and the business dashboard are the next build step.')} />
        <Row icon="mail-outline" label="Contact support" onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} />
        <Row icon="shield-checkmark-outline" label="Privacy" hint="Coming soon" />
        <Row icon="document-text-outline" label="Terms" hint="Coming soon" />
      </View>

      {session ? (
        <View style={styles.group}>
          <Row icon="log-out-outline" label="Sign out" onPress={() => supabase.auth.signOut()} />
          <Row icon="trash-outline" label="Delete account" danger hint="Coming soon" />
        </View>
      ) : null}
    </ScrollView>
  );
}

function Row({ icon, label, hint, onPress, danger }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.text} />
      <Text style={[styles.label, danger && { color: colors.danger }]}>{label}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { color: colors.text, fontSize: 15, flex: 1 },
  hint: { color: colors.muted, fontSize: 12 },
});
