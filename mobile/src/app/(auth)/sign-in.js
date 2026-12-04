import { useState } from 'react';
import { Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Button, Input, Screen, ui } from '../../components/ui';
import { colors } from '../../lib/theme';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setError('');
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) return setError(error.message);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <Screen>
      <Text style={[ui.h1, { marginBottom: 6 }]}>Welcome back</Text>
      <Text style={[ui.muted, { marginBottom: 24 }]}>Sign in to message sellers and save your favourites.</Text>
      <Input placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Input placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} />
      <Button title="Sign in" onPress={onSubmit} loading={loading} disabled={!email || !password} />
      {error ? <Text style={ui.error}>{error}</Text> : null}
      <View style={{ marginTop: 20, gap: 14 }}>
        <Link href="/forgot-password" style={{ color: colors.primary }}>Forgot your password?</Link>
        <Link href="/sign-up" style={{ color: colors.primary }}>New to Berry Hub? Create an account</Link>
      </View>
    </Screen>
  );
}
