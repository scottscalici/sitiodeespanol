// Random numbers that come out the same every time, so a drawing laid out with
// them never shuffles between renders.
export const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
