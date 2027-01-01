// The one fixed classroom layout (door/boards/screen/windows/teacher's desk
// positions, and each table's size) — matches Scott's actual room exactly.
// Students are assigned to a TABLE (a "pod"), not an individual seat within
// it, so a pod only tracks a capacity and an unordered list of student ids.
// `enLabel` is used by the student-facing seat-pick prompt (English, per
// Scott's request) — the admin builder always uses `label` (Spanish).
export const ROOM_PODS = [
  { id: 'pod_a', label: 'Mesa A', enLabel: 'Table A', capacity: 6, area: 'podA' },
  { id: 'pod_b', label: 'Mesa B', enLabel: 'Table B', capacity: 6, area: 'podB' },
  { id: 'pod_c', label: 'Mesa C', enLabel: 'Table C', capacity: 6, area: 'podC' },
  { id: 'pod_d', label: 'Mesa D', enLabel: 'Table D', capacity: 6, area: 'podD' },
  { id: 'pod_e', label: 'Mesa E', enLabel: 'Table E', capacity: 6, area: 'podE' },
  { id: 'pod_f', label: 'Mesa F', enLabel: 'Table F', capacity: 6, area: 'podF' },
];

// Tables closest to the board — used by a student's "preferFront" note when
// randomizing.
export const FRONT_POD_IDS = ['pod_a', 'pod_b'];

export const podById = (id) => ROOM_PODS.find((p) => p.id === id) || null;

// CSS grid matching the room's actual shape: door + two whiteboards + a
// screen along the top, windows down the right side, teacher's desk in the
// bottom-left corner. Used as inline `gridTemplateAreas`/columns/rows by
// both the admin builder and the student seat-pick prompt so they always
// look identical.
export const ROOM_GRID_STYLE = {
  gridTemplateColumns: '48px 1fr 1fr 1fr 48px',
  gridTemplateRows: '36px 1fr 1fr 1fr 40px',
  gridTemplateAreas: `
    "puerta board1 board2 board3 ."
    "puerta podA   .      podB   ."
    ".      .      podC   podD   ventanas"
    ".      senor  podE   podF   ventanas"
    "idtag  banner banner banner ."
  `,
};

export const chartIdFor = (course, section) => `${course}_${section}`;

// A second, independent doc per course+section for "the chart Scott is
// currently building for next month" — kept entirely separate from the live
// chart so granting a student a seat pick never collides with however full
// the CURRENT chart already is. A student picking a seat is reserving a
// spot in whatever comes next, not moving within the room as it exists
// today. One draft at a time per section (matches how there's only ever one
// live chart per section) — publishing it (see SeatingChartManager.jsx's
// publishDraft) overwrites the live chart with the draft's assignments and
// deletes the draft, so the next build starts empty again.
export const draftChartIdFor = (course, section) => `${course}_${section}_draft`;

// Builds a safe default chart shape when no doc exists yet in Firestore.
export const emptyAssignments = () => Object.fromEntries(ROOM_PODS.map((p) => [p.id, []]));

// Seats `ids` at random around whoever is already in `start`, who never move
// (an empty `start` is a full shuffle). Students who prefer the front go
// first; everybody else goes to the emptiest table. It tries again while an
// "evitar" note is broken, and keeps the best try: with some seats already
// taken, one single try often leaves two people together for no reason.
export function seatStudents({ start, ids, notesById = {}, tries = 200 }) {
  const oneTry = () => {
    const next = { ...emptyAssignments(), ...Object.fromEntries(Object.entries(start || {}).map(([k, v]) => [k, [...v]])) };
    const sinMesa = [];
    let conflicts = 0;
    const clash = (podId, id) =>
      next[podId].some((o) => (notesById[id]?.avoidIds || []).includes(o) || (notesById[o]?.avoidIds || []).includes(id));
    const place = (id, order) => {
      const open = order.filter((podId) => next[podId].length < podById(podId).capacity);
      if (!open.length) {
        sinMesa.push(id);
        return;
      }
      const good = open.find((podId) => !clash(podId, id));
      if (!good) conflicts += 1;
      next[good || open[0]].push(id);
    };
    const byLoad = () => ROOM_PODS.map((p) => p.id).sort((a, b) => next[a].length - next[b].length);
    const shuffled = [...ids];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    shuffled
      .filter((id) => notesById[id]?.preferFront)
      .forEach((id) => place(id, [...FRONT_POD_IDS, ...byLoad().filter((p) => !FRONT_POD_IDS.includes(p))]));
    shuffled.filter((id) => !notesById[id]?.preferFront).forEach((id) => place(id, byLoad()));
    return { assignments: next, conflicts, sinMesa };
  };
  let best = oneTry();
  for (let i = 1; i < tries && best.conflicts > 0; i += 1) {
    const other = oneTry();
    if (other.conflicts < best.conflicts) best = other;
  }
  return best;
}
