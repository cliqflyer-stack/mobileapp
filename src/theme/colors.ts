/**
 * Design System Colors
 * Extracted and calibrated directly from Figma specifications.
 */

export const colors = {
  // Brand Backgrounds
  background: '#F7F5EE',        // Warm ivory / cream primary screen background
  backgroundSubtle: '#F0EEE5',  // Slightly darker cream for press states
  surfaceWhite: '#FFFFFF',      // Pure white cards, input boxes, secondary buttons
  sageContainer: '#E8EFE6',     // Soft sage container (hero backdrop, callout cards)
  iconContainerBg: '#DCE6DD',   // Muted sage icon container for lists
  
  // Primary Forest Green
  primary: '#075E50',           // Deep emerald / forest green for primary CTA buttons
  primaryHover: '#054B40',      // Darker emerald for pressed state
  primaryDark: '#123D38',       // Deep evergreen for bold titles and headings
  primaryTint: '#E8F3EE',       // Very light emerald tint
  
  // Lime / Chartreuse Accent
  accentLime: '#D8F36A',        // Vivid chartreuse lime (badges, pill tags, icon circles)
  accentLimeDark: '#B8D642',    // Slightly darker lime for borders/pressed
  accentLimeLight: '#EEF9BC',   // Soft lime background
  
  // Neutral & Typography Colors
  textPrimary: '#123D38',       // Main dark forest text for headings & labels
  textDark: '#123D38',          // Alias for primary dark text
  textSecondary: '#596E64',     // Muted sage-grey for subheadings & body copy
  textMuted: '#8A9A90',         // Subtle captions, placeholders, legal text
  textInverse: '#FFFFFF',       // White text on dark buttons
  
  // Borders & Dividers
  borderLight: '#E0E5DF',       // Subtle input and card outline
  borderButton: '#DDE3DA',      // Secondary pill button outline
  borderSubtle: '#ECEFEA',      // List divider lines
  borderFocus: '#075E50',       // Active input focus outline
  
  neutralGrey: '#808080',       // Has no colour of its own: blended over images to turn them grey

  // Semantic & Social
  socialFacebook: '#1877F2',    // Official Facebook blue
  socialGoogle: '#EA4335',      // Google brand red
  socialApple: '#000000',       // Apple black
  
  // States & Accents
  success: '#107C41',
  error: '#D32F2F',
  brandRed: '#CC0000',          // Store brand red (Longo's, Home Hardware)
  dealChipBg: '#FFF0F0',        // Light pink/red background for flyer deal chips
  textMutedDark: '#697773',     // Darker muted text for search placeholder & metadata
  tabBarBg: 'rgba(241, 241, 241, 0.8)', // Translucent floating dock background
  tabBarGlassFill: 'rgba(241, 241, 241, 0.45)', // Thinner fill laid over the dock's backdrop blur
  tabCapsule: 'rgba(228, 228, 228, 0.6)', // Raised pill behind the active tab

  scrim: 'rgba(3, 36, 8, 0.4)', // Behind a sheet that covers the screen

  // Home (Figma 8:28080)
  mapActionBg: 'rgba(232, 239, 230, 0.2)',
  carouselHint: '#586D66',

  // Splash & logo
  brandInk: '#032408',          // Wordmark ink, matches assets/images/logo.svg
  brandInkRgb: '3, 36, 8',      // brandInk as "r, g, b", for rgba() strings whose alpha changes over time
  splashPattern: 'rgba(3, 36, 8, 0.05)', // Faint doodles on the splash background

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

export type ColorToken = keyof typeof colors;
