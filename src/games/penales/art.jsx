import { GOAL } from './places';

// Every drawing in Penales. Players stand on (0, 0) and are about 200 tall.
const INK = '#2b1608';
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' };
const NAVY = '#1e3a8a';
const IMPACT = "Impact, 'Arial Black', sans-serif";

const Limb = ({ d, color, width }) => (
  <>
    <path d={d} fill="none" stroke={INK} strokeWidth={width + 9} strokeLinecap="round" strokeLinejoin="round" />
    <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
  </>
);

const Eyes = ({ x = 20, y, r = 10 }) => [-x, x].map((cx) => (
  <g key={cx}>
    <circle cx={cx} cy={y} r={r} fill="#fff" {...line} strokeWidth="4" />
    <circle cx={cx * 0.9} cy={y + 1} r={r * 0.48} fill={INK} />
  </g>
));

const CoquiHead = ({ back }) => (
  <g>
    <circle cx="-24" cy="-186" r="17" fill="#8fc04c" {...line} /><circle cx="24" cy="-186" r="17" fill="#8fc04c" {...line} />
    <path d="M-52 -150C-52 -174 -28 -184 0 -184S52 -174 52 -150C52 -126 30 -114 0 -114S-52 -126 -52 -150Z" fill="#8fc04c" {...line} />
    {back ? <path d="M-22 -140q6 6 12 0M10 -146q6 6 12 0M-6 -158q6 6 12 0" fill="none" stroke="#5f8f2b" strokeWidth="4" strokeLinecap="round" /> : (
      <>
        {[-24, 24].map((x) => <g key={x}><circle cx={x} cy="-187" r="10" fill="#fff" /><circle cx={x * 0.95} cy="-186" r="5.500" fill={INK} /></g>)}
        <path d="M-26 -136Q0 -118 26 -136" fill="none" {...line} strokeWidth="4" />
        <circle cx="-36" cy="-142" r="6" fill="#f08a5d" opacity=".8" /><circle cx="36" cy="-142" r="6" fill="#f08a5d" opacity=".8" />
      </>
    )}
    <path d="M-50 -164Q0 -182 50 -164L52 -152Q0 -170 -52 -152Z" fill={NAVY} {...line} strokeWidth="4" />
  </g>
);

const SlothHead = ({ back }) => (
  <g>
    <path d="M-54 -146C-56 -180 -30 -196 0 -196S56 -180 54 -146C52 -122 30 -110 0 -110S-52 -122 -54 -146Z" fill="#a07850" {...line} />
    {back ? <path d="M-26 -178l-4 18M0 -182v20M26 -178l4 18M-14 -150v16M14 -150v16" fill="none" stroke="#7b5836" strokeWidth="5" strokeLinecap="round" /> : (
      <>
        <path d="M-40 -146C-40 -170 -22 -178 0 -178S40 -170 40 -146S22 -118 0 -118S-40 -126 -40 -146Z" fill="#f0dcb8" />
        <path d="M-36 -156Q-24 -168 -10 -156L-16 -144Q-30 -138 -40 -142Z M36 -156Q24 -168 10 -156L16 -144Q30 -138 40 -142Z" fill="#6b4a2e" />
        <circle cx="-22" cy="-153" r="5" fill="#fff" /><circle cx="22" cy="-153" r="5" fill="#fff" />
        <path d="M-9 -146Q0 -152 9 -146Q6 -137 0 -137T-9 -146Z" fill={INK} />
        <path d="M-18 -131Q0 -120 18 -131" fill="none" {...line} strokeWidth="4" />
      </>
    )}
  </g>
);

const LlamaHead = ({ back }) => (
  <g>
    <path d="M-26 -194L-32 -226Q-22 -224 -12 -200M26 -194L32 -226Q22 -224 12 -200" fill="#f6ead6" {...line} />
    <path d="M-30 -108C-36 -140 -36 -170 -30 -186Q-18 -206 0 -206T30 -186C36 -170 36 -140 30 -108Z" fill="#f6ead6" {...line} />
    <path d="M-22 -200q6 -14 12 -2q8 -14 14 0q8 -12 16 4q-20 12 -42 -2Z" fill="#fffaf0" {...line} strokeWidth="4" />
    <path d="M-34 -132Q0 -118 34 -132L33 -120Q0 -106 -33 -120Z" fill="#db2777" {...line} strokeWidth="4" />
    {!back && (
      <>
        <Eyes x={17} y={-176} r={8} />
        <path d="M-18 -152C-18 -164 18 -164 18 -152S10 -138 0 -138S-18 -140 -18 -152Z" fill="#fffaf0" {...line} strokeWidth="4" />
        <path d="M-5 -154h10M0 -152v6" {...line} strokeWidth="3.500" />
      </>
    )}
  </g>
);

