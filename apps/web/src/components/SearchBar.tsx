import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { VoiceButton } from './VoiceButton';

interface Props {
  onAsk: (sentence: string) => void;
  busy?: boolean;
  failed?: boolean;
  /** `hero`: the large field on the home page; `chat`: inside the guide panel. */
  variant?: 'hero' | 'compact' | 'chat';
  /** The last sentence the page read; shown in the field so it can be corrected instead of retyped. */
  sentence?: string;
}

/** The free-text (or spoken) search sentence. Rent or buy is chosen in the app bar. */
export function SearchBar({ onAsk, busy = false, failed = false, variant = 'compact', sentence }: Props) {
  const [text, setText] = useState(sentence ?? '');
  useEffect(() => {
    if (sentence) setText(sentence);
  }, [sentence]);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const askErrorId = `ask-error-${variant}`;
  const voiceErrorId = `voice-error-${variant}`;

  return (
    <>
      <form
        className={`search-bar search-bar--${variant}`}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim().length >= 2) onAsk(text.trim());
        }}
      >
        <div className="search-bar__input">
          <Sparkles size={18} aria-hidden="true" />
          <label className="visually-hidden" htmlFor={`ask-${variant}`}>
            Describe what you are looking for
          </label>
          <input
            id={`ask-${variant}`}
            className="input"
            type="search"
            maxLength={500}
            placeholder={variant === 'chat' ? 'Describe your place…' : "I'm looking for… e.g. “quiet room near Politechnika up to 1800 zł”"}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-describedby={failed ? askErrorId : voiceError ? voiceErrorId : undefined}
          />
          <VoiceButton onInterim={setText} onFinal={onAsk} onError={setVoiceError} />
        </div>
        <button className="button" type="submit" disabled={busy} aria-busy={busy}>
          {busy ? 'Reading…' : 'Find'}
          {!busy && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </form>
      {voiceError && (
        <p id={voiceErrorId} className="form-error" role="alert">
          {voiceError}
        </p>
      )}
      {failed && (
        <p id={askErrorId} className="form-error" role="alert">
          We could not read that just now. Try again, or use the filters.
        </p>
      )}
    </>
  );
}
