// Optional: the student says "we talked about this one". Nothing checks it.
export default function PracticedButton({ practiced, onToggle, brought, dark = false }) {
  const idle = dark ? 'text-white ring-white/50 hover:bg-white/10' : 'text-stone-800 ring-stone-400 hover:bg-stone-100';
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" aria-pressed={practiced} onClick={onToggle} className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-base font-bold ring-2 ${practiced ? 'bg-[#1d4a3a] text-white ring-[#1d4a3a]' : idle}`}>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.500">
          <rect x="2" y="2" width="16" height="16" rx="3" />
          {practiced && <path d="M5.500 10.500l3 3 6-7" />}
        </svg>
        {practiced ? 'Practicada' : 'La practicamos'}
      </button>
      {/* Below the xl size the table is at the end of the page, out of sight. */}
      {brought && <span aria-hidden="true" className={`font-bold xl:hidden ${dark ? 'text-white' : 'text-[#1d4a3a]'}`}>En la mesa: {brought}</span>}
    </span>
  );
}
