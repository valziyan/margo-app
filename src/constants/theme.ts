/**
 * Margo look, matched to Upcrew: yellow page, white cards with a drop edge, coral and teal accents,
 * Fredoka for headings and Nunito for body text.
 */
import { Platform } from 'react-native';

export const Colors = {
  light: {
    page: '#FFC83D',
    card: '#FFFFFF',
    cardEdge: '#D9A21F',
    ink: '#23201A',
    muted: '#6B6457',
    line: '#EFE6D2',
    field: '#FFF8E6',
    coral: '#FF5A36',
    coralDeep: '#C23A1C',
    teal: '#7ECAC3',
    tealDeep: '#4E9C95',
    ok: '#2F8F5B',
    okBg: '#DDF3E6',
    low: '#9A6A00',
    lowBg: '#FFF0C2',
    bad: '#C23A1C',
    badBg: '#FFE1D9',
    noneBg: '#EFE9DC',
    onAccent: '#FFFFFF',
  },
  dark: {
    page: '#1C1912',
    card: '#2A261C',
    cardEdge: '#0E0C08',
    ink: '#FFF4D6',
    muted: '#B9AE96',
    line: '#3B3527',
    field: '#221F17',
    coral: '#FF7352',
    coralDeep: '#FF5A36',
    teal: '#7ECAC3',
    tealDeep: '#9BDCD5',
    ok: '#7FD6A2',
    okBg: '#1F3A2A',
    low: '#FFD36B',
    lowBg: '#3A3016',
    bad: '#FF8A6E',
    badBg: '#40211A',
    noneBg: '#353023',
    onAccent: '#FFFFFF',
  },
} as const;

export type Palette = { [K in keyof typeof Colors.light]: string };

export const Fonts = {
  heading: 'Fredoka_600SemiBold',
  headingBold: 'Fredoka_700Bold',
  body: 'Nunito_500Medium',
  bodyBold: 'Nunito_700Bold',
  bodyBlack: 'Nunito_800ExtraBold',
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }),
} as const;

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const Radius = { sm: 12, md: 18, lg: 24, pill: 999 } as const;

export const MaxContentWidth = 640;
