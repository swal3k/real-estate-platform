import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

/** Minimal typing for the Web Speech API (not in TypeScript's DOM lib everywhere). */
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Allow it in the browser, or type instead.',
  'service-not-allowed': 'Voice input is turned off in this browser. Type instead.',
  'no-speech': 'We did not hear anything. Try again, a bit closer to the microphone.',
  'audio-capture': 'No microphone found. Type instead.',
  network: 'Voice recognition needs an internet connection. Type instead.',
};

/**
 * Speak instead of typing. Words appear in the field as they are recognised; when the speaker stops, the sentence
 * is submitted like a typed one, so the person sees and can fix what was understood. Not rendered at all where the
 * browser has no speech recognition (e.g. Firefox): no dead button.
 */
export function VoiceButton({
  onInterim,
  onFinal,
  onError,
}: {
  onInterim: (t: string) => void;
  onFinal: (t: string) => void;
  onError: (msg: string | null) => void;
}) {
  const [Ctor] = useState(recognitionCtor);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);

  useEffect(() => () => rec.current?.abort(), []);

  if (!Ctor) return null;

  const start = () => {
    onError(null);
    const r = new Ctor();
    // Polish speakers are the main audience; the model reads both languages, so recognition language matters most.
    r.lang = navigator.language?.toLowerCase().startsWith('pl') ? 'pl-PL' : 'en-GB';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let finalText = '';
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        if (res.isFinal) finalText += res[0]!.transcript;
        else interim += res[0]!.transcript;
      }
      onInterim((finalText + interim).trim());
    };
    r.onerror = (e) => {
      if (e.error !== 'aborted') onError(ERRORS[e.error] ?? 'Voice input stopped. Try again or type instead.');
    };
    r.onend = () => {
      setListening(false);
      rec.current = null;
      if (finalText.trim().length >= 2) onFinal(finalText.trim());
    };
    rec.current = r;
    r.start();
    setListening(true);
  };

  return (
    <button
      type="button"
      className={`icon-button${listening ? ' icon-button--live' : ''}`}
      aria-pressed={listening}
      aria-label={listening ? 'Stop listening' : 'Search by voice'}
      title="Speech is turned into text by your browser's speech service"
      onClick={() => (listening ? rec.current?.stop() : start())}
    >
      {listening ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
    </button>
  );
}
