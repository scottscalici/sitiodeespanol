import { useState } from 'react';
import { ForgePicture } from '../ForgeCardDecorations';
import Cup from '../cafe/Cup';
import PapelPicado from '../practicas/PapelPicado';
import Radio from '../radio/Radio';
import { countryColors } from '../../utils/countries';
import { PAPER } from '../../utils/grammarPages';

// The day's cards from the home page, small, as the apps on La Tele. Everything is in `em`,
// a tenth of the height of the box that holds one, or less in a narrow one.
export const ARTE_CSS = `
.ar { position: absolute; inset: 0; overflow: hidden; color: #1c1917; font-size: min(10cqh, 7.6cqw); }
.ar img { display: block; width: 100%; height: 100%; object-fit: cover; }
.ar-mid { display: flex; align-items: center; justify-content: center; }
.ar-forge > svg { position: absolute; left: 0; top: 50%; width: 100%; height: auto; min-height: 100%; transform: translateY(-50%); }
.ar-board { flex-direction: column; gap: .8em; background: linear-gradient(#1b1e25, #101217); }
.ar-flaps { display: flex; gap: .12em; }
.ar-flaps b { display: flex; align-items: center; justify-content: center; width: .92em; height: 1.45em; border-radius: .12em; background: linear-gradient(#2d313b 0 49%, #0b0c0f 49% 53%, #23262e 53%); color: #ffe08a; font: 700 1em/1 ui-monospace, Consolas, 'Liberation Mono', monospace; }
.ar-paper { background: #fdfaf3; }
.ar-banner { position: absolute; inset: 0 0 auto; padding: .42em 0; background: #0284c7; color: #fff; text-align: center; font-size: 1.15em; font-weight: 900; letter-spacing: .04em; line-height: 1; text-transform: uppercase; }
.ar-photo { position: absolute; left: 50%; top: 27%; height: 69%; width: 76%; padding: .3em; background: #fff; box-shadow: 0 .15em .5em rgba(0,0,0,.28); transform: translateX(-50%) rotate(-2deg); }
.ar-tabs { position: absolute; right: 0; top: 1em; bottom: 1em; width: 1.3em; display: flex; flex-direction: column; gap: .35em; }
.ar-tabs i { flex: 1; border-radius: .4em 0 0 .4em; background: #fff; box-shadow: inset 0 0 0 1px #d6d3d1; }
.ar-tabs i:first-child { background: #b91c1c; }
.ar-word { position: absolute; left: .9em; right: 1.8em; top: 12%; font-family: Georgia, serif; line-height: 1.25; }
.ar-word b { display: block; font-size: 1.85em; line-height: 1.1; }
.ar-word span { display: block; margin-top: .55em; font-size: 1.05em; }
.ar-word i { color: #b91c1c; }
.ar-frame { position: absolute; inset: .7em .8em; border-radius: .7em; padding: .45em; background: linear-gradient(145deg, #f1f5f9, #94a3b8 45%, #cbd5e1); }
.ar-white { position: relative; height: 100%; border-radius: .4em; background: #fdfdfd; padding: .8em .9em; color: #1d4ed8; font: 400 1.35em/1 'Permanent Marker', 'Comic Sans MS', cursive; }
.ar-white svg { position: absolute; left: .7em; right: .7em; bottom: .7em; width: calc(100% - 1.4em); height: 2.6em; }
.ar-curtain { position: absolute; top: 0; bottom: 0; width: 17%; background: repeating-linear-gradient(90deg, #7f1d1d 0 .5em, #a32424 .5em 1em); box-shadow: 0 0 1em rgba(0,0,0,.6); }
.ar-valance { position: absolute; inset: 0 0 auto; height: 1.5em; background: radial-gradient(circle at 50% 0, #a32424 68%, transparent 70%) 0 0 / 2.4em 1.7em; }
.ar-sleeve { position: relative; width: 6.6em; height: 6.6em; box-shadow: 0 .2em .8em rgba(0,0,0,.45); z-index: 1; background: #3b0764; }
.ar-disc { width: 6.2em; height: 6.2em; margin-left: -3.4em; border-radius: 50%; background: radial-gradient(circle, #17120f 0 4%, #f2c14e 5% 32%, #0b0a0a 33% 46%, #2b2725 47% 49%, #0b0a0a 50% 60%, #2b2725 61% 62%, #0b0a0a 63%); }
.ar-postal { position: absolute; inset: .7em .8em; padding: .4em; border-radius: .35em; background: #fdfbf5; box-shadow: 0 .2em .8em rgba(0,0,0,.35); transform: rotate(-1.5deg); }
.ar-flag { position: absolute; right: .9em; bottom: .9em; display: flex; width: 2.6em; height: 1em; box-shadow: 0 0 0 .1em #fff; }
.ar-flag i { flex: 1; }
.ar-note { position: absolute; left: 50%; top: 9%; width: 9em; height: 84%; padding: 1em .8em; background: #fef08a; box-shadow: 0 .3em .9em rgba(0,0,0,.35); transform: translateX(-50%) rotate(-3deg); font: 700 1em/1.25 Caveat, 'Patrick Hand', 'Comic Sans MS', cursive; color: #1e3a8a; }
.ar-note b { display: block; font-size: 1.9em; line-height: 1; color: #b91c1c; }
.ar-note span { display: block; margin-top: .45em; height: .12em; background: #1e3a8a; opacity: .35; }
.ar-red { position: absolute; inset: .8em .8em 0; padding: .9em 1em; background: #fffdf8 repeating-linear-gradient(transparent 0 1.75em, #bfdbfe 1.75em 1.85em); box-shadow: 0 .2em .8em rgba(0,0,0,.35); font: 700 1em/1 Caveat, 'Patrick Hand', 'Comic Sans MS', cursive; color: #1e3a8a; }
.ar-red p { margin: 0 0 .28em; font-size: 1.95em; line-height: .96; white-space: nowrap; }
.ar-red s { text-decoration-color: #dc2626; text-decoration-thickness: .1em; }
.ar-red b { color: #dc2626; }
.ar-letter { font-size: 5em; font-weight: 800; color: #fff; }
`;

