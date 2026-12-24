import { Link } from 'react-router-dom';
import useDone from '../../hooks/useDone';
import { useActiveTheme } from '../../context/ThemeContext';
import { promptsOf } from '../../utils/cafe';
import { isImageUrl } from '../../utils/isImageUrl';
import { resolveOverrideMain } from '../../utils/resolveOverrideColor';
import { CardCornerDecoration, CardOverlay } from '../CardDecorations';
import { CafeTableArt } from './CafeTable';

const linkTo = (conv) => conv.raw?.externalLink || `/actividad/conversacion/${conv.id}`;
const LINK = 'inline-flex min-h-11 items-center rounded-lg bg-white px-4 py-2 font-bold text-stone-900 hover:bg-amber-100';

// The day's conversations at the café. The table fills with what the student has
// practiced; with nothing today the chairs are up.
export default function CafeCard({ conversations, dia, cardTheme, image }) {
  const { theme } = useActiveTheme() || {};
  const { done } = useDone('cafe');
  const open = conversations.length > 0;
  const status = conversations.map((conv) => {
    const keys = promptsOf(conv.raw).map((p) => p.key);
    const mine = done[conv.id];
    return { total: keys.length, count: (mine?.temas || []).filter((k) => keys.includes(k)).length, bill: Boolean(mine?.cuenta) };
  });
  const served = Math.max(0, ...status.map((s) => s.count));
  const background = resolveOverrideMain(theme?.styles?.cardOverrides?.conversacion) || '#1d4a3a';

  return (
    <section className="relative overflow-hidden rounded-2xl text-left text-white shadow-xl" style={{ ...cardTheme.style, background }}>
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
      <div className="relative flex flex-wrap items-center gap-x-6 p-5">
        {isImageUrl(image) ? (
          <img src={image} alt="" className="mx-auto h-36 w-44 rounded-xl object-cover" />
        ) : (
          <CafeTableArt count={served} closed={!open} className="mx-auto w-44 shrink-0" />
        )}
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-bold" style={{ color: cardTheme.textColor }}>{open ? `Conversación: Día ${dia}` : 'Conversación'}</p>
          {open ? (
            conversations.map((conv, i) => {
              const { total, count, bill } = status[i];
              return (
                <div key={conv.id} className="mt-1 mb-4 last:mb-0">
                  <h3 className="text-2xl! font-black! leading-tight! tracking-tight! text-white! mt-0! mb-1! break-words" style={{ color: cardTheme.headingColor }}>{conv.title}</h3>
                  {total > 0 && count > 0 && <p className="mb-1!" style={{ color: cardTheme.textColor }}>{bill ? 'La cuenta está en la mesa.' : `${count} de ${total} temas practicados`}</p>}
                  <Link to={linkTo(conv)} className={LINK}>{total === 0 ? 'Abrir' : bill ? 'Ver la cuenta' : count ? 'Volver a la mesa' : 'Sentarse a conversar'}</Link>
                </div>
              );
            })
          ) : (
            <>
              <h3 className="text-2xl! font-black! leading-tight! tracking-tight! text-white! mt-1! mb-1!" style={{ color: cardTheme.headingColor }}>Hoy no hay conversación</h3>
              <p className="mb-3!" style={{ color: cardTheme.textColor }}>El café está cerrado, pero guarda las anteriores.</p>
            </>
          )}
          {!open && <Link to="/conversaciones" className={LINK}>Ver las conversaciones anteriores</Link>}
        </div>
      </div>
    </section>
  );
}
