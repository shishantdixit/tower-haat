import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { colors, fonts, type FontWeight } from './theme';

const variants = {
  hero: { fontSize: 28, lineHeight: 34, weight: 'extrabold' },
  title: { fontSize: 22, lineHeight: 28, weight: 'extrabold' },
  heading: { fontSize: 18, lineHeight: 24, weight: 'extrabold' },
  subheading: { fontSize: 16, lineHeight: 22, weight: 'bold' },
  body: { fontSize: 15, lineHeight: 22, weight: 'regular' },
  small: { fontSize: 13, lineHeight: 18, weight: 'medium' },
  tiny: { fontSize: 11, lineHeight: 14, weight: 'semibold' },
} as const satisfies Record<string, { fontSize: number; lineHeight: number; weight: FontWeight }>;

export type TextVariant = keyof typeof variants;

type Props = TextProps & {
  variant?: TextVariant;
  weight?: FontWeight;
  color?: string;
  muted?: boolean;
  center?: boolean;
};

/** All text goes through here so the font, sizes and colours stay consistent. */
export function Text({ variant = 'body', weight, color, muted, center, style, ...rest }: Props) {
  const v = variants[variant];
  const base: TextStyle = {
    fontFamily: fonts[weight ?? v.weight],
    fontSize: v.fontSize,
    lineHeight: v.lineHeight,
    color: color ?? (muted ? colors.muted : colors.text),
    textAlign: center ? 'center' : undefined,
  };
  return <RNText {...rest} style={[base, style]} />;
}
