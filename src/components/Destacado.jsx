import { Link } from 'react-router-dom';
import useDone from '../hooks/useDone';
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
        </div>
      ))}
    </div>
  );
}
