import { useState } from 'react';
import { THEMES, appliqueTheme, themeStocke } from '../lib/theme';
import type { Theme } from '../lib/theme';

/** Le sélecteur d'apparence : deux palettes, appliquées immédiatement. */
export default function ChoixTheme() {
  const [actif, setActif] = useState<Theme>(themeStocke);

  function choisis(theme: Theme) {
    appliqueTheme(theme);
    setActif(theme);
  }

  return (
    <div className="theme-choix">
      {THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`theme-carte ${actif === t.id ? 'actif' : ''}`}
          onClick={() => choisis(t.id)}
          aria-pressed={actif === t.id}
        >
          <span className="theme-pastilles" aria-hidden="true">
            {t.apercu.map((c) => (
              <span key={c} className="theme-pastille" style={{ background: c }} />
            ))}
          </span>
          {t.nom}
        </button>
      ))}
    </div>
  );
}
