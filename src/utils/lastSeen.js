// What this browser showed last time, so that only what changed moves.
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};

export const lastSeen = (key) => read(`visto:${key}`);
export const saveSeen = (key, value) => {
  try {
    localStorage.setItem(`visto:${key}`, JSON.stringify(value));
  } catch {
    // Private browsing: everything just looks still.
  }
};
