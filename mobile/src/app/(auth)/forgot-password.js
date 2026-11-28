import { useState } from 'react';
import { Text } from 'react-native';
import { supabase } from '../../lib/supabase';
import { Button, Input, Screen, ui } from '../../components/ui';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setError('');
    setLoading(true);
    // TODO(step: deep links): add redirectTo: 'berryhub://reset-password' once the reset screen exists.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setLoading(false);
    if (error) return setError(error.message);
    setSent(true);
  }

  return (
    <Screen>
      <Text style={[ui.muted, { marginBottom: 16 }]}>We'll email you a link to set a new password.</Text>
      <Input placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Button title="Send reset link" onPress={onSubmit} loading={loading} disabled={!email || sent} />
      {sent ? <Text style={[ui.body, { marginTop: 12 }]}>If that email has an account, a reset link is on its way.</Text> : null}
      {error ? <Text style={ui.error}>{error}</Text> : null}
    </Screen>
  );
}
