const METAL = 'border-[#7d858c] from-[#e9edf0] via-[#b9c1c7] to-[#8f989f] text-[#1c2024]';
const WOOD = 'rounded-[.08em] border-[#8a5a2c] from-[#f2cf94] via-[#dba85f] to-[#bf8640] text-[#3b1608]';

// A line of type, one block per letter: metal, or the wood letters of a title.
// It is as big as its font size.
export default function TypeLine({ text, setting = false, wood = false, className = 'text-[15px]' }) {
  return (
    <span className={`flex flex-wrap gap-y-[.25em] ${setting ? 'type-setting' : ''} ${className}`}>
      {text.split(' ').map((word, w) => (
        <span key={w} className="mr-[.4em] inline-flex">
          {[...word].map((letter, i) => (
            <span key={i} className={`inline-flex h-[1.6em] min-w-[.66em] items-center justify-center border-x bg-gradient-to-b px-[.07em] font-serif leading-none font-bold ${wood ? WOOD : METAL}`}>
              {letter}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

// A title in wood type, small enough for its longest word to fit on a phone.
export const WoodTitle = ({ children, max = children.length > 28 ? 1.6 : 2.1 }) => {
  const longest = Math.max(...children.split(' ').map((w) => w.length));
  return (
    <h1 aria-label={children} className="m-0! leading-none! tracking-normal!" style={{ fontSize: `min(${max}rem, ${(100 / longest).toFixed(2)}vw)` }}>
      <span aria-hidden="true"><TypeLine text={children} wood className="" /></span>
    </h1>
  );
};
