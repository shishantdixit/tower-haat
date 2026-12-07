import { Platform } from 'react-native';

/** KBK colours: tomato orange for actions, green for veg, open and money received. */
export const colors = {
  primary: '#E4572E',
  primaryStrong: '#C8431C',
  primarySoft: '#FFF1EC',
  green: '#1E8E3E',
  greenSoft: '#E8F5EC',
  amber: '#A15C07',
  amberSoft: '#FFF6E5',
  danger: '#D93025',
  dangerSoft: '#FDECEA',
  bg: '#F6F5F3',
  surface: '#FFFFFF',
  surface2: '#FAF9F7',
  text: '#1C1B1F',
  muted: '#6B6A70',
  faint: '#9C9AA1',
  border: '#EBE9E5',
  whatsapp: '#128C4A',
} as const;

/** Plus Jakarta Sans, loaded at start-up; each weight is its own family on Android and iOS. */
export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export type FontWeight = keyof typeof fonts;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 } as const;

export const shadow = {
  sm: Platform.select({
    ios: { shadowColor: '#1C1B1F', shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
    default: { elevation: 1 },
  }),
  md: Platform.select({
    ios: { shadowColor: '#1C1B1F', shadowOpacity: 0.09, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
    default: { elevation: 4 },
  }),
  lg: Platform.select({
    ios: { shadowColor: '#1C1B1F', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
    default: { elevation: 10 },
  }),
};
