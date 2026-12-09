/**
 * Password reset landing page. Reached from the link in the reset email
 * (or from the labelled test-mode shortcut on the login screen).
 * Really calls the backend: POST /api/auth/password/reset-confirm.
 */
import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '../src/api/client';
import { DATA_SOURCE } from '../src/config';
import { useTheme } from '../src/store';
import { Btn, Field, T } from '../src/components/ui';
import { AuthShell } from './(auth)/login';

export default function ResetPassword() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ uid?: string; token?: string }>();
  const uid = typeof params.uid === 'string' ? params.uid : '';
  const token = typeof params.token === 'string' ? params.token : '';
  const validLink = uid.length > 0 && token.length > 0;

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    setError('');
    if (password.length < 8) {
      setError('The new password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await api.confirmPasswordReset(uid, token, password);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset the password. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={done ? 'Password updated' : 'Choose a new password'}
      sub={
        done
          ? 'You can now log in with your new password.'
          : 'Pick something at least 8 characters long that you have not used before.'
      }
    >
      {done ? (
        <View style={{ gap: 12 }}>
          <T size={14} color={colors.secondary}>
            Every other session was signed out for safety.
          </T>
          <Btn label="Back to log in" onPress={() => router.replace('/(auth)/login')} />
        </View>
      ) : !validLink ? (
        <View style={{ gap: 12 }}>
          <T size={14} color={colors.secondary}>
            This reset link is missing its code. Open the link from your email again, or request a
            fresh one from the login page.
          </T>
          <Btn label="Go to log in" variant="secondary" onPress={() => router.replace('/(auth)/login')} />
        </View>
      ) : (
        <>
          {DATA_SOURCE === 'mock' ? (
            <T size={12} color={colors.secondary} style={{ marginBottom: 12 }}>
              Demo mode: this is a local preview of the reset screen; no account password changes.
            </T>
          ) : null}
          <Field
            label="New password"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 8 characters"
            secure
            error={error}
          />
          <Field label="Confirm new password" value={confirm} onChangeText={setConfirm} secure />
          <Btn label={busy ? 'Saving…' : 'Save new password'} onPress={submit} disabled={busy} />
          <Btn
            label="Cancel"
            variant="ghost"
            onPress={() => router.replace('/(auth)/login')}
            style={{ marginTop: 8 }}
          />
        </>
      )}
    </AuthShell>
  );
}
