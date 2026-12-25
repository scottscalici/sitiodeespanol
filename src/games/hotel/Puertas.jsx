const CSS = `
.hp-door { transform-origin: 0 50%; transition: transform .55s cubic-bezier(.4,.1,.3,1); }
.hp-open .hp-door { transform: perspective(900px) rotateY(-78deg); }
@media (prefers-reduced-motion: reduce) { .hp-door { transition: none; } }
@media (hover: hover) { .hp-frame:enabled:hover .hp-door { transform: perspective(900px) rotateY(-7deg); } }
`;
// What's in the room: something different behind each right door.
const COSAS = [
  <g key="gato"><path d="M66 176q-8-60 34-60t34 60Z" fill="#2b2b33" /><path d="M76 122l-4-30 22 16h12l22-16-4 30Z" fill="#2b2b33" /><circle cx="90" cy="118" r="4" fill="#ffd95a" /><circle cx="110" cy="118" r="4" fill="#ffd95a" /><path d="M134 170q26-6 18-36" fill="none" stroke="#2b2b33" strokeWidth="8" strokeLinecap="round" /></g>,
  <g key="guitarra"><path d="M94 40h12v80H94Z" fill="#4b2a14" /><path d="M90 28h20v16H90Z" fill="#2b1608" /><path d="M100 104c26 0 24 20 20 28 16 18 4 48-20 48s-36-30-20-48c-4-8-6-28 20-28Z" fill="#d98032" /><circle cx="100" cy="136" r="10" fill="#4b2a14" /></g>,
  <g key="cactus"><path d="M74 146H126L118 180H82Z" fill="#c8553d" /><rect x="88" y="64" width="24" height="84" rx="12" fill="#3f8a4c" /><path d="M88 118H70V92h10v16h8ZM112 106h18V80h-10v16h-8Z" fill="#3f8a4c" /><circle cx="100" cy="62" r="8" fill="#e4577a" /></g>,
  <g key="pastel"><path d="M58 142H142V178H58Z" fill="#f7d6c4" /><path d="M58 142q14 18 28 0q14 18 28 0q14 18 28 0V134H58Z" fill="#c1121f" /><path d="M97 104h6v30h-6Z" fill="#577590" /><path d="M100 88q8 10 0 16q-8-6 0-16Z" fill="#ffb703" /></g>,
];

const Puerta = ({ form, number, state, room, onOpen }) => (
  <button type="button" disabled={Boolean(state)} onClick={onOpen} className={`hp-frame relative block w-40 rounded-t-lg p-0 text-stone-900 sm:w-56 ${state === 'good' || state === 'bad' ? 'hp-open' : ''}`}>
    <span className="block overflow-hidden rounded-t-md bg-[#26324f] p-2 pb-0 sm:p-3 sm:pb-0">
      <span className="relative block aspect-[200/300] w-full">
        <svg viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full">
          {state === 'bad' ? (
            <g><rect width="200" height="300" fill="#9d4a36" />{Array.from({ length: 12 }, (_, r) => <path key={r} d={`M0 ${r * 25}H200M${r % 2 ? 25 : 50} ${r * 25}v25M${r % 2 ? 75 : 100} ${r * 25}v25M${r % 2 ? 125 : 150} ${r * 25}v25M${r % 2 ? 175 : 200} ${r * 25}v25`} stroke="#d9b89c" strokeWidth="4" />)}</g>
          ) : (
            <g><rect width="200" height="300" fill="#ffd95a" /><path d="M0 240H200V300H0Z" fill="#d98032" /><g transform="translate(0 78)">{COSAS[room % COSAS.length]}</g></g>
          )}
        </svg>
        <span className="hp-door absolute inset-0 block">
          <svg viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full"><rect width="200" height="300" fill="#1f6f63" /><path d="M22 20H178V96H22ZM22 176H92V282H22ZM108 176H178V282H108Z" fill="#19594f" stroke="#2f8c7d" strokeWidth="3" /><circle cx="180" cy="162" r="8" fill="#e9c46a" /></svg>
          <span className="absolute inset-x-0 top-[13%] text-center text-base font-black text-[#e9c46a] sm:text-xl">{number}</span>
          <span className="absolute inset-x-2 top-[35%] block rounded bg-[#fff4d6] py-2 text-center text-xl font-black text-stone-900 ring-2 ring-[#e9c46a] sm:text-3xl">{form}</span>
        </span>
      </span>
    </span>
  </button>
);

// Two doors side by side. `opened` is 0, 1 or null; `right` is the good one.
export default function Puertas({ forms, number, opened, right, room, onOpen }) {
  const stateOf = (i) => (opened === null ? null : opened === i ? (i === right ? 'good' : 'bad') : 'shut');
  return (
    <div className="flex items-end justify-center gap-5 sm:gap-14">
      <style>{CSS}</style>
      {forms.map((form, i) => <Puerta key={form} form={form} number={`${number}-${i ? 'B' : 'A'}`} state={stateOf(i)} room={room} onOpen={() => onOpen(i)} />)}
    </div>
  );
}
