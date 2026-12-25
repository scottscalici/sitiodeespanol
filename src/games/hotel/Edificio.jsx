import { PISOS } from './puertas';

// The hotel at night: a floor for each group of doors, a lit window for each one opened well.
export default function Edificio({ luces, className = '' }) {
  return (
    <svg viewBox="0 0 320 420" aria-hidden="true" className={className}>
      <path d="M40 60H280V410H40Z" fill="#8c3b4a" /><path d="M28 48H292V66H28Z" fill="#e9c46a" /><path d="M110 12H210V48H110Z" fill="#26324f" stroke="#e9c46a" strokeWidth="4" />
      <text x="160" y="39" textAnchor="middle" fontSize="24" fontWeight="900" fill="#ffd95a">HOTEL</text>
      {PISOS.map((_, piso) => {
        const y = 366 - (piso + 1) * 29;
        return (
          <g key={piso}>
            {Array.from({ length: 10 }, (_, i) => <rect key={i} x={52 + i * 22} y={y} width="16" height="20" rx="2" fill={luces[piso * 10 + i] === '1' ? '#ffd95a' : '#3a2030'} />)}
            <path d={`M40 ${y + 24.5}H280`} stroke="#6f2c39" strokeWidth="2" />
          </g>
        );
      })}
      <path d="M132 410V376Q160 356 188 376V410Z" fill="#ffd95a" /><path d="M160 366V410" stroke="#8c3b4a" strokeWidth="3" /><path d="M118 372Q160 340 202 372L196 380Q160 354 124 380Z" fill="#1f6f63" />
      <path d="M0 410H320V420H0Z" fill="#141b30" />
    </svg>
  );
}
