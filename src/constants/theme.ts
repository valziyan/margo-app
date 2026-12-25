/**
 * Margo look: Ryan's palette (navy #010440, blue #034C8C, sky #88C1F2, orange #F2541B, light #F2F2F2)
 * on Upcrew-style shapes: white cards with a drop edge, chunky buttons, Fredoka for headings and Nunito for body text.
 */
import { Platform } from 'react-native';

export const Colors = {
  light: {
    page: '#F2F2F2',
    card: '#FFFFFF',
    cardEdge: '#C2D3E8',
    ink: '#010440',
    muted: '#4A5478',
    line: '#C9DDF2',
    /** Edges of inputs and outlined buttons. At least 3:1 on cards, fields and the page. */
    edge: '#718AAE',
    field: '#F5F9FE',
    navy: '#010440',
    blue: '#034C8C',
    accent: '#F2541B',
    accentDeep: '#B53C0F',
    sky: '#88C1F2',
    skyDeep: '#034C8C',
    ok: '#1E7A4C',
    okBg: '#DDF3E6',
    low: '#8A5A00',
    lowBg: '#FFF0C2',
    bad: '#B53C0F',
    badBg: '#FDE3D8',
    noneBg: '#E6F0FB',
    /** Small links and actions on cards. */
    link: '#034C8C',
    /** Text on the orange accent. Navy keeps it readable at small sizes. */
    onAccent: '#010440',
    /** Text on navy or blue. */
    onNavy: '#F2F2F2',
  },
  dark: {
    page: '#010440',
    card: '#0C1660',
    cardEdge: '#000124',
    ink: '#F2F2F2',
    muted: '#AEB9DC',
    line: '#26347F',
    edge: '#6F80CC',
    field: '#16226E',
    navy: '#010440',
    blue: '#3B7FC0',
    accent: '#F2541B',
    accentDeep: '#9C330C',
    sky: '#88C1F2',
    skyDeep: '#3B7FC0',
    ok: '#7FD6A2',
    okBg: '#123A2A',
    low: '#FFD36B',
    lowBg: '#3A3016',
    bad: '#FF8A6E',
    badBg: '#40211A',
    noneBg: '#16226E',
    link: '#88C1F2',
    onAccent: '#010440',
    onNavy: '#F2F2F2',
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
