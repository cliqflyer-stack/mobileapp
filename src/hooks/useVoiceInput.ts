import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { loadMicSounds, playMicSound } from '../services/micSounds';

type SpeechModule = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

/**
 * The library throws on import when its native code is missing (Expo Go, or an app built before it
 * was added), so it is only loaded after checking that the module is there.
 */
const loadSpeechModule = (): SpeechModule | null => {
  if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoSpeechRecognition')) return null;
  // A static import would throw before this check could run.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('expo-speech-recognition') as typeof import('expo-speech-recognition'))
    .ExpoSpeechRecognitionModule;
};

const UNAVAILABLE =
  Platform.OS === 'web'
    ? 'Voice input isn’t supported in this browser.'
    : 'Voice input isn’t available in this version of the app.';
const NOT_ALLOWED = 'Allow microphone and speech recognition access in your settings to use voice input.';
const FAILED = 'Voice input didn’t work. Please try again.';

const errorMessage = (code: string): string | null => {
  switch (code) {
    case 'aborted':
      return null;
    case 'not-allowed':
      return NOT_ALLOWED;
    case 'no-speech':
      return 'We didn’t hear anything. Tap the mic and try again.';
    case 'network':
      return 'Voice input needs an internet connection.';
    default:
      return FAILED;
  }
};

/** There is one microphone: starting a session anywhere ends the one already running. */
let cancelActiveSession: (() => void) | null = null;

interface VoiceInputOptions {
  /** The text already in the box; what is heard is added after it. */
  value: string;
  onChangeText: (text: string) => void;
  maxLength: number;
  onError: (message: string) => void;
}

/** Dictation into a text box. */
export const useVoiceInput = (options: VoiceInputOptions) => {
  const [isListening, setIsListening] = useState(false);
  // Read by the recognizer's callbacks, which outlive the render that started them.
  const latest = useRef(options);
  const session = useRef<(() => void) | null>(null);
  const stopSession = useRef<(() => void) | null>(null);

  useEffect(() => {
    latest.current = options;
  });

  /** Ends the session and drops anything it has not delivered yet. */
  const cancel = useCallback(() => session.current?.(), []);

  useEffect(() => cancel, [cancel]);

  // Loaded ahead of the first tap so the start sound is not late.
  useEffect(() => {
    loadMicSounds();
  }, []);

  const start = useCallback(async () => {
    cancelActiveSession?.();

    const speech = loadSpeechModule();
    if (!speech || !speech.isRecognitionAvailable()) {
      latest.current.onError(UNAVAILABLE);
      return;
    }

    let live = true;
    let started = false;
    // Set once the start sound has played, so that every one is followed by a stop sound.
    let cued = false;
    const subscriptions: { remove: () => void }[] = [];
    const finish = () => {
      if (!live) return;
      live = false;
      subscriptions.forEach((subscription) => subscription.remove());
      session.current = null;
      stopSession.current = null;
      cancelActiveSession = null;
      setIsListening(false);
      if (cued) void playMicSound('stop');
    };
    const abort = () => {
      if (!live) return;
      finish();
      if (started) speech.abort();
    };
    session.current = abort;
    cancelActiveSession = abort;
    stopSession.current = () => (started ? speech.stop() : abort());
    setIsListening(true);

    try {
      // The browser asks for the microphone itself when recognition starts.
      if (Platform.OS !== 'web') {
        const permission = await speech.requestPermissionsAsync();
        if (!live) return;
        if (!permission.granted) {
          finish();
          latest.current.onError(NOT_ALLOWED);
          return;
        }
      }

      // Before recognition starts, so the sound is not picked up as speech.
      cued = true;
      await playMicSound('start');
      if (!live) return;

      const before = latest.current.value.trimEnd();
      subscriptions.push(
        speech.addListener('result', (event) => {
          const heard = event.results[0]?.transcript.trim();
          if (!live || !heard) return;
          const { maxLength, onChangeText } = latest.current;
          onChangeText((before ? `${before} ${heard}` : heard).slice(0, maxLength));
        }),
        speech.addListener('error', (event) => {
          if (!live) return;
          finish();
          const message = errorMessage(event.error);
          if (message) latest.current.onError(message);
        }),
        speech.addListener('end', finish),
      );
      speech.start({ lang: 'en-US', interimResults: true, continuous: false });
      started = true;
    } catch {
      finish();
      latest.current.onError(FAILED);
    }
  }, []);

  /** Starts listening, or stops and keeps what has been heard. */
  const toggle = useCallback(() => {
    if (stopSession.current) stopSession.current();
    else void start();
  }, [start]);

  return { isListening, toggle, cancel };
};
