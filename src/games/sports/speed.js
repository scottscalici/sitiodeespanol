// How slow an answer was, 0 to 1, by the kind of question: time to read it first, then
// the clock runs. Definitions and typing get longer.
const READING = { 1: [1500, 7000], 2: [2000, 7000], 3: [4000, 11000], 4: [3500, 12000] };
export const slowness = (ms, level) => Math.min(1, Math.max(0, (ms - READING[level][0]) / READING[level][1]));
// Where that falls between a quick answer's number and a slow one's.
export const between = ([quick, slow], at) => Math.round(quick + (slow - quick) * at);