const JaguarHead = ({ back }) => (
  <g>
    {[-1, 1].map((s) => <g key={s}><circle cx={s * 36} cy="-188" r="15" fill="#eaa63a" {...line} />{!back && <circle cx={s * 36} cy="-187" r="7" fill="#fbd9a0" />}</g>)}
    <path d="M-52 -150C-52 -180 -28 -196 0 -196S52 -180 52 -150S28 -110 0 -110S-52 -122 -52 -150Z" fill="#eaa63a" {...line} />
    {[[-12, -184], [12, -184], [0, -174], [-40, -158], [40, -158], ...(back ? [[-22, -160], [22, -160], [0, -150], [-30, -136], [30, -136], [0, -128]] : [])].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5" fill="none" stroke="#7a4312" strokeWidth="4" />)}
    {!back && (
      <>
        <Eyes x={21} y={-158} r={9} />
        <path d="M-24 -136C-24 -148 24 -148 24 -136S12 -118 0 -118S-24 -122 -24 -136Z" fill="#fdeccb" {...line} strokeWidth="4" />
        <path d="M-8 -146H8L0 -137Z" fill={INK} /><path d="M0 -138V-130M-12 -128Q0 -122 12 -128" fill="none" {...line} strokeWidth="3.500" />
        <path d="M-34 -172L-14 -166M34 -172L14 -166" {...line} strokeWidth="5" />
      </>
    )}
  </g>
);

const CondorHead = ({ back }) => (
  <g>
    <path d="M-30 -152C-32 -180 -20 -200 0 -200S32 -180 30 -152L26 -118H-26Z" fill={back ? '#c98b83' : '#d99a90'} {...line} />
    {!back && (
      <>
        <path d="M-10 -200Q-8 -222 4 -212Q14 -220 12 -198" fill="#b4483c" {...line} strokeWidth="4" />
        <Eyes x={15} y={-172} r={8} />
        <path d="M-28 -186L-6 -180M28 -186L6 -180" {...line} strokeWidth="5" />
        <path d="M-12 -164Q0 -172 12 -164Q12 -142 0 -132Q-3 -146 -12 -164Z" fill="#fde9c4" {...line} strokeWidth="4" />
      </>
    )}
    <path d="M-44 -118q0 -16 14 -14q4 -12 16 -6q14 -8 28 0q12 -6 16 6q14 -2 14 14q-44 18 -88 0Z" fill="#fff" {...line} strokeWidth="4" />
  </g>
);

const LOOKS = {
  coqui: { Head: CoquiHead, skin: '#8fc04c', jersey: '#f8fafc', trim: NAVY, shorts: NAVY, number: 7, keeper: '#facc15' },
  perezoso: { Head: SlothHead, skin: '#a07850', jersey: '#15803d', trim: '#fef9c3', shorts: '#fef9c3', number: 10, keeper: '#7c3aed' },
  llama: { Head: LlamaHead, skin: '#f6ead6', jersey: '#dc2626', trim: '#fff', shorts: '#fff', number: 9, keeper: '#0891b2' },
  jaguar: { Head: JaguarHead, skin: '#eaa63a', jersey: '#0f766e', trim: '#fde68a', shorts: '#fff', number: 11, keeper: '#be185d' },
  condor: { Head: CondorHead, skin: '#334155', jersey: '#38bdf8', trim: '#fff', shorts: '#0f172a', number: 8, keeper: '#ea580c' },
};

const ARMS = {
  down: [['M-32 -106L-50 -82L-46 -58', -46, -56], ['M32 -106L50 -82L46 -58', 46, -56]],
  ready: [['M-32 -104L-60 -88L-80 -108', -84, -112], ['M32 -104L60 -88L80 -108', 84, -112]],
  reach: [['M-28 -108L-46 -150L-20 -206', -18, -212], ['M28 -108L46 -150L20 -206', 18, -212]],
};

// Seen from behind when shooting, from the front as a goalkeeper. A goalkeeper is
// drawn with both poses, and `diving` picks one.
export const Player = ({ who, back = false, diving = false, legRef }) => {
  const { Head, skin, jersey, trim, shorts, number, keeper } = LOOKS[who];
  const shirt = back ? jersey : keeper;
  const arms = ARMS[back ? 'down' : diving ? 'reach' : 'ready'];
  return (
    <g>
      <Limb d="M-17 -54L-20 -10" color={trim} width={18} />
      <path d="M-46 0Q-46 -15 -26 -15T-6 0Z" fill={INK} {...line} />
      <g ref={legRef} style={{ transformOrigin: '16px -60px', transformBox: 'view-box' }}>
        <Limb d="M17 -54L20 -10" color={trim} width={18} />
        <path d="M6 0Q6 -15 26 -15T46 0Z" fill={INK} {...line} />
      </g>
      <path d="M-35 -80H35L41 -44L7 -42L0 -54L-7 -42L-41 -44Z" fill={shorts} {...line} />
      {!diving && arms.map(([d]) => <Limb key={d} d={d} color={skin} width={14} />)}
      <path d="M-37 -72L-36 -108Q-30 -122 0 -122T36 -108L37 -72Q0 -62 -37 -72Z" fill={shirt} {...line} />
      <text x="0" y="-78" textAnchor="middle" fontSize="36" fontWeight="900" fill={back ? trim : '#fff'} stroke={back ? 'none' : INK} strokeWidth="5" paintOrder="stroke" fontFamily={IMPACT}>{back ? number : 1}</text>
      <Head back={back} />
      {diving && arms.map(([d]) => <Limb key={d} d={d} color={shirt} width={14} />)}
      {arms.map(([d, x, y]) => <circle key={d} cx={x} cy={y} r={back ? 9 : 16} fill={back ? skin : '#fff'} {...line} />)}
    </g>
  );
};

export const Ball = () => (
  <g>
    <circle r="16" fill="#fff" stroke={INK} strokeWidth="4" />
    <path d="M0 -7L6.700 -2.200L4.100 5.700H-4.100L-6.700 -2.200Z" fill={INK} />
    <path d="M0 -7V-15M6.700 -2.200L14 -5M4.100 5.700L9 12.500M-4.100 5.700L-9 12.500M-6.700 -2.200L-14 -5" stroke={INK} strokeWidth="3" />
  </g>
);

// The sky and what stands behind each team's stadium.
const PLACES = {
  perezoso: { sky: ['#0e7490', '#67c7c9', '#fde9a9'], back: <><path d="M250 90L382 -46Q400 -58 420 -46L560 90Z" fill="#3f6f5c" /><path d="M382 -46Q400 -58 420 -46L432 -34Q414 -22 400 -34T370 -34Z" fill="#6b5a4e" /><path d="M402 -56q-20 -16 0 -28t8 -30" fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="round" opacity=".7" /><path d="M-300 90Q-60 0 150 66T330 90ZM1100 90Q860 0 660 60T480 90Z" fill="#2f5d47" /></> },
  llama: { sky: ['#1d4e89', '#7fb8e6', '#f8e3c0'], back: <><path d="M-300 90L20 -10L130 40L300 -70L440 30L540 -30L760 60L1100 90Z" fill="#5b7f5a" /><path d="M300 -70L250 -36L290 -20L316 -36L350 -34Z" fill="#8fae7c" /><path d="M420 90V70H470V54H520V38H600V54H640V70H690V90Z" fill="#b9a98a" stroke="#7d6e55" strokeWidth="4" /></> },
  jaguar: { sky: ['#5b2a6e', '#e0637a', '#fdc27a'], back: <><path d="M-300 90Q0 30 260 74T1100 60V90Z" fill="#3d5a3c" /><path d="M250 90V68H288V44H324V20H356V-4H378V-30H422V-4H444V20H476V44H512V68H550V90Z" fill="#cbb088" stroke="#7a5f3c" strokeWidth="4" /><path d="M388 90V-4H412V90M388 14h24M388 34h24M388 54h24M388 74h24" fill="none" stroke="#7a5f3c" strokeWidth="4" /></> },
  condor: { sky: ['#0b2545', '#3f6fa8', '#e7cfe0'], back: <><path d="M-300 90L-40 -20L90 50L260 -80L400 40L560 -60L700 40L860 -30L1100 90Z" fill="#54678a" /><path d="M260 -80L204 -34L236 -40L258 -22L284 -42L314 -34ZM560 -60L512 -22L544 -30L562 -14L584 -30L606 -26ZM-40 -20L-82 0L-50 2L-30 14L-4 -1Z" fill="#fff" /></> },
};

const FANS = ['#f0553f', '#facc15', '#22d3ee', '#f8fafc', '#fb923c', '#f472b6', '#a3e635'];
const SIGNS = [['¡OLÉ!', '#9d174d', '#fbcfe8'], ['CAFÉ', '#7c2d12', '#fde68a'], ['MANGO', '#b45309', '#fff7ed'], ['CUMBIA', '#0e7490', '#ecfeff'], ['ATOLE', '#14532d', '#fef08a'], ['¡VAMOS!', NAVY, '#fff']];

export const Stadium = ({ place, message, netRef }) => {
  const { sky, back } = PLACES[place];
  const { left, right, top, ground } = GOAL;
  return (
    <g>
      <defs>
        <linearGradient id="pk-sky" gradientUnits="userSpaceOnUse" x1="0" y1="-120" x2="0" y2="90"><stop stopColor={sky[0]} /><stop offset=".55" stopColor={sky[1]} /><stop offset="1" stopColor={sky[2]} /></linearGradient>
        <linearGradient id="pk-grass" x2="0" y2="1"><stop stopColor="#4fa34a" /><stop offset="1" stopColor="#2c7a38" /></linearGradient>
        {[0, 1].map((n) => (
          <pattern key={n} id={`pk-fans-${n}`} width="154" height="56" patternUnits="userSpaceOnUse" y={n * 28}>
            {FANS.map((color, i) => <circle key={color} cx={11 + ((i * 3 + n * 2) % 7) * 22 + n * 11} cy="16" r="9.500" fill={color} stroke={INK} strokeWidth="2.500" />)}
          </pattern>
        ))}
        <pattern id="pk-net" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 0L20 20M20 0L0 20" stroke="#fff" strokeWidth="1.800" opacity=".6" /></pattern>
      </defs>
      <rect x="-300" y="-300" width="1400" height="400" fill="url(#pk-sky)" />
      {back}
      <rect x="-300" y="80" width="1400" height="186" fill="#12303f" />
      <rect x="-300" y="88" width="1400" height="172" fill="url(#pk-fans-0)" className="pk-fans" />
      <rect x="-300" y="88" width="1400" height="172" fill="url(#pk-fans-1)" className="pk-fans pk-fans-1" />
      <rect x="-300" y="76" width="1400" height="10" fill="#facc15" stroke={INK} strokeWidth="4" />
      {Array.from({ length: 10 }, (_, i) => {
        const [text, fill, ink] = SIGNS[i % 6];
        return (
          <g key={i} transform={`translate(${-230 + i * 126} 258)`}>
            <rect width="126" height="36" fill={fill} stroke={INK} strokeWidth="4" />
            <text x="63" y="26" textAnchor="middle" fontSize="21" fontWeight="900" letterSpacing="1" fill={ink} fontFamily="'Arial Black', Arial, sans-serif">{text}</text>
          </g>
        );
      })}
      <rect x="-300" y="294" width="1400" height="420" fill="url(#pk-grass)" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x="-300" y={[310, 356, 416, 490][i]} width="1400" height={[20, 28, 36, 50][i]} fill="#fff" opacity=".07" />)}
      <path d={`M-300 ${ground}H1100M60 ${ground}L-40 384H840L740 ${ground}`} fill="none" stroke="#fff" strokeWidth="5" opacity=".9" />
      <ellipse cx="400" cy="450" rx="11" ry="4.500" fill="#fff" />
      <g ref={netRef} style={{ transformOrigin: '400px 220px', transformBox: 'view-box' }}>
        <path d={`M${left} ${top}L${left + 34} ${top + 26}V${ground - 14}L${left} ${ground}ZM${right} ${top}L${right - 34} ${top + 26}V${ground - 14}L${right} ${ground}ZM${left} ${top}H${right}L${right - 34} ${top + 26}H${left + 34}Z`} fill="#0b1e2d" fillOpacity=".25" />
        <rect x={left} y={top} width={right - left} height={ground - top} fill="#0b1e2d" fillOpacity=".62" />
        <rect x={left} y={top} width={right - left} height={ground - top} fill="url(#pk-net)" />
        <path d={`M${left + 34} ${ground - 14}V${top + 26}H${right - 34}V${ground - 14}`} fill="none" stroke="#fff" strokeWidth="2.500" opacity=".5" />
      </g>
      <path d={`M${left} ${ground}V${top}H${right}V${ground}`} fill="none" stroke={INK} strokeWidth="17" strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${left} ${ground}V${top}H${right}V${ground}`} fill="none" stroke="#fff" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
      {message && <text x="400" y="72" textAnchor="middle" fontSize="52" fontWeight="900" letterSpacing="2" fill="#fde047" stroke={INK} strokeWidth="14" strokeLinejoin="round" paintOrder="stroke" fontFamily={IMPACT}>{message}</text>}
    </g>
  );
};

export const Cup = () => (
  <svg viewBox="0 0 120 120" role="img" aria-label="La copa" className="mx-auto block h-28 w-28">
    <path d="M30 26C6 22 8 62 40 64M90 26C114 22 112 62 80 64" fill="none" stroke={INK} strokeWidth="13" />
    <path d="M30 26C6 22 8 62 40 64M90 26C114 22 112 62 80 64" fill="none" stroke="#facc15" strokeWidth="6" />
    <path d="M28 14H92C92 52 82 76 60 76S28 52 28 14Z" fill="#facc15" {...line} />
    <path d="M52 74H68V94H52Z" fill="#f59e0b" {...line} /><path d="M36 94H84V108H36Z" fill={NAVY} {...line} />
    <path d="M40 22Q40 46 48 58" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".8" />
  </svg>
);
