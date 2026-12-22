/**
 * Design System Colors
 *
 * The light palette is calibrated directly from the Figma specifications. The dark palette has the
 * same keys and was derived from the brand (Figma has no dark screens): deep evergreen surfaces,
 * the forest greens lifted to mint so they read on them, and the lime kept as is.
 *
 * In dark mode the fills that are dark in light mode (primary buttons, selected pills) turn light,
 * and the tokens drawn on top of them (`textInverse`, `surfaceWhite` used as text) turn dark, so
 * every pair keeps its contrast. Read colours through `useTheme()` or `createThemedStyles()`,
 * never from a module-level constant, so they follow the user's theme.
 */

/** Colours that are the same in both themes: brand marks, store colours and text on them. */
const fixedColors = {
  // Lime / Chartreuse Accent
  accentLime: '#D8F36A',        // Vivid chartreuse lime (badges, pill tags, icon circles)
  accentLimeDark: '#B8D642',    // Slightly darker lime for borders/pressed
  textOnLime: '#123D38',        // Text and icons drawn on accentLime

  textOnBrand: '#FFFFFF',       // Text on a store's own brand colour
  neutralGrey: '#808080',       // Has no colour of its own: blended over images to turn them grey

  // Semantic & Social
  socialFacebook: '#1877F2',    // Official Facebook blue
  socialGoogle: '#EA4335',      // Google brand red
  brandRed: '#CC0000',          // Store brand red (Longo's, Home Hardware)

  favourite: '#F30000',         // Filled heart (Figma 8:28080)

  // Splash & logo
  brandInk: '#032408',          // Wordmark ink, matches assets/images/logo.svg
  brandWhite: '#FFFFFF',        // "the" and the corner square of the logo
  brandInkRgb: '3, 36, 8',      // brandInk as "r, g, b", for rgba() strings whose alpha changes over time
  splashPattern: 'rgba(3, 36, 8, 0.05)', // Faint doodles on the splash background
} as const;

export const lightColors = {
  ...fixedColors,

  // Brand Backgrounds
  background: '#F7F5EE',        // Warm ivory / cream primary screen background
  backgroundSubtle: '#F0EEE5',  // Slightly darker cream for press states
  surfaceWhite: '#FFFFFF',      // Pure white cards, input boxes, secondary buttons
  sageContainer: '#E8EFE6',     // Soft sage container (hero backdrop, callout cards)
  iconContainerBg: '#DCE6DD',   // Muted sage icon container for lists
  webBackdrop: '#ECEAE2',       // Web only: around the phone-width column

  // Primary Forest Green
  primary: '#075E50',           // Deep emerald / forest green for primary CTA buttons
  primaryHover: '#054B40',      // Darker emerald for pressed state
  primaryDark: '#123D38',       // Deep evergreen for bold titles and headings
  primaryTint: '#E8F3EE',       // Very light emerald tint

  accentLimeLight: '#EEF9BC',   // Soft lime background

  // Neutral & Typography Colors
  textPrimary: '#123D38',       // Main dark forest text for headings & labels
  textDark: '#123D38',          // Alias for primary dark text
  textSecondary: '#596E64',     // Muted sage-grey for subheadings & body copy
  textMuted: '#8A9A90',         // Subtle captions, placeholders, legal text
  textInverse: '#FFFFFF',       // Text on primary / primaryDark fills
  accentOnFill: '#D8F36A',      // Lime accent text on primary / primaryDark fills
  textMutedDark: '#697773',     // Darker muted text for search placeholder & metadata
  textSoft: '#6B7C74',          // City and callout captions
  textHint: '#73857C',          // Header and input helper text

  // Borders & Dividers
  borderLight: '#E0E5DF',       // Subtle input and card outline
  borderButton: '#DDE3DA',      // Secondary pill button outline
  borderSubtle: '#ECEFEA',      // List divider lines
  borderFocus: '#075E50',       // Active input focus outline
  radioIdle: '#DDE3DA',         // Unselected radio ring
  fieldMuted: '#F0F3EF',        // Muted chip / field fill
  iconOutline: '#C5CEC9',       // Empty heart outline on flyer cards
  sheetHandle: '#D0D8CF',       // Drag handle on bottom sheets

  socialApple: '#000000',       // Apple mark: black on light, white on dark

  // States & Accents
  success: '#107C41',
  liveDot: '#10B981',           // "Live" status dot
  error: '#D32F2F',
  danger: '#C0392B',            // Settings that remove something (Figma 8:29178)
  dangerTint: '#FFE9E9',        // Behind their icons and warnings
  dealChipBg: '#FFF0F0',        // Light pink/red background for flyer deal chips
  dealChipText: '#CC0000',      // Discount text on dealChipBg
  tabBarBg: 'rgba(241, 241, 241, 0.8)', // Translucent floating dock background
  tabBarGlassFill: 'rgba(241, 241, 241, 0.45)', // Thinner fill laid over the dock's backdrop blur
  tabCapsule: 'rgba(228, 228, 228, 0.6)', // Raised pill behind the active tab
  shadow: '#000000',            // shadowColor for native drop shadows

  scrim: 'rgba(3, 36, 8, 0.4)', // Behind a sheet that covers the screen

  // Home (Figma 8:28080)
  carouselHint: '#586D66',

  // AI Home (Figma 67:1435)
  aiSkyTop: '#A9CCB0',          // Background gradient stops, top to bottom
  aiSkyUpper: '#B6DDA4',
  aiSkyMiddle: '#CAE5B9',
  aiSkyLower: '#EDF6E6',
  aiSkyBottom: '#FFFFFF',
  aiGlowCenter: '#E4F9B6',      // Radial glow over the gradient
  aiGlowEdge: '#D2ECB9',
  aiInk: '#234D39',             // Labels on the AI home screen
  aiInkMuted: '#496B50',        // Search placeholder
  aiGlassFill: 'rgba(228, 243, 214, 0.68)', // Frosted back button: see-through sage
  aiGlassShine: 'rgba(255, 255, 255, 0.55)', // Light caught on its upper half
  aiGlassRim: 'rgba(255, 255, 255, 0.75)',
  aiGlassShadow: 'rgba(35, 77, 57, 0.14)',
  aiShapes: '#54835C',          // Faint line art behind the AI home content
  aiBackFill: '#EBF7E0',        // Results back button disc

  // AI results (Figma 67:955)
  aiSheet: '#F3F5F0',           // Rounded sheet behind the result cards
  aiChip: '#C4E2B1',            // Detected-item chips
  aiEditPill: '#E8F1E2',        // Edit search pill
  aiAddPill: '#DDEDD3',         // Add button on a product card
  aiOfferBg: '#F0F5EC',         // Best-offer strip, skeleton blocks
  aiThumbBg: '#F5F7F2',         // Product image tile
  aiButton: '#416F49',          // Filled primary button, accent text
  aiTextMuted: '#607164',       // Secondary text on the results sheet
  aiRule: '#DDE3DA',            // Divider lines inside cards
  aiBorder: '#DDE7D8',          // Outlined buttons and the follow-up composer
  aiBasketRule: 'rgba(35, 77, 57, 0.2)', // Divider above the basket total
} as const;

