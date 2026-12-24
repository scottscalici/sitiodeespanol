// A question to talk about. Tapping it says "now this one", which brings more coffee.
export default function Topic({ text, active, onTalk, className = '' }) {
  return (
    <button type="button" aria-pressed={active} onClick={onTalk} className={`block w-full rounded-xl px-4 py-3 text-left leading-relaxed break-words transition-colors ${active ? 'bg-[#1d4a3a] text-white' : 'text-slate-900 hover:bg-[#f3ead2]'} ${className}`}>
      {text}
    </button>
  );
}
