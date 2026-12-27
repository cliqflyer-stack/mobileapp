import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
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
/** Android: the app has the microphone, but the phone's speech service (often the Google app) does not. */
const SERVICE_NOT_ALLOWED =
  'Allow your phone’s speech service, usually the Google app, to use the microphone in your settings.';
const FAILED = 'Voice input didn’t work. Please try again.';

/** Listening stops by itself after this long. */
const MAX_LISTENING_MS = 5 * 60 * 1000;
/** The pause Android is asked to wait through before it ends a run. Some phones ignore this. */
const ANDROID_PAUSE_MS = 4000;
/** How long to wait, after a stop, for the last words before ending anyway. */
const STOP_TIMEOUT_MS = 3000;
/** Recognizers end by themselves now and then. Giving up takes this many failed runs in a row. */
const MAX_FAILED_RUNS = 3;
const RETRY_DELAY_MS = 500;
/** A run that ends sooner than this without hearing anything has failed, error or not. */
const SHORTEST_RUN_MS = 1000;
/** A run that ends with an error after this long was working: iOS limits how long one may last. */
const WORKING_RUN_MS = 10 * 1000;
const KEEP_AWAKE_TAG = 'voice-input';

/**
 * Android's continuous mode records the microphone itself and pipes the sound to the speech
 * service. When that recording cannot start, or the phone's service does not take piped sound (as
 * on some Samsung phones), the mic shows as on and nothing is ever heard, with no error. Android
 * keeps the service's own microphone instead, and is started again after a run that heard speech.
 * A run that heard nothing ends the session, because Android beeps every time listening starts.
 */
const RECOGNITION_OPTIONS = {
  lang: 'en-US',
  interimResults: true,
  ...(Platform.OS === 'android'
    ? {
        continuous: false,
        androidIntentOptions: {
          EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: ANDROID_PAUSE_MS,
          EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: ANDROID_PAUSE_MS,
        },
      }
    : { continuous: true }),
};

/** Errors that only mean nobody was speaking. */
const SILENCE_ERRORS = ['no-speech', 'speech-timeout'];
/** Errors that starting again cannot fix. */
const FINAL_ERRORS = [
  'aborted',
  'interrupted',
  'not-allowed',
  'service-not-allowed',
  'language-not-supported',
];

const errorMessage = (code: string): string | null => {
  switch (code) {
    case 'aborted':
    // A phone call, or the app was left.
    case 'interrupted':
      return null;
    case 'not-allowed':
      return NOT_ALLOWED;
    case 'service-not-allowed':
      return Platform.OS === 'android' ? SERVICE_NOT_ALLOWED : FAILED;
    case 'no-speech':
    case 'speech-timeout':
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

/**
 * Dictation into a text box. Listens, through pauses, until it is stopped or the time is up.
 * On Android it also ends once nobody is speaking.
 */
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
    let stopping = false;
    let timeLimit: ReturnType<typeof setTimeout> | undefined;
    let stopTimeout: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const subscriptions: { remove: () => void }[] = [];
    const finish = () => {
      if (!live) return;
      live = false;
      clearTimeout(timeLimit);
      clearTimeout(stopTimeout);
      clearTimeout(retry);
      void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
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
    const stop = () => {
      if (!live || stopping) return;
      // Nothing is running before the first run, or between two of them.
      if (!started || retry !== undefined) {
        abort();
        return;
      }
      stopping = true;
      stopTimeout = setTimeout(abort, STOP_TIMEOUT_MS);
      speech.stop();
    };
    stopSession.current = stop;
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

      // The text so far: `settled` no longer changes, `shown` ends with words still being worked out.
      let settled = latest.current.value.trimEnd();
      let shown = settled;
      let lastFinal: string | null = null;
      let heardAnything = false;

      let runStartedAt = 0;
      let runHeard = false;
      let runError: string | null = null;
      let failedRuns = 0;

      const fail = (code: string) => {
        finish();
        const message = errorMessage(code);
        if (message) latest.current.onError(message);
      };
      const run = () => {
        retry = undefined;
        runStartedAt = Date.now();
        runHeard = false;
        runError = null;
        lastFinal = null;
        try {
          speech.start(RECOGNITION_OPTIONS);
          started = true;
        } catch {
          fail('unknown');
        }
      };

      subscriptions.push(
        speech.addListener('result', (event) => {
          if (!live) return;
          const heard = event.results[0]?.transcript.trim();
          if (!heard) {
            if (event.isFinal) settled = shown;
            return;
          }
          runHeard = true;
          heardAnything = true;
          // Some recognizers deliver the final words twice. Words said again come with interim results.
          if (event.isFinal && heard === lastFinal) return;
          lastFinal = event.isFinal ? heard : null;

          const { maxLength, onChangeText } = latest.current;
          shown = (settled ? `${settled} ${heard}` : heard).slice(0, maxLength);
          if (event.isFinal) settled = shown;
          onChangeText(shown);
        }),
        speech.addListener('error', (event) => {
          if (!live) return;
          if (stopping) {
            // What was heard is already in the box.
            if (!heardAnything) fail(event.error);
          } else if (FINAL_ERRORS.includes(event.error)) {
            fail(event.error);
          } else if (!SILENCE_ERRORS.includes(event.error)) {
            runError = event.error; // the end event follows
          }
        }),
        speech.addListener('end', () => {
          if (!live) return;
          if (stopping) {
            finish();
            return;
          }
          // The recognizer stopped by itself: keep the words and go on listening.
          settled = shown;
          const lasted = Date.now() - runStartedAt;
          const failed = !runHeard && lasted < (runError ? WORKING_RUN_MS : SHORTEST_RUN_MS);
          failedRuns = failed ? failedRuns + 1 : 0;
          if (failedRuns >= MAX_FAILED_RUNS) fail(runError ?? 'unknown');
          else if (failed) retry = setTimeout(run, RETRY_DELAY_MS);
          else if (Platform.OS !== 'android' || runHeard) run();
          else if (runError) fail(runError);
          else if (!heardAnything) fail('no-speech');
          else finish();
        }),
        // The microphone must not stay on after the app is left.
        AppState.addEventListener('change', (state) => {
          if (state === 'background') stop();
        }),
      );
      timeLimit = setTimeout(stop, MAX_LISTENING_MS);
      // Nobody touches the screen while speaking, and a phone that locks itself ends the recording.
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
      run();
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
