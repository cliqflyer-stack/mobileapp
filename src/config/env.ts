/**
 * Global Environment Configuration for the Swippe mobile app
 *
 * Points at the deployed REST API (AWS).
 * Can be overridden for local development using EXPO_PUBLIC_API_URL in .env.
 *
 * Everything prefixed EXPO_PUBLIC_ ships inside the app binary: only public identifiers
 * (API URL, OAuth client IDs) belong here, never secrets.
 */
const PROD_API_URL = 'https://api.theswippe.com';

export const ENV = {
  API_BASE_URL: process.env.EXPO_PUBLIC_API_URL || PROD_API_URL,
  /** Google OAuth client IDs. "Continue with Google" stays disabled until one is set. */
  GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '',
  GOOGLE_ANDROID_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '',
  GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '',
  /** Maps SDK for Android key, restricted to the app. Without it Android lists stores instead. */
  GOOGLE_MAPS_ANDROID_KEY: process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY || '',
  /** CARTO key for the web map's tiles. Without it the web map uses OpenStreetMap's tiles. */
  CARTO_BASEMAPS_KEY: process.env.EXPO_PUBLIC_CARTO_BASEMAPS_KEY || '',
  /** Where "Email us" and feedback go. Both stay hidden until it is set. */
  SUPPORT_EMAIL: process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || 'support@theswippe.com',
};
