// Name and picture of each power-up a chest can give (an `unlockables` perk's
// `targetId`, and the `kind` of the token a student holds).
export const PERK_KINDS = {
  near_miss_pass: { emoji: '🎯', label: 'Pase de Casi-Aprobado' },
  grade_bump: { emoji: '📈', label: 'Bono de Nota' },
  skip_segment: { emoji: '⏭️', label: 'Saltar un Segmento' },
  double_points: { emoji: '⚡', label: 'Bono de Puntos x2' },
  streak_freeze: { emoji: '🧊', label: 'Congelar Racha' },
  song_ticket: { emoji: '🎟️', label: 'Boleto de Canción' },
  gate_reduction: { emoji: '🧮', label: 'Reducción de Práctica' },
  homework_extension: { emoji: '📅', label: 'Extensión de Tarea' },
  chancla: { emoji: '🩴', label: 'La Chancla de Abuela' },
};

// Kinds where one chest can hand over several at once (`tokenQty`).
export const MULTI_TOKEN_KINDS = ['skip_segment', 'homework_extension', 'chancla'];
