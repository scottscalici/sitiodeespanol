// Spanish syllable splitter for dictionary-style headword display (e.g.
// "pretérito" -> "pre·té·ri·to"). This is the ONLY generated content in the
// gramática dictionary-entry card (Estructura.jsx) — everything else
// (headwords, senses, cross-references) comes straight from what's already
// stored. Good enough for the short grammar-category headwords this card
// actually shows; not meant to be a linguistically bulletproof syllabifier
// for arbitrary text.

const STRONG_VOWELS = new Set(['a', 'e', 'o', 'á', 'é', 'ó']);
const WEAK_ACCENTED_VOWELS = new Set(['í', 'ú']);
const ALL_VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'á', 'é', 'í', 'ó', 'ú', 'ü']);

// Consonant + r/l onset clusters, plus the three digraphs that act as a
// single consonant sound — none of these ever split across a syllable
// boundary.
const INSEPARABLE_CLUSTERS = new Set([
  'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'tr',
  'ch', 'll', 'rr',
]);

const isVowel = (ch) => ALL_VOWELS.has(ch);

// Two adjacent vowels form one syllable (a diphthong) unless both are
// "strong" (a/e/o, including accented forms) or either is an accented
// weak vowel (í/ú) — both cases force a hiatus (split) instead, per
// standard Spanish syllabification rules.
const isHiatus = (v1, v2) => {
  const strong1 = STRONG_VOWELS.has(v1) || WEAK_ACCENTED_VOWELS.has(v1);
  const strong2 = STRONG_VOWELS.has(v2) || WEAK_ACCENTED_VOWELS.has(v2);
  return strong1 && strong2;
};

const syllabifyWord = (word) => {
  const chars = Array.from(word);
  const n = chars.length;
  if (n <= 2) return word;

  const vowelIndices = [];
  for (let i = 0; i < n; i++) {
    const ch = chars[i].toLowerCase();
    if (!isVowel(ch)) continue;
    // Silent "u" in que/qui/gue/gui isn't its own syllable nucleus.
    const prev = i > 0 ? chars[i - 1].toLowerCase() : '';
    const next = i + 1 < n ? chars[i + 1].toLowerCase() : '';
    if (ch === 'u' && (prev === 'q' || prev === 'g') && /[eié]/.test(next)) continue;
    vowelIndices.push(i);
  }
  if (vowelIndices.length <= 1) return word;

  const splitBefore = new Set();
  for (let k = 0; k < vowelIndices.length - 1; k++) {
    const v1 = vowelIndices[k];
    const v2 = vowelIndices[k + 1];
    const gap = v2 - v1 - 1;

    if (gap === 0) {
      if (isHiatus(chars[v1].toLowerCase(), chars[v2].toLowerCase())) splitBefore.add(v2);
    } else if (gap === 1) {
      splitBefore.add(v1 + 1); // a single intervocalic consonant joins the following vowel
    } else {
      // 2+ consonants: the last one (or two, if they form an inseparable
      // onset cluster) join the following vowel; everything earlier stays
      // as the previous syllable's coda.
      const last2 = (chars[v2 - 2] + chars[v2 - 1]).toLowerCase();
      splitBefore.add(INSEPARABLE_CLUSTERS.has(last2) ? v2 - 2 : v2 - 1);
    }
  }

  let out = '';
  for (let i = 0; i < n; i++) {
    if (splitBefore.has(i)) out += '·';
    out += chars[i];
  }
  return out;
};

// Syllabifies each word in a phrase independently, keeping spaces/hyphens
// as-is (e.g. "los posesivos tónicos" -> "los po·se·si·vos tó·ni·cos").
export const syllabify = (phrase) => {
  if (!phrase) return '';
  return phrase
    .split(/(\s+|-)/)
    .map((token) => (/^[\s-]*$/.test(token) ? token : syllabifyWord(token)))
    .join('');
};
