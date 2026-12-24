import { HOW } from '../sports/questions';
import { Answers, Prompt, Speed } from '../sports/Quiz';
import { between } from '../sports/speed';
import { BALLS, HITS, INNINGS, OUTS, PITCHES, score } from './rules';

const Lights = ({ label, on, of, color }) => (
  <span className="flex items-center gap-1.5" aria-label={`${label}: ${on} de ${of}`}>
    <span className="text-xs font-bold">{label}</span>
    {Array.from({ length: of }, (_, i) => (
      <span key={i} aria-hidden="true" className={`h-3 w-3 rounded-full border-2 border-[#2b1608] ${i < on ? color : 'bg-white'}`} />
    ))}
  </span>
);

export const LineScore = ({ game, avatar }) => {
  const total = score(game);
  const innings = Array.from({ length: Math.max(INNINGS, game.inning) }, (_, i) => i);
  const rows = [['Coquíes', game.us, total.us], ['Ballenas', game.them, total.them]];
  return (
    <div>
      <table className="w-full border-collapse text-center text-sm font-bold tabular-nums">
        <thead>
          <tr className="text-xs">
            <th className="text-left font-bold">Entrada</th>
            {innings.map((i) => <th key={i} className={`w-8 font-bold ${i + 1 === game.inning && game.phase !== 'over' ? 'bg-amber-300' : ''}`}>{i + 1}</th>)}
            <th className="w-14 font-bold">Carreras</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, runs, all]) => (
            <tr key={name} className="border-t-2 border-[#2b1608]/20">
              <th className="py-0.5 text-left font-black">{name}</th>
              {innings.map((i) => <td key={i}>{runs[i] ?? '·'}</td>)}
              <td className="text-lg font-black leading-tight">{all}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(game.phase === 'bat' || game.phase === 'field') && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {game.phase === 'bat' && avatar}
          <Lights label="Strikes" on={game.strikes} of={3} color="bg-amber-400" />
          <Lights label="Outs" on={game.outs} of={OUTS} color="bg-red-600" />
          <span className="text-xs font-bold">Cuenta {BALLS}–{game.strikes}</span>
        </div>
      )}
    </div>
  );
};

// A little diamond with the bases that hit reaches filled in.
const Diamond = ({ bases }) => (
  <svg viewBox="0 0 40 40" aria-hidden="true" className="h-9 w-9 shrink-0">
    {[[20, 31], [31, 20], [20, 9], [9, 20]].map(([x, y], i) => (
      <rect key={i} x={x - 5} y={y - 5} width="10" height="10" transform={`rotate(45 ${x} ${y})`} fill={bases === 4 || (i > 0 && i <= bases) ? '#f0553f' : '#fff'} stroke="#2b1608" strokeWidth="2" />
    ))}
  </svg>
);

export const PitchMenu = ({ kind, onPick }) => (
  <div>
    <h2 className="mb-2! mt-0! text-lg! font-black! text-[#2b1608]!">¿Qué quieres batear?</h2>
    <div className="grid grid-cols-2 gap-2">
      {HITS.map(({ bases, name }) => (
        <button key={name} type="button" data-key={bases} onClick={() => onPick(bases)} className="sport-choice flex items-center gap-2 p-2 text-left">
          <Diamond bases={bases} />
          <span className="min-w-0">
            <span className="block font-black leading-tight">{name}</span>
            <span className="block text-xs leading-tight">{HOW[kind][bases - 1]}</span>
          </span>
        </button>
      ))}
    </div>
  </div>
);

// Which question to pitch to the other team.
export const RivalMenu = ({ kind, strikes, onPick }) => (
  <div>
    <h2 className="mb-2! mt-0! text-lg! font-black! text-[#2b1608]!">¿Qué le lanzas a la Ballena?</h2>
    <div className="grid gap-2">
      {PITCHES.map(({ id, name, hard, level, out, strike }) => (
        <button key={id} type="button" data-key={id} onClick={() => onPick(id)} className="sport-choice flex items-center gap-3 px-3 py-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block font-black leading-tight">{name} <span className="text-xs font-bold">· {hard}</span></span>
            <span className="block text-xs leading-tight">{HOW[kind][level - 1]}</span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block text-lg font-black leading-none">{strike && strikes === 2 ? 100 : Math.round(out * 100)}%</span>
            <span className="block text-xs">{strike && strikes < 2 ? 'out, o strike' : 'out'}</span>
          </span>
        </button>
      ))}
    </div>
    <p className="m-0 mt-2 text-xs">El porcentaje es la probabilidad de un out si aciertas.</p>
  </div>
);

// The time left to answer; when it runs out, so does the play.
const Countdown = ({ ms, onEnd }) => (
  <div className="mb-2">
    <p className="m-0 mb-1 hidden text-xs font-bold sm:block">Tiempo para responder</p>
    <div aria-hidden="true" className="h-3 overflow-hidden rounded-full border-2 border-[#2b1608] bg-white">
      <div className="beisbol-left h-full origin-left bg-[#f0553f]" style={{ animationDuration: `${ms}ms` }} onAnimationEnd={onEnd} />
    </div>
  </div>
);

// The choices in the field are the bases, in order.
const THROWS = [['→', 'Primera'], ['↑', 'Segunda'], ['←', 'Tercera'], ['↓', 'Plato']];

// With `pitch`, the student's team is in the field.
export const Question = ({ question, onAnswer, rival, pitch }) =>
  !pitch ? (
    <div>
      <Speed key={question.id} question={question} label="Velocidad del lanzamiento" text={(slow) => `${between(rival.kmh, slow)} km/h`} />
      <Prompt question={question} />
      <Answers question={question} onAnswer={onAnswer} />
    </div>
  ) : (
    <div>
      <Countdown key={question.id} ms={pitch.ms} onEnd={() => onAnswer(null)} />
      <Prompt question={question} tight />
      {question.options ? (
        <>
          <p className="mb-2 mt-0 hidden text-xs sm:block">Tira a la base de la respuesta correcta.</p>
          <div className="grid grid-cols-1 gap-1.5 sm:gap-2">
            {question.options.map((option, i) => (
              <button key={option} type="button" data-key={i + 1} onClick={() => onAnswer(option)} className="sport-choice flex items-center gap-2 px-2 py-1 text-left font-bold sm:px-3 sm:py-2">
                <span className="flex w-[98px] shrink-0 items-center gap-1.5 rounded-lg bg-[#10324a] px-2 py-1 text-xs font-bold text-white"><span aria-hidden="true" className="text-base leading-none">{THROWS[i][0]}</span>{THROWS[i][1]}</span>
                <span className="min-w-0 break-words leading-tight">{option}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <Answers question={question} onAnswer={onAnswer} />
      )}
    </div>
  );
