import { Ball, Ballpark, Coqui, Whale } from '../../games/beisbol/art';
import { MOUND } from '../../games/beisbol/places';

// Point at the tile: the Coquí swings and the ball leaves the park.
const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .group:hover .beisbol-swing { animation: beisbol-swing .9s .1s ease-in both; }
  .group:hover .beisbol-ball { animation: beisbol-gone .9s .24s ease-out both; }
}
@keyframes beisbol-swing { 18%, 70% { transform: rotate(150deg); } }
@keyframes beisbol-gone { 70% { opacity: 1; } 100% { transform: translate(190px, -330px) scale(.35); opacity: 0; } }
`;

// El Recreo's picture for Béisbol, with the game's own park and players.
export default function BeisbolTile() {
  return (
    <svg role="img" aria-label="Un coquí batea contra una ballena en un estadio junto al mar" viewBox="170 150 460 340" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <style>{CSS}</style>
      <Ballpark message="" />
      <g transform={`translate(${MOUND[0] + 90} ${MOUND[1] + 24}) scale(.58)`}><Whale flip /></g>
      <g transform="translate(334 484) scale(1.05)"><Coqui armClass="beisbol-swing" /></g>
      <g className="beisbol-ball"><g transform="translate(452 412) scale(1.2)"><Ball /></g></g>
    </svg>
  );
}
