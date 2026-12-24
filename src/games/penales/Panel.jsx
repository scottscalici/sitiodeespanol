import { useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { HOW } from '../sports/questions';
import { KICKS, LEVELS, YELLOW, goals, greenOf } from './rules';

const Row = ({ name, kicks, size, now }) => (
  <tr className="border-t-2 border-[#2b1608]/20 first:border-t-0">
    <th className="py-1 pr-2 text-left text-sm font-black">{name}</th>
    <td className="py-1">
      <span className="flex gap-1">
        {Array.from({ length: size }, (_, i) => (
          <span key={i} role="img" aria-label={kicks[i] === undefined ? 'falta' : kicks[i] ? 'gol' : 'no fue gol'} className={`flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#2b1608] text-xs font-black leading-none text-white ${kicks[i] === undefined ? (now && i === kicks.length ? 'bg-amber-300' : 'bg-white') : kicks[i] ? 'bg-green-700' : 'bg-red-600'}`}>
            {kicks[i] === undefined ? '' : kicks[i] ? '✓' : '✕'}
          </span>
        ))}
      </span>
    </td>
    <td className="w-8 text-right text-xl font-black leading-none tabular-nums">{goals(kicks)}</td>
  </tr>
);

export const Scoreboard = ({ match, turn }) => {
  // A long tie keeps the last five in view.
  const size = Math.max(KICKS, match.us.length, match.them.length + (turn === 'them' ? 1 : 0));
  const from = Math.max(0, size - 7);
  return (
    <table className="w-full border-collapse">
      <tbody>
        <Row name="Los Coquíes" kicks={match.us.slice(from)} size={size - from} now={turn === 'us'} />
        <Row name={match.rival.team} kicks={match.them.slice(from)} size={size - from} now={turn === 'them'} />
      </tbody>
    </table>
  );
};

export const LevelMenu = ({ kind, onPick }) => (
  <div>
    <h2 className="mb-2! mt-0! text-lg! font-black! text-[#2b1608]!">Te toca patear. ¿Qué pregunta quieres?</h2>
    <div className="grid gap-2">
      {LEVELS.map(({ id, name, level }) => (
        <button key={id} type="button" data-key={id} onClick={() => onPick(LEVELS[id - 1])} className="sport-choice flex items-center gap-3 px-3 py-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block font-black leading-tight">{name}</span>
            <span className="block text-xs leading-tight">{HOW[kind][level - 1]}</span>
          </span>
          {/* How much green it gives. */}
          <span className="flex h-4 w-24 shrink-0 justify-center overflow-hidden rounded-full border-2 border-[#2b1608] bg-red-600" aria-hidden="true"><span className="bg-green-600" style={{ width: `${id * 27}%` }} /></span>
        </button>
      ))}
    </div>
    <p className="m-0 mt-2 text-xs">Lo más difícil te da una zona verde más grande.</p>
  </div>
);

const percent = (at) => `${Math.min(100, Math.max(0, (at + 1) * 50))}%`;

// The marker goes back and forth at a steady pace. `ref.current.stop()` leaves it where
// it is and says where: -1 to 1, with the green around 0.
export const TimingBar = ({ ref, ms, aim, right, wide }) => {
  const marker = useRef(null);
  const moving = useRef(null);
  useLayoutEffect(() => {
    moving.current = marker.current.animate([{ left: '0%' }, { left: '100%' }], { duration: ms, iterations: Infinity, direction: 'alternate', easing: 'linear' });
    return () => moving.current.cancel();
  }, [ms]);
  useImperativeHandle(ref, () => ({
    stop() {
      moving.current.pause();
      return moving.current.effect.getComputedTiming().progress * 2 - 1;
    },
  }), []);
  const green = greenOf(aim, right, wide);
  const yellow = green + YELLOW;
  return (
    <div className="flex h-full flex-col justify-center">
      <div className="relative mx-2 h-7 rounded-lg border-[3px] border-[#fdf3dc] bg-red-600">
        <span className="absolute inset-y-0 bg-amber-400" style={{ left: percent(-yellow), right: percent(-yellow) }} />
        <span data-green className="absolute inset-y-0 bg-green-600" style={{ left: percent(-green), right: percent(-green) }} />
        <span ref={marker} data-marker className="absolute -inset-y-2 -ml-[4px] w-[8px] rounded bg-white shadow-[0_0_0_3px_#2b1608]" />
      </div>
      <p className="m-0 mt-2 flex justify-between px-2 text-xs font-bold leading-none"><span>Muy flojo</span><span>Perfecto</span><span>Muy fuerte</span></p>
    </div>
  );
};

const ARROWS = [['↖', '↑', '↗'], ['←', '•', '→'], ['↙', '↓', '↘']];
const NAMES = [['arriba a la izquierda', 'arriba al centro', 'arriba a la derecha'], ['a la izquierda', 'al centro', 'a la derecha'], ['abajo a la izquierda', 'abajo al centro', 'abajo a la derecha']];

// The nine places and the button, for fingers. A keyboard uses the arrows instead.
export const Controls = ({ aim, onAim, label, onPress }) => (
  <div className="flex items-stretch gap-3">
    <div className="grid shrink-0 grid-cols-3 gap-1.5" role="group" aria-label="Adónde">
      {ARROWS.map((row, r) => row.map((arrow, c) => {
        const zone = [c - 1, 1 - r];
        const on = aim[0] === zone[0] && aim[1] === zone[1];
        return (
          // Not focused by a tap, or the space bar would press it again.
          <button key={arrow} type="button" tabIndex={-1} aria-label={NAMES[r][c]} aria-pressed={on} onPointerDown={(e) => { e.preventDefault(); onAim(zone); }} className="sport-choice h-12 w-12 touch-manipulation text-xl font-black leading-none">{arrow}</button>
        );
      }))}
    </div>
    <button type="button" tabIndex={-1} onPointerDown={(e) => { e.preventDefault(); onPress(); }} className="sport-go min-w-0 flex-1 touch-manipulation px-2! text-2xl! sm:text-3xl!">{label}</button>
  </div>
);
