import React, { useState } from 'react';
import { Pressable } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { api } from '../../src/api/client';
import { useApp, useTheme } from '../../src/store';
import { Btn, Field, T } from '../../src/components/ui';
import { AuthShell, GoogleButton, isValidEmail } from './login';

export default function Signup() {
  const { colors } = useTheme();
  const { signIn, pushToast } = useApp();
  const params = useLocalSearchParams<{ draft?: string }>();
  const draft = typeof params.draft === 'string' ? params.draft : '';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [busy, setBusy] = useState(false);

  const signup = async () => {
    setNameError('');
    setEmailError('');
    setPasswordError('');
    let ok = true;
    if (name.trim().length < 2) {
      setNameError('Enter your full name.');
      ok = false;
    }
    if (!isValidEmail(email)) {
      setEmailError('Enter an email address in the form name@example.com.');
      ok = false;
    }
    if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      ok = false;
    }
    if (!ok) return;
    setBusy(true);
    try {
      const user = await api.register(name.trim(), email.trim(), password);
      signIn(user);
      pushToast(`Welcome, ${user.name.split(' ')[0]}.`);
      router.replace(
        (draft
          ? `/(tabs)/dashboard?draft=${encodeURIComponent(draft)}`
          : '/(tabs)/dashboard') as never,
      );
    } catch (e) {
      setPasswordError(e instanceof Error ? e.message : 'Could not create the account. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create your account" sub="Free forever for everyday use. No card needed.">
      <Field label="Full name" value={name} onChangeText={setName} placeholder="Pawan Kumar" autoCapitalize="words" error={nameError} />
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" error={emailError} />
      <Field label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secure error={passwordError} />
      <Btn label={busy ? 'Creating account…' : 'Create account'} onPress={signup} disabled={busy} />
      <GoogleButton />
      <Link href="/(auth)/login" asChild>
        <Pressable style={{ marginTop: 16 }}>
          <T size={14} color={colors.primary}>
            Already have an account? Log in
          </T>
        </Pressable>
      </Link>
    </AuthShell>
  );
}
