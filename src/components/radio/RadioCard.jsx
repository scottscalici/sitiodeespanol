import { Link } from 'react-router-dom';
import useClassClips from '../../hooks/useClassClips';
import useDone from '../../hooks/useDone';
import { useActiveTheme } from '../../context/ThemeContext';
import { canListen } from '../../utils/clips';
import { stationOf, tuning } from '../../utils/radio';
import { resolveCardTheme } from '../../utils/resolveCardTheme';
import { resolveOverrideMain } from '../../utils/resolveOverrideColor';
import { CardCornerDecoration, CardOverlay } from '../CardDecorations';
import Radio from './Radio';

const LINK = 'inline-flex min-h-11 items-center rounded-lg bg-white px-4 py-2 font-bold text-stone-900 hover:bg-amber-100';

// The day's listening clips. Without any, the card doesn't show.
export default function RadioCard({ dia }) {
  const { mine } = useClassClips();
  const { done } = useDone('radio');
  const { theme } = useActiveTheme() || {};
  const { overlay, cornerDecoration, headingColor, textColor } = resolveCardTheme(theme, 'audio');
  const today = mine.filter((c) => Number(c.dia) === Number(dia));
  if (!today.length) return null;

  const first = today[0];
  return (
    <section className="relative overflow-hidden rounded-2xl p-5 text-left text-white shadow-xl" style={{ background: resolveOverrideMain(theme?.styles?.cardOverrides?.audio) || '#24464b' }}>
      <CardOverlay overlay={overlay} />
      <CardCornerDecoration decoration={cornerDecoration} />
      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-3">
        <Radio clip={first} share={tuning(first, done[first.id]).share} className="mx-auto w-52 shrink-0" />
        <div className="min-w-0 flex-1 basis-56">
          {today.map((clip) => {
            const { total, answered, share } = tuning(clip, done[clip.id]);
            const online = canListen(clip) || total > 0;
            return (
              <div key={clip.id} className="mb-4 last:mb-0">
                <p className="font-bold" style={{ color: textColor }}>{stationOf(clip).name}</p>
                <h3 className="text-2xl! font-black! leading-tight! tracking-tight! text-white! mt-0! mb-1! break-words" style={{ color: headingColor }}>{clip.title}</h3>
                {online ? (
                  <>
                    {answered > 0 && share < 1 && <p className="mb-1!" style={{ color: textColor }}>{answered} de {total} preguntas contestadas</p>}
                    <Link to={`/radio/${clip.id}`} className={LINK}>{share >= 1 ? 'Volver a escuchar' : answered ? 'Seguir' : 'Escuchar'}</Link>
                  </>
                ) : (
                  <p style={{ color: textColor }}>Lo escuchamos en clase.</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
