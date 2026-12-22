import { Alert, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AppLink, parseAlertData } from '../navigation/links';
import { lightColors } from '../theme';
import { showMessage } from './feedback';
import { api, ApiError } from './http';

/** Android files alerts under this channel; the API names it when it sends one. */
const CHANNEL_ID = 'price-drops';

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
    return true;
  } catch (err) {
    showMessage(
      'Price alerts',
      err instanceof ApiError ? err.message : "Alerts couldn't be turned on for this phone. Check your connection and try again.",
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
    if (isAllowed(await Notifications.getPermissionsAsync())) await registerDevice();
  } catch {
    // Offline, or a simulator without push.
  }
}

/** Calls back when an alert is tapped, also for the one that started the app. */
export function onPriceAlertOpened(open: (link: Extract<AppLink, { kind: 'flyer' }>) => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response) return;
    // Without this, the same alert would open again the next time the app subscribes.
    Notifications.clearLastNotificationResponse();
    const link = parseAlertData(response.notification.request.content.data);
    if (link) open(link);
  };
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  handle(Notifications.getLastNotificationResponse());
  return () => subscription.remove();
}
