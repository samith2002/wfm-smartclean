import type { TextStyle, ViewStyle } from 'react-native';

/** Design tokens for WFM SmartClean. The deep green comes from the client's concept screen. */
export const colors = {
  /** Page background behind cards. */
  canvas: '#F3F6F4',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#EDF1EF',
  border: '#E1E7E4',
  text: '#10201C',
  textSecondary: '#5B6A65',
  textTertiary: '#8A9792',
  brand: '#1F3D36',
  brandDark: '#16302A',
  brandSoft: '#E2EEE9',
  onBrand: '#FFFFFF',
  onBrandMuted: '#B9CEC7',
  warning: '#9A6700',
  warningBorder: '#E5C07B',
  warningBackground: '#FFF8E6',
  success: '#1F7A4D',
  successBackground: '#E8F5EE',
  danger: '#B42318',
  dangerBackground: '#FDECEA',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radii = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const typography = {
  display: { fontSize: 26, fontWeight: '700', letterSpacing: -0.4, lineHeight: 32 },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3, lineHeight: 28 },
  heading: { fontSize: 16, fontWeight: '700', lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  bodyStrong: { fontSize: 15, fontWeight: '600', lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '400', lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4, lineHeight: 16 },
  value: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
} as const satisfies Record<string, TextStyle>;

/** Soft lift used by cards and the bottom action bar. */
export const elevation = {
  card: {
    shadowColor: '#0B1F1A',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
} as const satisfies Record<string, ViewStyle>;

/** Minimum touch target, per platform accessibility guidance. */
export const MIN_TOUCH_TARGET = 44;
