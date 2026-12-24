// A line of metal type, one block per letter.
export default function TypeLine({ text, setting = false, className = '' }) {
  return (
    <span className={`flex flex-wrap gap-y-1 ${setting ? 'type-setting' : ''} ${className}`}>
      {text.split(' ').map((word, w) => (
        <span key={w} className="mr-1.5 inline-flex">
          {[...word].map((letter, i) => (
            <span key={i} className="inline-flex h-6 min-w-[.62rem] items-center justify-center border-x border-[#7d858c] bg-gradient-to-b from-[#e9edf0] via-[#b9c1c7] to-[#8f989f] px-[1px] font-serif text-[15px] font-bold leading-none text-[#1c2024]">
              {letter}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}
