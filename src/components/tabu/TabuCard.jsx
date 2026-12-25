// One word to describe. `help` is 'always', 'button' or 'never'; `covered` keeps it face
// down until the person who describes has it in their hands.
export default function TabuCard({ card, help, showHelp, onHelp, covered, onUncover }) {
  const helping = help === 'always' || showHelp;
  // "Desafortunadamente" doesn't fit a phone at the usual size.
  const long = card.palabra.split(/[\s/]+/).some((word) => word.length > 14);
  if (covered) {
    return (
      <button type="button" onClick={onUncover} className="tabu-carta flex min-h-[26rem] w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl bg-[#8f1d2c] p-6 text-center text-white shadow-lg ring-4 ring-inset ring-[#c99b3f] hover:bg-[#7d1625]">
        <svg viewBox="0 0 80 60" aria-hidden="true" className="w-28">
          <path d="M8 6h44a6 6 0 016 6v20a6 6 0 01-6 6H30L18 50V38H8a6 6 0 01-6-6V12a6 6 0 016-6z" fill="#fffdf7" />
          <path d="M64 18h6a6 6 0 016 6v16a6 6 0 01-6 6h-3v9l-10-9H42a6 6 0 01-5-3h16a11 11 0 0011-11z" fill="#c99b3f" />
        </svg>
        <span className="text-2xl font-black">La próxima palabra</span>
        <span className="text-lg">Toca la tarjeta cuando solo la vea quien describe.</span>
      </button>
    );
  }
  return (
    <article className="tabu-carta flex min-h-[26rem] flex-col overflow-hidden rounded-2xl bg-white text-stone-900 shadow-lg ring-1 ring-[#d3bf86]">
      <header className="bg-[#8f1d2c] px-5 py-5 text-center text-white">
        <h2 className={`${long ? 'text-2xl!' : 'text-3xl!'} sm:text-4xl! font-black! leading-tight! tracking-tight! text-white! m-0! [overflow-wrap:anywhere]`}>{card.palabra}</h2>
        {helping && <p className="m-0! mt-1! text-xl">{card.traduccion}</p>}
      </header>
      {helping ? (
        <div className="flex flex-1 flex-col gap-4 p-4 sm:gap-5 sm:p-6">
          <div>
            <p className="m-0! text-stone-600">Empieza así:</p>
            <p className="m-0! text-2xl font-bold leading-snug">{card.inicio}</p>
          </div>
          <div>
            <p className="m-0! mb-2! text-stone-600">Te ayudan:</p>
            <ul className="m-0! grid list-none! grid-cols-2 gap-2 p-0!">
              {(card.ayudas || []).map((a) => (
                <li key={a.es} className="rounded-xl bg-[#f3ead2] px-3 py-2.5 leading-snug sm:px-4">
                  <span className="block text-lg font-bold [overflow-wrap:anywhere] sm:text-xl">{a.es}</span>
                  <span className="block text-stone-700">{a.en}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="m-0! mt-auto! border-t-2 border-dashed border-[#d3bf86] pt-4 text-lg">
            <b className="text-[#8f1d2c]">No digas:</b> {[card.palabra, ...(card.no || [])].join(', ')}
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="m-0! text-xl">Descríbela en español sin decirla.</p>
          {help === 'button' && (
            <button type="button" onClick={onHelp} className="min-h-11 cursor-pointer rounded-lg bg-[#f3ead2] px-5 py-3 font-bold hover:bg-[#e9dbb6]">Ver ayuda</button>
          )}
        </div>
      )}
    </article>
  );
}
