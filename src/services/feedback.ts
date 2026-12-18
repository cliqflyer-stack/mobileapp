import { Alert, Platform } from 'react-native';

/** A short message to the shopper. Alert.alert has no web implementation. */
export function showMessage(title: string, message: string): void {
  if (Platform.OS === 'web') window.alert(`${title}: ${message}`);
  else Alert.alert(title, message);
}
