import { useEffect, useMemo, useRef } from 'react';
import Fuegos from '../temas/Fuegos';
import Guirnalda from '../temas/Guirnalda';
import ThemeParticles from '../ThemeParticles';
import { fuegos } from '../temas/fuegos';
import { newYear } from '../temas/escenas';

// What the day's theme adds to La Tele. Any theme can have, in its `tele` field:
//   saludo, despedida   said before and after class
//   dichos              [{ inicio, resto, nota }], instead of the usual sayings
//   marca               'uva' or an emoji: twelve of them in place of the bar, one fewer each
//                       twelfth of the class
// and its floating pictures, if it has them, move over the photo before and after class.
// During class the screen stays calm, and in an exam nothing moves at all.
const MARKS = 12;
const FEW = 16; // floating pictures, at most: this is a wall, not a phone

function AnoNuevo({ phase, quiet, part, turn }) {
  const resting = phase !== 'clase';
  // One for each grape, and three when the class goes on to something else.
  const gone = Math.floor(part * MARKS);
  const before = useRef({ gone, turn });
  useEffect(() => {
    const { gone: g, turn: a } = before.current;
    before.current = { gone, turn };
    if (quiet || (g === gone && a === turn)) return;
    fuegos({ count: a === turn ? 1 : 3, gap: 450 });
  }, [gone, turn, quiet]);
  // The year, written in the sky.
  useEffect(() => {
    if (!resting) return undefined;
    const say = () => fuegos({ text: newYear(), at: { x: 0.57, y: 0.21, width: 0.3 }, count: 2 });
    const first = setTimeout(say, 1500);
    const again = setInterval(say, 24000);
    return () => { clearTimeout(first); clearInterval(again); };
  }, [resting, phase]);
  return (
    <>
      <div aria-hidden="true" className="tl-noche" />
      <Fuegos every={resting ? 2.2 : 0} className="absolute inset-0" />
    </>
  );
}

// Goes between the photo and the words.
export function TemaFondo({ theme, ...now }) {
  const species = useMemo(() => {
    const list = theme?.styles?.animatedLayer?.particles?.length ? theme.styles.animatedLayer.particles : theme?.effectConfig?.count ? [theme.effectConfig] : [];
    return list.map((s) => ({ ...s, count: Math.min(s.count, Math.ceil(FEW / list.length)) }));
  }, [theme]);
  if (theme?.styles?.scene === 'ano-nuevo') return <AnoNuevo {...now} />;
  return now.phase && now.phase !== 'clase' ? <ThemeParticles particles={species} className="absolute inset-0 pointer-events-none motion-reduce:hidden" /> : null;
}

// As wide as the screen and never as low as the clock. `u` is La Tele's own unit.
export const TemaLuces = ({ theme, u }) => theme?.styles?.scene === 'ano-nuevo' && <Guirnalda id="luces-tele" className="tl-luces" style={{ width: `${380 / u}%`, transform: `scale(${u / 3.8})` }} />;

const Uva = () => <svg viewBox="0 0 24 28"><path d="M12 7c0-3 1-4.500 3.500-6" fill="none" stroke="#a9743d" strokeWidth="2.200" strokeLinecap="round" /><ellipse cx="12" cy="17" rx="9" ry="10" fill="#8fae35" /><ellipse cx="11.500" cy="16" rx="7.400" ry="8.200" fill="#bcd65e" /><path d="M7 13.500c.6-2 1.800-3 3.400-3.600" fill="none" stroke="#fbffe6" strokeWidth="1.800" strokeLinecap="round" /></svg>;

// How much of the class is left, in grapes.
export function Marcas({ marca, part }) {
  const gone = Math.floor(part * MARKS);
  return (
    <div className="tl-marcas" role="progressbar" aria-label="La clase" aria-valuenow={Math.round(part * 100)}>
      {Array.from({ length: MARKS }, (_, i) => <span key={i} className={i < gone ? 'tl-ida' : ''}>{marca === 'uva' ? <Uva /> : marca}</span>)}
    </div>
  );
}
