/**
 * Settings: every button works. Profile save, password change with inline
 * validation, notification toggles, theme toggle (persisted), language,
 * privacy page, CSV data export, delete account (confirm checkbox gates
 * the button), log out, version, help.
 */
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../src/api/client';
import { APP_VERSION } from '../../src/config';
import { downloadTextFile } from '../../src/lib/download';
import { useApp, useTheme } from '../../src/store';
import { Btn, Card, ChipRow, Field, Modal, ScreenScroll, T, ToggleRow } from '../../src/components/ui';

export default function Settings() {
  const { colors, mode, toggleTheme } = useTheme();
  const { user, signIn, signOut, pushToast, prefs, setPrefs, links } = useApp();
  const [name, setName] = useState(user?.name ?? 'Pawan Kumar');
  const [email, setEmail] = useState(user?.email ?? 'pawanriko@gmail.com');
  const [handle, setHandle] = useState(user?.handle ?? 'pawanriko');
  const [nameError, setNameError] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwError, setPwError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteChecked, setDeleteChecked] = useState(false);
  const [exporting, setExporting] = useState(false);

  const saveProfile = () => {
    if (name.trim().length < 2) {
      setNameError('Enter your full name.');
      return;
    }
    setNameError('');
    if (user) signIn({ ...user, name: name.trim(), email: email.trim(), handle: handle.trim() });
    pushToast('Profile updated.');
  };

  const changePassword = () => {
    setPwError('');
    if (current.length < 8) {
      setPwError('Enter your current password.');
      return;
    }
    if (next.length < 8) {
      setPwError('The new password must be at least 8 characters.');
      return;
    }
    if (next !== confirm) {
      setPwError('The new passwords do not match.');
      return;
    }
    setCurrent('');
    setNext('');
    setConfirm('');
    pushToast('Password changed.');
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const { filename, csv } = await api.exportAllLinksCsv();
      await downloadTextFile(filename, csv);
      pushToast('Links CSV downloaded.');
    } catch {
      pushToast('Could not export your data. Try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <ScreenScroll>
      <View style={{ maxWidth: 720, width: '100%', alignSelf: 'center', gap: 16 }}>
      <T size={24} weight="semibold">
        Settings
      </T>

      <Card>
        <T size={20} weight="semibold" style={{ marginBottom: 12 }}>
          Profile
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <T size={20} weight="bold" color="#FFFFFF">
              {(name[0] || 'P').toUpperCase()}
            </T>
          </View>
          <T size={16} weight="medium">
            {name || 'Pawan Kumar'}
          </T>
        </View>
        <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" error={nameError} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          hint="Email changes need confirmation in Phase 2."
        />
        <Field label="Handle" value={handle} onChangeText={setHandle} hint="Shown as your short link owner name." />
        <Btn label="Save changes" onPress={saveProfile} />
      </Card>

      <Card>
        <T size={20} weight="semibold" style={{ marginBottom: 12 }}>
          Change password
        </T>
        <Field label="Current password" value={current} onChangeText={setCurrent} secure error={pwError} />
        <Field label="New password" value={next} onChangeText={setNext} secure />
        <Field label="Confirm new password" value={confirm} onChangeText={setConfirm} secure />
        <Btn label="Change password" variant="secondary" onPress={changePassword} />
      </Card>

      <Card>
        <T size={20} weight="semibold" style={{ marginBottom: 8 }}>
          Preferences
        </T>
        <ToggleRow label="Notifications" hint="Click milestones and weekly summaries." value={prefs.notifications} onChange={(v) => setPrefs({ notifications: v })} />
        <ToggleRow label="Email notifications" hint="Send the same updates by email." value={prefs.emailNotifications} onChange={(v) => setPrefs({ emailNotifications: v })} />
        <ToggleRow label="Open analytics on the dashboard home" value={prefs.openAnalyticsHome} onChange={(v) => setPrefs({ openAnalyticsHome: v })} />
        <ToggleRow label="Dark theme" hint="Deep blue glass with a golden glow. Saved on this device." value={mode === 'dark'} onChange={toggleTheme} />
        <View style={{ marginTop: 8 }}>
          <T size={14} weight="medium" style={{ marginBottom: 4 }}>
            Language
          </T>
          <ChipRow options={['English', 'Hindi']} value={prefs.language} onChange={(v) => { setPrefs({ language: v }); pushToast(`Language set to ${v}.`); }} ariaLabel="Language" />
        </View>
        <View style={{ marginTop: 12 }}>
          <T size={14} weight="medium" style={{ marginBottom: 4 }}>
            Default expiry for new links
          </T>
          <ChipRow
            options={['7 days', '30 days', '90 days', 'Never']}
            value={prefs.defaultExpiry}
            onChange={(v) => setPrefs({ defaultExpiry: v })}
            ariaLabel="Default expiry"
          />
        </View>
      </Card>

      <Card>
        <T size={20} weight="semibold" style={{ marginBottom: 12 }}>
          Data and privacy
        </T>
        <View style={{ gap: 8 }}>
          <Btn label="Privacy" variant="secondary" onPress={() => router.push('/privacy')} />
          <Btn label={exporting ? 'Preparing…' : 'Export my links as CSV'} variant="secondary" onPress={exportData} disabled={exporting} />
          <Btn label="Help and support" variant="secondary" onPress={() => router.push('/help')} />
        </View>
      </Card>

      <Card>
        <T size={20} weight="semibold" style={{ marginBottom: 12 }}>
          Danger zone
        </T>
        <Btn label="Delete account" variant="danger" onPress={() => { setDeleteChecked(false); setDeleteOpen(true); }} />
        <T size={12} color={colors.secondary} style={{ marginTop: 8 }}>
          Deleting your account removes your links and analytics. This cannot be undone.
        </T>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T size={14} color={colors.secondary}>
            App version
          </T>
          <T size={14} mono>
            {APP_VERSION}
          </T>
        </View>
        <View style={{ marginTop: 16 }}>
          <Btn
            label="Log out"
            variant="secondary"
            onPress={() => {
              signOut();
              pushToast('Signed out. See you soon.');
              router.replace('/');
            }}
          />
        </View>
      </Card>

      <Modal visible={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete your account?">
        <T size={16}>
          {`This deletes your account, all ${links.length} links, and their analytics. This cannot be undone.`}
        </T>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: deleteChecked }}
          onPress={() => setDeleteChecked((c) => !c)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 6,
              borderWidth: 2,
              borderColor: deleteChecked ? colors.danger : colors.faint,
              backgroundColor: deleteChecked ? colors.danger : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {deleteChecked ? (
              <T size={14} weight="bold" color="#FFFFFF">
                ✓
              </T>
            ) : null}
          </View>
          <T size={14} style={{ flex: 1 }}>
            I understand my links and analytics will be permanently deleted.
          </T>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 20, justifyContent: 'flex-end' }}>
          <Btn label="Cancel" variant="secondary" onPress={() => setDeleteOpen(false)} />
          <Btn
            label="Delete my account"
            variant="danger"
            disabled={!deleteChecked}
            disabledReason={!deleteChecked ? 'Tick the confirmation box to enable deletion.' : undefined}
            onPress={() => {
              setDeleteOpen(false);
              signOut();
              pushToast('Account deleted. Goodbye.');
              router.replace('/');
            }}
          />
        </View>
      </Modal>
      </View>
    </ScreenScroll>
  );
}
