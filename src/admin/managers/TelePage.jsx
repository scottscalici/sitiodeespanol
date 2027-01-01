import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import '@fontsource-variable/gabarito/index.css';
import Arte, { ARTE_CSS } from '../../components/tele/Arte';
import Fondo from '../../components/tele/Fondo';
import Pantalla from '../../components/tele/Pantallas';
import Plan from '../../components/tele/Plan';
import { Marcas, TemaFondo, TemaLuces } from '../../components/tele/Tema';
import { useActiveTheme } from '../../context/ThemeContext';
import useTele from '../../hooks/useTele';
import { loadGoogleFont } from '../../utils/loadGoogleFont';
import { COURSE_OF, REFRANES, clock, countdown, dateOf, dayName, isAside, meetingOf, phaseAt, pruebaAt, runAt } from '../../utils/tele';
import { fetchPlaces, placeFor } from '../../utils/telePlaces';

const MIN = 60 * 1000;
const IDLE = 6000; // how long the teacher's bar stays after the mouse stops

// The settings, and what the teacher did last, stay in this browser: a reload in the
// middle of class changes nothing. What the plan is goes with the day (useTele).
const KEY = 'laTele';
const load = () => {
  try {
    return { settings: { auto: true, place: '' }, anchor: null, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { settings: { auto: true, place: '' }, anchor: null };
  }
};
const keep = (more) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...load(), ...more }));
  } catch { /* it lasts until the page is reloaded */ }
};

// Everything is measured in `u`: a screen is 270 tall, and 480 wide or more.
const measure = () => {
  const { innerWidth: w, innerHeight: h } = window;
  if (w < h) return { u: w / 276, width: 276, height: Math.ceil((h * 276) / w), tall: true };
  const u = Math.min(w / 480, h / 270);
  return { u, width: Math.ceil(w / u), height: Math.ceil(h / u), tall: false };
};

