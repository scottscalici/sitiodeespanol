import { BASES } from './places';

// Every drawing in Béisbol. Characters stand on (0, 0) and are about 190 tall.
const INK = '#2b1608';
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' };

const Bat = () => (
  <g transform="rotate(-28)">
    <path d="M-4 10L-9 -92Q0 -106 9 -92L4 10Z" fill="#d9a05b" {...line} />
    <path d="M-7 12H7" fill="none" {...line} strokeWidth="9" />
    <path d="M-4 -8H4M-4 0H4" fill="none" stroke="#7c2d12" strokeWidth="3" />
  </g>
);

const limb = (d, color, width) => (
  <>
    <path d={d} fill="none" stroke={INK} strokeWidth={width + 10} strokeLinecap="round" strokeLinejoin="round" />
    <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
  </>
);

const SKIN = '#8fc04c';
const NAVY = '#1e3a8a';

const CoquiHead = () => (
  <g>
    <path d="M-42 -146C-42 -172 -22 -182 6 -182S56 -172 56 -146C56 -124 36 -114 6 -114S-42 -124 -42 -146Z" fill={SKIN} {...line} />
    <path d="M-43 -152C-43 -186 -18 -198 6 -198S54 -186 56 -154L82 -148Q84 -141 74 -141L20 -146Q-20 -146 -43 -152Z" fill={NAVY} {...line} />
    <path d="M-34 -166Q-24 -184 -8 -188" fill="none" stroke="#93c5fd" strokeWidth="5" strokeLinecap="round" />
    <circle cx="8" cy="-190" r="17" fill={SKIN} {...line} />
    <circle cx="44" cy="-184" r="15" fill={SKIN} {...line} />
    <circle cx="11" cy="-190" r="10" fill="#fff" />
    <circle cx="47" cy="-184" r="9" fill="#fff" />
    <circle cx="15" cy="-190" r="5.500" fill={INK} />
    <circle cx="50" cy="-184" r="5" fill={INK} />
    <path d="M2 -128Q26 -116 50 -132" fill="none" {...line} strokeWidth="4" />
    <circle cx="-4" cy="-134" r="6" fill="#f08a5d" opacity=".8" />
  </g>
);

export const Coqui = ({ armRef, armClass, holding = 'bat' }) => (
  <g>
    {limb('M-16 -58L-46 -36L-34 -8', '#f8fafc', 20)}
    {limb('M16 -58L42 -38L36 -8', '#f8fafc', 20)}
    <path d="M-56 0Q-56 -14 -36 -14T-14 0Z M16 0Q16 -14 36 -14T60 0Z" fill={NAVY} {...line} />
    <path d="M-36 -52L-34 -106Q-30 -122 0 -122T34 -106L36 -52Q0 -42 -36 -52Z" fill="#f8fafc" {...line} />
    <path d="M-36 -56Q0 -46 36 -56" fill="none" stroke={NAVY} strokeWidth="8" />
    <path d="M-20 -118V-56M20 -118V-56" stroke="#93c5fd" strokeWidth="2.500" />
    <text x="0" y="-68" textAnchor="middle" fontSize="38" fontWeight="900" fill={NAVY} fontFamily="Impact, 'Arial Black', sans-serif">7</text>
    <CoquiHead />
    <g ref={armRef} className={armClass} style={{ transformOrigin: '0px -100px', transformBox: 'view-box' }}>
      {holding === 'bat' ? (
        <>
          <g transform="translate(-36 -116)"><Bat /></g>
          {limb('M14 -104L-14 -92L-34 -112', SKIN, 13)}
          <circle cx="-36" cy="-114" r="11" fill={SKIN} {...line} />
        </>
      ) : (
        <>
          {limb('M24 -102L54 -118', SKIN, 13)}
          <path d="M46 -130C42 -152 74 -156 80 -138C88 -118 70 -104 56 -110Z" fill="#b45309" {...line} />
        </>
      )}
    </g>
  </g>
);

export const Runner = () => (
  <g transform="scale(.42)">
    <ellipse cx="0" cy="0" rx="46" ry="12" fill={INK} opacity=".25" />
    <Coqui holding="glove" />
  </g>
);

