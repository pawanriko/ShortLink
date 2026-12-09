/**
 * Link modals: create/edit, QR panel (SVG display + real PNG download),
 * and the delete confirmation.
 */
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useApp, useTheme } from '../store';
import { api } from '../api/client';
import type { LinkItem } from '../data/mock';
import { expiryLabel, isoFromDays, shortUrl } from '../lib/format';
import { downloadPng } from '../lib/download';
import { qrPngBase64, qrSvg } from '../lib/qr';
import { INVALID_URL_MESSAGE, TAKEN_ALIAS_MESSAGE, isValidAlias, isValidUrl } from '../lib/shortcode';
import { Btn, Card, ChipRow, CopyBtn, Field, Modal, T } from './ui';

const EXPIRY_OPTIONS = ['7 days', '30 days', '90 days', 'Never'] as const;

// --------------------------------------------------------------- QR panel ---
export function QrPanel({
  visible,
  onClose,
  shortCode,
}: {
  visible: boolean;
  onClose: () => void;
  shortCode: string;
}) {
  const { colors } = useTheme();
  const { pushToast } = useApp();
  const url = shortUrl(shortCode);
  const [busy, setBusy] = useState(false);
  const svg = qrSvg(url);
  return (
    <Modal visible={visible} onClose={onClose} title={`QR code for ${url}`}>
      <View style={{ alignItems: 'center' }}>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.cardBorder }}>
          <SvgXml xml={svg} width={220} height={220} />
        </View>
        <T size={16} mono style={{ marginTop: 12 }}>
          {url}
        </T>
        <T size={12} color={colors.secondary} style={{ marginTop: 4 }}>
          Print it or share it — scanning opens the same short link.
        </T>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
          <Btn
            label={busy ? 'Preparing…' : 'Download PNG'}
            onPress={async () => {
              setBusy(true);
              try {
                await downloadPng(`shortlink-${shortCode}-qr.png`, qrPngBase64(url));
                pushToast('QR code downloaded.');
              } catch {
                pushToast('Could not download the QR code. Try again.');
              } finally {
                setBusy(false);
              }
            }}
          />
          <CopyBtn text={url} />
        </View>
      </View>
    </Modal>
  );
}

// ------------------------------------------------------- delete confirmation ---
export function DeleteConfirm({
  visible,
  onClose,
  link,
  onDeleted,
}: {
  visible: boolean;
  onClose: () => void;
  link: LinkItem | null;
  onDeleted: () => void;
}) {
  const { deleteLink, pushToast } = useApp();
  const [busy, setBusy] = useState(false);
  if (!link) return null;
  return (
    <Modal visible={visible} onClose={onClose} title={`Delete ${shortUrl(link.shortCode)}?`}>
      <T size={16}>
        {`Delete ${shortUrl(link.shortCode)}? Its clicks and analytics go with it. This cannot be undone.`}
      </T>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 20, justifyContent: 'flex-end' }}>
        <Btn label="Cancel" variant="secondary" onPress={onClose} />
        <Btn
          label={busy ? 'Deleting…' : 'Delete link'}
          variant="danger"
          onPress={async () => {
            setBusy(true);
            try {
              await deleteLink(link.shortCode);
              pushToast('Link deleted.');
              onDeleted();
            } catch {
              pushToast('Could not delete the link. Try again.');
            } finally {
              setBusy(false);
              onClose();
            }
          }}
        />
      </View>
    </Modal>
  );
}

