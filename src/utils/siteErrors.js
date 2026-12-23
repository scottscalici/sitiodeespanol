import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

// Keeps the last page crash on the person's own profile (`users.lastSiteError`)
// so the teacher can see it in Registro de Alertas. It lives there, and not in a
// collection of its own, because people may already save to their own profile:
// no change to the published rules is needed.
const already = new Set();

export const saveSiteError = (error) => {
  const uid = auth.currentUser?.uid;
  const message = String(error?.message || error).slice(0, 300);
  if (!uid || auth.currentUser.isAnonymous || already.has(message)) return;
  already.add(message);
  updateDoc(doc(db, 'users', uid), {
    lastSiteError: {
      message,
      // The first lines say which part of the site broke.
      detail: String(error?.stack || '').slice(0, 600),
      page: window.location.pathname,
      browser: navigator.userAgent.slice(0, 200),
      at: new Date().toISOString(),
    },
  }).catch((err) => console.error('Could not save the error:', err));
};

// After the site is updated, a tab left open still asks for the old page files,
// which are gone. Loading the page again fixes that, so do it once by itself.
const MISSING_FILE = /dynamically imported module|Importing a module script failed|Failed to load module|ChunkLoadError|JavaScript MIME type|Unable to preload CSS/i;
const RELOADED_KEY = 'reloadedForMissingFile';

export const reloadForMissingFile = (error) => {
  if (!MISSING_FILE.test(String(error?.message || error))) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_KEY) || 0) < 60000) return false;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
  } catch {
    return false; // can't remember that we tried, so don't risk reloading forever
  }
  window.location.reload();
  return true;
};