const WHALE = '#46688c';
const CORAL = '#f0553f';

// The pitcher faces the other way, so a runner on second can be seen; `flip`
// turns the drawing around without turning its number and letter.
export const Whale = ({ armRef, holding = 'ball', flip = false }) => (
  <g transform={flip ? 'scale(-1 1)' : undefined}>
    <path d="M58 -40C92 -34 108 -54 112 -80C120 -70 130 -72 140 -80C140 -46 108 -8 52 -12Z" fill={WHALE} {...line} />
    <path d="M-64 -60C-72 -140 -44 -184 0 -184S72 -140 64 -60C60 -18 40 -2 0 -2S-60 -18 -64 -60Z" fill={WHALE} {...line} />
    <path d="M-48 -92C-34 -108 34 -108 48 -92C54 -40 34 -8 0 -8S-54 -40 -48 -92Z" fill="#e6eef2" />
    <path d="M-24 -98V-20M-8 -102V-12M8 -102V-12M24 -98V-20" stroke="#a9bcc9" strokeWidth="3" strokeLinecap="round" />
    <path d="M-65 -78Q0 -56 65 -78L64 -52Q0 -30 -64 -52Z" fill={CORAL} {...line} />
    <text transform={flip ? 'scale(-1 1)' : undefined} x="0" y="-45" textAnchor="middle" fontSize="24" fontWeight="900" fill="#fff" fontFamily="Impact, 'Arial Black', sans-serif">21</text>
    <path d="M-34 -104Q0 -86 34 -104" fill="none" {...line} strokeWidth="4" />
    <circle cx="-30" cy="-128" r="11" fill="#fff" {...line} strokeWidth="4" />
    <circle cx="30" cy="-128" r="11" fill="#fff" {...line} strokeWidth="4" />
    <circle cx="-28" cy="-126" r="5" fill={INK} />
    <circle cx="28" cy="-126" r="5" fill={INK} />
    <path d="M-44 -146L-18 -140M44 -146L18 -140" {...line} strokeWidth="6" />
    <path d="M-52 -150C-50 -186 -26 -200 0 -200S50 -186 52 -150Q0 -166 -52 -150Z" fill={CORAL} {...line} />
    <path d="M-56 -148Q0 -172 56 -148Q30 -136 0 -138T-56 -148Z" fill="#b91c1c" {...line} />
    <text transform={flip ? 'scale(-1 1)' : undefined} x="0" y="-170" textAnchor="middle" fontSize="24" fontWeight="900" fill="#fff" fontFamily="Impact, 'Arial Black', sans-serif">B</text>
    <path d="M58 -96C86 -88 92 -60 78 -44C64 -48 54 -66 54 -84Z" fill={WHALE} {...line} />
    <g ref={armRef} style={{ transformOrigin: holding === 'bat' ? '0px -100px' : '-56px -92px', transformBox: 'view-box' }}>
      {holding === 'bat' ? (
        <>
          <g transform="translate(-66 -106)"><Bat /></g>
          <path d="M-22 -66C-48 -62 -80 -84 -80 -112C-58 -118 -36 -100 -16 -90Z" fill={WHALE} {...line} />
        </>
      ) : holding === 'none' ? (
        <path d="M-58 -96C-86 -88 -92 -60 -78 -44C-64 -48 -54 -66 -54 -84Z" fill={WHALE} {...line} />
      ) : (
        <>
          <path d="M-54 -98C-84 -112 -104 -140 -98 -162C-76 -162 -54 -136 -48 -112Z" fill={WHALE} {...line} />
          <circle cx="-102" cy="-168" r="13" fill="#fff" {...line} />
        </>
      )}
    </g>
  </g>
);

export const Ball = () => (
  <g>
    <circle r="15" fill="#fff" stroke={INK} strokeWidth="4" />
    <path d="M-10 -9Q-3 0 -10 9M10 -9Q3 0 10 9" fill="none" stroke="#dc2626" strokeWidth="3" strokeLinecap="round" />
  </g>
);

