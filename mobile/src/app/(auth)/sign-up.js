import { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Button, Input, Screen, ui } from '../../components/ui';

export default function SignUp() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setError('');
    if (password.length < 8) return setError('Use at least 8 characters for your password.');
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: name.trim() } },
    });
    setLoading(false);
    if (error) return setError(error.message);
    if (data.session) router.replace('/');
    else setInfo('Check your email to confirm your account, then sign in.');
  }

  return (
    <Screen>
      <Text style={[ui.h1, { marginBottom: 6 }]}>Join Berry Hub</Text>
      <Text style={[ui.muted, { marginBottom: 24 }]}>Find fresh food and local makers near you.</Text>
      <Input placeholder="Your name" value={name} onChangeText={setName} />
      <Input placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Input placeholder="Password (8+ characters)" secureTextEntry value={password} onChangeText={setPassword} />
      <Button title="Create account" onPress={onSubmit} loading={loading} disabled={!email || !password || !name} />
      {error ? <Text style={ui.error}>{error}</Text> : null}
      {info ? <Text style={[ui.body, { marginTop: 12 }]}>{info}</Text> : null}
    </Screen>
  );
}
