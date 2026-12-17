import React from 'react';

// Schoology's lockdown browser has a one-click accent-insertion toolbar for
// exactly this reason: a student mid-quiz who forgot to switch their
// keyboard layout still needs to type á/é/í/ó/ú/ñ/ü/¿/¡ somehow. Purely
// presentational — it has no idea which input is "active" or how to update
// it; the caller passes `onInsert(char)`, which owns the cursor-position
// math and the actual state update (see ReassessmentEngine.jsx's
// `handleInsertAccent`, which reuses the same selectionStart/selectionEnd
// splice-and-restore technique GramaticaSequencer.jsx's `applyFormat`
// already uses for its bold/italic toolbar).
//
// `onMouseDown`'s `preventDefault()` on every button is load-bearing: a
// normal button click first steals focus away from whatever text input was
// focused, which would make `selectionStart`/`selectionEnd` meaningless by
// the time `onClick` fires. Preventing the default mousedown behavior keeps
// focus (and the cursor position) on the original input; `onClick` still
// fires normally right after.
const CHARACTERS = ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', 'Á', 'É', 'Í', 'Ó', 'Ú', 'Ñ', '¿', '¡'];

export default function AccentToolbar({ onInsert }) {
  return (
    <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-3 mb-4">
      <div className="flex flex-wrap gap-1.5 mb-2">
        {CHARACTERS.map((char) => (
          <button
            key={char}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert(char)}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm transition-colors"
          >
            {char}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-slate-400 leading-snug">
        💡 ¿Se te olvidó cambiar el teclado? Usa estos botones, o cambia de
        teclado sin salir de esta pestaña: <span className="text-slate-300 font-bold">Alt + Shift</span> o{' '}
        <span className="text-slate-300 font-bold">Win + Espacio</span> (Windows) ·{' '}
        <span className="text-slate-300 font-bold">Control + Espacio</span> (Mac) — depende de cómo esté
        configurada tu computadora.
      </p>
    </div>
  );
}
