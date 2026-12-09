/**
 * The working shortener widget, shared by the landing hero and the dashboard.
 * Validates inline, rejects the taken ending, shows the result card with
 * Copy (2s "Copied") and a QR panel. Adds the new link to the store so it
 * appears at the top of My Links.
 */
import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useApp, useTheme } from '../store';
import { DATA_SOURCE } from '../config';
import { api } from '../api/client';
import { expiryLabel, shortUrl } from '../lib/format';
import { INVALID_URL_MESSAGE, TAKEN_ALIAS_MESSAGE, generateShortCode, isValidAlias, isValidUrl } from '../lib/shortcode';
import { Btn, Card, ChipRow, CopyBtn, Field, T } from './ui';
import { QrPanel } from './LinkModals';

const EXPIRY_OPTIONS = ['7 days', '30 days', '90 days', 'Never'] as const;

export function ShortenerWidget({ compact, initialUrl }: { compact?: boolean; initialUrl?: string }) {
  const { colors } = useTheme();
  const { pushToast, createLink, user } = useApp();
  const [url, setUrl] = useState(initialUrl ?? '');
  const [alias, setAlias] = useState('');
  const [expiry, setExpiry] = useState<string>('30 days');
  const [urlError, setUrlError] = useState('');
  const [aliasError, setAliasError] = useState('');
  const [result, setResult] = useState<{ code: string; destination: string; expiry: string } | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Adjust state during render when the parent passes a new draft URL
  // (React's recommended alternative to a setState-in-effect).
  const [prevInitialUrl, setPrevInitialUrl] = useState(initialUrl);
  if (initialUrl !== prevInitialUrl) {
    setPrevInitialUrl(initialUrl);
    if (initialUrl) setUrl(initialUrl);
  }

  const shorten = async () => {
    setUrlError('');
    setAliasError('');
    const trimmed = url.trim();
    if (!isValidUrl(trimmed)) {
      setUrlError(INVALID_URL_MESSAGE);
      return;
    }
    // Real API mode: saving a link needs an account. Send the visitor to
    // sign up and bring the URL back to the dashboard afterwards.
    if (DATA_SOURCE === 'api' && !user) {
      pushToast('Create a free account to save this link and track its clicks.');
      router.push(`/(auth)/signup?draft=${encodeURIComponent(trimmed)}` as never);
      return;
    }
    const cleanAlias = alias.trim().toLowerCase();
    if (cleanAlias) {
      if (!isValidAlias(cleanAlias)) {
        setAliasError('Use only letters, numbers, and hyphens.');
        return;
      }
      const free = await api.checkAlias(cleanAlias);
      if (!free) {
        setAliasError(TAKEN_ALIAS_MESSAGE);
        return;
      }
    }
    setBusy(true);
    try {
      const days = expiry === 'Never' ? null : parseInt(expiry, 10);
      const link = await createLink({
        destination: trimmed,
        shortCode: cleanAlias || generateShortCode(trimmed),
        expiresInDays: days,
      });
      setResult({ code: link.shortCode, destination: link.destination, expiry: expiryLabel(link.expiresAt) });
      pushToast('Short link created.');
    } catch (e) {
      setUrlError(e instanceof Error ? e.message : 'Could not create the link. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Field
        label="Long link"
        value={url}
        onChangeText={(v) => {
          setUrl(v);
          if (urlError) setUrlError('');
        }}
        placeholder="Paste a long link here, for example https://www.linkedin.com/in/pawanriko"
        keyboardType="url"
        error={urlError}
      />
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 180 }}>
          <Field
            label="Custom ending"
            value={alias}
            onChangeText={(v) => {
              setAlias(v);
              if (aliasError) setAliasError('');
            }}
            placeholder="resume"
            hint="Shown as short.link/your-ending"
            error={aliasError}
          />
        </View>
        <View style={{ flex: 1, minWidth: 180 }}>
          <T size={14} weight="medium" style={{ marginBottom: 4 }}>
            Expiry
          </T>
          <ChipRow options={[...EXPIRY_OPTIONS]} value={expiry} onChange={setExpiry} ariaLabel="Expiry" />
        </View>
      </View>
      <Btn label={busy ? 'Shortening…' : 'Shorten'} onPress={shorten} disabled={busy} />
      {result ? (
        <View
          style={{
            marginTop: 16,
            borderWidth: 1,
            borderColor: colors.cardBorder,
            borderRadius: 12,
            padding: 12,
            backgroundColor: colors.beige,
          }}
        >
          <T size={18} mono weight="bold">
            {shortUrl(result.code)}
          </T>
          <T size={12} color={colors.secondary} style={{ marginTop: 4 }}>
            {result.destination}
          </T>
          <T size={12} color={colors.secondary}>
            {result.expiry}
          </T>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <CopyBtn text={shortUrl(result.code)} />
            <Btn label="QR code" variant="secondary" onPress={() => setQrOpen(true)} />
          </View>
          {!user && !compact ? (
            <T size={12} color={colors.secondary} style={{ marginTop: 12 }}>
              Sign up free to save this link and see its clicks.
            </T>
          ) : null}
        </View>
      ) : null}
      {result ? <QrPanel visible={qrOpen} onClose={() => setQrOpen(false)} shortCode={result.code} /> : null}
    </Card>
  );
}