const LINES = <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6h78M0 20h92M0 34h60" fill="none" stroke="#475569" strokeWidth="3" strokeLinecap="round" /></svg>;

function Foto({ src, children = null }) {
  const [broken, setBroken] = useState(false);
  return src && !broken ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : children;
}

const Prueba = () => <div className="ar ar-mid ar-board"><span className="ar-flaps" style={{ fontSize: '1.95em' }}>{[...'PRUEBA'].map((l, i) => <b key={i}>{l}</b>)}</span><span className="ar-flaps" style={{ fontSize: '1.15em' }}>{[...'HOY'].map((l) => <b key={l}>{l}</b>)}</span></div>;
const Curiosidad = ({ image }) => <div className="ar ar-paper"><span className="ar-banner">Curiosidad</span><div className="ar-photo"><Foto src={image} /></div></div>;
const Gramatica = () => <div className="ar" style={PAPER}><p className="ar-word m-0!"><b>gramática</b><span>1. <i>nuevo</i> para hoy</span><span>2. <i>repaso</i> de ayer</span></p><span className="ar-tabs"><i /><i /><i /></span></div>;
const Practica = () => <div className="ar ar-mid" style={{ background: 'linear-gradient(135deg, #7c3aed, #a21caf 55%, #0f172a)' }}><PapelPicado n={0} cuts={17} className="h-[94%] w-auto" /></div>;
const Pizarra = () => <div className="ar" style={{ background: '#dfe4d8' }}><div className="ar-frame"><div className="ar-white">Oraciones{LINES}</div></div></div>;
const Cafe = () => <div className="ar ar-mid" style={{ background: '#1d4a3a' }}><Cup kind="cortado" className="h-[98%] w-auto" /></div>;
const Cine = ({ image }) => <div className="ar" style={{ background: '#09090b' }}><Foto src={image} /><span className="ar-curtain" style={{ left: 0 }} /><span className="ar-curtain" style={{ right: 0 }} /><span className="ar-valance" /></div>;
const Musica = ({ image }) => <div className="ar ar-mid" style={{ background: 'linear-gradient(135deg, #9333ea, #6b21a8 55%, #0f172a)' }}><div className="ar-sleeve"><Foto src={image} /></div><div className="ar-disc" /></div>;
const Lectura = () => <div className="ar ar-mid" style={{ background: 'linear-gradient(135deg, #1e3a5f, #0f2238)' }}>
    <svg viewBox="0 0 80 64" aria-hidden="true" className="h-[84%] w-auto">
      <path d="M18 10a5 5 0 015-5h38v46H23a5 5 0 00-5 5z" fill="#c2413a" />
      <path d="M18 56a5 5 0 015-5h38v8H23a4 4 0 01-5-3z" fill="#f4ecd8" stroke="#c2413a" strokeWidth="2" />
      <path d="M29 17h22M29 24h14" stroke="#f2c14e" strokeWidth="3" strokeLinecap="round" />
    </svg>
  </div>;
const Escuchar = ({ data }) => <div className="ar ar-mid" style={{ background: '#e7d3ae' }}><Radio clip={data} share={1} className="h-[86%] w-auto" /></div>;
const Postal = ({ image, data }) => (
  <div className="ar" style={{ background: 'linear-gradient(135deg, #0e7490, #155e75)' }}>
    <div className="ar-postal"><Foto src={image} /><span className="ar-flag">{(countryColors(data?.[0]?.location || '') || ['#64748b', '#e2e8f0', '#64748b']).map((c, i) => <i key={i} style={{ background: c }} />)}</span></div>
  </div>
);
const Errores = () => <div className="ar" style={{ background: '#7f1d1d' }}><div className="ar-red"><p>yo <s>sabo</s> <b>sé</b></p><p>él <s>hació</s> <b>hizo</b></p></div></div>;
const Tarea = () => <div className="ar" style={{ background: 'linear-gradient(135deg, #475569, #1e293b)' }}><div className="ar-note"><b>Tarea</b><span /><span /><span style={{ width: '60%' }} /></div></div>;
const Otro = ({ label }) => <div className="ar ar-mid" style={{ background: 'linear-gradient(135deg, #0f766e, #134e4a)' }}><span className="ar-letter">{label.trim()[0]?.toUpperCase()}</span></div>;
const Forja = () => <div className="ar ar-forge" style={{ background: '#5a1d10' }}><ForgePicture lit /></div>;
const Cultura = ({ image }) => <div className="ar" style={{ background: '#0d8296' }}><Foto src={image} /></div>;

const ARTE = {
  evaluacion: Prueba, calentamiento: Forja, curiosidad: Curiosidad, gramatica: Gramatica, practica: Practica, oraciones: Pizarra, conversacion: Cafe,
  video: Cine, musica: Musica, lectura: Lectura, audio: Escuchar, cultura: Cultura, destacado: Postal, errores: Errores, cierre: Tarea,
};

export default function Arte({ item }) {
  const Card = ARTE[item.kind] || Otro;
  return <Card image={item.image} data={item.data} label={item.label} />;
}
