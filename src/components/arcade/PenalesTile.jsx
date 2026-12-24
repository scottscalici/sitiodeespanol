import { Ball, Player, Stadium } from '../../games/penales/art';

// Point at the tile: the ball goes into the corner and the Llama just misses it.
const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .group:hover .penales-ball { animation: penales-goal .7s .1s ease-out both; }
  .group:hover .penales-llama { animation: penales-dive .6s .22s ease-out both; }
}
@keyframes penales-goal { to { transform: translate(136px, -248px) scale(.6) rotate(400deg); } }
@keyframes penales-dive { to { transform: translate(-60px, -30px) rotate(-60deg); } }
`;

// El Recreo's picture for Penales, with the game's own stadium and players.
export default function PenalesTile() {
  return (
    <svg role="img" aria-label="Un coquí patea un penal y una llama espera en el arco" viewBox="160 84 480 400" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <style>{CSS}</style>
      <Stadium place="llama" />
      <g transform="translate(400 318)"><g className="penales-llama"><g transform="scale(.74)"><Player who="llama" /></g></g></g>
      <g transform="translate(312 474) scale(.92)"><Player who="coqui" back /></g>
      <g transform="translate(420 440)"><g className="penales-ball"><Ball /></g></g>
    </svg>
  );
}
