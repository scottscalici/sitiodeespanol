import { memo, useId } from 'react';
import { songColors } from '../../utils/songs';

const STYLES = `
.record-disc { animation: record-spin 3.6s linear infinite paused; will-change: transform; }
.is-playing .record-disc { animation-play-state: running; }
.record-arm { transform: rotate(0deg); transform-origin: 340px 66px; transition: transform .7s cubic-bezier(.5,0,.3,1); }
.is-playing .record-arm, .is-paused .record-arm { transform: rotate(29deg); }
.record-light { opacity: .25; transition: opacity .4s; }
.is-playing .record-light { opacity: 1; }
@keyframes record-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .record-disc { animation: none; } .record-arm, .record-light { transition: none; } }
`;

const GROOVES = [122, 115, 109, 101, 95, 87, 80, 74, 66, 60];
// Cut at a word, to fit around the label.
const short = (text, max) => (text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text);

// The record player. It only moves when the song really plays: `state` comes
// from the YouTube or Spotify player ('idle' | 'playing' | 'paused'). Without a
// song the platter is empty.
export const Turntable = memo(function Turntable({ song, state }) {
  const id = useId();
  const [main, second] = songColors(song || {});
  return (
    <div aria-hidden="true" className={`relative w-full aspect-[5/4] select-none is-${state}`}>
      <style>{STYLES}</style>
      <svg viewBox="0 0 400 320" className="absolute inset-0 w-full h-full">
        <defs>
          <linearGradient id={`${id}wood`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8a5a34" />
            <stop offset=".5" stopColor="#6d4325" />
            <stop offset="1" stopColor="#4c2c17" />
          </linearGradient>
          <linearGradient id={`${id}metal`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f5f0e6" />
            <stop offset="1" stopColor="#8d8778" />
          </linearGradient>
        </defs>
        <rect x="28" y="304" width="46" height="14" rx="4" fill="#1b100a" />
        <rect x="326" y="304" width="46" height="14" rx="4" fill="#1b100a" />
        <rect x="2" y="4" width="396" height="306" rx="16" fill={`url(#${id}wood)`} />
        <g fill="none" stroke="#3a2111" strokeOpacity=".35" strokeWidth="1.500">
          <path d="M4 40C90 30 160 52 396 36M4 86C120 98 250 70 396 90M4 282C130 270 240 296 396 280M4 236C60 230 330 252 396 232" />
        </g>
        <rect x="12" y="14" width="376" height="286" rx="10" fill="#241a15" />
        <rect x="12" y="14" width="376" height="286" rx="10" fill="none" stroke="#fff" strokeOpacity=".07" />
        <circle cx="160" cy="157" r="137" fill={`url(#${id}metal)`} />
        <circle cx="160" cy="157" r="132" fill="#14100e" />
        {!song && (
          <g fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth="2">
            <circle cx="160" cy="157" r="118" /><circle cx="160" cy="157" r="88" /><circle cx="160" cy="157" r="58" />
            <circle cx="160" cy="157" r="4" fill="#d8d2c4" stroke="none" />
          </g>
        )}
        <g transform="translate(340 268)">
          <circle r="13" fill="#14100e" />
          <circle r="10" fill={`url(#${id}metal)`} />
          <circle className="record-light" cx="-26" r="4" fill="#ffb23e" />
        </g>
      </svg>

      {song && (
        <div className="absolute" style={{ left: '8%', top: '9.063%', width: '64%', height: '80%' }}>
          <div className="record-disc absolute inset-0">
            <svg viewBox="-128 -128 256 256" className="block w-full h-full">
              <circle r="127" fill="#0b0a0a" />
              {GROOVES.map((r, i) => (
                <circle key={r} r={r} fill="none" stroke="#fff" strokeOpacity={i % 3 ? 0.06 : 0.14} strokeWidth={i % 3 ? 1.5 : 1} />
              ))}
              <circle r="50" fill={main} />
              {song.imagen ? (
                <>
                  <clipPath id={`${id}label`}><circle r="50" /></clipPath>
                  <image href={song.imagen} x="-50" y="-50" width="100" height="100" preserveAspectRatio="xMidYMin slice" clipPath={`url(#${id}label)`} />
                  <circle r="41" fill="none" stroke="#000" strokeOpacity=".75" strokeWidth="18" />
                </>
              ) : (
                <path d="M-50 0A50 50 0 0 0 50 0Z" fill={second} />
              )}
              <circle r="50" fill="none" stroke="#000" strokeOpacity=".35" />
              <path id={`${id}top`} d="M-37 0A37 37 0 0 1 37 0" fill="none" />
              <path id={`${id}low`} d="M-42 0A42 42 0 0 0 42 0" fill="none" />
              <g fontSize="8.500" fontWeight="800" textAnchor="middle" letterSpacing=".4">
                <text fill="#fff"><textPath href={`#${id}top`} startOffset="50%">{short(song.titulo || '', 20)}</textPath></text>
                <text fill={song.imagen ? '#fff' : '#1a1210'}><textPath href={`#${id}low`} startOffset="50%">{short(song.artista || '', 22)}</textPath></text>
              </g>
              <circle r="4" fill="#d8d2c4" />
            </svg>
          </div>
          {/* The lamp's reflection, which stays put while the record turns */}
          <div
            className="absolute inset-0 rounded-full"
            style={{ background: 'conic-gradient(from 28deg, transparent 0deg, rgba(255,240,210,.2) 16deg, transparent 34deg 180deg, rgba(255,240,210,.14) 198deg, transparent 216deg)', WebkitMask: 'radial-gradient(circle, transparent 40%, #000 40.500%)', mask: 'radial-gradient(circle, transparent 40%, #000 40.500%)' }}
          />
        </div>
      )}

      <svg viewBox="0 0 400 320" className="absolute inset-0 w-full h-full">
        <circle cx="340" cy="66" r="27" fill="#14100e" />
        <circle cx="340" cy="66" r="22" fill={`url(#${id}metal)`} />
        <g className="record-arm">
          <path d="M340 66V26" stroke="#8d8778" strokeWidth="6" strokeLinecap="round" />
          <rect x="331" y="16" width="18" height="20" rx="4" fill="#4a4338" />
          <path d="M340 66V222" stroke="#e9e3d6" strokeWidth="5" strokeLinecap="round" />
          <path d="M333 220H347L345 252H335Z" fill="#16110f" stroke="#e9e3d6" strokeOpacity=".5" />
          <path d="M340 252V257" stroke={second} strokeWidth="3" />
        </g>
        <circle cx="340" cy="66" r="9" fill="#4a4338" />
      </svg>
    </div>
  );
});
