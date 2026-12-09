/**
 * Shared UI primitives. Glassy cards, one motion curve, transform/opacity
 * only, visible focus rings on web, no window.alert() anywhere.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal as RNModal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useApp, useReducedMotion, useTheme } from '../store';
import { FONT, webGlassBlur } from '../theme';

// ------------------------------------------------------------------ text ---
export function T({
  children,
  style,
  mono,
  size = 16,
  weight = 'regular',
  color,
  center,
  numberOfLines,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  mono?: boolean;
  size?: number;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  color?: string;
  center?: boolean;
  numberOfLines?: number;
}) {
  const { colors } = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          fontFamily: mono ? FONT.mono : FONT[weight],
          fontSize: size,
          lineHeight: size * 1.5,
          color: color ?? colors.text,
          textAlign: center ? 'center' : 'left',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

// ------------------------------------------------------- gradient heading ---
/** On web this paints a real CSS gradient across the text; native falls back
 *  to the primary colour (no fake stacked text). */
export function GradientText({
  children,
  size = 56,
  weight = 'semibold',
  center,
  style,
}: {
  children: React.ReactNode;
  size?: number;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  center?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const { colors } = useTheme();
  if (Platform.OS === 'web') {
    return React.createElement(
      'span',
      {
        className: 'sl-grad-text',
        style: {
          fontFamily: FONT[weight],
          fontSize: size,
          lineHeight: `${Math.round(size * 1.12)}px`,
          display: 'inline-block',
          textAlign: center ? 'center' : 'left',
        },
      },
      children,
    );
  }
  return (
    <T size={size} weight={weight} center={center} color={colors.primary} style={style}>
      {children}
    </T>
  );
}

// --------------------------------------------------------------- button ---
type BtnVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export function Btn({
  label,
  onPress,
  variant = 'primary',
  disabled,
  disabledReason,
  small,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  variant?: BtnVariant;
  disabled?: boolean;
  disabledReason?: string;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors } = useTheme();
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const bg =
    variant === 'primary'
      ? disabled
        ? colors.faint
        : colors.primary
      : variant === 'danger'
        ? colors.danger
        : 'transparent';
  const border =
    variant === 'secondary' || variant === 'ghost' ? colors.cardBorder : 'transparent';
  const fg =
    variant === 'primary' || variant === 'danger'
      ? '#FFFFFF'
      : variant === 'ghost'
        ? colors.secondary
        : colors.text;
  // Web gets gradient/hover/active styling from the ambient stylesheet (data-sl-btn).
  // Native keeps the JS pressed feedback.
  const web = Platform.OS === 'web';
  return (
    <View style={style}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...(web ? { dataSet: { 'sl-btn': disabled ? 'disabled' : variant } } : {})}
        style={[
          {
            backgroundColor: bg,
            borderWidth: 1,
            borderColor: border,
            borderRadius: 10,
            paddingVertical: small ? 6 : 8,
            paddingHorizontal: 12,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: disabled ? 0.6 : pressed && !web ? 0.85 : 1,
            transform: !web && pressed ? [{ scale: 0.98 }] : [{ scale: 1 }],
          },
          web
            ? ({ cursor: disabled ? 'not-allowed' : 'pointer' } as ViewStyle)
            : null,
          Platform.OS === 'web' && focused
            ? ({ outlineWidth: 2, outlineColor: colors.primary, outlineStyle: 'solid' } as ViewStyle)
            : null,
        ]}
      >
        <Text style={{ fontFamily: FONT.semibold, fontSize: small ? 14 : 16, lineHeight: small ? 20 : 24, color: fg }}>
          {label}
        </Text>
      </Pressable>
      {disabled && disabledReason ? (
        <T size={12} color={colors.secondary} style={{ marginTop: 4 }}>
          {disabledReason}
        </T>
      ) : null}
    </View>
  );
}

