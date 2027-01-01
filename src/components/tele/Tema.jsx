import { useEffect, useMemo, useRef } from 'react';
import Fuegos from '../temas/Fuegos';
import Guirnalda from '../temas/Guirnalda';
import ThemeParticles from '../ThemeParticles';
import { fuegos } from '../temas/fuegos';
import { newYear, sceneOf } from '../temas/escenas';
import { COPOS } from '../temas/copos';

// What the day's theme adds to La Tele. Any theme can have, in its `tele` field:
//   saludo, despedida   said before and after class
//   dichos              [{ inicio, resto, nota }], instead of the usual sayings
//   marca               'uva' or an emoji (or a few, taking turns): twelve of them in place of the bar, one fewer each
//                       twelfth of the class
// and its floating pictures, if it has them, move over the photo before and after class.
// During class the screen stays calm, and in an exam nothing moves at all.
const MARKS = 12;
const FEW = 16; // floating pictures, at most: this is a wall, not a phone

function ConFuegos({ phase, quiet, part, turn, text, every }) {
  const resting = phase !== 'clase';
  // One for each mark that goes out, and three when the class goes on to something else.
  const gone = Math.floor(part * MARKS);
  const before = useRef({ gone, turn });
  useEffect(() => {
    const { gone: g, turn: a } = before.current;
    before.current = { gone, turn };
    if (quiet || (g === gone && a === turn)) return;
    fuegos({ count: a === turn ? 1 : 3, gap: 450 });
  }, [gone, turn, quiet]);
  // Something written in the sky, like the year.
  useEffect(() => {
    if (!resting || !text) return undefined;
    const say = () => fuegos({ text, at: { x: 0.57, y: 0.21, width: 0.3 }, count: 2 });
    const first = setTimeout(say, 1500);
    const again = setInterval(say, 24000);
    return () => { clearTimeout(first); clearInterval(again); };
  }, [resting, phase, text]);
  return (
    <>
      <div aria-hidden="true" className="tl-noche" />
      <Fuegos every={resting ? every : 0} className="absolute inset-0" />
    </>
  );
}

// Goes between the photo and the words.
export function TemaFondo({ theme, ...now }) {
  const species = useMemo(() => {
    const list = COPOS[theme?.styles?.scene] || (theme?.styles?.animatedLayer?.particles?.length ? theme.styles.animatedLayer.particles : theme?.effectConfig?.count ? [theme.effectConfig] : []);
    return list.map((s) => ({ ...s, count: Math.min(s.count, Math.ceil(FEW / list.length)) }));
  }, [theme]);
  if (theme?.styles?.scene === 'ano-nuevo') return <ConFuegos {...now} text={newYear()} every={2.2} />;
  if (theme?.styles?.scene === 'fallas') return <ConFuegos {...now} every={3.5} />;
  return now.phase && now.phase !== 'clase' ? <ThemeParticles particles={species} className="absolute inset-0 pointer-events-none motion-reduce:hidden" /> : null;
}

// As wide as the screen and never as low as the clock. `u` is La Tele's own unit.
export function TemaLuces({ theme, u }) {
  const adorno = sceneOf(theme)?.adorno;
  return adorno ? <Guirnalda {...adorno} id="luces-tele" className="tl-luces" style={{ width: `${380 / u}%`, transform: `scale(${u / 3.8})` }} /> : null;
}

const Uva = () => <svg viewBox="0 0 24 28"><path d="M12 7c0-3 1-4.500 3.500-6" fill="none" stroke="#a9743d" strokeWidth="2.200" strokeLinecap="round" /><ellipse cx="12" cy="17" rx="9" ry="10" fill="#8fae35" /><ellipse cx="11.500" cy="16" rx="7.400" ry="8.200" fill="#bcd65e" /><path d="M7 13.500c.6-2 1.800-3 3.400-3.600" fill="none" stroke="#fbffe6" strokeWidth="1.800" strokeLinecap="round" /></svg>;

// How much of the class is left, in grapes.
export function Marcas({ marca, part }) {
  const gone = Math.floor(part * MARKS);
  return (
    <div className="tl-marcas" role="progressbar" aria-label="La clase" aria-valuenow={Math.round(part * 100)}>
      {Array.from({ length: MARKS }, (_, i) => <span key={i} className={i < gone ? 'tl-ida' : ''}>{marca === 'uva' ? <Uva /> : Array.isArray(marca) ? marca[i % marca.length] : marca}</span>)}
    </div>
  );
}
