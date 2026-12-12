import { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { VoiceButton } from './VoiceButton';

interface Props {
  transaction: string;
  onTransactionChange: (transaction: 'RENT' | 'SELL') => void;
  onAsk: (sentence: string) => void;
  busy: boolean;
  failed: boolean;
}

/** Rent/buy switch plus the free-text (or spoken) search sentence. */
export function SearchBar({ transaction, onTransactionChange, onAsk, busy, failed }: Props) {
  const [text, setText] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  return (
    <>
      <form
        className="search-bar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim().length >= 2) onAsk(text.trim());
        }}
      >
        <div className="segmented" role="radiogroup" aria-label="Rent or buy">
          {(['RENT', 'SELL'] as const).map((t) => (
            <label key={t}>
              <input type="radio" name="transaction" value={t} checked={transaction === t} onChange={() => onTransactionChange(t)} />
              <span>{t === 'RENT' ? 'Rent' : 'Buy'}</span>
            </label>
          ))}
        </div>
        <div className="search-bar__input">
          <MessageSquareText size={18} aria-hidden="true" />
          <label className="visually-hidden" htmlFor="ask">
            Describe what you are looking for
          </label>
          <input
            id="ask"
            className="input"
            type="search"
            maxLength={500}
            placeholder="Describe it, e.g. “quiet room near Politechnika up to 1800 zł”"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-describedby={failed ? 'ask-error' : voiceError ? 'voice-error' : undefined}
          />
          <VoiceButton onInterim={setText} onFinal={onAsk} onError={setVoiceError} />
        </div>
        <button className="button" type="submit" disabled={busy} aria-busy={busy}>
          {busy ? 'Reading…' : 'Search'}
        </button>
      </form>
      {voiceError && (
        <p id="voice-error" className="form-error" role="alert">
          {voiceError}
        </p>
      )}
      {failed && (
        <p id="ask-error" className="form-error" role="alert">
          We could not read that just now. Try again, or use the filters.
        </p>
      )}
    </>
  );
}
