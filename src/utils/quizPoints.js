import { getCachedDoc } from './firestoreCache';

// Separate from the real grade entirely — a small ranking/leaderboard bonus
// for taking the quiz ON THE SITE (config/quiz_points, admin-adjustable via
// ReassessmentConfigManager.jsx's "Puntos de Bono por Examen" panel). Scott's
// own draft scale, used as the fallback whenever the config doc is missing
// or empty.
export const DEFAULT_QUIZ_POINT_SCALE = [
  { minPercent: 50, points: 1 },
  { minPercent: 70, points: 15 },
  { minPercent: 80, points: 25 },
  { minPercent: 90, points: 40 },
  { minPercent: 100, points: 50 },
];

export const getQuizPointScale = async () => {
  const data = await getCachedDoc('config', 'quiz_points');
  return data?.scale?.length ? data.scale : DEFAULT_QUIZ_POINT_SCALE;
};

// Highest tier whose minPercent the score actually clears; 0 if the score
// falls under every tier (e.g. a scale that only starts paying out at 50%).
export const computeQuizBonusPoints = (score, scale) => {
  const sorted = [...(scale || [])].sort((a, b) => a.minPercent - b.minPercent);
  let points = 0;
  for (const tier of sorted) {
    if (score >= tier.minPercent) points = tier.points;
  }
  return points;
};