// ------------------------------------------------------ create / edit modal ---
export function CreateLinkModal({
  visible,
  onClose,
  editing,
}: {
  visible: boolean;
  onClose: () => void;
  editing?: LinkItem | null;
}) {
  const { colors } = useTheme();
  const { pushToast, createLink, updateLink, prefs } = useApp();
  // State initialises from `editing` on mount. Callers mount this modal
  // only while it is open, so every open starts from fresh props.
  const [destination, setDestination] = useState(editing?.destination ?? '');
  const [title, setTitle] = useState(editing?.title ?? '');
  const [alias, setAlias] = useState(editing?.shortCode ?? '');
  // Editing starts with no chip selected, so saving without touching the
  // expiry leaves the stored date exactly as it is.
  const [expiry, setExpiry] = useState<string>(editing ? '' : prefs.defaultExpiry);
  const [customDate, setCustomDate] = useState('');
  const [tags, setTags] = useState(editing?.tags.join(', ') ?? '');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [utmSource, setUtmSource] = useState(editing?.utm?.source ?? '');
  const [utmMedium, setUtmMedium] = useState(editing?.utm?.medium ?? '');
  const [utmCampaign, setUtmCampaign] = useState(editing?.utm?.campaign ?? '');
  const [urlError, setUrlError] = useState('');
  const [aliasError, setAliasError] = useState('');
  const [dateError, setDateError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setUrlError('');
    setAliasError('');
    setDateError('');
    const dest = destination.trim();
    if (!isValidUrl(dest)) {
      setUrlError(INVALID_URL_MESSAGE);
      return;
    }
    const cleanAlias = alias.trim().toLowerCase();
    if (!editing) {
      if (cleanAlias) {
        if (!isValidAlias(cleanAlias)) {
          setAliasError('Use only letters, numbers, and hyphens.');
          return;
        }
        if (!(await api.checkAlias(cleanAlias))) {
          setAliasError(TAKEN_ALIAS_MESSAGE);
          return;
        }
      }
    }
    // Expiry: a typed custom date wins over the chip. On edit, touching
    // neither keeps the stored date exactly as it is (undefined is stripped
    // before the update call below).
    let expiresAt: string | null | undefined;
    const custom = customDate.trim();
    if (custom) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(custom)) {
        setDateError('Use a date in the form YYYY-MM-DD.');
        return;
      }
      const picked = new Date(`${custom}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (Number.isNaN(picked.getTime())) {
        setDateError('That date does not exist.');
        return;
      }
      if (picked.getTime() < today.getTime()) {
        setDateError('Pick today or a later date.');
        return;
      }
      expiresAt = custom;
    } else if (expiry === 'Never') {
      expiresAt = null;
    } else if (/^\d+ days$/.test(expiry)) {
      expiresAt = isoFromDays(parseInt(expiry, 10));
    }
    setBusy(true);
    try {
      const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean);
      const utm =
        utmSource || utmMedium || utmCampaign
          ? { source: utmSource.trim(), medium: utmMedium.trim(), campaign: utmCampaign.trim() }
          : undefined;
      if (editing) {
        await updateLink(editing.shortCode, {
          destination: dest,
          title: title.trim() || editing.title,
          tags: tagList,
          ...(expiresAt !== undefined ? { expiresAt } : {}),
        });
        pushToast('Link updated.');
      } else {
        await createLink({
          destination: dest,
          title: title.trim(),
          shortCode: cleanAlias || undefined,
          expiresAt,
          tags: tagList,
          utm,
        });
        pushToast('Short link created.');
      }
      onClose();
    } catch (e) {
      setUrlError(e instanceof Error ? e.message : 'Could not save the link. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} onClose={onClose} title={editing ? `Edit ${shortUrl(editing.shortCode)}` : 'Create a short link'}>
      <Field
        label="Destination URL"
        value={destination}
        onChangeText={setDestination}
        placeholder="https://example.com/your-page"
        keyboardType="url"
        error={urlError}
      />
      <Field label="Title (optional)" value={title} onChangeText={setTitle} placeholder="My resume" />
      {!editing ? (
        <Field
          label="Custom ending (optional)"
          value={alias}
          onChangeText={setAlias}
          placeholder="resume"
          hint="Shown as short.link/your-ending"
          error={aliasError}
        />
      ) : null}
      <T size={14} weight="medium" style={{ marginBottom: 4 }}>
        Expiry
      </T>
      <ChipRow
        options={[...EXPIRY_OPTIONS]}
        value={expiry}
        onChange={(v) => {
          setExpiry(v);
          setCustomDate('');
          setDateError('');
        }}
        ariaLabel="Expiry"
      />
      {editing && !expiry && !customDate.trim() ? (
        <T size={12} color={colors.secondary} style={{ marginTop: 6 }}>
          {`Current: ${expiryLabel(editing.expiresAt)}. Leave this untouched to keep it.`}
        </T>
      ) : null}
      <View style={{ marginTop: 8 }}>
        <Field
          label="Custom expiry date (optional)"
          value={customDate}
          onChangeText={(v) => {
            setCustomDate(v);
            if (v.trim() && expiry) setExpiry('');
          }}
          placeholder="YYYY-MM-DD"
          error={dateError}
        />
      </View>
      <Field label="Tags (optional)" value={tags} onChangeText={setTags} placeholder="resume, jobs" hint="Comma separated" />
      <Pressable onPress={() => setShowAdvanced((s) => !s)} style={{ paddingVertical: 8 }}>
        <T size={14} weight="semibold" color={colors.primary}>
          {showAdvanced ? 'Hide advanced options' : 'Show advanced options'}
        </T>
      </Pressable>
      {showAdvanced ? (
        <Card pad={12} style={{ marginTop: 4 }}>
          <Field label="UTM source (optional)" value={utmSource} onChangeText={setUtmSource} placeholder="linkedin" />
          <Field label="UTM medium (optional)" value={utmMedium} onChangeText={setUtmMedium} placeholder="social" />
          <Field label="UTM campaign (optional)" value={utmCampaign} onChangeText={setUtmCampaign} placeholder="december-hiring" />
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
        <Btn label="Cancel" variant="secondary" onPress={onClose} />
        <Btn label={busy ? 'Saving…' : editing ? 'Save changes' : 'Create link'} onPress={save} disabled={busy} />
      </View>
    </Modal>
  );
}
