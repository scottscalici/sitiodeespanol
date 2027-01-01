import { Boton, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { confetiDesde } from './confeti';

// A strip of things to tap, each with its drawing and something to tell. `cosas` is
// [{ n, inicio, texto, Arte }] and `caja` the viewBox they are drawn in. With a `Tapa`, each
// one is hidden behind it until it's tapped; `nombre` is what it's called until then.
export default function Tarjetas({ titulo, intro, cosas, caja = '-50 -50 100 100', Tapa, nombre = 'Abrir', celebra, otra = 'Otra vez', otraColor = ['#ffe08a', '#1b1330'], rejilla = 'grid-cols-3 sm:grid-cols-6', alto = 'h-20 sm:h-28', caso = 'bg-white/10', rotulos = true, pie = '', fondo, arte, className }) {
  const { seen, now, open, clear } = useAbrir();
  const c = cosas[now];
  return (
    <Tira titulo={titulo} dice={c ? { key: now, inicio: c.inicio, texto: c.texto } : { key: 'x', texto: intro }} fondo={fondo} arte={arte} className={className}>
      <div className={`mt-2 grid gap-2 w-full ${rejilla} ${pie}`}>
        {cosas.map(({ n, Arte }, i) => {
          const known = !Tapa || seen.includes(i);
          return (
            <button key={n} type="button" aria-label={known ? n : `${nombre} ${i + 1}`} aria-pressed={seen.includes(i)} onClick={(e) => { if (!seen.includes(i)) confetiDesde(e.currentTarget, { count: 14, ...celebra }); open(i); }} className={`tm-cosa min-h-11 rounded-xl ${caso} ${now === i ? 'tm-salta' : ''}`}>
              <svg viewBox={caja} aria-hidden="true" className={`w-full ${alto}`}>{known ? <g className={Tapa ? 'tm-dice' : ''}><Arte /></g> : <Tapa i={i} />}</svg>
              {rotulos && <span aria-hidden="true" className="block px-0.5 pb-1 text-sm sm:text-base leading-tight font-extrabold" style={{ opacity: seen.includes(i) ? 1 : 0 }}>{n}</span>}
            </button>
          );
        })}
      </div>
      {seen.length === cosas.length && <Boton onClick={clear} className="mt-3 self-start" style={{ background: otraColor[0], color: otraColor[1] }}>{otra}</Boton>}
    </Tira>
  );
}
