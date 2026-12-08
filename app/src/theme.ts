/** Design tokens: glassy theme, Manrope + mono, one motion curve. */

export const FONT = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const MOTION = {
  curve: 'cubic-bezier(0.22, 1, 0.36, 1)',
  layoutMs: 500,
  hoverMs: 300,
} as const;

export const SPACING = { xs: 2, sm: 4, md: 8, lg: 12, xl: 16, xxl: 24, xxxl: 32, huge: 40 } as const;

export interface Palette {
  mode: 'light' | 'dark';
  pageBg: string;
  cardBg: string;
  cardBorder: string;
  text: string;
  secondary: string;
  faint: string;
  primary: string;
  primaryHover: string;
  teal: string;
  success: string;
  warning: string;
  danger: string;
  gold: string;
  beige: string;
  glowGreen: string;
  sidebarBg: string;
  sidebarText: string;
  sidebarActive: string;
  inputBg: string;
  shadow: string;
  heroGradientFrom: string;
  heroGradientTo: string;
}

export const lightPalette: Palette = {
  mode: 'light',
  pageBg: '#F8FAFC',
  cardBg: 'rgba(255, 255, 255, 0.78)',
  cardBorder: '#E2E8F0',
  text: '#0F172A',
  secondary: '#64748B',
  faint: '#94A3B8',
  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  teal: '#0D9488',
  success: '#16A34A',
  warning: '#D97706',
  danger: '#DC2626',
  gold: '#D97706',
  beige: '#F5EFE6',
  glowGreen: 'rgba(134, 239, 172, 0.45)',
  sidebarBg: '#0F172A',
  sidebarText: '#E2E8F0',
  sidebarActive: '#1E293B',
  inputBg: '#FFFFFF',
  shadow: 'rgba(15, 23, 42, 0.08)',
  heroGradientFrom: '#000000',
  heroGradientTo: '#666666',
};

export const darkPalette: Palette = {
  mode: 'dark',
  pageBg: '#0B1220',
  cardBg: 'rgba(30, 41, 59, 0.55)',
  cardBorder: 'rgba(148, 163, 184, 0.28)',
  text: '#F1F5F9',
  secondary: '#94A3B8',
  faint: '#64748B',
  primary: '#3B82F6',
  primaryHover: '#2563EB',
  teal: '#2DD4BF',
  success: '#4ADE80',
  warning: '#FBBF24',
  danger: '#F87171',
  gold: '#FBBF24',
  beige: '#1E293B',
  glowGreen: 'rgba(45, 212, 191, 0.18)',
  sidebarBg: '#0F172A',
  sidebarText: '#E2E8F0',
  sidebarActive: '#1E293B',
  inputBg: 'rgba(15, 23, 42, 0.6)',
  shadow: 'rgba(0, 0, 0, 0.35)',
  heroGradientFrom: '#F8FAFC',
  heroGradientTo: '#94A3B8',
};

/** Web-only backdrop blur for frosted glass (ignored on native). */
export const webGlassBlur = {
  backdropFilter: 'blur(16px) saturate(1.4)',
  WebkitBackdropFilter: 'blur(16px) saturate(1.4)',
} as const;
