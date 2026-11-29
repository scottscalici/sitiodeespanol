// Shared by GramaticaSequencer.jsx (authoring) and Estructura.jsx (student
// card) so enlaces/recursos — comma-joined strings at rest in
// curriculum_tracks/gramatica_master — are parsed/built the same way in
// both places instead of each keeping its own copy.
export const parseIds = (str) => (str || '').split(',').map((s) => s.trim()).filter(Boolean);
export const joinIds = (arr) => arr.join(', ');
