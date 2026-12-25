import { useEffect, useRef } from 'react';
import Camino from '../../games/chasqui/Camino';
import Edificio from '../../games/hotel/Edificio';
import Rueda from '../../games/ruleta/Rueda';

// El Recreo's pictures for the three practice games, drawn with each game's own art.
export const RuletaTile = () => (
  <div role="img" aria-label="Una ruleta de colores" className="flex h-full w-full items-center justify-center bg-[#f3dca4]">
    <Rueda turn={0} className="h-auto w-[115%] max-w-none shrink-0 motion-safe:transition-transform motion-safe:duration-1000 motion-safe:group-hover:rotate-45" />
  </div>
);
export const HotelTile = () => (
  <div role="img" aria-label="Un hotel de noche con algunas ventanas encendidas" className="h-full w-full bg-[#141b30]">
    <Edificio luces={Array.from({ length: 100 }, (_, i) => ((i * 7) % 10 < 4 || i > 84 ? '1' : '0')).join('')} className="mx-auto h-full w-auto" />
  </div>
);
export function ChasquiTile() {
  const road = useRef(null);
  useEffect(() => road.current?.draw(0.12, 0.35), []);
  return <Camino ref={road} lane={-0.2} moving={false} marks={[]} words={['por', 'para']} />;
}