const Palm = ({ x, y, s = 1, flip = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s * flip} ${s})`} strokeWidth="4" stroke="#0f3d3e" strokeLinejoin="round" strokeLinecap="round">
    <path d="M-6 0Q2 -50 18 -96L28 -94Q14 -48 10 0Z" fill="#8a5a3b" />
    {[[-78, -92, -34, -128], [-62, -52, -34, -96], [102, -60, 74, -104], [112, -104, 66, -138], [12, -150, 6, -120]].map(([tx, ty, cx, cy]) => (
      <path key={tx} d={`M22 -96Q${cx} ${cy} ${tx} ${ty}Q${(cx + 22) / 2} ${cy + 34} 22 -96Z`} fill="#1f7a4d" />
    ))}
    <circle cx="16" cy="-92" r="7" fill="#7c4a21" /><circle cx="30" cy="-90" r="7" fill="#7c4a21" />
  </g>
);

const FANS = ['#f0553f', '#facc15', '#22d3ee', '#f8fafc', '#fb923c', '#f472b6', '#a3e635'];
const Stands = ({ side }) => (
  <g transform={side === 'right' ? 'translate(800 0) scale(-1 1)' : undefined}>
    <path d="M-60 128L118 176V250L-60 330Z" fill="#0f4c5c" stroke={INK} strokeWidth="4" />
    {[0, 1, 2, 3].map((row) => (
      <g key={row} className={`bb-fans bb-fans-${row % 2}`}>
        {Array.from({ length: 9 }, (_, i) => {
          const x = -44 + i * 18 + (row % 2) * 8;
          const t = (x + 60) / 178;
          const top = 128 + t * 48;
          const y = top + 16 + row * (202 - t * 128) * 0.21;
          return x < 108 && <circle key={i} cx={x} cy={y} r={7.500 - t * 2.500} fill={FANS[(i * 3 + row * 2) % 7]} stroke={INK} strokeWidth="2" />;
        })}
      </g>
    ))}
    <path d="M-60 330L118 250V262L-60 346Z" fill="#facc15" stroke={INK} strokeWidth="4" />
  </g>
);

const SIGNS = [['CAFÉ', '#7c2d12', '#fde68a'], ['PLÁTANOS', '#14532d', '#fef08a'], ['SAMANÁ', NAVY, '#fff'], ['MERENGUE', '#9d174d', '#fbcfe8'], ['COCO', '#0e7490', '#ecfeff']];
const WALL = [[116, 214], [214, 330], [330, 470], [470, 586], [586, 684]];

// The sky, the bay and the field. `message` is what the big screen says.
export const Ballpark = ({ message, small, whaleRef, splashRef }) => (
  <g>
    <defs>
      <linearGradient id="bb-sky" gradientUnits="userSpaceOnUse" x1="0" y1="-60" x2="0" y2="155"><stop stopColor="#2f7f95" /><stop offset=".5" stopColor="#f7a578" /><stop offset="1" stopColor="#fde08a" /></linearGradient>
      <linearGradient id="bb-sea" x2="0" y2="1"><stop stopColor="#0e9aa7" /><stop offset="1" stopColor="#0b5e78" /></linearGradient>
      <linearGradient id="bb-grass" x2="0" y2="1"><stop stopColor="#4fa34a" /><stop offset="1" stopColor="#2f7d3b" /></linearGradient>
      <clipPath id="bb-field"><path d="M-300 262L116 214Q400 196 684 214L1100 262V700H-300Z" /></clipPath>
    </defs>
    <rect x="-300" y="-300" width="1400" height="480" fill="url(#bb-sky)" />
    <circle cx="205" cy="116" r="34" fill="#fff3c4" />
    <circle cx="205" cy="116" r="52" fill="#fff3c4" opacity=".25" />
    <path d="M-300 148Q-60 96 90 142T330 146L330 160H-300Z M1100 138Q820 88 640 138T470 148V160H1100Z" fill="#2b6f78" opacity=".7" />
    <rect x="-300" y="146" width="1400" height="70" fill="url(#bb-sea)" />
    <path d="M150 162h46M214 174h30M520 158h40M590 172h52M560 184h24M250 188h36" stroke="#d6fbff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
    <g ref={whaleRef} style={{ opacity: 0 }}>
      <path d="M548 176C552 146 588 128 616 140C634 148 640 164 640 178Z" fill={WHALE} {...line} strokeWidth="4" />
      <path d="M556 178C566 162 596 160 616 178Z" fill="#e6eef2" />
      <circle cx="606" cy="156" r="3.500" fill={INK} />
      <path d="M586 132Q580 108 566 104M588 132Q592 108 606 102" fill="none" stroke="#d6fbff" strokeWidth="6" strokeLinecap="round" />
    </g>
    <g ref={splashRef} style={{ opacity: 0 }}>
      <path d="M500 178Q494 140 478 130M512 178V118M524 178Q530 140 546 130" fill="none" stroke="#ecfeff" strokeWidth="8" strokeLinecap="round" />
    </g>
    <Palm x={96} y={196} s={0.9} /><Palm x={712} y={198} s={0.95} flip={-1} />
    <g clipPath="url(#bb-field)">
      <rect x="-300" y="190" width="1400" height="520" fill="url(#bb-grass)" />
      {[0, 2, 4, 6, 8].map((i) => <path key={i} d={`M${150 + i * 50} 190L${-300 + i * 140} 720H${-160 + i * 140}L${200 + i * 50} 190Z`} fill="#fff" opacity=".07" />)}
      <path d="M400 500L36 366Q180 232 400 232T764 366Z" fill="#c9824a" stroke="#a3622f" strokeWidth="4" />
      <path d="M400 420L236 350L400 288L564 350Z" fill="#46983f" stroke="#a3622f" strokeWidth="3" />
      <ellipse cx="400" cy="464" rx="190" ry="44" fill="#c9824a" />
      <path d="M400 452L-230 190M400 452L1030 190" stroke="#fff" strokeWidth="5" opacity=".9" />
      <ellipse cx="400" cy="318" rx="62" ry="16" fill="#d99a63" stroke="#a3622f" strokeWidth="3" />
    </g>
    {WALL.map(([a, b], i) => {
      const y = (x) => 196 + ((x - 400) / 284) ** 2 * 18;
      const [text, fill, ink] = SIGNS[i];
      const mid = (a + b) / 2;
      const turn = (Math.atan2(y(b) - y(a), b - a) * 180) / Math.PI;
      return (
        <g key={text}>
          <path d={`M${a} ${y(a) - 24}L${b} ${y(b) - 24}V${y(b) + 6}L${a} ${y(a) + 6}Z`} fill={fill} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <text x={mid} y={y(mid) - 3} transform={`rotate(${turn} ${mid} ${y(mid)})`} textAnchor="middle" fontSize="15" fontWeight="900" letterSpacing="1" fill={ink} fontFamily="'Arial Black', Arial, sans-serif">{text}</text>
        </g>
      );
    })}
    <Stands side="left" /><Stands side="right" />
    <path d="M318 172V120M482 172V120" stroke={INK} strokeWidth="10" />
    <rect x="286" y="34" width="228" height="104" rx="10" fill="#0b1e2d" stroke={INK} strokeWidth="6" />
    <rect x="296" y="44" width="208" height="84" rx="5" fill="#10324a" />
    <text x="400" y={small ? 88 : 98} textAnchor="middle" fontSize={message.length > 10 ? 26 : message.length > 8 ? 31 : message.length > 7 ? 34 : 44} fontWeight="900" fill="#fde047" fontFamily="Impact, 'Arial Black', sans-serif">{message}</text>
    {small && <text x="400" y="116" textAnchor="middle" fontSize={small.length > 15 ? 15 : 18} fontWeight="700" letterSpacing="1" fill="#e0f2fe" fontFamily="Arial, sans-serif">{small}</text>}
    {BASES.slice(1, 4).map(([x, y]) => <path key={x} d={`M${x} ${y - 9}L${x + 17} ${y}L${x} ${y + 9}L${x - 17} ${y}Z`} fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />)}
    <path d="M378 448H422V458L400 470L378 458Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
  </g>
);
