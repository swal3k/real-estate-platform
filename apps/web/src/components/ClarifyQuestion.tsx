import type { Clarification } from '@estate/shared';

/** The one question the search asks back (rent or buy) when the sentence did not say. */
export function ClarifyQuestion({
  clarify,
  transaction,
  onPick,
}: {
  clarify: Clarification;
  transaction: string;
  onPick: (params: Record<string, string>) => void;
}) {
  return (
    <div className="clarify" role="group" aria-labelledby="clarify-q">
      <p id="clarify-q">{clarify.question}</p>
      <div className="clarify__options">
        {clarify.options.map((option) => (
          <button
            key={option.label}
            type="button"
            className="button button--ghost button--small"
            aria-pressed={(option.params.transaction ?? 'RENT') === transaction}
            onClick={() => onPick(option.params)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
