/**
 * Phone OTP flow. Mock mode uses the fixed test code; API mode calls the
 * Django OTP endpoints. When the backend runs with TEST_OTP_MODE=True it
 * returns the code and the screen shows it in a clearly labelled banner,
 * because no SMS provider is connected in local development.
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
  const [testCode, setTestCode] = useState<string | null>(DATA_SOURCE === 'mock' ? TEST_OTP : null);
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
      const res = await api.requestOtp(phone.trim());
      setTestCode(res.testCode ?? null);
      setSent(true);
      pushToast(
        res.testCode
          ? `Test mode — your OTP is ${res.testCode}.`
          : 'OTP sent. Check your phone.',
      );
    } catch (e) {
      setPhoneError(e instanceof Error ? e.message : 'Could not send the OTP. Try again.');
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
      {testCode ? (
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
            {`Test mode — use OTP ${testCode}`}
          </T>
          <T size={12} color={colors.secondary} style={{ marginTop: 4 }}>
            {DATA_SOURCE === 'mock'
              ? 'No SMS is sent in demo mode. The same code works for any number.'
              : 'The backend is running with TEST_OTP_MODE, so it returns the code instead of sending SMS.'}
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
