import { Link } from 'react-router-dom';
import useDone from '../hooks/useDone';
import useReto from '../hooks/useReto';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { resolveOverrideMain } from '../utils/resolveOverrideColor';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import Postcard from './postales/Postcard';

// The day's Destacado, as a postcard. Read ones are kept in /postales.
export default function Destacado({ destacado = [], fecha }) {
  const { theme } = useActiveTheme() || {};
  const { cornerDecoration, overlay } = resolveCardTheme(theme, 'destacado');
  const { done, mark } = useDone('postales');
  const { open, saved } = useReto();
  if (!destacado?.length) return null;

  return (
    <div className="space-y-8">
      {destacado.map((item) => (
        <div key={item.id} className="relative">
          <CardOverlay overlay={overlay} />
          <CardCornerDecoration decoration={cornerDecoration} />
          <Postcard
            item={item}
            fecha={fecha}
            read={Boolean(done[item.id])}
            onRead={() => mark(item.id, new Date().toISOString())}
            accent={resolveOverrideMain(theme?.styles?.cardOverrides?.destacado)}
          >
            <Link to="/postales" className="rounded-lg bg-white px-5 py-3 font-bold text-stone-900 ring-1 ring-stone-300 hover:bg-stone-100">
              Mis postales
            </Link>
          </Postcard>
          {open && !saved && (
            <Link to="/postales/reto" className="mt-3 flex min-h-11 items-center justify-between gap-3 rounded-lg bg-[#fdfbf5] px-5 py-3 text-left font-bold text-stone-900 shadow-lg hover:bg-white">
              <span>El reto del cartero de {open.name} ya está abierto</span>
              <span className="shrink-0 underline underline-offset-4">Jugar</span>
            </Link>
          )}
        </div>
      ))}
    </div>
  );
}
