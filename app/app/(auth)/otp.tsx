/**
 * Phone OTP flow (test mode in mock, Firebase Phone Auth switch in api).
 *
 * TEST MODE banner (mock): "Test mode — use OTP 123456 for any number".
 * Real provider: a single config switch to Firebase Phone Auth — see the
 * clearly-marked FIREBASE SWITCH stub in src/api/client.ts. No Firebase
 * keys are wired here.
 */
import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../src/api/client';
import { DATA_SOURCE, TEST_OTP } from '../../src/config';
import { useApp, useTheme } from '../../src/store';
import { Btn, Field, T } from '../../src/components/ui';
import { AuthShell } from './login';

export default function Otp() {
  const { colors } = useTheme();
  const { signIn, pushToast } = useApp();
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const requestOtp = async () => {
    setPhoneError('');
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setPhoneError('Enter a phone number with at least 10 digits, for example +91 98765 43210.');
      return;
    }
    setBusy(true);
    try {
      await api.requestOtp(phone.trim());
      setSent(true);
      pushToast(DATA_SOURCE === 'mock' ? 'Test mode — your OTP is 123456.' : 'OTP sent. Check your phone.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setCodeError('');
    if (!/^\d{6}$/.test(code.trim())) {
      setCodeError('Enter the 6 digit code.');
      return;
    }
    setBusy(true);
    try {
      const user = await api.verifyOtp(phone.trim(), code.trim());
      signIn(user);
      pushToast(`Welcome back, ${user.name.split(' ')[0]}.`);
      router.replace('/(tabs)/dashboard');
    } catch (e) {
      setCodeError(e instanceof Error ? e.message : 'That code does not match. Check the 6 digits and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Log in with your phone" sub="We will send a 6 digit code by SMS.">
      {DATA_SOURCE === 'mock' ? (
        <View
          style={{
            backgroundColor: 'rgba(217, 119, 6, 0.12)',
            borderWidth: 1,
            borderColor: colors.warning,
            borderRadius: 10,
            padding: 12,
            marginBottom: 16,
          }}
        >
          <T size={14} weight="semibold" color={colors.warning}>
            {`Test mode — use OTP ${TEST_OTP} for any number`}
          </T>
          <T size={12} color={colors.secondary} style={{ marginTop: 4 }}>
            No SMS is sent in test mode. Switch DATA_SOURCE to api in src/config.ts for the real Firebase Phone Auth flow.
          </T>
        </View>
      ) : null}
      <Field
        label="Phone number"
        value={phone}
        onChangeText={setPhone}
        placeholder="+91 98765 43210"
        keyboardType="phone-pad"
        error={phoneError}
      />
      {!sent ? (
        <Btn label={busy ? 'Sending…' : 'Send OTP'} onPress={requestOtp} disabled={busy} />
      ) : (
        <>
          <Field
            label="6 digit code"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            keyboardType="numeric"
            error={codeError}
          />
          <Btn label={busy ? 'Verifying…' : 'Verify and log in'} onPress={verify} disabled={busy} />
          <Btn label="Send a new code" variant="ghost" onPress={requestOtp} />
        </>
      )}
    </AuthShell>
  );
}
