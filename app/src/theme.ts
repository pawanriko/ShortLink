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
  pageBg: '#F3F6FC',
  cardBg: 'rgba(255, 255, 255, 0.66)',
  cardBorder: 'rgba(148, 163, 184, 0.28)',
  text: '#0B1526',
  secondary: '#5A6B84',
  faint: '#8A9AB0',
  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  teal: '#0D9488',
  success: '#16A34A',
  warning: '#D97706',
  danger: '#DC2626',
  gold: '#D97706',
  beige: 'rgba(255, 255, 255, 0.55)',
  glowGreen: 'rgba(134, 239, 172, 0.45)',
  sidebarBg: '#0A1222',
  sidebarText: '#D5DEEC',
  sidebarActive: 'rgba(37, 99, 235, 0.22)',
  inputBg: 'rgba(255, 255, 255, 0.88)',
  shadow: 'rgba(15, 23, 42, 0.10)',
  heroGradientFrom: '#0B1526',
  heroGradientTo: '#2563EB',
};

export const darkPalette: Palette = {
  mode: 'dark',
  pageBg: '#070C15',
  cardBg: 'rgba(22, 32, 50, 0.60)',
  cardBorder: 'rgba(148, 163, 184, 0.22)',
  text: '#EEF3FB',
  secondary: '#93A3B8',
  faint: '#5F7089',
  primary: '#3B82F6',
  primaryHover: '#2563EB',
  teal: '#2DD4BF',
  success: '#4ADE80',
  warning: '#FBBF24',
  danger: '#F87171',
  gold: '#FBBF24',
  beige: 'rgba(15, 23, 42, 0.35)',
  glowGreen: 'rgba(45, 212, 191, 0.18)',
  sidebarBg: '#080E1A',
  sidebarText: '#CBD5E1',
  sidebarActive: 'rgba(59, 130, 246, 0.2)',
  inputBg: 'rgba(8, 14, 26, 0.62)',
  shadow: 'rgba(0, 0, 0, 0.42)',
  heroGradientFrom: '#EEF3FB',
  heroGradientTo: '#93A3B8',
};

/** Web-only backdrop blur for frosted glass (ignored on native). */
export const webGlassBlur = {
  backdropFilter: 'blur(20px) saturate(1.6)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.6)',
} as const;
