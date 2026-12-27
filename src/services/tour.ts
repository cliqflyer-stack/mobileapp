import AsyncStorage from '@react-native-async-storage/async-storage';

/** Set once the first-time tour has been finished or skipped on this phone. Not personal data. */
const TOUR_KEY = 'swippe:pref:tour';

/** True on a phone that has not seen the tour. When storage can't be read: false, so it never nags. */
export async function shouldShowTour(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(TOUR_KEY)) === null;
  } catch {
    return false;
  }
}

export async function markTourSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(TOUR_KEY, 'seen');
  } catch {
    // It stays closed for this session.
  }
}
