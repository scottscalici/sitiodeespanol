// Shared lenient Spanish-answer checker — extracted from WorkoutEngine.jsx so
// PracticeCardEngine.jsx (and anything else that grades a typed Spanish
// answer) accepts the same accent/article/variant leniency a student
// already sees everywhere else in the app, instead of a stricter one-off
// comparison that would surprise them.

const normalize = (s, strictAccents = false) => {
  let str = s.toLowerCase().trim();
  str = str.replace(/[()]/g, '');
  str = str.replace(/[.,!?¿¡]/g, '');
  if (!strictAccents) {
    str = str.normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  return str.replace(/\s+/g, ' ').trim();
};

const stripArticlesAndPronouns = (s) => {
  let res = s.replace(/^(el|la|los|las|un|una|unos|unas)\s+/i, '');
  res = res.replace(/^(yo|tu|tú|el|él|ella|usted|ud|nosotros|nosotras|vosotros|vosotras|ellos|ellas|ustedes|uds)\s+/i, '');
  return res.trim();
};

// A correct answer can list several accepted forms ("el/la profesor(a)",
// "unos/unas amigos") — expands article/gender slashes and semicolon/comma
// separated alternatives into every literal string a student could type.
// Exported so other graders (e.g. reassessmentData.js's gradeVocabRecallAnswer)
// can reuse the exact same slash-expansion instead of re-deriving it and
// missing cases this one already handles correctly.
export const generateAcceptedVariants = (correctStr) => {
  let variants = new Set();
  // A comma inside parentheses doesn't separate answers: "lavar (el suelo, los
  // platos)" is one answer, and plain "lavar" has to count.
  const parts = correctStr.split(/[;,](?![^(]*\))/).map((p) => p.trim());

  parts.forEach((part) => {
    // A list in parentheses is a choice: "lavar (el suelo, los platos)" also
    // takes "lavar el suelo" and "lavar los platos".
    const list = part.match(/^(.*?)\(([^()]*,[^()]*)\)(.*)$/);
    if (list) {
      list[2].split(',').forEach((item) => {
        variants.add(`${list[1]}${item.trim()}${list[3]}`.replace(/\s+/g, ' ').trim());
      });
    }

    let withParens = part.replace(/[()]/g, '');
    let withoutParens = part.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();

    // The untouched original (parens and all, e.g. "bajar(se) de") must stay
    // a candidate too — a student who types the exact literal form shown
    // should never score worse than one who drops or expands the
    // parenthetical. Without this, only the two DERIVED forms were ever
    // offered, so the verbatim original silently stopped matching anything.
    [part, withParens, withoutParens].forEach((base) => {
      if (!base) return;
      let expandedArticles = [base];
      const articleReplacements = [
        { search: 'el/la ', replace: ['el ', 'la '] },
        { search: 'los/las ', replace: ['los ', 'las '] },
        { search: 'un/una ', replace: ['un ', 'una '] },
        { search: 'unos/unas ', replace: ['unos ', 'unas '] },
      ];

      articleReplacements.forEach(({ search, replace }) => {
        if (base.toLowerCase().includes(search)) {
          expandedArticles = [
            base.replace(new RegExp(search, 'i'), replace[0]),
            base.replace(new RegExp(search, 'i'), replace[1]),
          ];
        }
      });

      expandedArticles.forEach((expBase) => {
        if (expBase.includes('/')) {
          let masc = expBase.replace(/o\/a\b/gi, 'o').replace(/os\/as\b/gi, 'os');
          let fem = expBase.replace(/o\/a\b/gi, 'a').replace(/os\/as\b/gi, 'as');
          masc = masc.replace(/([a-zñáéíóú])\/a\b/gi, '$1');
          fem = fem.replace(/([a-zñáéíóú])\/a\b/gi, '$1a');
          masc = masc.replace(/es\/as\b/gi, 'es');
          fem = fem.replace(/es\/as\b/gi, 'as');

          variants.add(masc);
          variants.add(fem);
          // Only fall back to a raw split on '/' when none of the
          // gender-suffix patterns above actually matched anything (masc
          // and fem both came back unchanged) — that fallback exists for a
          // full-phrase alternation like "ser un apasionado / una
          // apasionada de", where the slash separates two complete
          // alternate phrases, not a tight "o/a" suffix. Running it
          // unconditionally also fired for an already-correctly-handled
          // suffix case like "pegajoso/a": masc/fem above already produce
          // "pegajoso"/"pegajosa" correctly, but the raw split then ALSO
          // added "pegajoso" (harmless duplicate) and the bare letter "a"
          // (wrong — accepted literally typing "a" as correct) since
          // "pegajoso/a".split('/') is ["pegajoso", "a"].
          if (masc === expBase && fem === expBase) {
            expBase.split('/').forEach((w) => variants.add(w.trim()));
            // A tight slash after a phrase can swap only its ending: "pagar al
            // contado/en efectivo" is also "pagar en efectivo".
            const swap = expBase.match(/^([^/()]*[^/()\s])\/([^/()\s][^/()]*)$/);
            if (swap) {
              const words = swap[1].split(/\s+/);
              for (let k = 1; k < words.length; k++) variants.add(`${words.slice(0, k).join(' ')} ${swap[2].trim()}`);
            }
          } else {
            // Both kinds of slash at once, e.g. "costero/a / de la costa": the
            // tight one is gender (already expanded above), the spaced one
            // separates whole answers, so each side counts on its own.
            [masc, fem].forEach((v) => {
              if (/\s\/\s/.test(v)) v.split(/\s+\/\s+/).forEach((w) => variants.add(w.trim()));
            });
          }
        } else {
          variants.add(expBase);
        }
      });
    });
  });
  return Array.from(variants);
};

// Accepts an exact match, an accent-insensitive match (flagged as
// `missedAccent` when `isVerb` — a conjugation whose accent is the whole
// point), any listed variant, a leading "a " dropped, or an article/subject
// pronoun stripped from both sides (flagged as `missedArticle`).
export const checkAnswerLeniently = (userStr, correctStr, isVerb = false) => {
  if (userStr.trim().toLowerCase() === correctStr.trim().toLowerCase()) return { correct: true, missedArticle: false, missedAccent: false };

  const normUserLenient = normalize(userStr, false);
  const normCorrectLenient = normalize(correctStr, false);
  const normUserStrict = normalize(userStr, true);
  const normCorrectStrict = normalize(correctStr, true);

  // Reported regardless of `isVerb` so a caller can flag "close, but check
  // your accents" even while staying lenient — `isVerb` only decides
  // whether this also flips `correct` to false.
  if (normUserLenient === normCorrectLenient && normUserStrict !== normCorrectStrict) {
    return { correct: !isVerb, missedArticle: false, missedAccent: true };
  }

  const validVariants = generateAcceptedVariants(correctStr);
  if (validVariants.some((ans) => normalize(userStr, isVerb) === normalize(ans, isVerb))) return { correct: true, missedArticle: false, missedAccent: false };

  const userStrippedA = userStr.replace(/^a\s+/i, '').trim();
  if (validVariants.some((ans) => normalize(userStrippedA, isVerb) === normalize(ans, isVerb))) return { correct: true, missedArticle: false, missedAccent: false };

  const userStripped = stripArticlesAndPronouns(userStr);
  const lenientMatch = validVariants.some((ans) => {
    const ansStripped = stripArticlesAndPronouns(ans);
    if (ansStripped.length === 0) return false;
    return normalize(userStripped, isVerb) === normalize(ansStripped, isVerb);
  });

  if (lenientMatch) return { correct: true, missedArticle: true, missedAccent: false };
  return { correct: false, missedArticle: false, missedAccent: false };
};
