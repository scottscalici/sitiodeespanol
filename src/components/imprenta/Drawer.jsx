import { Link } from 'react-router-dom';

// A drawer of the type cabinet: one topic, with its color on the label.
export default function Drawer({ to, name, number, detail, color }) {
  return (
    <Link
      to={to}
      className="group flex h-full min-h-32 flex-col items-center justify-center gap-2 rounded-md border-2 border-[#432817] p-3 transition-transform hover:-translate-y-1"
      style={{ background: 'repeating-linear-gradient(2deg, #0000 0 9px, #3a211015 9px 11px), linear-gradient(#a16d42, #7a4c2a)', boxShadow: 'inset 0 3px 0 #c08a59, inset 0 -5px 0 #54331c, 0 5px 9px rgb(0 0 0 / .45)' }}
    >
      <span className="block w-full overflow-hidden rounded-sm bg-[#f8efd9] text-center text-stone-900 ring-3 ring-[#c39a4a]">
        <span aria-hidden="true" className="block h-2" style={{ backgroundColor: color }} />
        <span className="block px-2 pt-1.5 pb-2">
          <span className="block font-serif text-lg leading-tight font-black break-words sm:text-xl">{number && `${number}. `}{name}</span>
          {detail && <span className="mt-0.5 block text-sm leading-tight font-semibold text-stone-700">{detail}</span>}
        </span>
      </span>
      <span aria-hidden="true" className="h-3 w-10 rounded-b-full bg-gradient-to-b from-[#f0cf7f] to-[#96701f] shadow-md transition-transform group-hover:translate-y-0.5" />
    </Link>
  );
}
