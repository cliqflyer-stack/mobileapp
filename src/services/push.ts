import { Alert, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AlertTarget, parseAlertData } from '../navigation/links';
import { lightColors } from '../theme';
import { showMessage } from './feedback';
import { api, ApiError } from './http';

/** Android files alerts under this channel; the API names it when it sends one. */
const CHANNEL_ID = 'price-drops';
/** Set while alerts are switched off on this phone, so that signing in does not switch them on again. */
const OFF_KEY = 'swippe:pref:alerts-off';

/** This phone can switch alerts on and off. The web app has none. */
export const HAS_ALERTS = true;

// An alert that arrives while the app is open is still shown.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const isAllowed = (permission: Notifications.NotificationPermissionsStatus): boolean =>
  // eslint-disable-next-line import/namespace -- exported, but the plugin cannot read the package's compiled enums
  permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

/** Tells the API where to reach this phone. The phone stays tied to the session that is signed in. */
async function registerDevice(): Promise<void> {
  const projectId: unknown = Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof projectId !== 'string') throw new Error('The EAS project ID is missing from app.json');
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await api<null>('/api/v1/me/push-device', { method: 'PUT', body: { token, platform: Platform.OS } });
}

function offerSettings() {
  Alert.alert('Turn on notifications', 'Swippe needs your permission to tell you about price drops.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open Settings', onPress: () => void Linking.openSettings().catch(() => undefined) },
  ]);
}

/** Asks for permission when needed and registers this phone. False when it cannot be notified. */
export async function enablePriceAlerts(): Promise<boolean> {
  try {
    // Android 13 and later only ask once a channel exists.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Price drops',
        // eslint-disable-next-line import/namespace -- exported, but the plugin cannot read the package's compiled enums
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: lightColors.primary, // The LED is brand green in both themes
      });
    }
    let permission = await Notifications.getPermissionsAsync();
    if (!isAllowed(permission)) {
      if (!permission.canAskAgain) {
        offerSettings();
        return false;
      }
      permission = await Notifications.requestPermissionsAsync();
      // They have just said no, so there is nothing more to ask.
      if (!isAllowed(permission)) return false;
    }
    await registerDevice();
    await AsyncStorage.removeItem(OFF_KEY);
    return true;
  } catch (err) {
    showMessage(
      'Price alerts',
      err instanceof ApiError ? err.message : "Alerts couldn't be turned on for this phone. Check your connection and try again.",
    );
    return false;
  }
}

/** Whether alerts reach this phone: not switched off here, and allowed by the system. */
export async function priceAlertsOn(): Promise<boolean> {
  try {
    if ((await AsyncStorage.getItem(OFF_KEY)) !== null) return false;
    return isAllowed(await Notifications.getPermissionsAsync());
  } catch {
    return false;
  }
}

/** Stops alerts on this phone only. The bells stay as they are. False when the server could not be told. */
export async function disablePriceAlerts(): Promise<boolean> {
  try {
    // First, so that a launch in between cannot register the phone again.
    await AsyncStorage.setItem(OFF_KEY, '1');
    await api<null>('/api/v1/me/push-device', { method: 'DELETE' });
    return true;
  } catch (err) {
    await AsyncStorage.removeItem(OFF_KEY).catch(() => undefined);
    showMessage(
      'Price alerts',
      err instanceof ApiError ? err.message : "Alerts couldn't be switched off. Check your connection and try again.",
    );
    return false;
  }
}

/**
 * Keeps alerts coming after a new sign-in or a new push token. Never asks for permission, and says
 * nothing when it fails: the next launch tries again.
 */
export async function syncPushDevice(): Promise<void> {
  try {
    if (await priceAlertsOn()) await registerDevice();
  } catch {
    // Offline, or a simulator without push.
  }
}

/** Calls back when an alert is tapped, also for the one that started the app. */
export function onPriceAlertOpened(open: (target: AlertTarget) => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response) return;
    // Without this, the same alert would open again the next time the app subscribes.
    Notifications.clearLastNotificationResponse();
    const target = parseAlertData(response.notification.request.content.data);
    if (target) open(target);
  };
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  handle(Notifications.getLastNotificationResponse());
  return () => subscription.remove();
}
