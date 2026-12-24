import { useId } from 'react';
import { mainCountry } from '../../utils/countries';

const STYLES = `
.postmark-landing { animation: postmark .45s cubic-bezier(.5,0,.9,.4) .7s both; }
@keyframes postmark { from { transform: rotate(-24deg) scale(2.2); opacity: 0; } 80% { transform: rotate(-12deg) scale(.95); opacity: 1; } to { transform: rotate(-12deg) scale(1); } }
@media (prefers-reduced-motion: reduce) { .postmark-landing { animation: none; } }
`;
const parts = (fecha) => {
  const date = new Date(`${fecha}T12:00:00`);
  return [date.getDate(), date.toLocaleDateString('es', { month: 'short' }).replace('.', '').toUpperCase(), date.getFullYear()];
};

// The mark a read postcard gets: where it's from and the day the class had it.
export default function Postmark({ place, fecha, landing = false, className = '' }) {
  const id = useId();
  const country = mainCountry(place).toUpperCase();
  const [day, month, year] = fecha ? parts(fecha) : [];
  return (
    <svg aria-hidden="true" viewBox="0 0 170 100" className={`pointer-events-none ${landing ? 'postmark-landing' : ''} ${className}`} style={{ transform: 'rotate(-12deg)' }}>
      {landing && <style>{STYLES}</style>}
      <g fill="none" stroke="#1e293b" strokeWidth="2.200" opacity=".82">
        <circle cx="50" cy="50" r="45" />
        <circle cx="50" cy="50" r="29" strokeWidth="1.400" />
        {[28, 40, 52, 64].map((y) => <path key={y} d={`M${98 - Math.abs(46 - y) / 4} ${y}c10-7 16 7 26 0s16 7 26 0 12 5 16 2`} />)}
        <path id={`${id}arc`} d="M14 50A36 36 0 0 1 86 50" stroke="none" />
      </g>
      <g fill="#1e293b" opacity=".88" textAnchor="middle" fontWeight="800">
        <text fontSize={country.length > 13 ? 8.5 : 11} letterSpacing=".6"><textPath href={`#${id}arc`} startOffset="50%">{country}</textPath></text>
        {fecha && (
          <>
            <text x="50" y="48" fontSize="17">{day}</text>
            <text x="50" y="59" fontSize="10">{month}</text>
            <text x="50" y="69" fontSize="8">{year}</text>
          </>
        )}
        <text x="50" y="88" fontSize="7.500" letterSpacing="1">CORREO</text>
      </g>
    </svg>
  );
}
