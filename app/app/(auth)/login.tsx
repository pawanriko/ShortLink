import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Link, router } from 'expo-router';
import { api } from '../../src/api/client';
import { DATA_SOURCE } from '../../src/config';
import { PublicNav } from '../../src/components/AppShell';
import { useApp, useTheme } from '../../src/store';
import { Btn, Card, Field, T } from '../../src/components/ui';

export function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <ScrollView style={{ flex: 1 }}>
      <PublicNav />
      <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center', paddingHorizontal: 16, paddingTop: 48, paddingBottom: 32 }}>
        <Card pad={24}>
          <T size={26} weight="semibold">
            {title}
          </T>
          <T size={14} color={colors.secondary} style={{ marginTop: 4, marginBottom: 20 }}>
            {sub}
          </T>
          {children}
        </Card>
        <T size={12} color={colors.secondary} center style={{ marginTop: 16 }}>
          {DATA_SOURCE === 'mock' ? 'Demo mode — any valid email and a password of 8 or more characters signs you in.' : ''}
        </T>
      </View>
    </ScrollView>
  );
}

export function GoogleButton() {
  return (
    <View style={{ marginTop: 16 }}>
      <Btn
        label="Continue with Google"
        variant="secondary"
        disabled
        disabledReason="Google sign in arrives in Phase 2."
        onPress={() => undefined}
      />
    </View>
  );
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export default function Login() {
  const { colors } = useTheme();
  const { signIn, pushToast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [forgot, setForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetSent, setResetSent] = useState<{
    detail: string;
    devUid?: string;
    devToken?: string;
    testMode?: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const sendReset = async () => {
    setResetError('');
    if (!isValidEmail(resetEmail)) {
      setResetError('Enter an email address in the form name@example.com.');
      return;
    }
    setResetBusy(true);
    try {
      const result = await api.requestPasswordReset(resetEmail.trim());
      setResetSent(result);
    } catch (e) {
      setResetError(e instanceof Error ? e.message : 'Could not send the reset link. Try again.');
    } finally {
      setResetBusy(false);
    }
  };

  const login = async () => {
    setEmailError('');
    setPasswordError('');
    let ok = true;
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
      const user = await api.login(email.trim(), password);
      signIn(user);
      pushToast(`Welcome back, ${user.name.split(' ')[0]}.`);
      router.replace('/(tabs)/dashboard');
    } catch (e) {
      setPasswordError(e instanceof Error ? e.message : 'Could not log in. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" sub="Log in to see your links and analytics.">
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" error={emailError} />
      <Field label="Password" value={password} onChangeText={setPassword} placeholder="Your password" secure error={passwordError} />
      <Btn label={busy ? 'Logging in…' : 'Log in'} onPress={login} disabled={busy} />
      <Pressable
        onPress={() => {
          setForgot((f) => !f);
          setResetError('');
        }}
        style={{ marginTop: 12, alignSelf: 'flex-start' }}
      >
        <T size={14} weight="medium" color={colors.primary}>
          Forgot password?
        </T>
      </Pressable>
      {forgot ? (
        <View style={{ marginTop: 16 }}>
          {resetSent ? (
            <View style={{ gap: 8 }}>
              <T size={14}>{resetSent.detail}</T>
              {resetSent.devUid && resetSent.devToken ? (
                <>
                  <T size={12} color={colors.secondary}>
                    {DATA_SOURCE === 'mock'
                      ? 'Demo mode: no email is sent. Continue to choose a new password.'
                      : 'Test mode: no email is sent. Continue to choose a new password.'}
                  </T>
                  <Btn
                    label="Continue to new password"
                    variant="secondary"
                    onPress={() =>
                      router.push(
                        `/reset-password?uid=${encodeURIComponent(resetSent.devUid ?? '')}&token=${encodeURIComponent(resetSent.devToken ?? '')}` as never,
                      )
                    }
                  />
                </>
              ) : (
                <T size={12} color={colors.secondary}>
                  Open the link in that email to choose a new password. It expires after a short while.
                </T>
              )}
            </View>
          ) : (
            <>
              <Field
                label="Email for the reset link"
                value={resetEmail}
                onChangeText={setResetEmail}
                placeholder="name@example.com"
                keyboardType="email-address"
                error={resetError}
              />
              <Btn
                label={resetBusy ? 'Sending…' : 'Send reset link'}
                variant="secondary"
                onPress={sendReset}
                disabled={resetBusy}
              />
            </>
          )}
        </View>
      ) : null}
      <GoogleButton />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
        <Pressable onPress={() => router.push('/(auth)/otp')}>
          <T size={14} weight="medium" color={colors.primary}>
            Log in with phone OTP instead
          </T>
        </Pressable>
      </View>
      <Link href="/(auth)/signup" asChild>
        <Pressable style={{ marginTop: 16 }}>
          <T size={14} color={colors.primary}>
            New to ShortLink? Create an account
          </T>
        </Pressable>
      </Link>
    </AuthShell>
  );
}
