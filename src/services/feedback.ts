import { Alert, Platform } from 'react-native';

/** A short message to the shopper. Alert.alert has no web implementation. */
export function showMessage(title: string, message: string): void {
  if (Platform.OS === 'web') window.alert(`${title}: ${message}`);
  else Alert.alert(title, message);
}

/** Asks first. The button is red unless `style` says that nothing is lost. */
export function confirmAction(
  title: string,
  message: string,
  action: string,
  style: 'destructive' | 'default' = 'destructive',
): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title} ${message}`));
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: action, style, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
