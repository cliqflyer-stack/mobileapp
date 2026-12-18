import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { AudioPlayer } from 'expo-audio';

type MicSound = 'start' | 'stop';

/** How long to wait for a sound to finish; each one lasts 160 ms. */
const SOUND_MS = 200;

let players: Record<MicSound, AudioPlayer> | null = null;

/**
 * Android's speech recognizer beeps by itself when it starts and stops, so sounds are only added on
 * iOS and web. As with speech recognition, an app built without the native code must not load it.
 */
const isSupported = () =>
  Platform.OS === 'web' || (Platform.OS === 'ios' && requireOptionalNativeModule('ExpoAudio') != null);

// A static import would throw before the check above could run.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const audio = () => require('expo-audio') as typeof import('expo-audio');

export const loadMicSounds = () => {
  if (players || !isSupported()) return players;
  // Left active: releasing the iOS audio session after the sound would cut off the recording.
  const options = { keepAudioSessionActive: true };
  players = {
    start: audio().createAudioPlayer(require('../../assets/sounds/mic-start.wav'), options),
    stop: audio().createAudioPlayer(require('../../assets/sounds/mic-stop.wav'), options),
  };
  return players;
};

/** Plays the sound and resolves when it is over. A sound that fails never blocks voice input. */
export const playMicSound = async (sound: MicSound) => {
  try {
    const player = loadMicSounds()?.[sound];
    if (!player) return;
    // Recording leaves iOS in a quiet capture mode; this restores playback and obeys the mute switch.
    if (Platform.OS === 'ios') {
      await audio().setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
    }
    void player.seekTo(0).catch(() => {});
    player.play();
    await new Promise((resolve) => setTimeout(resolve, SOUND_MS));
  } catch {
    // The mic button and the listening state still show what is happening.
  }
};