// ------------------------------------------------------------ copy button ---
export function CopyBtn({ text, label = 'Copy', small }: { text: string; label?: string; small?: boolean }) {
  const { pushToast } = useApp();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return (
    <Btn
      small={small}
      variant="secondary"
      label={copied ? 'Copied' : label}
      onPress={async () => {
        await Clipboard.setStringAsync(text);
        setCopied(true);
        pushToast('Link copied to clipboard.');
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), 2000);
      }}
    />
  );
}
// ------------------------------------------------------------------ card ---
export function Card({
  children,
  style,
  pad = 16,
  lift,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pad?: number;
  /** Web: adds a smooth hover lift. Use for cards that act as links. */
  lift?: boolean;
}) {
  const { colors } = useTheme();
  const web = Platform.OS === 'web';
  return (
    <View
      {...(web && lift ? { dataSet: { 'sl-card': 'lift' } } : {})}
      style={[
        {
          backgroundColor: colors.cardBg,
          borderWidth: 1,
          borderColor: colors.cardBorder,
          borderRadius: 18,
          padding: pad,
          shadowColor: colors.shadow,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 1,
          shadowRadius: 18,
          elevation: 2,
        },
        web ? (webGlassBlur as ViewStyle) : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

// ----------------------------------------------------------------- field ---
export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  hint,
  secure,
  keyboardType,
  autoCapitalize = 'none',
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  secure?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'url' | 'numeric';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  multiline?: boolean;
}) {
  const { colors } = useTheme();
  const [show, setShow] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: 12 }}>
      <T size={14} weight="medium" style={{ marginBottom: 4 }}>
        {label}
      </T>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.inputBg,
          borderWidth: 1,
          borderColor: error ? colors.danger : focused ? colors.primary : colors.cardBorder,
          borderRadius: 10,
        }}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          secureTextEntry={secure && !show}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: 1,
            fontFamily: FONT.regular,
            fontSize: 16,
            lineHeight: 24,
            color: colors.text,
            paddingVertical: 8,
            paddingHorizontal: 12,
            outlineStyle: 'none',
          } as unknown as TextStyle}
        />
        {secure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={show ? 'Hide password' : 'Show password'}
            onPress={() => setShow((s) => !s)}
            style={{ paddingHorizontal: 12, paddingVertical: 8 }}
          >
            <T size={14} color={colors.secondary}>
              {show ? 'Hide' : 'Show'}
            </T>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <T size={12} color={colors.danger} style={{ marginTop: 4 }}>
          {error}
        </T>
      ) : hint ? (
        <T size={12} color={colors.secondary} style={{ marginTop: 4 }}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

// ----------------------------------------------------------------- badge ---
export function Badge({ status }: { status: 'active' | 'expired' | 'disabled' }) {
  const { colors } = useTheme();
  const map = {
    active: { bg: 'rgba(22, 163, 74, 0.12)', fg: colors.success, label: 'Active' },
    expired: { bg: 'rgba(217, 119, 6, 0.12)', fg: colors.warning, label: 'Expired' },
    disabled: { bg: 'rgba(100, 116, 139, 0.15)', fg: colors.secondary, label: 'Disabled' },
  }[status];
  return (
    <View style={{ backgroundColor: map.bg, borderRadius: 999, paddingVertical: 2, paddingHorizontal: 8, alignSelf: 'flex-start' }}>
      <T size={12} weight="semibold" color={map.fg}>
        {map.label}
      </T>
    </View>
  );
}

// -------------------------------------------------------------- chip row ---
export function ChipRow({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  ariaLabel?: string;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={ariaLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((opt) => {
        const selected = opt === value;
        return (
          <Pressable
            key={opt}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(opt)}
            style={{
              borderWidth: 1,
              borderColor: selected ? colors.primary : colors.cardBorder,
              backgroundColor: selected ? colors.primary : 'transparent',
              borderRadius: 999,
              paddingVertical: 6,
              paddingHorizontal: 12,
            }}
          >
            <T size={14} weight="medium" color={selected ? '#FFFFFF' : colors.text}>
              {opt}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- toggle ---
export function ToggleRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
      <View style={{ flex: 1, marginRight: 12 }}>
        <T size={16} weight="medium">
          {label}
        </T>
        {hint ? (
          <T size={12} color={colors.secondary} style={{ marginTop: 2 }}>
            {hint}
          </T>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.faint, true: colors.teal }}
        thumbColor="#FFFFFF"
        accessibilityLabel={label}
      />
    </View>
  );
}

// --------------------------------------------------------------- skeleton ---
export function Skeleton({ width, height, radius = 8, style }: { width?: number | string; height: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduced]);
  return (
    <Animated.View
      style={[{ width: width ?? '100%', height, borderRadius: radius, backgroundColor: colors.cardBorder, opacity }, style]}
    />
  );
}

// ------------------------------------------------------------ empty state ---
export function EmptyState({ title, body, actionLabel, onAction }: { title: string; body?: string; actionLabel?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 32 }}>
      <T size={18} weight="semibold" center>
        {title}
      </T>
      {body ? (
        <T size={14} color={colors.secondary} center style={{ marginTop: 8, maxWidth: 420 }}>
          {body}
        </T>
      ) : null}
      {actionLabel && onAction ? (
        <Btn label={actionLabel} onPress={onAction} style={{ marginTop: 16 }} />
      ) : null}
    </Card>
  );
}

// ----------------------------------------------------------------- modal ---
export function Modal({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const panelRef = useRef<any>(null);

  // Web: Escape closes, Tab stays trapped inside the dialog.
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const node = panelRef.current as unknown as HTMLElement | null;
      if (!node) return;
      const focusables = Array.from(
        node.querySelectorAll<HTMLElement>(
          'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [visible, onClose]);

  return (
    <RNModal visible={visible} transparent animationType="fade" onRequestClose={onClose} accessibilityViewIsModal>
      <Pressable
        accessibilityLabel="Close dialog"
        onPress={onClose}
        style={[
          { flex: 1, backgroundColor: 'rgba(8, 14, 26, 0.5)', justifyContent: 'center', alignItems: 'center', padding: 16 },
          Platform.OS === 'web' ? (webGlassBlur as ViewStyle) : null,
        ]}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{ width: '100%', maxWidth: 520, maxHeight: '90%' }}
        >
          <View
            ref={panelRef}
            style={{ maxHeight: '100%' }}
            {...(Platform.OS === 'web' ? { dataSet: { 'sl-modal': 'true' } } : {})}
          >
            <Card pad={20} style={{ maxHeight: '100%' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <T size={20} weight="semibold">
                  {title}
                </T>
                <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ padding: 4 }}>
                  <T size={20} color={colors.secondary}>
                    ×
                  </T>
                </Pressable>
              </View>
              {/* Long forms must stay reachable on a short phone screen. */}
              <ScrollView
                style={{ flexShrink: 1 }}
                contentContainerStyle={{ paddingBottom: 4 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator
              >
                {children}
              </ScrollView>
            </Card>
          </View>
        </Pressable>
      </Pressable>
    </RNModal>
  );
}

// ------------------------------------------------------------- toast host ---
export function ToastHost() {
  const { toasts, dismissToast } = useApp();
  const { colors } = useTheme();
  if (toasts.length === 0) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: Platform.OS === 'web' ? 16 : 48,
        right: Platform.OS === 'web' ? 16 : undefined,
        left: Platform.OS === 'web' ? undefined : 16,
        alignSelf: Platform.OS === 'web' ? 'flex-end' : 'stretch',
        zIndex: 9999,
        gap: 8,
      }}
    >
      {toasts.map((t) => (
        <Pressable key={t.id} onPress={() => dismissToast(t.id)}>
          <View
            {...(Platform.OS === 'web' ? { dataSet: { 'sl-toast': 'true' } } : {})}
            style={{
              backgroundColor: colors.sidebarBg,
              borderWidth: 1,
              borderColor: 'rgba(148, 163, 184, 0.28)',
              borderRadius: 12,
              paddingVertical: 10,
              paddingHorizontal: 16,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.25,
              shadowRadius: 8,
              elevation: 4,
              maxWidth: Platform.OS === 'web' ? 360 : undefined,
            }}
          >
            <T size={14} weight="medium" color="#F1F5F9">
              {t.message}
            </T>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

// ------------------------------------------------------- screen scroller ---
/** Root wrapper for tab/stack screens: scrolls on mobile, centres content
 *  (max 1120px) on wide screens. Tab screens have no scrolling of their
 *  own, so without this anything below the fold would be unreachable. */
export function ScreenScroll({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        padding: wide ? 0 : 16,
        // Clear the floating mobile tab bar so the last row is reachable.
        paddingBottom: wide ? 8 : 96,
        gap: 16,
        maxWidth: 1120,
        width: '100%',
        alignSelf: 'center',
      }}
    >
      {children}
    </ScrollView>
  );
}

// ------------------------------------------------------------ reveal (scroll) ---
export function Reveal({
  children,
  delay = 0,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [translate] = useState(() => new Animated.Value(reduced ? 0 : 32));
  const ref = useRef<any>(null);
  const done = useRef(false);

  useEffect(() => {
    const animate = () => {
      if (done.current) return;
      done.current = true;
      if (reduced) {
        opacity.setValue(1);
        translate.setValue(0);
        return;
      }
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 700, delay, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(translate, { toValue: 0, duration: 700, delay, useNativeDriver: Platform.OS !== 'web' }),
      ]).start();
    };
    if (Platform.OS === 'web' && !reduced && typeof IntersectionObserver !== 'undefined') {
      const node = ref.current as unknown as Element | null;
      if (node) {
        const ob = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              animate();
              ob.disconnect();
            }
          },
          { threshold: 0.12 },
        );
        ob.observe(node);
        return () => ob.disconnect();
      }
    }
    animate();
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View ref={ref} style={[{ opacity, transform: [{ translateY: translate }] }, style]}>
      {children}
    </Animated.View>
  );
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
