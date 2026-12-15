import type { Language } from '@wfm/shared';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';

const VOICE_LOCALE: Record<Language, string> = { en: 'en-US', es: 'es-US' };

/**
 * Reads a list of sentences aloud using the phone's built-in voice, which works offline.
 * Speech stops when the screen using this hook goes away.
 */
export function useReadAloud() {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      void Speech.stop();
    };
  }, []);

  const stop = () => {
    void Speech.stop();
    setSpeaking(false);
  };

  const speak = (sentences: readonly string[], language: Language) => {
    void Speech.stop();
    if (sentences.length === 0) return;
    setSpeaking(true);
    sentences.forEach((sentence, index) => {
      const isLast = index === sentences.length - 1;
      Speech.speak(sentence.slice(0, Speech.maxSpeechInputLength), {
        language: VOICE_LOCALE[language],
        ...(isLast
          ? {
              onDone: () => setSpeaking(false),
              onStopped: () => setSpeaking(false),
              onError: () => setSpeaking(false),
            }
          : {}),
      });
    });
  };

  return { speaking, speak, stop };
}
