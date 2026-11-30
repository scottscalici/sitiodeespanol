// A believable "torn paper" clip-path edge — irregular, non-uniform notches
// (never a perfectly even sawtooth, which reads as a repeating zigzag
// pattern rather than something ripped by hand). Percentages are relative
// to the element's own box, so this works at any card size.
//
// First/last depth is 0 on every side so the four corners stay crisp and
// square; the torn texture only ever shows in the middle of an edge.
const DEPTHS = [0, 2, 0, 4, 1, 6, 2, 5, 1, 3, 2, 5, 1, 4, 0];
const N = DEPTHS.length - 1;

// Points along one side, walking it in its own natural direction (top:
// left->right, right: top->bottom, bottom: right->left, left: bottom->top)
// — that direction is what makes concatenating all four trace a single
// non-self-intersecting polygon all the way around.
const sidePoints = (side) =>
  DEPTHS.map((depth, i) => {
    const t = (i / N) * 100;
    if (side === 'top') return [t, depth];
    if (side === 'right') return [100 - depth, t];
    if (side === 'bottom') return [100 - t, 100 - depth];
    return [depth, 100 - t]; // left
  });

const toPolygon = (points) => `polygon(${points.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;

// `sides`: 'bottom' (torn along the bottom edge only, the other three stay
// straight) or 'all' (torn the whole way around, like a clipping actually
// torn out of a page). Swap this one argument to flip the look everywhere
// it's used.
export const tornEdgeClipPath = (sides = 'bottom') => {
  if (sides === 'bottom') {
    return toPolygon([[0, 0], [100, 0], ...sidePoints('bottom')]);
  }
  const top = sidePoints('top');
  const right = sidePoints('right').slice(1); // first point duplicates top's last
  const bottom = sidePoints('bottom').slice(1); // first point duplicates right's last
  const left = sidePoints('left').slice(1); // first point duplicates bottom's last
  return toPolygon([...top, ...right, ...bottom, ...left]);
};