function Tile({ item, onPick }) {
  const now = item.state === 'ahora';
  const done = item.state === 'hecho';
  return (
    <li className={`tl-tile tl-${item.state}`}>
      <button type="button" onClick={onPick} aria-current={now ? 'step' : undefined} aria-label={`${item.label}${item.title ? `: ${item.title}` : ''}${done ? ', hecho' : ''}`}>
        <span className="tl-art"><Arte item={item} />{done && <span className="tl-done"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 13l4.500 4.500L19 7" /></svg></span>}</span>
        <span className="tl-name">{item.label}</span>
        {!done && (now || item.from) && <span className="tl-time">{now ? 'ahora' : clock(item.from)}</span>}
      </button>
    </li>
  );
}

// How long until the exam opens, on every screen until it does.
function Timer({ left, whole }) {
  const part = Math.max(0, Math.min(1, left / whole));
  return (
    <div className="tl-timer" role="timer" aria-label={`La prueba empieza en ${countdown(left)}`}>
      <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="5" /><circle cx="18" cy="18" r="15" fill="none" stroke="#ffb238" strokeWidth="5" strokeDasharray={`${part * 94.25} 94.25`} transform="rotate(-90 18 18)" /></svg>
      <span>Prueba en <b>{countdown(left)}</b></span>
    </div>
  );
}

const CSS = `
.tl { font-family: 'Gabarito Variable', system-ui, sans-serif; color: #fff; text-align: left; background: linear-gradient(#26345f, #7c5a80 55%, #e39a6c); overflow: hidden; font-variant-numeric: tabular-nums; }
.tl-bg, .tl-bg img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.tl-shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(8,11,26,.78), rgba(8,11,26,.42) 38%, transparent 66%), linear-gradient(0deg, rgba(8,11,26,.94) 8%, rgba(8,11,26,.72) 34%, transparent 58%); }
.tl-say { position: absolute; left: calc(var(--u) * 14); top: calc(var(--u) * 11); width: calc(var(--u) * 250); height: calc(var(--u) * 138); display: flex; flex-direction: column; align-items: flex-start; }
.tl-clock { margin: 0; font-size: calc(var(--u) * 30); line-height: .9; font-weight: 600; letter-spacing: -.02em; }
.tl-date { margin: calc(var(--u) * 5) 0 0; font-size: calc(var(--u) * 9.2); line-height: 1; font-weight: 500; }
.tl .tl-big { margin: auto 0 0; font-family: inherit; font-size: calc(var(--u) * 25); line-height: 1; font-weight: 800; letter-spacing: -.02em; text-wrap: balance; overflow-wrap: anywhere; }
.tl-big b { color: #ffc65c; font-weight: 800; }
.tl .tl-mid { font-size: calc(var(--u) * 20); }
.tl-sub { margin: calc(var(--u) * 3.500) 0 0; font-size: calc(var(--u) * 9.4); line-height: 1.2; font-weight: 500; text-wrap: balance; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.tl-left { display: flex; align-items: center; gap: calc(var(--u) * 7); margin-top: calc(var(--u) * 7); min-height: calc(var(--u) * 18); }
.tl-count { font-size: calc(var(--u) * 21); line-height: .85; font-weight: 700; color: #ffc65c; }
.tl-btn { display: inline-flex; align-items: center; min-height: max(44px, calc(var(--u) * 16)); padding: 0 calc(var(--u) * 8); border-radius: 999px; background: rgba(255,255,255,.17); font-size: calc(var(--u) * 7.8); font-weight: 700; color: #fff; white-space: nowrap; }
.tl-btn:hover { background: #fff; color: #10152b; }
.tl-btn:disabled { opacity: .45; pointer-events: none; }
.tl-main { background: #ffc65c; color: #1d1733; }
.tl-list { margin: calc(var(--u) * 5) 0 0; padding: 0; list-style: none; font-size: calc(var(--u) * 8.6); line-height: 1.2; display: flex; flex-direction: column; gap: calc(var(--u) * 2.5); }
.tl-list b { color: #ffc65c; }
.tl-row { position: absolute; left: calc(var(--u) * 14); right: calc(var(--u) * 14); top: calc(var(--u) * 157); margin: 0; padding: 0; list-style: none; display: flex; align-items: flex-start; gap: calc(var(--u) * 4.5); }
.tl-tile { flex: 1 1 0; min-width: 0; max-width: calc(var(--u) * 62); transition: flex-grow .5s cubic-bezier(.2, .8, .2, 1), max-width .5s cubic-bezier(.2, .8, .2, 1); }
.tl-ahora { flex: 0 0 calc(var(--u) * 96); max-width: none; margin: 0 calc(var(--u) * 3); }
.tl-hecho { flex-grow: .5; max-width: calc(var(--u) * 26); }
.tl-tile button { display: block; width: 100%; text-align: left; color: inherit; }
.tl-art { position: relative; display: block; width: 100%; height: calc(var(--u) * 35); container-type: size; border-radius: calc(var(--u) * 5); overflow: hidden; transition: height .5s cubic-bezier(.2, .8, .2, 1), margin .5s cubic-bezier(.2, .8, .2, 1), transform .22s cubic-bezier(.2, .9, .3, 1.15), box-shadow .22s; transform-origin: 50% 100%; margin-top: calc(var(--u) * 27); box-shadow: 0 calc(var(--u) * 2) calc(var(--u) * 7) rgba(0,0,0,.45); }
.tl-ahora .tl-art { height: calc(var(--u) * 62); margin-top: 0; border-radius: calc(var(--u) * 7); box-shadow: 0 calc(var(--u) * 5) calc(var(--u) * 18) rgba(0,0,0,.6); outline: calc(var(--u) * 1.5) solid #fff; outline-offset: calc(var(--u) * 1.5); }
.tl-done { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(10,13,30,.66); color: #fff; }
.tl-done svg { width: calc(var(--u) * 14); }
.tl-name, .tl-time { position: relative; }
.tl-name { margin-top: calc(var(--u) * 4.5); font-size: calc(var(--u) * var(--name)); line-height: 1.1; font-weight: 700; hyphens: auto; overflow-wrap: break-word; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.tl-ahora .tl-name { margin-top: calc(var(--u) * 5.5); font-size: calc(var(--u) * (var(--name) + 1)); -webkit-line-clamp: 1; }
.tl-hecho .tl-name { display: none; }
.tl-time { display: block; margin-top: calc(var(--u) * 1); font-size: calc(var(--u) * 7.6); line-height: 1.1; font-weight: 500; color: #ffdc9c; }
.tl-foot { position: absolute; z-index: 3; left: calc(var(--u) * 14); right: calc(var(--u) * 14); bottom: calc(var(--u) * 5); display: flex; align-items: center; gap: calc(var(--u) * 6); font-size: calc(var(--u) * 7.6); line-height: 1; font-weight: 600; }
.tl-bar { flex: 1; height: calc(var(--u) * 2.4); border-radius: 99px; background: rgba(255,255,255,.24); overflow: hidden; }
.tl-bar i { display: block; height: 100%; background: #ffc65c; }
.tl-marcas { flex: 1; display: flex; align-items: center; justify-content: space-between; font-size: calc(var(--u) * 9); }
.tl-marcas span { display: block; transition: opacity .6s, transform .6s; }
.tl-marcas svg { display: block; width: calc(var(--u) * 10); height: calc(var(--u) * 11.5); }
.tl-marcas .tl-ida { opacity: .28; filter: grayscale(1); transform: scale(.62); }
.tl-noche { position: absolute; inset: 0; background: linear-gradient(rgba(7,11,36,.78), rgba(20,26,78,.52) 50%, rgba(70,28,70,.45)); }
.tl-luces { position: absolute; left: 0; top: 0; height: 48px; transform-origin: 0 0; }
.tl-keys { display: flex; gap: max(4px, calc(var(--u) * 1.5)); }
.tl-keys button { min-width: max(40px, calc(var(--u) * 13)); height: max(40px, calc(var(--u) * 13)); padding: 0 calc(var(--u) * 4); border-radius: 999px; background: rgba(255,255,255,.17); font-size: max(13px, calc(var(--u) * 6)); font-weight: 700; }
.tl-keys button:hover { background: rgba(255,255,255,.34); }
.tl-right { position: absolute; right: calc(var(--u) * 14); top: calc(var(--u) * 11); display: flex; flex-direction: column; align-items: flex-end; gap: calc(var(--u) * 5); }
.tl-timer { display: inline-flex; align-items: center; gap: calc(var(--u) * 4); padding: calc(var(--u) * 3) calc(var(--u) * 7) calc(var(--u) * 3) calc(var(--u) * 3); border-radius: 99px; background: rgba(10,13,30,.8); font-size: calc(var(--u) * 9); line-height: 1; font-weight: 600; white-space: nowrap; }
.tl-timer svg { width: calc(var(--u) * 14); }
.tl-timer b { color: #ffc65c; font-weight: 800; }
.tl [hidden] { display: none; }
.tl-place { margin: 0; max-width: calc(var(--u) * 190); text-align: right; font-size: calc(var(--u) * 8.4); font-weight: 700; line-height: 1.2; text-shadow: 0 1px 6px rgba(0,0,0,.8); }
.tl-place small { display: block; font-size: max(10px, calc(var(--u) * 4)); font-weight: 500; opacity: .85; }
.tl-postal { position: absolute; z-index: 1; right: calc(var(--u) * 16); top: calc(var(--u) * 63); width: calc(var(--u) * 92); padding: calc(var(--u) * 3); border-radius: calc(var(--u) * 2); background: #fffdf6; color: #1c1917; text-align: left; transform: rotate(2.5deg); box-shadow: 0 calc(var(--u) * 3) calc(var(--u) * 12) rgba(0,0,0,.5); transition: transform .22s cubic-bezier(.2, .9, .3, 1.15), box-shadow .22s; }
.tl-postal img { display: block; width: 100%; height: calc(var(--u) * 52); object-fit: cover; border-radius: calc(var(--u) * 1); background: #0e7490; }
.tl-postal span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin: calc(var(--u) * 2.5) calc(var(--u) * 1) 0; font-size: calc(var(--u) * 8); line-height: 1.12; font-weight: 700; }
.tl-postal small { display: block; font-size: calc(var(--u) * 6); font-weight: 600; color: #0e7490; }
.tl-class { position: absolute; z-index: 4; left: 50%; top: calc(var(--u) * 5); transform: translateX(-50%); display: flex; align-items: center; gap: 4px; padding: 5px; border-radius: 99px; background: #fff; color: #10152b; font-size: 15px; font-weight: 700; white-space: nowrap; box-shadow: 0 4px 20px rgba(0,0,0,.35); transition: opacity .3s, visibility .3s; }
.tl-class button { min-width: 40px; min-height: 40px; padding: 0 12px; border-radius: 99px; }
.tl-class button:hover { background: #e2e6f2; }
.tl-class button[aria-pressed=true] { background: #10152b; color: #fff; }
.tl-class button:disabled { opacity: .3; }
.tl-class .tl-now { background: #ffc65c; }
.tl-idle:not(:focus-within) { opacity: 0; visibility: hidden; }
.tl button:focus-visible, .tl a:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
.tl .tl-class button:focus-visible { outline-color: #0369a1; outline-offset: 1px; }

.tl-app { position: absolute; z-index: 2; inset: calc(var(--u) * 11) calc(var(--u) * 24) calc(var(--u) * 27); display: flex; flex-direction: column; padding: calc(var(--u) * 7) calc(var(--u) * 10) calc(var(--u) * 9); border-radius: calc(var(--u) * 9); background: rgba(12,16,36,.95); box-shadow: 0 calc(var(--u) * 6) calc(var(--u) * 30) rgba(0,0,0,.6); }
.tl-head { display: flex; align-items: center; gap: calc(var(--u) * 6); min-height: calc(var(--u) * 20); }
.tl-head h2 { font-family: inherit; font-size: calc(var(--u) * 15); line-height: 1; font-weight: 800; }
.tl-head > :nth-last-child(2) { margin-left: auto; }
.tl-head .tl-count { font-size: calc(var(--u) * 17); }
.tl-body { flex: 1; min-height: 0; display: flex; flex-direction: column; padding-top: calc(var(--u) * 6); }
.tl-sub-row { display: flex; align-items: center; gap: calc(var(--u) * 6); margin-bottom: calc(var(--u) * 5); font-size: calc(var(--u) * 8); font-weight: 600; }
.tl-sub-row p { margin: 0; }
.tl-tabs { display: flex; gap: calc(var(--u) * 2); padding: calc(var(--u) * 1.5); border-radius: 99px; background: rgba(255,255,255,.13); }
.tl-tabs button { min-height: max(40px, calc(var(--u) * 13)); padding: 0 calc(var(--u) * 7); border-radius: 99px; font-weight: 700; }
.tl-tabs button[aria-pressed=true] { background: #fff; color: #10152b; }
.tl-qs { flex: 1; min-height: 0; margin: 0; padding: 0; list-style: none; display: grid; grid-template: repeat(var(--rows), minmax(0, 1fr)) / 1fr 1fr; grid-auto-flow: column; gap: calc(var(--u) * 2) calc(var(--u) * 8); }
.tl-qs li { min-height: 0; max-height: calc(var(--u) * 54); }
.tl-q { display: grid; grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.1fr); align-content: center; align-items: center; column-gap: calc(var(--u) * 4); width: 100%; height: 100%; padding: 0 calc(var(--u) * 5); border-radius: calc(var(--u) * 3); background: rgba(255,255,255,.1); text-align: left; font-size: calc(var(--u) * 8.4); line-height: 1.1; font-weight: 700; }
.tl-q:hover { background: rgba(255,255,255,.17); }
.tl-n { min-width: calc(var(--u) * 9); font-size: .8em; font-weight: 600; opacity: .75; }
.tl-front { grid-column: 2; overflow-wrap: anywhere; }
.tl-long { grid-template-columns: auto minmax(0, 1.2fr) minmax(0, 1fr); }
.tl-hint { font-size: .84em; line-height: 1; font-weight: 500; color: #b5d9ff; }
.tl-back { min-height: 1.2em; border-bottom: max(1.5px, calc(var(--u) * .5)) dashed rgba(255,255,255,.5); color: #ffc65c; overflow-wrap: anywhere; }
.tl-on { border-color: transparent; }
.tl-note { grid-column: 2 / -1; margin-top: calc(var(--u) * 1.2); font-size: .74em; font-weight: 500; opacity: .86; }
.tl-few .tl-q { font-size: calc(var(--u) * 9.6); }
.tl-tools { display: flex; align-items: center; gap: calc(var(--u) * 3); margin-left: auto; }
.tl-tools .tl-btn { padding: 0 calc(var(--u) * 6.5); }
.tl-tools span { white-space: nowrap; }
.tl-title { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(var(--u) * 5); text-align: center; font-size: calc(var(--u) * 13); font-weight: 500; line-height: 1.2; }
.tl-title h1 { font-family: inherit; font-size: calc(var(--u) * 30); line-height: 1.02; font-weight: 800; text-wrap: balance; letter-spacing: -.02em; }
.tl-title p { margin: 0; }
.tl-title strong { font-size: calc(var(--u) * 62); line-height: .95; font-weight: 700; color: #ffc65c; letter-spacing: -.02em; }
.tl-split { flex: 1; min-height: 0; display: grid; grid-template-columns: 1.1fr 1fr; gap: calc(var(--u) * 14); align-items: center; }
.tl-pic { height: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; }
.tl-pic img { max-width: 100%; max-height: 100%; border-radius: calc(var(--u) * 5); object-fit: contain; }
.tl-pic-art { position: relative; width: calc(var(--u) * 208); height: calc(var(--u) * 130); container-type: size; border-radius: calc(var(--u) * 7); overflow: hidden; }
.tl-pic-art img { max-width: none; max-height: none; border-radius: 0; object-fit: cover; }
.tl-read { max-height: 100%; overflow-y: auto; font-size: calc(var(--u) * 10); line-height: 1.35; font-weight: 500; }
.tl-read h1 { font-family: inherit; font-size: calc(var(--u) * 19); line-height: 1.05; font-weight: 800; letter-spacing: -.01em; text-wrap: balance; }
.tl-read p, .tl-read ul { margin: calc(var(--u) * 6) 0 0; }
.tl-read ul { padding-left: 1.1em; list-style: disc; }
.tl-read .tl-list { padding: 0; list-style: none; font-size: 1em; }
.tl-soft { font-size: .86em; color: #cfe3ff; }
.tl-dict { flex: 1; min-height: 0; overflow-y: auto; display: grid; align-content: safe center; border-radius: calc(var(--u) * 5); background: #fdfaf3; color: #292524; padding: calc(var(--u) * 10) calc(var(--u) * 14); font: 400 calc(var(--u) * 14.5)/1.35 Georgia, serif; }
.tl-dict ol { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: calc(var(--u) * 6); }
.tl-dict > ol > li > b { color: #78716c; } .tl-dict > ol > li > i { color: #b91c1c; font-size: .85em; }
.tl-video { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: calc(var(--u) * 9); }
.tl-video > :first-child { width: min(100%, calc(var(--u) * 300)) !important; }
.tl-boards { flex: 1; min-height: 0; overflow-y: auto; display: grid; gap: calc(var(--u) * 10); }
@media (hover: hover) {
  .tl-postal:hover { transform: scale(1.12); box-shadow: 0 calc(var(--u) * 5) calc(var(--u) * 20) rgba(0,0,0,.65); }
  .tl-tile button:hover .tl-art { transform: scale(1.5); z-index: 5; box-shadow: 0 0 0 calc(var(--u) * 1) #fff, 0 calc(var(--u) * 4) calc(var(--u) * 14) rgba(0,0,0,.6); }
  .tl-ahora button:hover .tl-art { transform: scale(1.06); box-shadow: 0 calc(var(--u) * 5) calc(var(--u) * 18) rgba(0,0,0,.6); }
  .tl-hecho button:hover .tl-done { opacity: 0; }
  .tl-row > :first-child .tl-art { transform-origin: 0 100%; } .tl-row > :last-child .tl-art { transform-origin: 100% 100%; }
}
.tl-tile button:focus-visible .tl-art { transform: scale(1.25); z-index: 5; }
@media (prefers-reduced-motion: no-preference) {
  .tl-bg img + img, .tl-bg img:only-child { animation: tl-fade 1s ease-out; }
  .tl-in { animation: tl-in .5s cubic-bezier(.2, .8, .2, 1); }
  .tl-app { animation: tl-app .28s cubic-bezier(.2, .8, .2, 1); }
}
@keyframes tl-fade { from { opacity: 0; } }
@keyframes tl-in { from { opacity: 0; transform: translateY(calc(var(--u) * 6)); } }
@keyframes tl-app { from { opacity: 0; transform: translateY(calc(var(--u) * 30)) scale(.55); } }
@media (prefers-reduced-motion: reduce) { .tl * { transition: none !important; } }
.tl-tall { overflow-y: auto; }
.tl-tall .tl-bg, .tl-tall .tl-shade { position: fixed; }
.tl-tall .tl-say { position: relative; left: 0; top: 0; width: auto; height: auto; min-height: calc(var(--u) * 200); margin: calc(var(--u) * 40) calc(var(--u) * 14) 0; }
.tl-tall .tl-row { position: relative; inset: auto; flex-wrap: wrap; margin: calc(var(--u) * 14) calc(var(--u) * 14) calc(var(--u) * 30); }
.tl-tall .tl-tile { flex: 0 0 calc(var(--u) * 58); max-width: none; }
.tl-tall .tl-postal { position: relative; inset: auto; display: block; margin: 0 auto calc(var(--u) * 20); width: calc(var(--u) * 190); }
.tl-tall .tl-postal img { height: calc(var(--u) * 105); }
.tl-tall .tl-foot { position: relative; inset: auto; margin: 0 calc(var(--u) * 14) calc(var(--u) * 14); flex-wrap: wrap; }
.tl-tall .tl-place { display: none; }
.tl-tall .tl-right { top: calc(var(--u) * 78); }
.tl-tall .tl-app { position: fixed; inset: 0; border-radius: 0; overflow-y: auto; padding-bottom: calc(var(--u) * 14); padding-top: 56px; }
.tl-tall .tl-head, .tl-tall .tl-sub-row, .tl-tall .tl-tools { flex-wrap: wrap; }
.tl-tall .tl-body { flex: none; }
.tl-tall .tl-qs { grid-template: none / 1fr; grid-auto-flow: row; grid-auto-rows: minmax(48px, auto); flex: none; }
.tl-tall .tl-split { grid-template-columns: 1fr; }
.tl-tall .tl-class { position: fixed; top: 4px; padding: 3px; font-size: 13px; width: max-content; max-width: calc(100vw - 8px); flex-wrap: wrap; justify-content: center; border-radius: 22px; }
.tl-tall .tl-art { margin-top: 0; }
.tl-tall .tl-app ~ .tl-foot { display: none; }
.tl-tall .tl-class button { padding: 0 8px; min-width: 34px; }
${ARTE_CSS}`;

const greeting = (hour) => (hour < 12 ? 'Buenos días.' : hour < 19 ? 'Buenas tardes.' : 'Buenas noches.');
const exam = ({ label, oral }) => `${label}${oral ? ' (oral)' : ''}`;

// La Tele: one screen for the whole class, on the projector. The clock, what the class is
// doing and for how long, and the rest of the day as apps on a TV. It finds the class, its
// day and its activities by itself. Nothing about a student ever goes on it.
export default function TelePage() {
  const [saved] = useState(load);
  const [settings, setSettings] = useState(saved.settings);
  const [anchor, setAnchor] = useState(saved.anchor); // { id: class, key, since, extra }
  const [shift, setShift] = useState(0); // a rehearsal moves the clock
  const [now, setNow] = useState(() => Date.now());
  const [size, setSize] = useState(measure);
  const [open, setOpen] = useState(false); // the plan
  const [app, setApp] = useState(null); // the app that is open: { key, at }
  const [idle, setIdle] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(false);
  const [places, setPlaces] = useState([]); // the photos there are
  const page = useRef(null);

  const t = now + shift;
  const { times, session, items, ahead, setItems, save, failed, none } = useTele(t);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    const resize = () => setSize(measure());
    window.addEventListener('resize', resize);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', resize);
    };
  }, []);

  useEffect(() => {
    loadGoogleFont('Permanent Marker', [400]);
    loadGoogleFont('Caveat', [600, 700]);
    let timer;
    const stir = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), IDLE);
    };
    stir();
    const events = ['pointermove', 'pointerdown', 'keydown'];
    events.forEach((e) => window.addEventListener(e, stir));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, stir));
    };
  }, []);

  useEffect(() => {
    fetchPlaces().then(setPlaces).catch((err) => console.error('Error loading the photos:', err));
  }, []);

  // The projector shouldn't go to sleep in the middle of class.
  useEffect(() => {
    let lock;
    const ask = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      document.removeEventListener('visibilitychange', ask);
      lock?.release?.().catch(() => {});
    };
  }, []);

  // The theme of the day on screen, so a class looked at ahead of time shows its own.
  const { resolveThemeForDate } = useActiveTheme() || {};
  const theme = session ? resolveThemeForDate?.(session.date) : null;
  const tema = theme?.tele || {};

  const phase = session && phaseAt(t, session);
  const shown = items?.filter((i) => !i.hidden && !isAside(i));
  const postal = items?.find((i) => !i.hidden && isAside(i));
  const opensAt = shown ? pruebaAt(shown, session) : null;
  const run = shown && runAt(Math.max(t, session.start), shown, session, anchor?.id === session.id ? anchor : null, settings.auto, opensAt);
  const current = run && run.rows[run.index];
  // When the exam opens, it takes the place of whatever was open.
  const opened = run && [...run.rows, postal].find((x) => x && x.key === app?.key && !(settings.auto && opensAt && app.at < opensAt && t >= opensAt && x.kind !== 'evaluacion'));

  const put = (next) => {
    setAnchor(next);
    if (!shift) keep({ anchor: next });
  };
  const openApp = (key) => setApp({ key, at: t });
  const start = (key) => phase === 'clase' && put({ id: session.id, key, since: Math.max(t, session.start), extra: 0 });
  // Opening a later activity moves the class on to it. One that's done just opens, to look back.
  const pick = (key) => {
    if (shown.findIndex((x) => x.key === key) > run.index) start(key);
    openApp(key);
  };
  // The arrows move the class along, and the app on screen with it.
  const go = (i) => {
    if (!shown?.[i]) return;
    start(shown[i].key);
    if (opened) openApp(shown[i].key);
  };
  const move = (by) => go((opened && !isAside(opened) ? shown.indexOf(shown.find((x) => x.key === opened.key)) : run.index) + by);
  const more = () => {
    if (!run || phase !== 'clase' || run.index === run.rows.length - 1) return;
    const { key, since, extra, until } = run.current;
    if (until === null) put({ id: session.id, key, since: t, extra: 5 });
    else put({ id: session.id, key, since, extra: extra + 5 + (t > until ? Math.ceil((t - until) / MIN) : 0) });
  };
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : page.current?.requestFullscreen?.())?.catch?.(() => {});
  const close = async () => {
    if (!dirty) return setOpen(false);
    setSaving(true);
    setProblem(false);
    try {
      await save();
      setDirty(false);
      setOpen(false);
    } catch (err) {
      console.error('Error saving the plan:', err);
      setProblem(true);
    }
    return setSaving(false);
  };
  // Another class, from its bell. It only moves this screen's clock.
  const look = (section, date) => {
    const block = section && times.blocks.find((b) => b.section?.trim().toUpperCase() === section);
    setAnchor(block ? null : load().anchor);
    setApp(null);
    setShift(block ? new Date(`${date}T${block.start.padStart(5, '0')}:00`).getTime() - now : 0);
  };
  const near = (section, steps) => meetingOf(times?.calendar, section, steps === undefined ? dateOf(now) : session.date, steps);

  const keys = useRef(null);
  useEffect(() => {
    keys.current = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (open) {
        if (e.key === 'Escape') close();
        return;
      }
      if (e.key === 'Escape') setApp(null);
      if (e.target.closest?.('a, button, input, select') && (e.key === 'Enter' || e.key === ' ')) return;
      const act = {
        ArrowRight: () => move(1), PageDown: () => move(1), ArrowLeft: () => move(-1), PageUp: () => move(-1),
        '+': more, f: full, F: full, p: () => setOpen(true), P: () => setOpen(true),
        Enter: () => (opened ? opened.href && window.open(opened.href, '_blank', 'noopener') : phase === 'clase' && openApp(current.key)),
      }[e.key];
      if (!act || !run) return;
      e.preventDefault();
      act();
    };
  });
  useEffect(() => {
    const listen = (e) => keys.current(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const hour = new Date(t).getHours();
  const part = session ? Math.max(0, Math.min(1, (t - session.start) / (session.end - session.start))) : 0.5;
  const today = dateOf(t);
  const turn = (session?.dia || 0) + (phase === 'fin' ? shown?.length || 0 : phase === 'clase' && run ? run.index : 0);
  // Nothing until the day is known, or a photo of another country would show first.
  const place = (items || failed || none) && placeFor(places, settings.place, items?.find(isAside)?.data.map((d) => d.location).join(' '), turn);
  const waiting = opensAt && t < opensAt && opensAt - t < 60 * MIN;
  const soon = session && session.start - t < 60 * MIN;
  // A theme's own sayings all take turns; of the usual ones there is one a day.
  const refran = tema.dichos?.length
    ? [tema.dichos[Math.floor(t / 40000) % tema.dichos.length]].map(({ inicio, resto, nota }) => [inicio, resto, nota])[0]
    : REFRANES[(session?.dia || 0) % REFRANES.length];
  // The more activities left, the narrower each one, and "Calentamiento" still has to fit.
  const left = run ? run.rows.length - (phase === 'antes' ? 0 : run.index) : 1;
  const nameSize = size.tall ? 7 : Math.max(4.8, Math.min(7.4, (size.width - 28 - 26 * (run ? run.rows.length - left : 0) - 102) / Math.max(left - 1, 1) / 7.3));
  const late = run?.current.until && t > run.current.until && run.index < run.rows.length - 1;
  const saying = phase === 'antes' && Math.floor(t / 20000) % 2 === 1; // the greeting and the saying take turns
  const nextDay = ahead?.next && dayName(ahead.next.fecha, { weekday: 'long' });

  const homework = ahead && (
    <ul className="tl-list">
      <li>{ahead.homework ? <><b>Tarea para el {dayName(ahead.homework.date)}:</b> {ahead.homework.titles.join(', ')}</> : 'No hay tarea.'}</li>
      {ahead.exam && <li><b>Próxima prueba:</b> {exam(ahead.exam)}, {dayName(ahead.exam.date)}</li>}
    </ul>
  );

  // The clock works unseen. Only the wait for the exam is counted down, and five minutes that the
  // teacher put on an activity without a clock of its own.
  const cuenta = run?.current.until && phase === 'clase' && !current.minutes && current.kind !== 'cierre' && <span className="tl-count" role="timer" aria-label={`${late ? 'Pasados' : 'Quedan'} ${countdown(run.current.until - t)}`}>{late ? '+' : ''}{countdown(run.current.until - t)}</span>;

  // After a click, Enter goes back to opening the activity instead of pressing that button again.
  const letGo = (e) => e.detail > 0 && !open && e.target.closest('button')?.blur();

  return (
    <div ref={page} onClick={letGo} className={`tl fixed inset-0 z-20 ${size.tall ? 'tl-tall' : ''}`} style={{ '--u': `${size.u}px`, '--w': size.width }}>
      <style>{CSS}</style>
      <Fondo place={place} />
      <TemaFondo theme={theme} phase={phase} part={phase === 'clase' ? part : 0} turn={run?.index} quiet={Boolean(opened) || current?.kind === 'evaluacion' || phase !== 'clase'} />
      <div className="tl-shade" aria-hidden="true" />
      {!opened && <TemaLuces theme={theme} u={size.u} />}

      {times && session && !opened && (
        <nav aria-label="Clases" className={`tl-class font-sans ${idle && !open ? 'tl-idle' : ''}`}>
          {Object.keys(COURSE_OF).map((s) => <button key={s} type="button" aria-pressed={s === session.section} onClick={() => look(s, near(s).fecha)}>{s}</button>)}
          <button type="button" aria-label="Clase anterior" disabled={!near(session.section, -1)} onClick={() => look(session.section, near(session.section, -1).fecha)}>‹</button>
          <span>día {session.dia}</span>
          <button type="button" aria-label="Clase siguiente" disabled={!near(session.section, 1)} onClick={() => look(session.section, near(session.section, 1).fecha)}>›</button>
          {shift !== 0 && <><button type="button" onClick={() => setShift((s) => s + 5 * MIN)}>Adelantar 5 min</button><button type="button" className="tl-now" onClick={() => look(null)}>Volver a ahora</button></>}
        </nav>
      )}

      {!opened && (
        <div className="tl-right">
          {waiting && current.kind !== 'evaluacion' && <Timer left={opensAt - t} whole={Math.max(opensAt - session.start, 1)} />}
          {place && <p className="tl-place">{place.name}{place.by && <small>Foto: {place.by}</small>}</p>}
        </div>
      )}

      <main className="tl-say" hidden={Boolean(opened)}>
        <p className="tl-clock">{clock(t)}</p>
        <p className="tl-date">{dayName(today)}{session && session.date === today ? ` · día ${session.dia} · ${session.section}` : ''}</p>

        {failed && <p className="tl-sub" role="alert">No se pudo cargar el horario. Revisa tu conexión y recarga la página.</p>}
        {none && <><h1 className="tl-big m-0! mt-auto! text-inherit!">No hay más clases.</h1><p className="tl-sub">El calendario no tiene más días de clase.</p></>}
        {!failed && !none && !items && <p className="tl-sub mt-auto!">Encendiendo la tele...</p>}

        {items && phase === 'antes' && (
          <div key={saying ? 'refran' : 'hola'} className="tl-in mt-auto">
            {saying
              ? <><p className="tl-big tl-mid m-0!"><b>{refran[0]}</b> {refran[1]}</p><p className="tl-sub">{refran[2]}</p></>
              : <h1 className="tl-big m-0! text-inherit!">{tema.saludo || greeting(hour)}<br />{soon ? <>¿Qué hay <b>hoy</b>?</> : <>Próxima clase: <b>{session.section}</b></>}</h1>}
          </div>
        )}
        {items && phase === 'antes' && (
          <div className="tl-left">
            <span className="tl-sub mt-0!">{soon ? 'Empezamos' : `${dayName(session.date)},`} a las {clock(session.start)}</span>
          </div>
        )}

        {items && phase === 'clase' && (
          <div key={current.key} className="tl-in mt-auto">
            <h1 className={`tl-big m-0! text-inherit! ${current.label.length > 11 || current.kind === 'cierre' ? 'tl-mid' : ''}`}>{current.label}</h1>
            {current.kind === 'cierre' ? homework : current.title && <p className="tl-sub">{current.title}</p>}
          </div>
        )}
        {items && phase === 'clase' && (
          <div className="tl-left">{waiting && current.kind === 'evaluacion' ? <><span className="tl-count" role="timer">{countdown(opensAt - t)}</span><span className="tl-sub mt-0!">para empezar</span></> : cuenta}<button type="button" onClick={() => openApp(current.key)} className="tl-btn tl-main">Abrir</button></div>
        )}

        {items && phase === 'fin' && (
          <div className="tl-in mt-auto"><h1 className="tl-big m-0! text-inherit!">{tema.despedida || 'Eso es todo.'}<br />{nextDay ? <>¡Hasta el <b>{nextDay}</b>!</> : '¡Hasta pronto!'}</h1>{homework}</div>
        )}
      </main>

      {run && <ul className="tl-row" lang="es" hidden={Boolean(opened)} style={{ '--name': nameSize }}>{run.rows.map((item) => <Tile key={`${item.key}${item.image || ''}`} item={phase === 'antes' ? { ...item, state: 'luego', from: item.from } : phase === 'fin' ? { ...item, state: 'hecho' } : item} onPick={() => pick(item.key)} />)}</ul>}

      {postal && !opened && (
        <button type="button" onClick={() => openApp(postal.key)} className="tl-postal">
          {postal.image && <img src={postal.image} alt="" />}
          <span><small>Destacado del día</small>{postal.title}</span>
        </button>
      )}

      {opened && (
        <section className="tl-app" aria-label={opened.label}>
          <header className="tl-head">
            <button type="button" autoFocus onClick={() => setApp(null)} className="tl-btn">Inicio</button>
            {opened.kind !== 'cierre' && <h2 className="m-0! text-inherit!">{opened.label}</h2>}
            {opened.href && <a href={opened.href} target="_blank" rel="noreferrer" className="tl-btn">Abrir en el sitio</a>}
            {waiting && opened.kind !== 'evaluacion' ? <Timer left={opensAt - t} whole={Math.max(opensAt - session.start, 1)} /> : <span />}
            {phase === 'clase' && opened.key !== current.key && !isAside(opened) ? <button type="button" onClick={() => start(opened.key)} className="tl-btn tl-main">Empezar ahora</button> : opened.kind === 'evaluacion' && phase === 'clase' ? <span>{clock(t)}</span> : cuenta || <span>{clock(t)}</span>}
          </header>
          <div className="tl-body"><Pantalla key={opened.key} item={opened} session={session} t={t} opensAt={opensAt} until={opened.to ?? session.end} homework={homework} /></div>
        </section>
      )}

      <div className="tl-foot">
        {session && <><span>{clock(session.start)}</span>{tema.marca ? <Marcas marca={tema.marca} part={part} /> : <div className="tl-bar" role="progressbar" aria-label="La clase" aria-valuenow={Math.round(part * 100)}><i style={{ width: `${part * 100}%` }} /></div>}<span>{clock(session.end)}</span></>}
        <div className="tl-keys">
          {run && phase === 'clase' && (
            <>
              <button type="button" onClick={() => move(-1)} disabled={!run.index} aria-label="Actividad anterior">←</button>
              <button type="button" onClick={more} disabled={run.index === run.rows.length - 1}>+5 min</button>
              <button type="button" onClick={() => move(1)} disabled={run.index === run.rows.length - 1} aria-label="Siguiente actividad">→</button>
            </>
          )}
          {items && <button type="button" onClick={() => setOpen(true)}>Plan</button>}
          <button type="button" onClick={full}>Pantalla completa</button>
          {!items && <Link to="/admin-daily-plan-hub" className="self-center underline">Panel</Link>}
        </div>
      </div>

      {open && items && (
        <Plan
          places={places}
          setPlaces={setPlaces}
          session={session} items={items} settings={settings} saving={saving} problem={problem}
          set={(change) => setSettings((old) => { const next = { ...old, ...change }; keep({ settings: next }); return next; })}
          onItems={(next) => { setItems(next); setDirty(true); }}
          onClose={close}
        />
      )}
    </div>
  );
}
