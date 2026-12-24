// A striped awning with a scalloped edge.
export default function Awning({ color = '#c2412d', stripes = 9, className = '' }) {
  const w = 200 / stripes;
  return (
    <svg aria-hidden="true" viewBox="0 0 200 40" preserveAspectRatio="none" className={`block w-full ${className}`}>
      {Array.from({ length: stripes }, (_, i) => (
        <path key={i} d={`M${i * w} 0h${w + 0.3}v29a${w / 2} 9 0 0 1-${w + 0.3} 0Z`} fill={i % 2 ? '#fff8ea' : color} />
      ))}
      <path d="M0 0h200v5H0Z" fill="#00000026" />
      <path d="M0 27h200v2H0Z" fill="#0000001a" />
    </svg>
  );
}
