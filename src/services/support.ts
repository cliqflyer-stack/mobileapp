import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { ENV } from '../config/env';
import { showMessage } from './feedback';

export const APP_VERSION: string = Constants.expoConfig?.version ?? '';

/** False until a support address is configured; everything that sends mail is hidden then. */
export const canEmailSupport = ENV.SUPPORT_EMAIL !== '';

const PLATFORM_NAMES: Partial<Record<typeof Platform.OS, string>> = { ios: 'iPhone', android: 'Android', web: 'Web' };

/** Opens a new message in the shopper's own mail app. Nothing is sent until they send it. */
export async function emailSupport(subject: string): Promise<void> {
  const about = `${subject} (Swippe ${APP_VERSION}, ${PLATFORM_NAMES[Platform.OS] ?? Platform.OS})`;
  try {
    await Linking.openURL(`mailto:${ENV.SUPPORT_EMAIL}?subject=${encodeURIComponent(about)}`);
  } catch {
    // No mail app on this phone.
    showMessage('Email us', `Write to us at ${ENV.SUPPORT_EMAIL}.`);
  }
}

async function openPage(path: string): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(`${ENV.API_BASE_URL.replace(/\/+$/, '')}${path}`);
  } catch {
    showMessage('Page', "We couldn't open that page. Please try again.");
  }
}

export const openPrivacyPolicy = () => openPage('/privacy');
export const openTerms = () => openPage('/terms');
