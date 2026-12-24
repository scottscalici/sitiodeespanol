// Where things are in the drawing, 800 by 500.
export const GOAL = { left: 170, right: 630, top: 116, ground: 318 };
export const SPOT = [400, 434]; // the ball
export const KEEPER = [400, GOAL.ground];
export const KICKER = [322, 474];
export const placeAt = ([col, row]) => [400 + col * 172, { 1: 150, 0: 214, '-1': 286 }[row]];
