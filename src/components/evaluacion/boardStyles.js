export const BOARD_CSS = `
.flight-board { background: linear-gradient(#1b1e25, #101217); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .08), inset 0 2px 10px rgb(0 0 0 / .6); }
.flap-text { display: inline-flex; flex-wrap: wrap; gap: 4px 8px; font-family: ui-monospace, Consolas, 'Liberation Mono', monospace; font-weight: 700; font-size: 14px; line-height: 1; letter-spacing: 0; }
.flap-word { display: inline-flex; gap: 1px; }
.flap { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 12px; height: 20px; border-radius: 2px; background: linear-gradient(#2d313b 0 49%, #0b0c0f 49% 53%, #23262e 53%); color: #ffe08a; }
.flap-status .flap { width: 11px; color: currentColor; }
.flap-big { font-size: 24px; }
.flap-big .flap { width: 21px; height: 34px; border-radius: 4px; }
.flight-light { width: 8px; height: 8px; border-radius: 99px; background: currentColor; flex: none; }
.flight-light-on { animation: flight-light 1s steps(2, jump-none) infinite; }
@keyframes flight-light { from { opacity: 1; } to { opacity: .2; } }
.boarding-pass { filter: drop-shadow(0 8px 14px rgb(0 0 0 / .35)); }
.boarding-pass-paper { background: #fdf6e3; color: #1e293b; }
.boarding-pass-main { border-radius: 14px 14px 0 0; -webkit-mask: radial-gradient(circle 9px at 0 100%, #0000 98%, #000) 0 0 / 51% 100% no-repeat, radial-gradient(circle 9px at 100% 100%, #0000 98%, #000) 100% 0 / 51% 100% no-repeat; mask: radial-gradient(circle 9px at 0 100%, #0000 98%, #000) 0 0 / 51% 100% no-repeat, radial-gradient(circle 9px at 100% 100%, #0000 98%, #000) 100% 0 / 51% 100% no-repeat; }
.boarding-pass-stub { border-radius: 0 0 14px 14px; border-top: 2px dashed #b9a77c; -webkit-mask: radial-gradient(circle 9px at 0 0, #0000 98%, #000) 0 0 / 51% 100% no-repeat, radial-gradient(circle 9px at 100% 0, #0000 98%, #000) 100% 0 / 51% 100% no-repeat; mask: radial-gradient(circle 9px at 0 0, #0000 98%, #000) 0 0 / 51% 100% no-repeat, radial-gradient(circle 9px at 100% 0, #0000 98%, #000) 100% 0 / 51% 100% no-repeat; }
@media (min-width: 640px) {
  .boarding-pass { display: grid; grid-template-columns: 1fr 220px; }
  .boarding-pass-main { border-radius: 14px 0 0 14px; -webkit-mask: radial-gradient(circle 9px at 100% 0, #0000 98%, #000) 0 0 / 100% 51% no-repeat, radial-gradient(circle 9px at 100% 100%, #0000 98%, #000) 0 100% / 100% 51% no-repeat; mask: radial-gradient(circle 9px at 100% 0, #0000 98%, #000) 0 0 / 100% 51% no-repeat, radial-gradient(circle 9px at 100% 100%, #0000 98%, #000) 0 100% / 100% 51% no-repeat; }
  .boarding-pass-stub { border-radius: 0 14px 14px 0; border-top: 0; border-left: 2px dashed #b9a77c; -webkit-mask: radial-gradient(circle 9px at 0 0, #0000 98%, #000) 0 0 / 100% 51% no-repeat, radial-gradient(circle 9px at 0 100%, #0000 98%, #000) 0 100% / 100% 51% no-repeat; mask: radial-gradient(circle 9px at 0 0, #0000 98%, #000) 0 0 / 100% 51% no-repeat, radial-gradient(circle 9px at 0 100%, #0000 98%, #000) 0 100% / 100% 51% no-repeat; }
}
.boarding-pass-in { animation: boarding-pass-in .5s cubic-bezier(.2, .9, .3, 1.1) both; }
@keyframes boarding-pass-in { from { opacity: 0; transform: translateY(-14px); } }
@media (prefers-reduced-motion: reduce) { .flight-light-on, .boarding-pass-in { animation: none; } }
`;

// Status colors, all readable on the dark board.
export const STATUS_COLOR = {
  // The student's own progress
  check_in: 'text-sky-300',
  on_time: 'text-emerald-300',
  early: 'text-emerald-300',
  ready: 'text-emerald-300',
  delayed: 'text-amber-300',
  // The exam itself
  today: 'text-amber-300',
  boarding: 'text-emerald-300',
  flying: 'text-sky-300',
  landed: 'text-sky-300',
  closed: 'text-rose-300',
  departed: 'text-slate-400',
};
