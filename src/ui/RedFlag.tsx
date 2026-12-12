import { RED_FLAG_MESSAGE, type RedFlagMatch } from '../core/redflags';
import { FocusHeading } from './common';

export function RedFlagScreen({ matches, onClose }: { matches: RedFlagMatch[]; onClose: () => void }) {
  return (
    <div class="alarm" role="alertdialog" aria-modal="true" aria-labelledby="rf-title">
      <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#9B1C1C" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <path d="M12 3l10 18H2z" />
        <path d="M12 10v5M12 18v.5" />
      </svg>
      <div id="rf-title">
        <FocusHeading>{RED_FLAG_MESSAGE.title}</FocusHeading>
      </div>
      <p style={{ fontSize: '1.15rem' }}>{RED_FLAG_MESSAGE.body}</p>
      <div class="card danger">
        <p>
          <strong>{RED_FLAG_MESSAGE.urgent}</strong>
        </p>
      </div>
      <p>{RED_FLAG_MESSAGE.followUp}</p>
      {matches.length > 0 ? (
        <p class="small muted">
          Noticed: {matches.map((m) => `“${m.phrase}”`).join(', ')}
        </p>
      ) : null}
      <button class="btn block" onClick={onClose}>
        I've read this
      </button>
    </div>
  );
}