export type ColorToken = keyof typeof lightColors;
export type Palette = { readonly [K in ColorToken]: string };

export const darkColors: Palette = {
  ...fixedColors,

  background: '#0E1613',
  backgroundSubtle: '#15201C',
  surfaceWhite: '#17231F',
  sageContainer: '#1D2C26',
  iconContainerBg: '#24372F',
  webBackdrop: '#070D0B',

  primary: '#5CC8A8',
  primaryHover: '#4AB495',
  primaryDark: '#E6EFE9',
  primaryTint: '#16312A',

  accentLimeLight: '#2E3A14',

  textPrimary: '#E6EFE9',
  textDark: '#E6EFE9',
  textSecondary: '#A3B5AB',
  textMuted: '#7D8F86',
  textInverse: '#0B1612',
  accentOnFill: '#0B1612',      // Those fills turn light in dark mode, so the accent turns dark
  textMutedDark: '#93A59C',
  textSoft: '#93A59C',
  textHint: '#8A9C93',

  borderLight: '#2A3A33',
  borderButton: '#2F4038',
  borderSubtle: '#22302A',
  borderFocus: '#5CC8A8',
  radioIdle: '#55675E',
  fieldMuted: '#1F2D27',
  iconOutline: '#5C6D65',
  sheetHandle: '#3A4B43',

  socialApple: '#FFFFFF',

  success: '#3DBE7A',
  liveDot: '#34D399',
  error: '#FF6B6B',
  danger: '#FF7A6B',
  dangerTint: '#3A1E1C',
  dealChipBg: '#3A1F22',
  dealChipText: '#FF8A80',
  tabBarBg: 'rgba(30, 42, 37, 0.88)',
  tabBarGlassFill: 'rgba(30, 42, 37, 0.55)',
  tabCapsule: 'rgba(92, 200, 168, 0.18)',
  shadow: '#000000',

  scrim: 'rgba(0, 0, 0, 0.6)',

  carouselHint: '#93A59C',

  aiSkyTop: '#1B3A2B',
  aiSkyUpper: '#1C3B28',
  aiSkyMiddle: '#172F22',
  aiSkyLower: '#12221B',
  aiSkyBottom: '#0E1613',
  aiGlowCenter: '#2C4A1F',
  aiGlowEdge: '#1D3522',
  aiInk: '#E3F0E5',
  aiInkMuted: '#A6C2AC',
  aiGlassFill: 'rgba(40, 64, 50, 0.68)',
  aiGlassShine: 'rgba(255, 255, 255, 0.08)',
  aiGlassRim: 'rgba(255, 255, 255, 0.14)',
  aiGlassShadow: 'rgba(0, 0, 0, 0.4)',
  aiShapes: '#9CCBA3',
  aiBackFill: '#24402C',

  aiSheet: '#121C18',
  aiChip: '#2C4A33',
  aiEditPill: '#1E3024',
  aiAddPill: '#25402C',
  aiOfferBg: '#1A2A21',
  aiThumbBg: '#EEF1EA',         // Stays light: product photos have white backgrounds
  aiButton: '#8FD19A',
  aiTextMuted: '#9DB3A3',
  aiRule: '#2A3A30',
  aiBorder: '#2E4034',
  aiBasketRule: 'rgba(227, 240, 229, 0.2)',
};

export type ColorScheme = 'light' | 'dark';

const fixedKeys = new Set<string>(Object.keys(fixedColors));

/**
 * Light hex value → its dark counterpart, for markup that has colours baked in (the Figma SVG
 * exports). Brand colours that never change are left out, so they stay as drawn.
 */
export const darkHexForLight: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  for (const key of Object.keys(lightColors) as ColorToken[]) {
    const light = lightColors[key].toUpperCase();
    if (fixedKeys.has(key) || !/^#[0-9A-F]{6}$/.test(light) || map.has(light)) continue;
    map.set(light, darkColors[key]);
  }
  return map;
})();

export const palettes: Readonly<Record<ColorScheme, Palette>> = { light: lightColors, dark: darkColors };
