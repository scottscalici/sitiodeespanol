const plate = (r) => (
  <>
    <ellipse rx={r} ry={r * 0.32} fill="#fff" stroke="#c9c6bd" />
    <ellipse rx={r * 0.7} ry={r * 0.2} fill="#f1eee6" />
  </>
);
const croissant = (x, y) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-15 3C-14-10 14-10 15 3 12 6 9 4 7 0c-4-3-10-3-14 0-2 4-5 6-8 3Z" fill="#d98f3d" stroke="#8f5319" strokeWidth="1.200" />
    <path d="M-7-5l2 5M0-7v6M7-5L5 0" stroke="#8f5319" strokeWidth="1.300" fill="none" />
  </g>
);
const glass = (h, w, liquid, foam) => (
  <>
    <path d={`M${-w} ${-h}h${2 * w}l-3 ${h}h${-2 * w + 6}Z`} fill="#e8f3f5" fillOpacity=".75" stroke="#9db4b9" />
    <path d={`M${-w + 1} ${-h + 7}h${2 * w - 2}l-2.300 ${h - 9}h${-2 * w + 6.600}Z`} fill={liquid} />
    {foam && <path d={`M${-w + 1} ${-h + 5}h${2 * w - 2}l-.800 6h${-2 * w + 3.600}Z`} fill={foam} />}
  </>
);

// What the waiter brings, in order, one thing for each prompt practiced. All are
// drawn standing on 0,0.
export const ORDERS = [
  { name: 'un cortado', art: <>{plate(19)}{glass(27, 11, '#5a3218', '#e9c9a0')}</> },
  { name: 'dos medialunas', art: <>{plate(28)}{croissant(-8, -5)}{croissant(9, -1)}</> },
  { name: 'otro cortado, para tu compañero', art: <>{plate(19)}{glass(27, 11, '#5a3218', '#e9c9a0')}</> },
  { name: 'un vasito de soda', art: <>{glass(25, 9, '#bfe0ea')}<circle cx="-2" cy="-9" r="1.300" fill="#fff" /><circle cx="3" cy="-14" r="1.300" fill="#fff" /></> },
  { name: 'un alfajor', art: <>{plate(22)}<path d="M-14-4v-9a14 5 0 0 1 28 0v9a14 5 0 0 1-28 0Z" fill="#e3b878" stroke="#a87537" /><path d="M-14-6a14 5 0 0 0 28 0v-3a14 5 0 0 1-28 0Z" fill="#7b431b" /></> },
  { name: 'un jugo de naranja', art: <>{glass(38, 10, '#f39a1e')}<path d="M4-46 1-20" stroke="#d9483b" strokeWidth="2.500" /></> },
  { name: 'un tostado', art: <>{plate(27)}{[0, 1].map((i) => <g key={i} transform={`translate(${i * 12 - 9} ${i * 2 - 2})`}><path d="M-10 0 4-22 12 0Z" fill="#e2b06a" stroke="#9a6526" /><path d="M-8.500-3 11-3" stroke="#f6d35b" strokeWidth="3" /></g>)}</> },
  { name: 'la azucarera', art: <><path d="M-13-18h26l-3 18h-20Z" fill="#fdfdfb" stroke="#b9b6ad" /><path d="M-14-18a14 7 0 0 1 28 0Z" fill="#dfe5e6" stroke="#b9b6ad" /><circle cy="-27" r="3" fill="#b9b6ad" /></> },
  { name: 'una factura con membrillo', art: <>{plate(22)}<ellipse cy="-4" rx="15" ry="7" fill="#d98f3d" stroke="#8f5319" /><ellipse cy="-5.500" rx="7" ry="3" fill="#a81f2d" /></> },
  { name: 'una tetera', art: <><path d="M-15-20h30c3 12-2 20-7 20h-16c-5 0-10-8-7-20Z" fill="#3f7f8c" /><path d="M-13-20a13 7 0 0 1 26 0Z" fill="#54a0ae" /><path d="M16-14c9-1 8-9 12-9l-9 16Z" fill="#3f7f8c" /><path d="M-15-17c-13-2-11 13 0 12" fill="none" stroke="#3f7f8c" strokeWidth="3.500" /><circle cy="-28" r="2.500" fill="#2e626d" /></> },
  { name: 'una porción de tarta', art: <>{plate(24)}<path d="M-16-4 14-15v11L14 0Z" fill="#f7e3a5" stroke="#b98a3a" /><path d="M-16-4 14-15 16-12-12-2Z" fill="#fff6d8" /></> },
  { name: 'dulce de leche', art: <><path d="M-11-20h22v20h-22Z" fill="#8a4a1c" /><path d="M-11-14h22v8h-22Z" fill="#fff4da" /><path d="M-12-25h24v6h-24Z" fill="#c8a03e" /></> },
  { name: 'servilletas', art: <><path d="M-15-22h30V0h-30Z" fill="#c4cbce" stroke="#8b9498" /><path d="M-10-28h20v14h-20Z" fill="#fff" stroke="#d6d6d0" /></> },
  { name: 'un florero', art: <><path d="M-6-16h12l3 10-3 6H-6l-3-6Z" fill="#5a87b8" /><path d="M0-16v-18M0-22l7-8" stroke="#3f7d4e" strokeWidth="2.500" fill="none" />{[[0, -38], [8, -32]].map(([x, y]) => <g key={x} fill="#e2574c">{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={x + 4 * Math.cos((a * Math.PI) / 180)} cy={y + 4 * Math.sin((a * Math.PI) / 180)} r="3" />)}<circle cx={x} cy={y} r="2.500" fill="#f6d35b" /></g>)}</> },
  { name: 'una masita de chocolate', art: <>{plate(18)}<path d="M-9-12H9V-2H-9Z" fill="#4b2412" /><path d="M-9-12-5-15h18l-4 3Z" fill="#6d3a20" /></> },
];

// Where each one goes on the table, so that the first ones have room around them.
export const SPOTS = [[-62, 26], [6, 38], [70, 24], [-16, 8], [-112, 6], [118, 4], [58, -8], [-40, -26], [-78, -14], [22, -28], [-128, -12], [96, -22], [-2, -44], [66, -40], [-64, -40]];
