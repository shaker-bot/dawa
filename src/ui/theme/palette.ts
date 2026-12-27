/**
 * Dawa's palette: a warm cream page, white cards and a calm teal, with an apricot accent for small
 * moments of emphasis. The page is a clear step darker than the cards, so a card reads as a sheet
 * without leaning on its shadow. Status colours are clear but soft (amber for due, coral for late,
 * green for given), and every foreground keeps at least 4.5:1 contrast on its own soft background.
 */
const light = {
  background: '#F6F1E9',
  surface: '#FFFFFF',
  /** Inputs at rest, hovered rows and tracks behind segmented controls. */
  surfaceSunken: '#EDE6DA',
  text: '#2A2420',
  textSecondary: '#655B52',
  /** Placeholders and the quietest captions. Still 4.5:1 on the page and on sunken inputs. */
  textTertiary: '#6C625A',
  border: '#E8E0D4',
  borderStrong: '#D3C6B6',
  primary: '#167A6E',
  primaryPressed: '#0F665C',
  onPrimary: '#FFFFFF',
  primarySoft: '#E0F1EC',
  onPrimarySoft: '#0E5A51',
  accent: '#E58E58',
  accentSoft: '#FCEADD',
  onAccentSoft: '#97471B',
  danger: '#B5402F',
  /** Text and icons on a solid `danger` fill. */
  onDanger: '#FFFFFF',
  dangerPressed: '#9C3526',
  dangerSoft: '#FBE5E0',
  warning: '#8F5908',
  warningSoft: '#FCF0D6',
  /** The bar colour for doses that are due: brighter than `warning`, which is sized for text. */
  due: '#E8A33A',
  success: '#2D7A4C',
  successSoft: '#E2F2E6',
  info: '#665D55',
  infoSoft: '#EDE6DA',
  highlight: '#FBE2A2',
  scrim: 'rgba(42, 36, 32, 0.36)',
  /** Card edges: a hairline of the ink, so cards sit on the page without a cloud of shadow. */
  cardBorder: 'rgba(120, 90, 60, 0.16)',
  shadowCard: '0px 1px 2px rgba(74, 52, 30, 0.05)',
  shadowRaised: '0px 2px 4px rgba(74, 52, 30, 0.06), 0px 12px 32px rgba(74, 52, 30, 0.12)',
};

export type Palette = typeof light;

const dark: Palette = {
  background: '#1C1917',
  surface: '#272320',
  surfaceSunken: '#171412',
  text: '#F4EEE7',
  textSecondary: '#B8ADA3',
  textTertiary: '#9C9187',
  border: '#36302B',
  borderStrong: '#4B443D',
  primary: '#5CC4B2',
  primaryPressed: '#49B19F',
  onPrimary: '#0C2622',
  primarySoft: '#173A34',
  onPrimarySoft: '#A2E2D5',
  accent: '#F0A877',
  accentSoft: '#3E2B1F',
  onAccentSoft: '#F8CDAE',
  danger: '#F28D7C',
  onDanger: '#3A120C',
  dangerPressed: '#E57A68',
  dangerSoft: '#3F221D',
  warning: '#F2C063',
  warningSoft: '#3A2E17',
  due: '#E9B04F',
  success: '#82CC9B',
  successSoft: '#1E3426',
  info: '#C6BCB2',
  infoSoft: '#2E2A26',
  highlight: '#6B5418',
  scrim: 'rgba(0, 0, 0, 0.55)',
  /** Shadows barely show on a dark page, so cards lean on a visible edge instead. */
  cardBorder: '#36302B',
  shadowCard: '0px 1px 2px rgba(0, 0, 0, 0.3)',
  shadowRaised: '0px 12px 32px rgba(0, 0, 0, 0.45)',
};

export const palettes = { light, dark } as const;
