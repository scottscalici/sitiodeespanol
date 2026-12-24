// A pinto bean, the marker for a finished card.
export default function Bean({ landing = false, className = '', style }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 60 44" className={`pointer-events-none ${landing ? 'bean-landing' : ''} ${className}`} style={{ filter: 'drop-shadow(0 2px 2px rgb(0 0 0 / .45))', ...style }}>
      <path d="M9 25C5 11 20 2 34 5c15 3 24 15 19 26-4 9-15 9-21 5-4-3-7-3-11-1C15 38 11 33 9 25Z" fill="#c98b61" stroke="#5b3018" strokeWidth="1.500" />
      <path d="M18 13c4-4 12-4 17-2M38 13l5 3M45 22l2 5M16 20l-1 5M27 18l6 2M36 24l5 3M24 27l4-1" stroke="#7c4022" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M15 14c4-6 12-7 18-6" stroke="#f0cba8" strokeWidth="2.200" strokeLinecap="round" fill="none" />
    </svg>
  );
}
