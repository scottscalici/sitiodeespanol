import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { PAIR_MAP, POOL_MAP } from '../utils/distractorConfig';
import { checkAnswerLeniently } from '../utils/checkAnswer';
import { playAudio } from '../utils/playAudio';
import { getCachedBucketedItem, getCachedDoc } from '../utils/firestoreCache';
import { redeemPassCard } from '../utils/passCard';
import { missedFromQuestions, saveMissedWords } from '../utils/missedWords';
import { isAdminPreview } from '../utils/pointsHelper';
import { redeemTimeBoost, TIME_BOOST_SECONDS } from '../utils/timeBoost';

// verbs is a bucketed collection — a verb's own ID deterministically says
// which bucket document holds it, so a lookup needs no extra read to find
// out where to look, and repeated lookups landing in the same bucket
// within this session cost one real read total. Falls back to the old
// one-doc-per-verb read for any verb not yet migrated into a bucket.
const getVerbById = async (verbId) => {
  try {
    return await getCachedBucketedItem('verbs', verbId);
  } catch (err) {
    console.error('Error fetching verb', verbId, err);
    return null;
  }
};

// A free-typed vocab/listen/speak question's correctAnswer can be a
// comma-joined list of accepted synonyms (see alt_answers below) — the
// canonical word to actually SPEAK is always the first one.
const primaryAnswer = (str) => (str || '').split(',')[0].trim();

// Last-resort MC filler for "reverse engineering" (statement → question)
// sentences when the sentence bank doesn't yet have enough authored
// "|| question" pairs to source 3 real distractor questions from.
const GENERIC_QUESTION_FILLERS = [
  '¿Qué hora es?', '¿Cómo te llamas?', '¿De dónde eres?', '¿Qué día es hoy?',
  '¿Cuántos años tienes?', '¿Qué tiempo hace hoy?',
];

// A segment's reviewMode dials how often a question is drawn from everything
// PRIOR segments in the path introduced ("history") instead of this
// segment's own new content. Undefined (any segment saved before this field
// existed) keeps the original hardcoded 20% so already-built paths don't
// change behavior out from under a teacher who hasn't touched them —
// picking a mode explicitly is what opts a segment into the new, visible
// rates below.
const HISTORY_CHANCE_BY_MODE = { new: 0, mixed: 0.5, review: 1 };
const LEGACY_HISTORY_CHANCE = 0.2;

// Words that don't belong, mixed in with a sentence to put in order (Scott, Jan 1, 2027): none for
// Spanish 2, who found them too hard, and two for Spanish 4.
const extraTilesFor = (course) => (course === 's4' ? 2 : 0);

// `course` is the class the page is open for, which for the teacher isn't their own.
export default function WorkoutEngine({ course, segment, history = [], sentenceHistory = [], podIndex = 0, onClose, onComplete }) {
  const { currentUser, userData } = useAuth();
  const extraTiles = extraTilesFor(course || userData?.course);

  // Local, optimistic copy of the student's Pass Card count — AuthContext
  // deliberately has no live listener on users/{uid} (see CLAUDE.md's
  // Firestore-read-cost landmine), so a spend here decrements this local
  // copy directly rather than re-fetching from Firestore after every use.
  const [localPassCards, setLocalPassCards] = useState(userData?.passCards || 0);
  // Same optimistic-local convention as localPassCards above, for Time Boosts.
  const [localTimeBoosts, setLocalTimeBoosts] = useState(userData?.timeBoosts || 0);

  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [masterPool, setMasterPool] = useState([]);
  const [isGenerating, setIsGenerating] = useState(true);

  // Tracking & Score State
  const [initialCount, setInitialCount] = useState(0);
  const [initialRegularCount, setInitialRegularCount] = useState(0);
  const [initialSentenceCount, setInitialSentenceCount] = useState(0);
  const [attempts, setAttempts] = useState(0);
  // Distinct ORIGINAL question ids ever gotten wrong at least once — see
  // markMissed below and the finishing-score comment in handleNext. This is
  // deliberately NOT a raw wrong-SUBMISSION counter: a matching question's
  // every mismatched pair click, or a question retried several times
  // before finally landing, would otherwise count once per failed attempt
  // rather than once per distinct question — over-penalizing far past
  // "how many of the 15 assigned questions did the student actually miss,"
  // which is what masteryThreshold/the student's own sense of their score
  // is meant to measure.
  const [missedIds, setMissedIds] = useState(() => new Set());
  // A retry/opt-out copy's id carries a `_retry_<timestamp>`/
  // `_rep1_<timestamp>` suffix (see handleCheck/handleOptOut below) — strip
  // both back to the original base id so missing the SAME question on a
  // 2nd/3rd retry only ever counts once, not once per failed attempt.
  const markMissed = (id) => {
    const baseId = id.split('_retry_')[0].split('_rep1_')[0];
    setMissedIds((prev) => (prev.has(baseId) ? prev : new Set(prev).add(baseId)));
  };

  // For the teacher's "Quién necesita ayuda" page; has no part in the score.
  const recordMissedWords = () => {
    if (!isAdminPreview(userData)) saveMissedWords(currentUser?.uid, missedFromQuestions(questions, missedIds));
  };

  // Interaction State
  const [userAnswer, setUserAnswer] = useState('');
  const [selectedOption, setSelectedOption] = useState(null);
  const [builtSentence, setBuiltSentence] = useState([]);
  const [complexPhase, setComplexPhase] = useState('build');
  const [multiClozeSelections, setMultiClozeSelections] = useState([]);

  // Speech Recognition State
  const [isListening, setIsListening] = useState(false);

  // Matching Game State
  const [matchSelEs, setMatchSelEs] = useState(null);
  const [matchSelEn, setMatchSelEn] = useState(null);
  const [matchedPairs, setMatchedPairs] = useState([]);

  // Game State
  const [isChecked, setIsChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [missedArticle, setMissedArticle] = useState(false);
  const [missedAccent, setMissedAccent] = useState(false);
  const [usedPass, setUsedPass] = useState(false);

  // ========================================================================
  // ⏱️ SPEED ROUND (BOSS BATTLE)
  // ========================================================================
  const isSpeedRound = segment?.isSpeedRound || segment?.preset === 'speed_round';
  const [timeLeft, setTimeLeft] = useState(segment?.timeLimit || 60);

  useEffect(() => {
    if (!isSpeedRound || timeLeft <= 0 || isGenerating) return;
    const timerId = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearInterval(timerId);
  }, [isSpeedRound, timeLeft, isGenerating]);

  useEffect(() => {
    if (isSpeedRound && timeLeft === 0) handleTimeUp();
  }, [timeLeft, isSpeedRound]);

  const handleTimeUp = () => {
    // NOT currentIndex/initialCount — a wrong answer appends a fresh retry
    // question onto the end of the queue (see handleCheck below), so the
    // queue can grow past initialCount and currentIndex can walk past it
    // too, pushing this over 100%. `attempts` only increments once per
    // ORIGINAL question when it's finally answered correctly (retries of
    // the same question don't double-count it), so it's naturally capped
    // at initialCount — a real "how many of the assigned questions did you
    // get right before time ran out" percentage.
    const finalScore = Math.round((attempts / (initialCount || 1)) * 100);
    recordMissedWords();
    alert(`¡Tiempo! ⏱️ Respondiste correctamente ${attempts} de ${initialCount} preguntas.`);
    onComplete(segment.id, finalScore, initialCount, initialRegularCount, initialSentenceCount);
  };

  const shuffle = (array) => [...array].sort(() => Math.random() - 0.5);

  // ========================================================================
  // MOTOR DE DISTRACTORES INTELIGENTES (Sentence Bank)
  // ========================================================================
  const buildGrammarOptions = async (target, answer, distractorFallback) => {
    const meta = target.fullData || {};
    const mode = meta.distractorMode;

    // Hand-authored options, verbatim — e.g. the same verb's infinitive,
    // present indicative, present subjunctive and preterite forms laid out
    // side by side, so a student picks the form that actually fits the
    // sentence rather than just recognizing a word. Checked before every
    // other distractor mode: an author who already knows exactly which 4
    // forms to show doesn't need the live-verb-lookup machinery below, and
    // isn't limited by whatever that verb's own Verb Vault doc happens to
    // have filled in for a given tense/subject.
    if (Array.isArray(meta.mcOptions) && meta.mcOptions.length >= 2) {
      const options = meta.mcOptions.includes(answer) ? meta.mcOptions : [answer, ...meta.mcOptions];
      return shuffle(options);
    }

    if ((mode === 'binary_verb' || mode === 'quad_verb') && meta.targetLemma && meta.targetTense && meta.targetSubject) {
      const pair = PAIR_MAP[meta.pairTag];
      if (pair) {
        try {
          const verbData = await getVerbById(meta.targetLemma);
          if (verbData) {
            const otherTense = pair.a === meta.targetTense ? pair.b : pair.a;
            const counterpart = verbData.tenses?.[otherTense]?.[meta.targetSubject]?.target;
            let options = [answer];
            if (counterpart && counterpart !== answer) options.push(counterpart);

            if (mode === 'binary_verb') {
              if (options.length < 2) options.push(...distractorFallback(2 - options.length, options));
              return shuffle(options.slice(0, 2));
            }
            if (options.length < 4) options.push(...distractorFallback(4 - options.length, options));
            return shuffle(options);
          }
        } catch (err) {
          console.error('Error fetching verb for distractor engine:', err);
        }
      }
    }

    if (mode === 'fixed_pool' && meta.poolTag && POOL_MAP[meta.poolTag]) {
      const poolWords = POOL_MAP[meta.poolTag].words.filter((w) => w !== answer);
      let options = [answer];
      while (options.length < 4 && poolWords.length > 0) {
        const idx = Math.floor(Math.random() * poolWords.length);
        options.push(poolWords.splice(idx, 1)[0]);
      }
      return shuffle(options);
    }

    return shuffle([answer, ...distractorFallback(3, [answer])]);
  };

  // 🚀 HELPER: Safely extract English from DB Object
  const getEnglishTrans = (obj) => {
    if (!obj) return null;
    return obj.english || obj.en || obj.translation || obj.fullData?.english || obj.fullData?.en || obj.fullData?.translation || null;
  };

  // ========================================================================
  // EL GENERADOR
  // ========================================================================
  useEffect(() => {
    const generateQuestions = async () => {
      if (!segment) return;
      setIsGenerating(true);
      // Reset leftover state from whatever segment was open before this one —
      // without this, a segment with nothing to draw from (see the early
      // return below) left the PREVIOUS segment's questions and position on
      // screen once isGenerating flipped back to false, since nothing else
      // ever clears them.
      setQuestions([]);
      setCurrentIndex(0);

      let generatedQueue = [];
      const totalQs = segment.total_questions || 15;
      const rawConcepts = segment.introduced_concepts || [];
      const grammar = segment.pinned_sentences || [];
      const grammarHistoryPool = sentenceHistory || [];
      const targetTense = segment.targetTense || 'ALL';
      // Optional: restrict a verb segment to a FIXED SET of tenses (e.g.
      // affirmative + negative nosotros commands mixed in one segment),
      // rather than the single tense targetTense allows. Only ever narrows
      // — a segment that doesn't set this keeps today's exact behavior.
      const targetTenses = Array.isArray(segment.targetTenses) && segment.targetTenses.length > 0 ? segment.targetTenses : null;
      // Optional, and only meaningful alongside targetTenses: an EXACT count
      // of each tense across the segment's questions (e.g. 8 affirmative +
      // 7 negative tú commands), rather than leaving the split to chance —
      // targetTenses alone draws each question's tense independently at
      // random and can land anywhere near an even split, never a guaranteed
      // one. { [tenseId]: count } (should sum to total_questions; a
      // shortfall just silently draws fewer questions for the missing
      // slots, same as any other empty-tense-cell case). Built once here as
      // a shuffled per-question-slot assignment consumed by index below.
      const targetTenseCounts = (targetTenses && segment.targetTenseCounts && typeof segment.targetTenseCounts === 'object')
        ? segment.targetTenseCounts
        : null;
      const tenseForSlot = targetTenseCounts
        ? shuffle(Object.entries(targetTenseCounts).flatMap(([tense, count]) => Array(count).fill(tense)))
        : null;
      // A circle built in parts (see circleSegment.js): which part each question
      // comes from, so every part gets its own number of questions.
      const partForSlot = segment.parts?.length
        ? shuffle(segment.parts.flatMap((count, part) => Array(count).fill(part)))
        : null;
      const targetSubject = segment.targetSubject || 'any';
      const historyChance = segment.reviewMode ? (HISTORY_CHANCE_BY_MODE[segment.reviewMode] ?? LEGACY_HISTORY_CHANCE) : LEGACY_HISTORY_CHANCE;
      // Speaking-only mode: every vocab/verb question in this segment becomes
      // a production speak exercise (English/subject+tense shown, student
      // produces the Spanish by voice) instead of whatever questionMix was
      // set — see the typeQueue override below and the speak_verb/speak
      // format branches further down. Grammar (pinned_sentences) questions
      // are untouched by this flag; it only ever changes what a vocab/verb
      // draw pushes.
      const speakingOnly = !!segment.speakingOnly;

      // A sentence's grammarTags are for topic/organization (filtering in
      // the Learning Path builder, labeling the question) — using them to
      // ALSO scope which sentences can be each other's distractors means
      // every sentence sharing a topic (e.g. a whole vocab-style batch all
      // tagged the same chapter/unit) becomes fair game as a decoy for
      // every other one. distractorGroup is a separate, optional field for
      // narrowing that pool to a more specific category than the display
      // tags warrant (sibling-pool matching uses ONLY it, ignoring
      // grammarTags, when a sentence sets it) — but it only changes which
      // pool is PREFERRED, so it can't guarantee two specific sentences
      // never face each other (giving each its own unique group just
      // means neither is preferred, not that either is excluded — they
      // still fall into the same unprioritized "rest" bucket together).
      // Falls back to grammarTags for any sentence that never set it, so
      // older authored sentences keep behaving exactly as before.
      const getDistractorTags = (item) => (item.distractorGroup ? [item.distractorGroup] : (item.grammarTags || []));

      // For an actual guarantee (e.g. "a menudo" must never be offered as
      // a distractor for "con frecuencia" or vice versa — true near-
      // synonyms a student could defend either as correct), distractorExclude
      // hard-filters the candidate pool by exact answer text BEFORE the
      // tag-preference logic above ever runs, so exclusion holds no matter
      // how the tags/groups are set up.
      const getEligiblePool = (pool, item) => {
        const excluded = (item.distractorExclude || []).map((v) => v.trim().toLowerCase());
        return excluded.length === 0 ? pool : pool.filter((s) => !excluded.includes(s.value.trim().toLowerCase()));
      };

      // Every authored grammar sentence's own [[answer]], paired with its
      // distractor-pool tags — a same-register distractor source (e.g.
      // another adverbial/idiom phrase like "tal vez" or "sin duda") for a
      // phrase blank like "a lo mejor", instead of generic single
      // vocab/verb words ("de", "hacer") that are obviously the wrong
      // part of speech.
      const grammarAnswerPool = [...grammar, ...grammarHistoryPool]
        .map((s) => {
          const twoPart = s.label.match(/\[\[(.*?)\|(.*?)\]\]/);
          const onePart = s.label.match(/\[\[(.*?)\]\]/);
          const rawAnswer = twoPart ? twoPart[1] : onePart ? onePart[1] : null;
          if (!rawAnswer) return null;
          return { value: rawAnswer.replace(/[.,!?¿¡]/g, '').trim(), tags: getDistractorTags(s) };
        })
        .filter(Boolean);

      // Authored "reverse engineering" pairs (statement || question) — the
      // question halves double as a distractor pool for each other, same
      // shape as grammarAnswerPool above.
      const reverseQuestionPool = [...grammar, ...grammarHistoryPool]
        .filter((s) => s.label.includes('||'))
        .map((s) => {
          const [, q] = s.label.split('||');
          return q ? { value: q.trim(), tags: getDistractorTags(s) } : null;
        })
        .filter(Boolean);

      // Shared sibling-pool picker: prefers entries sharing a grammarTag
      // with the current target, falls back to the rest of the pool.
      const pickFromSiblingPool = (pool, excludeValues, tags, count) => {
        const excludeLower = excludeValues.map((a) => a.trim().toLowerCase());
        const candidates = pool.filter((s) => !excludeLower.includes(s.value.toLowerCase()));
        const tagMatches = tags.length > 0 ? candidates.filter((s) => s.tags.some((t) => tags.includes(t))) : [];
        const rest = candidates.filter((s) => !tagMatches.includes(s));
        const ordered = [...shuffle(tagMatches), ...shuffle(rest)];
        const seen = new Set();
        const picked = [];
        for (const s of ordered) {
          if (picked.length === count) break;
          const key = s.value.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          picked.push(s.value);
        }
        return picked;
      };

      // Admin-set quota (e.g. { recall: 5, mc: 3, matching: 1, listen: 1,
      // speak: 0, sentence: 0 }) replaces the old random pick among allowed
      // "modalities" — expand it into one shuffled slot per question, then
      // pop one per loop iteration below. `recall` renders as "conjugate" for
      // a verb target or "write" for a vocab target, decided per-question
      // once we know what kind of concept got drawn. A segment saved before
      // this existed (segment.modalities instead of questionMix) falls back
      // to plain recall for every slot.
      let typeQueue = [];
      if (speakingOnly) {
        typeQueue = new Array(totalQs).fill('speak');
      } else {
        if (segment.questionMix) {
          Object.entries(segment.questionMix).forEach(([type, count]) => {
            for (let n = 0; n < count; n++) typeQueue.push(type);
          });
        }
        typeQueue = shuffle(typeQueue);
        while (typeQueue.length < totalQs) typeQueue.push('recall');
      }

      // ASYNC UNPACK CURRENT CONCEPTS — a Learning Path segment embeds a full
      // SNAPSHOT of each concept's data (fullData) at the moment it was added
      // in the path builder, not a live reference. A verb GROUP's members
      // were already refetched live below (so a VerbEditor correction
      // reaches an already-built path immediately) — an individual verb and
      // a plain vocab word were NOT, so an edit made after a path was built
      // (e.g. adding an alt_answers synonym, or fixing a conjugation) would
      // silently keep replaying whatever was baked in at save time forever.
      // Both are now refetched the same way, keyed off of what fullData
      // actually looks like (a verb has `tenses`, a vocab word has
      // `palabra`) rather than how the item happened to be tagged when it
      // was added — a quieter, more reliable signal than isGroup/verbIds,
      // which only ever marked the GROUP case.
      let concepts = [];
      for (const c of rawConcepts) {
        if (c.isGroup && c.verbIds) {
          for (const vid of c.verbIds) {
            const verbData = await getVerbById(vid);
            if (verbData) concepts.push({ id: vid, label: vid, tags: c.tags, fullData: verbData, isVerbObj: true, only: c.only });
          }
        } else if (c.fullData?.tenses) {
          const verbData = await getVerbById(c.id);
          concepts.push(verbData ? { ...c, fullData: verbData } : c);
        } else if (c.fullData?.palabra) {
          const freshVocab = await getCachedDoc('vocabulary', c.id);
          concepts.push(freshVocab ? { ...c, fullData: freshVocab } : c);
        } else {
          concepts.push(c);
        }
      }

      // ASYNC UNPACK HISTORY
      let unpackedHistory = [];
      for (const h of history) {
        if (h.isGroup && h.verbIds) {
          for (const vid of h.verbIds) {
            const verbData = await getVerbById(vid);
            if (verbData) unpackedHistory.push({ id: vid, label: vid, tags: h.tags, fullData: verbData, isVerbObj: true });
          }
        } else {
          unpackedHistory.push(h);
        }
      }

      // Categorize
      const validVocab = concepts.filter(c => !c.isVerbObj && getEnglishTrans(c));
      const validVerbs = concepts.filter(c => c.isVerbObj || (c.fullData && c.fullData.tenses));

      const validHistoryVocab = unpackedHistory.filter(c => !c.isVerbObj && getEnglishTrans(c));
      const validHistoryVerbs = unpackedHistory.filter(c => c.isVerbObj || (c.fullData && c.fullData.tenses));
      const validHistory = [...validHistoryVocab, ...validHistoryVerbs];

      if (concepts.length === 0 && grammar.length === 0 && validHistory.length === 0 && grammarHistoryPool.length === 0) {
        setIsGenerating(false); return;
      }

      const masterPoolMap = new Map();
      validHistoryVocab.forEach(c => masterPoolMap.set(c.label.trim(), c));
      validVocab.forEach(c => masterPoolMap.set(c.label.trim(), c));
      const uniqueMasterPool = Array.from(masterPoolMap.values());
      setMasterPool(uniqueMasterPool);

      // Full-coverage mode: instead of the normal per-question random draw
      // (with replacement — fine for endless mixed practice, but can ask
      // about the same word twice while skipping another entirely), pre-
      // build a shuffled queue that covers every concept at least once,
      // then pads with extra random draws if totalQs asks for more than
      // the concept count. The caller is responsible for setting totalQs
      // to the concept count (e.g. 26 words → 26 questions) so "full
      // coverage" means exactly one pass, no repeats.
      //
      // On by default for any segment whose assigned concepts are ALL
      // vocab (no verb objects mixed in) — "show every word once" is a
      // strictly better default for focused vocab practice than the old
      // with-replacement draw, with no real downside, so it's not gated
      // behind an explicit flag the way Recuperación's segment.fullCoverage
      // forces it on for a mixed vocab+verb gate round. A speed round
      // keeps today's with-replacement rapid-fire drilling — "every word
      // once" doesn't fit a boss battle's pacing the same way.
      const isPureVocabSegment = validVocab.length > 0 && validVerbs.length === 0;
      const fullCoverage = !!segment.fullCoverage || (isPureVocabSegment && !isSpeedRound);
      let conceptQueue = [];
      if (fullCoverage) {
        const allTargets = shuffle([...validVocab, ...validVerbs]);
        conceptQueue = [...allTargets];
        for (let n = 0; allTargets.length > 0 && conceptQueue.length < totalQs; n++) {
          conceptQueue.push(allTargets[n % allTargets.length]);
        }
      }

      // 🚀 SMART DISTRACTOR GENERATOR
      // truncateToFirstWord=true (default) is for sentence-builder word banks,
      // where each option becomes a single draggable word tile. Vocab
      // multiple-choice passes false so a multi-word term like "Las Bellas
      // Artes" stays whole instead of showing up as a bare "las" option.
      const getWordDistractors = (count, excludeWordsArray = [], { truncateToFirstWord = true } = {}) => {
          if (count <= 0) return [];
          let options = [];
          const excludeLower = excludeWordsArray.map(w => w.trim().toLowerCase());

          // 1. Try to pull from valid vocab first
          const shuffledPool = shuffle(uniqueMasterPool);
          for (const item of shuffledPool) {
              // Exclude on the FULL cleaned label first — otherwise the
              // correct answer's own truncated fragment (e.g. "las" from
              // "Las Bellas Artes") won't string-match the untruncated
              // exclude list and sneaks back in as a fake distractor.
              const fullLabel = item.label.trim().replace(/[.,!?¿¡]/g, '').toLowerCase();
              if (!fullLabel || excludeLower.includes(fullLabel)) continue;

              let candidate = fullLabel;
              if (truncateToFirstWord && candidate.includes(' ')) candidate = candidate.split(' ')[0]; // Grabs first word of a phrase

              if (candidate && !options.includes(candidate) && !excludeLower.includes(candidate)) {
                  options.push(candidate);
              }
              if (options.length === count) break;
          }

          // 2. Fallbacks if the master pool is too small
          const fallbacks = shuffle(["el", "no", "yo", "a", "por", "para", "muy", "siempre", "nunca", "de", "con", "sin", "estar", "ser", "tener", "hacer", "y", "o", "que"]);
          for (const f of fallbacks) {
              if (options.length === count) break;
              if (!options.includes(f) && !excludeLower.includes(f)) {
                  options.push(f);
              }
          }
          return options;
      };

      // Word-tile version of pickFromSiblingPool, for the sentence-builder
      // word bank: splits sibling grammar answers into individual words so
      // the decoy tiles read as plausible alternatives (other adverbs,
      // connectors, etc.) instead of unrelated vocab/verb infinitives.
      const getGrammarWordDistractors = (count, excludeWords, tags) => {
        const excludeLower = excludeWords.map((w) => w.trim().toLowerCase());
        const tagMatches = tags.length > 0 ? grammarAnswerPool.filter((s) => s.tags.some((t) => tags.includes(t))) : [];
        const rest = grammarAnswerPool.filter((s) => !tagMatches.includes(s));
        const orderedWords = [...shuffle(tagMatches), ...shuffle(rest)].flatMap((s) => s.value.split(' '));
        const picked = [];
        for (const w of orderedWords) {
          if (picked.length === count) break;
          const clean = w.replace(/[.,!?¿¡]/g, '').toLowerCase();
          if (!clean || excludeLower.includes(clean) || picked.includes(clean)) continue;
          picked.push(clean);
        }
        if (picked.length < count) picked.push(...getWordDistractors(count - picked.length, [...excludeWords, ...picked]));
        return picked;
      };

      for (let i = 0; i < totalQs; i++) {

        // --- 1. REPASO DE ORACIONES (HISTORY) ---
        const historyWithContext = validHistoryVocab.filter(c => c.fullData?.context_1 || c.fullData?.context_sentences?.[0]);
        if (i > 0 && i % 4 === 0 && historyWithContext.length > 0 && !isSpeedRound) {
          const revConcept = historyWithContext[Math.floor(Math.random() * historyWithContext.length)];
          const ctx1 = revConcept.fullData?.context_1 || revConcept.fullData?.context_sentences?.[0];

          if (ctx1) {
              const spaSentence = typeof ctx1 === 'string' ? ctx1 : (ctx1.spanish || ctx1.es || revConcept.label);
              const engTrans = typeof ctx1 === 'string' ? "⚠️ Falta traducción (English) en BD" : (ctx1.english || ctx1.en || "⚠️ Falta traducción (English) en BD");
              const correctWords = spaSentence.replace(/[.,!?¿¡]/g, '').split(' ');

              generatedQueue.push({
                  id: `q_rev_${i}`, type: 'sentence_builder', prompt: engTrans, engTrans: engTrans,
                  options: shuffle([...correctWords, ...getWordDistractors(extraTiles, correctWords)]),
                  correctAnswer: spaSentence.replace(/[.,!?¿¡]/g, '').trim(), topic: `Repaso: ${revConcept.label}`,
                  _pointCategory: 'regular'
              });
              continue;
          }
        }

        // --- 2. GRAMÁTICA Y ORACIONES ---
        const forceHistory = concepts.length === 0;
        const requestedType = typeQueue[i] || 'recall';
        const isGrammarTurn = (grammar.length > 0 || grammarHistoryPool.length > 0) &&
          (requestedType === 'sentence' || (concepts.length === 0 && validHistory.length === 0));

        if (isGrammarTurn) {
          // Same reviewMode dial as the vocab/verb history draw below — pulls
          // from pinned sentences introduced by EARLIER segments instead of
          // this segment's own, at the rate the segment's reviewMode sets.
          // Falls back to whichever pool actually has content, so a segment
          // with nothing of its own (a pure "Solo repaso" segment) still
          // works, and a segment with nothing pinned anywhere upstream yet
          // (e.g. segment 1) just always draws its own.
          const useGrammarHistory = grammarHistoryPool.length > 0 &&
            (grammar.length === 0 || Math.random() < historyChance);
          const grammarSourcePool = useGrammarHistory ? grammarHistoryPool : grammar;

          // requestedType only shapes how an ALREADY-DRAWN sentence renders
          // (see the onePartMatch mc/sentence fork below) — on its own it
          // never affects which sentence gets drawn in the first place, so a
          // pool that deliberately mixes both markup styles (some sentences
          // [[respuesta]]-marked for MC, others [[forma|infinitivo]]-marked
          // for build-then-conjugate) would otherwise give a 'sentence' slot
          // only even odds of landing on a build-then-conjugate sentence at
          // all, wasting the rest. Narrow the draw to markup-compatible
          // candidates when the mix actually contains both styles; fall back
          // to the untouched full pool whenever that would leave nothing to
          // draw from, so a pool using only one style (every pre-existing
          // segment) draws exactly as it always has.
          const isTwoPartMarked = (s) => /\[\[(.*?)\|(.*?)\]\]/.test(s.label || '');
          const isOnePartMarked = (s) => !isTwoPartMarked(s) && /\[\[(.*?)\]\]/.test(s.label || '');
          let grammarDrawPool = grammarSourcePool;
          if (requestedType === 'mc') {
            const onlyMC = grammarSourcePool.filter(isOnePartMarked);
            if (onlyMC.length > 0) grammarDrawPool = onlyMC;
          } else if (requestedType === 'sentence') {
            const onlyBuildConjugate = grammarSourcePool.filter(isTwoPartMarked);
            if (onlyBuildConjugate.length > 0) grammarDrawPool = onlyBuildConjugate;
          }
          const target = grammarDrawPool[Math.floor(Math.random() * grammarDrawPool.length)];
          const spaSentence = target.label;
          const engTrans = getEnglishTrans(target) || "⚠️ Agrega la traducción en la base de datos";
          const targetTags = getDistractorTags(target);
          const targetAltAnswers = target.altAnswers || [];

          const twoPartMatch = spaSentence.match(/\[\[(.*?)\|(.*?)\]\]/);
          const onePartMatch = spaSentence.match(/\[\[(.*?)\]\]/);
          const onePartMatches = [...spaSentence.matchAll(/\[\[(.*?)\]\]/g)];
          const swapMatches = [...spaSentence.matchAll(/\{\{(.*?)\}\}/g)];

          if (spaSentence.includes('||')) {
              // --- REVERSE ENGINEERING (MC): "STATEMENT || correct question" ---
              const [statement, correctQuestion] = spaSentence.split('||').map((s) => s.trim());
              let distractors = pickFromSiblingPool(getEligiblePool(reverseQuestionPool, target), [correctQuestion], targetTags, 3);
              if (distractors.length < 3) {
                  const filler = shuffle(GENERIC_QUESTION_FILLERS).filter(
                      (f) => f.toLowerCase() !== correctQuestion.toLowerCase() && !distractors.includes(f)
                  );
                  distractors = [...distractors, ...filler].slice(0, 3);
              }
              const options = shuffle([correctQuestion, ...distractors]);
              generatedQueue.push({
                  id: `q_${i}`, type: 'mc', prompt: statement, engTrans: engTrans,
                  options, correctAnswer: correctQuestion,
                  topic: target.tags || 'Formula la Pregunta', _pointCategory: 'sentence'
              });
          } else if (swapMatches.length === 2 && !twoPartMatch) {
              // "{{word}} ... {{word}}" — same two marked words, two possible
              // presentations, coin flip each time it's drawn.
              const parts = spaSentence.split(/\{\{(.*?)\}\}/);
              const wordA = parts[1].trim();
              const wordB = parts[3].trim();
              if (Math.random() < 0.5) {
                  // --- LÓGICO O ILÓGICO: 50/50 swap the two marked words.
                  // No English translation shown — translating it would give
                  // away whether the swap happened.
                  const isLogical = Math.random() < 0.5;
                  const displayWords = isLogical ? [wordA, wordB] : [wordB, wordA];
                  const displaySentence = parts[0] + displayWords[0] + parts[2] + displayWords[1] + parts[4];
                  generatedQueue.push({
                      id: `q_${i}`, type: 'logic_judgment', prompt: displaySentence.trim(),
                      correctAnswer: isLogical ? 'lógico' : 'ilógico',
                      topic: target.tags || 'Lógico o Ilógico', _pointCategory: 'sentence'
                  });
              } else {
                  // --- SCRAMBLED SENTENCE: always the logical order (a
                  // reconstruction puzzle needs one correct target), drag the
                  // word tiles into place. Translation shown, same as any
                  // other sentence_builder.
                  const cleanDisplay = (parts[0] + wordA + parts[2] + wordB + parts[4]).replace(/[.,!?¿¡]/g, '').trim();
                  const correctWords = cleanDisplay.split(' ');
                  generatedQueue.push({
                      id: `q_${i}`, type: 'sentence_builder', prompt: engTrans, engTrans: engTrans,
                      options: shuffle([...correctWords, ...getGrammarWordDistractors(extraTiles, correctWords, targetTags)]),
                      correctAnswer: cleanDisplay, altAnswers: targetAltAnswers, topic: target.tags || 'Gramática', _pointCategory: 'sentence'
                  });
              }
          } else if (onePartMatches.length >= 2 && !isSpeedRound) {
              // "[[a]] ... [[b]] ... [[c]]" (2+ blanks) — same sentence, two
              // possible presentations, coin flip each time it's drawn.
              const parts = spaSentence.split(/\[\[(.*?)\]\]/);
              const answers = [];
              for (let idx = 1; idx < parts.length; idx += 2) answers.push(parts[idx].trim());
              if (Math.random() < 0.5) {
                  // --- MULTI-CLOZE (inline dropdowns), no distractors. No
                  // English translation shown — the Spanish sentence IS the
                  // dropdown puzzle, and translating it would give every
                  // blank's answer away.
                  generatedQueue.push({
                      id: `q_${i}`, type: 'multi_cloze', parts, answers, options: shuffle([...answers]),
                      correctAnswer: answers.join(', '),
                      topic: target.tags || 'Cloze Múltiple', _pointCategory: 'sentence'
                  });
              } else {
                  // --- SCRAMBLED SENTENCE: every blank filled in correctly,
                  // whole sentence shuffled into word tiles. Translation
                  // shown, same as any other sentence_builder.
                  const cleanDisplay = parts.map((p, idx) => (idx % 2 === 1 ? answers[(idx - 1) / 2] : p)).join('').replace(/[.,!?¿¡]/g, '').trim();
                  const correctWords = cleanDisplay.split(' ');
                  generatedQueue.push({
                      id: `q_${i}`, type: 'sentence_builder', prompt: engTrans, engTrans: engTrans,
                      options: shuffle([...correctWords, ...getGrammarWordDistractors(extraTiles, correctWords, targetTags)]),
                      correctAnswer: cleanDisplay, altAnswers: targetAltAnswers, topic: target.tags || 'Gramática', _pointCategory: 'sentence'
                  });
              }
          } else if (twoPartMatch) {
              const targetVerb = twoPartMatch[1].trim();
              const infinitive = twoPartMatch[2].trim();

              // Collapsing whitespace runs here (not just trimming) matters
              // for the word-order puzzle below: a stray double space
              // anywhere in the authored sentence — easy to introduce by
              // pasting from Word/Google Docs — would otherwise survive
              // into `cleanDisplay.split(' ')` as an invisible empty-string
              // tile, silently making the "correct" arrangement impossible
              // to actually assemble.
              let cleanDisplay = spaSentence.replace(twoPartMatch[0], infinitive).replace(/[.,!?¿¡]/g, '').replace(/\s+/g, ' ');
              let cleanCorrect = spaSentence.replace(twoPartMatch[0], targetVerb).replace(/[.,!?¿¡]/g, '').replace(/\s+/g, ' ');

              // conjugateOnly is the same plain-type rendering a speed round
              // uses, without opting the segment into the speed round's
              // actual countdown timer — for a sentence bank where word-order
              // reconstruction isn't wanted at all (a si-clause can
              // legitimately come before or after its result clause, so
              // asking a student to rebuild "the" order is ambiguous rather
              // than instructive), just typing the conjugated form is the
              // whole point.
              if (isSpeedRound || segment.conjugateOnly) {
                  // Without the clock, it looks like the second half of an
                  // "Ordena y Conjuga" question: English above, and the blank
                  // inside the sentence (`inSentence`).
                  const blankAt = spaSentence.indexOf(twoPartMatch[0]);
                  generatedQueue.push({
                      id: `q_${i}`, type: 'conjugate',
                      subject: cleanDisplay.replace(infinitive, '________'),
                      infinitive: infinitive, tense: 'Gramática', engTrans: engTrans,
                      correctAnswer: targetVerb, altAnswers: targetAltAnswers, topic: isSpeedRound ? 'Gramática (Velocidad)' : 'Gramática', isVerb: true,
                      inSentence: isSpeedRound ? null : { before: spaSentence.slice(0, blankAt).trim(), after: spaSentence.slice(blankAt + twoPartMatch[0].length).trim() },
                      _pointCategory: 'sentence'
                  });
              } else {
                  // The conjugated blank's own infinitive (`infinitive`) stays
                  // ONE tile here, even when it's a multi-word verb phrase
                  // (e.g. "parecer mal") — splitting it on spaces like the
                  // rest of the sentence would hand the student two separate
                  // freely-reorderable tiles ("parecer" and "mal") with
                  // nothing marking them as glued together, so a student who
                  // clicks every right word can still place "mal" in the
                  // wrong slot and fail the exact-sequence check below with
                  // no visible sign of what went wrong (see handleCheck's
                  // isSyntaxCorrect). A single-word infinitive behaves
                  // identically either way, so this is a pure generalization,
                  // not a behavior change for the common case.
                  const blankStart = spaSentence.indexOf(twoPartMatch[0]);
                  const cleanPart = (text) => text.replace(/[.,!?¿¡]/g, '').replace(/\s+/g, ' ').trim();
                  const beforeWords = cleanPart(spaSentence.slice(0, blankStart)).split(' ').filter(Boolean);
                  const afterWords = cleanPart(spaSentence.slice(blankStart + twoPartMatch[0].length)).split(' ').filter(Boolean);
                  let correctWords = [...beforeWords, infinitive, ...afterWords];
                  // Also exclude the phrase's individual words, not just the
                  // combined tile text, so a distractor draw can't put a
                  // second freestanding "mal" on the board alongside it.
                  let wordBank = shuffle([...correctWords, ...getWordDistractors(extraTiles, [...correctWords, ...infinitive.split(' ')])]);
                  generatedQueue.push({
                      id: `q_${i}`, type: 'sentence_builder_complex',
                      prompt: engTrans, engTrans: engTrans, options: wordBank,
                      correctSyntax: cleanDisplay.trim(), targetVerb: targetVerb, infinitive: infinitive,
                      correctAnswer: cleanCorrect.trim(), altAnswers: targetAltAnswers, topic: target.tags || 'Gramática (Ordena y Conjuga)', isVerb: true,
                      _pointCategory: 'sentence'
                  });
              }
          } else if (onePartMatch && !isSpeedRound) {
              const answer = onePartMatch[1];
              // Same authored [[blank]] sentence, two possible presentations.
              // A segment whose questionMix explicitly asks for 'mc' or
              // 'sentence' on this draw gets exactly that — this is what
              // lets a grammar segment's mc/sentence split actually mean
              // something, instead of always being dead weight next to
              // total_questions. Any other requested slot (recall, the
              // padding 'recall' used when the mix doesn't fill
              // total_questions, etc.) falls back to the original 50/50
              // coin flip, so every pre-existing segment that never set
              // mc/sentence on purpose keeps behaving exactly as before.
              const useMC = requestedType === 'mc' ? true : requestedType === 'sentence' ? false : Math.random() < 0.5;
              if (useMC) {
                  // --- MULTIPLE CHOICE: pick the right word/phrase for the blank ---
                  // Prefer other authored answers (same grammarTag first) over
                  // generic vocab words — a phrase blank like "a lo mejor" needs
                  // other adverbial/idiom phrases as distractors, not "de"/"hacer".
                  const smartFallback = (count, exclude) => {
                      const siblings = pickFromSiblingPool(getEligiblePool(grammarAnswerPool, target), exclude, targetTags, count);
                      if (siblings.length >= count) return siblings.slice(0, count);
                      return [...siblings, ...getWordDistractors(count - siblings.length, [...exclude, ...siblings])];
                  };
                  const options = await buildGrammarOptions(target, answer, smartFallback);
                  generatedQueue.push({ id: `q_${i}`, type: 'mc', prompt: spaSentence.replace(/\[\[(.*?)\]\]/, '________'), engTrans: engTrans, options: options, correctAnswer: answer, altAnswers: targetAltAnswers, showEnglish: !!target.fullData?.showEnglish, topic: target.tags || 'Gramática', _pointCategory: 'sentence' });
              } else {
                  // --- SCRAMBLED SENTENCE: rebuild the whole sentence, blank filled in ---
                  let cleanDisplay = spaSentence.replace(onePartMatch[0], answer).replace(/[.,!?¿¡]/g, '').trim();
                  let correctWords = cleanDisplay.split(' ');
                  generatedQueue.push({ id: `q_${i}`, type: 'sentence_builder', prompt: engTrans, engTrans: engTrans, options: shuffle([...correctWords, ...getGrammarWordDistractors(extraTiles, correctWords, targetTags)]), correctAnswer: cleanDisplay, altAnswers: targetAltAnswers, topic: target.tags || 'Gramática', _pointCategory: 'sentence' });
              }
          } else {
              let cleanDisplay = spaSentence.replace(/[.,!?¿¡]/g, '').trim();
              if (isSpeedRound) {
                  generatedQueue.push({ id: `q_${i}`, type: 'write', prompt: engTrans, engTrans: engTrans, correctAnswer: cleanDisplay, altAnswers: targetAltAnswers, topic: target.tags || 'Gramática (Velocidad)', _pointCategory: 'sentence' });
              } else if (requestedType === 'listen') {
                  // Full-sentence dictation: hear it, type it. Reuses the
                  // existing 'listen' UI (audio button + opt-out) unchanged.
                  generatedQueue.push({ id: `q_${i}`, type: 'listen', prompt: cleanDisplay, engTrans: engTrans, correctAnswer: cleanDisplay, altAnswers: targetAltAnswers, topic: target.tags || 'Dictado', _pointCategory: 'sentence' });
              } else if (requestedType === 'speak') {
                  // Full-sentence dictation: hear it, say it back — text
                  // stays hidden (isDictation) so it's blind listening, not
                  // reading aloud. Reuses the existing 'speak' UI (mic +
                  // opt-out) unchanged.
                  generatedQueue.push({ id: `q_${i}`, type: 'speak', isDictation: true, prompt: cleanDisplay, engTrans: engTrans, correctAnswer: cleanDisplay, altAnswers: targetAltAnswers, topic: target.tags || 'Dictado (Hablar)', _pointCategory: 'sentence' });
              } else {
                  let correctWords = cleanDisplay.split(' ');
                  generatedQueue.push({ id: `q_${i}`, type: 'sentence_builder', prompt: engTrans, engTrans: engTrans, options: shuffle([...correctWords, ...getGrammarWordDistractors(extraTiles, correctWords, targetTags)]), correctAnswer: cleanDisplay, altAnswers: targetAltAnswers, topic: target.tags || 'Gramática', _pointCategory: 'sentence' });
              }
          }
        }

        // --- 3. VOCABULARIO Y VERBOS ---
        else {
          let target;
          if (fullCoverage) {
            target = conceptQueue[i];
            if (!target) continue;
          } else {
            const isHistoryTurn = forceHistory || (validHistory.length > 0 && Math.random() < historyChance);
            // When this slot has a forced tense (targetTenseCounts), only a
            // verb that actually has that tense populated may be drawn —
            // otherwise the exact count the segment promised could silently
            // come up short (the generic tense-filter below would just skip
            // the question instead of guaranteeing the requested split).
            // `i < tenseForSlot.length` matters because a caller can inflate
            // `total_questions` past what the segment itself was authored
            // with (Recuperacion.jsx's gate bumps it up to the gate's own
            // questionCount) — `tenseForSlot` stays sized to the ORIGINAL
            // total_questions, so any slot past its end falls back to the
            // plain targetTenses/random behavior below instead of being
            // forced into a tense that doesn't exist at that index.
            const forcedTense = tenseForSlot && i < tenseForSlot.length ? tenseForSlot[i] : null;
            const part = partForSlot ? partForSlot[i % partForSlot.length] : null;
            const verbPool = part != null
              ? validVerbs.filter((v) => v.only?.part === part)
              : forcedTense
              ? validVerbs.filter((v) => v.fullData?.tenses?.[forcedTense] && typeof v.fullData.tenses[forcedTense] === 'object')
              : validVerbs;

            if (isHistoryTurn && validHistory.length > 0) target = validHistory[Math.floor(Math.random() * validHistory.length)];
            else if (verbPool.length > 0 && (forcedTense || Math.random() < 0.6)) target = verbPool[Math.floor(Math.random() * verbPool.length)];
            else if (validVocab.length > 0) target = validVocab[Math.floor(Math.random() * validVocab.length)];
            else if (verbPool.length > 0) target = verbPool[Math.floor(Math.random() * verbPool.length)];
            else continue;
          }

          if (target.fullData && target.fullData.tenses) {
            let availableTenses = Object.keys(target.fullData.tenses).filter(t => typeof target.fullData.tenses[t] === 'object');

            if (target.only) {
              availableTenses = availableTenses.filter((t) => t === target.only.tense);
            } else if (tenseForSlot && i < tenseForSlot.length) {
              const forced = tenseForSlot[i];
              availableTenses = availableTenses.includes(forced) ? [forced] : [];
            } else if (targetTenses) {
              availableTenses = availableTenses.filter((t) => targetTenses.includes(t));
            } else if (targetTense !== 'ALL' && availableTenses.includes(targetTense)) {
              availableTenses = [targetTense];
            }

            if (availableTenses.length > 0) {
              const randomTenseKey = availableTenses[Math.floor(Math.random() * availableTenses.length)];
              const tenseData = target.fullData.tenses[randomTenseKey];
              const isCommand = randomTenseKey.startsWith('imperativo'); // only Ud./Uds. can be told to do something
              const displaySubjects = { 'yo': 'yo', 'tú': 'tú', 'él_ella_ud': isCommand ? 'Ud.' : 'él/ella/Ud.', 'nosotros': 'nosotros', 'ellos_ellas_uds': isCommand ? 'Uds.' : 'ellos/ellas/Uds.', 'vosotros': 'vosotros' };

              let availableSubjects = Object.keys(tenseData).filter(k => displaySubjects[k] && tenseData[k]?.target);
              const wantedSubject = target.only?.subject || targetSubject;
              if (wantedSubject !== 'any') {
                // A strict single-subject request (e.g. pure tú commands):
                // only that subject, or none at all for this verb+tense if
                // it isn't populated — falls through to the same silent
                // zero-questions-for-this-pick path as an empty tense already does,
                // never a crash or a wrong-subject substitute.
                availableSubjects = availableSubjects.includes(wantedSubject) ? [wantedSubject] : [];
              } else if (Math.random() > 0.03) {
                availableSubjects = availableSubjects.filter(s => s !== 'vosotros');
              }

              if (availableSubjects.length > 0) {
                const randomSubject = availableSubjects[Math.floor(Math.random() * availableSubjects.length)];
                let conjugationData = tenseData[randomSubject];
                let engTrans = conjugationData.english;
                let spaTarget = conjugationData.target;

                // A student who doesn't already recognize this infinitive has no way
                // to know what it means from engTrans alone (that's the CONJUGATED
                // phrase, e.g. "you take advantage of" — stripping the subject and
                // reconstructing "to ___" isn't always obvious, especially for a less
                // common regular verb). translations.infinitivo.english is the bare
                // "to VERB" gloss already stored on the verb doc for exactly this
                // purpose. Carried on every format (including listen/speak) so a
                // listen/speak opt-out's 'write' replacement question can show it too.
                const infinitiveEnglish = target.fullData.translations?.infinitivo?.english || `to ${target.fullData.palabra}`;

                let format = 'conjugate';

                if (isSpeedRound) {
                  format = 'conjugate';
                } else if (requestedType === 'mc') {
                  format = 'mc_verb';
                } else if (requestedType === 'matching' && availableSubjects.length >= 2) {
                  format = 'matching_verb';
                } else if (requestedType === 'listen') {
                  format = 'listen_verb';
                } else if (requestedType === 'speak') {
                  format = 'speak_verb';
                } else {
                  format = 'conjugate'; // 'recall', or 'matching' with too few subjects to pair up
                }

                if (format === 'matching_verb') {
                    let pairs = [];
                    const subjs = shuffle(availableSubjects).slice(0, 5);
                    subjs.forEach(subj => {
                        pairs.push({
                            es: tenseData[subj].target,
                            en: `${target.fullData.palabra} (${displaySubjects[subj]})`
                        });
                    });

                    if (pairs.length >= 2) {
                        generatedQueue.push({
                            id: `q_${i}`, type: 'matching', topic: `Conecta las Conjugaciones: ${randomTenseKey.replace(/_/g, ' ')}`,
                            pairs: pairs, esOptions: shuffle(pairs.map(p=>p.es)), enOptions: shuffle(pairs.map(p=>p.en)), isVerb: true,
                            _pointCategory: 'regular'
                        });
                        continue;
                    }
                }

                if (format === 'mc_verb') {
                     let options = [spaTarget];
                     let otherSubjects = shuffle(availableSubjects.filter(s => s !== randomSubject));
                     for (let s of otherSubjects) {
                         if (options.length < 4 && tenseData[s]?.target) options.push(tenseData[s].target);
                     }
                     // The options here are all conjugations of the SAME verb (different
                     // subjects), so a student who doesn't already recognize the infinitive
                     // has no way to tell them apart from engTrans alone — same reasoning
                     // as the 'conjugate' recall format below.
                     generatedQueue.push({ id: `q_${i}`, type: 'mc', prompt: engTrans, engTrans: engTrans, options: shuffle(options), correctAnswer: spaTarget, topic: `Conjugación: ${randomTenseKey.replace(/_/g, ' ')}`, isVerb: true, infinitive: target.fullData.palabra, infinitiveEnglish, _pointCategory: 'regular' });
                } else if (format === 'listen_verb') {
                     generatedQueue.push({ id: `q_${i}`, type: 'listen', prompt: spaTarget, engTrans: engTrans, correctAnswer: spaTarget, topic: `Comprensión Auditiva: ${randomTenseKey.replace(/_/g, ' ')}`, isVerb: true, infinitive: target.fullData.palabra, infinitiveEnglish, _pointCategory: 'regular' });
                } else if (format === 'speak_verb') {
                     if (speakingOnly) {
                       // Production mode: show subject + infinitive + tense
                       // (same cue a 'conjugate' question shows), hide the
                       // conjugated Spanish form — the student has to
                       // produce it by voice from the cue alone, not read it.
                       generatedQueue.push({ id: `q_${i}`, type: 'speak', isProduction: true, subject: displaySubjects[randomSubject], engTrans: engTrans, correctAnswer: spaTarget, topic: `Producción: ${randomTenseKey.replace(/_/g, ' ')}`, isVerb: true, infinitive: target.fullData.palabra, infinitiveEnglish, tense: randomTenseKey.replace(/_/g, ' '), _pointCategory: 'regular' });
                     } else {
                       generatedQueue.push({ id: `q_${i}`, type: 'speak', prompt: spaTarget, engTrans: engTrans, correctAnswer: spaTarget, topic: `Pronunciación: ${randomTenseKey.replace(/_/g, ' ')}`, isVerb: true, infinitive: target.fullData.palabra, infinitiveEnglish, _pointCategory: 'regular' });
                     }
                } else {
                     // Imperfect subjunctive is the one tense pair where
                     // Spanish genuinely accepts two different endings as
                     // equally correct (hiciera/hiciese) — stored as two
                     // separate tense paradigms on the verb doc rather than
                     // one cell with both spellings, so a student typing
                     // either one needs the OTHER paradigm's form offered as
                     // an alt answer, not just whatever the random draw
                     // happened to pick as the "primary" tense.
                     const imperfectSubjPair = { subjuntivo_imperfecto_ra: 'subjuntivo_imperfecto_se', subjuntivo_imperfecto_se: 'subjuntivo_imperfecto_ra' };
                     const siblingTenseKey = imperfectSubjPair[randomTenseKey];
                     const siblingForm = siblingTenseKey && target.fullData.tenses[siblingTenseKey]?.[randomSubject]?.target;
                     const altAnswers = siblingForm && siblingForm !== spaTarget ? [siblingForm] : undefined;
                     generatedQueue.push({ id: `q_${i}`, type: 'conjugate', subject: displaySubjects[randomSubject], infinitive: target.fullData.palabra, infinitiveEnglish, tense: randomTenseKey.replace(/_/g, ' '), engTrans: engTrans, correctAnswer: spaTarget, altAnswers, topic: `Conjugación: ${randomTenseKey.replace(/_/g, ' ')}`, isVerb: true, _pointCategory: 'regular' });
                }
                continue;
              }
            }
          }

          // --- STANDARD VOCAB GENERATOR ---
          const engTrans = getEnglishTrans(target) || "⚠️ Falta traducción (English) en BD";
          const spaWord = target.label.trim();
          // Alternate accepted answers (synonyms, e.g. "sano" for "saludable")
          // only ever widen what a TYPED answer accepts — checkAnswerLeniently
          // already treats a comma-joined correctAnswer as multiple valid
          // answers. mc/matching keep using the single canonical spaWord,
          // since an alternate would make no sense as a button/tile.
          const altAnswers = (target.fullData?.alt_answers || []).map((a) => (a || '').trim()).filter(Boolean);
          const typedCorrectAnswer = [spaWord, ...altAnswers].join(', ');

          let format = 'write';

          if (isSpeedRound) {
            format = 'write';
          } else if (requestedType === 'mc') {
            format = 'mc';
          } else if (requestedType === 'matching' && uniqueMasterPool.length >= 5) {
            format = 'matching';
          } else if (requestedType === 'listen') {
            format = 'listen';
          } else if (requestedType === 'speak') {
            format = 'speak';
          } else {
            format = 'write'; // 'recall', or 'matching' with too small a pool
          }

          if (format === 'matching') {
            const matchPool = shuffle([...uniqueMasterPool]).slice(0, 5);
            generatedQueue.push({ id: `q_${i}`, type: 'matching', topic: 'Vocabulario (Conecta las palabras)', pairs: matchPool.map(c => ({ es: c.label.trim(), en: (getEnglishTrans(c) || "Translation").trim() })), esOptions: shuffle(matchPool.map(c => c.label.trim())), enOptions: shuffle(matchPool.map(c => (getEnglishTrans(c) || "Translation").trim())), _pointCategory: 'regular' });
          } else if (format === 'mc') {
            let options = [spaWord, ...getWordDistractors(3, [spaWord], { truncateToFirstWord: false })];
            generatedQueue.push({ id: `q_${i}`, type: 'mc', prompt: engTrans, engTrans: engTrans, options: shuffle(options), correctAnswer: spaWord, topic: target.tags || 'Vocabulario', _pointCategory: 'regular' });
          } else if (format === 'listen') {
            generatedQueue.push({ id: `q_${i}`, type: 'listen', prompt: spaWord, engTrans: engTrans, correctAnswer: typedCorrectAnswer, topic: target.tags || 'Comprensión Auditiva', _pointCategory: 'regular' });
          } else if (format === 'speak') {
            if (speakingOnly) {
              // Production mode: show the English word, hide the Spanish —
              // the student has to produce it by voice, not read it aloud.
              generatedQueue.push({ id: `q_${i}`, type: 'speak', isProduction: true, prompt: engTrans, engTrans: engTrans, correctAnswer: typedCorrectAnswer, topic: target.tags || 'Producción', _pointCategory: 'regular' });
            } else {
              generatedQueue.push({ id: `q_${i}`, type: 'speak', prompt: spaWord, engTrans: engTrans, correctAnswer: typedCorrectAnswer, topic: target.tags || 'Pronunciación', _pointCategory: 'regular' });
            }
          } else {
            generatedQueue.push({ id: `q_${i}`, type: 'write', prompt: engTrans, engTrans: engTrans, correctAnswer: typedCorrectAnswer, topic: target.tags || 'Escritura', _pointCategory: 'regular' });
          }
        }
      }
      setQuestions(generatedQueue);
      setInitialCount(generatedQueue.length);
      setInitialSentenceCount(generatedQueue.filter((q) => q._pointCategory === 'sentence').length);
      setInitialRegularCount(generatedQueue.filter((q) => q._pointCategory !== 'sentence').length);
      setIsGenerating(false);
    };

    generateQuestions();
  }, [segment, history, extraTiles]);

  // ========================================================================
  // RECONOCIMIENTO DE VOZ Y OPT-OUT
  // ========================================================================
  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("Tu navegador no soporta reconocimiento de voz.");

    const recognition = new SpeechRecognition();
    recognition.lang = 'es-US'; recognition.interimResults = false; recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setUserAnswer(transcript);

      const { correct, missedArticle, missedAccent } = checkAnswerLeniently(transcript, questions[currentIndex].correctAnswer, questions[currentIndex].isVerb);
      if (correct) {
          setIsCorrect(correct); setMissedArticle(missedArticle); setMissedAccent(missedAccent); setIsChecked(true); setAttempts(prev => prev + 1);
      } else if (missedAccent) {
          setIsCorrect(false); setMissedAccent(true); setIsChecked(true);
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const handleOptOut = () => {
    const currentQ = questions[currentIndex];
    const spaWord = currentQ.correctAnswer;
    const engTrans = currentQ.engTrans || "Traducción";
    const rep1 = {
      id: currentQ.id + '_rep1_' + Date.now(), type: 'write', prompt: engTrans, correctAnswer: spaWord,
      topic: 'Reemplazo: Escritura', isVerb: currentQ.isVerb,
      infinitive: currentQ.infinitive, infinitiveEnglish: currentQ.infinitiveEnglish,
    };
    setQuestions(prev => [...prev, rep1]);
    setCurrentIndex(prev => prev + 1);
    resetInteractiveState();
  };

  // ========================================================================
  // MATCHING & AUDIO ENGINE
  // ========================================================================
  useEffect(() => {
    const currentQ = questions[currentIndex];
    if (currentQ?.type === 'matching' && matchSelEs && matchSelEn) {
      const isValid = currentQ.pairs.some(p => p.es === matchSelEs && p.en === matchSelEn);
      if (isValid) setMatchedPairs(prev => [...prev, matchSelEs]);
      else { markMissed(currentQ.id); }
      setTimeout(() => { setMatchSelEs(null); setMatchSelEn(null); }, 200);
    }
  }, [matchSelEs, matchSelEn, currentIndex, questions]);

  useEffect(() => {
    const currentQ = questions[currentIndex];
    if (currentQ?.type === 'matching' && matchedPairs.length === currentQ.pairs.length) {
       setIsChecked(true); setIsCorrect(true);
    }
  }, [matchedPairs, currentIndex, questions]);

  useEffect(() => {
    const q = questions[currentIndex];
    // A dictation-mode 'speak' question hides its text (see isDictation
    // below), so — unlike the normal "read this aloud" speak format — it
    // needs to autoplay too, or the student has nothing to go on.
    if (q?.type === 'listen' || (q?.type === 'speak' && q?.isDictation)) playAudio(q.prompt);
  }, [currentIndex, questions]);

  // ========================================================================
  // LÓGICA DEL BUCLE DE JUEGO
  // ========================================================================
  const resetInteractiveState = (fallbackPhase = 'build') => {
    setUserAnswer(''); setSelectedOption(null); setBuiltSentence([]);
    setMatchSelEs(null); setMatchSelEn(null); setMatchedPairs([]);
    setIsChecked(false); setIsCorrect(false); setMissedArticle(false); setMissedAccent(false);
    setComplexPhase(fallbackPhase); setMultiClozeSelections([]); setUsedPass(false);
  };

  // Spends one Pass Card and marks the CURRENT question correct — same
  // accounting as a genuine correct answer (attempts+1, no retry), so it
  // costs nothing toward the final score. Deliberately type-agnostic: rather
  // than reaching into every question type's own interactive sub-state
  // (builtSentence, multiClozeSelections, matchedPairs, ...) to visually
  // fill in the right answer, the reveal is shown generically in the shared
  // feedback panel below (see the `usedPass` branch there) — one hook point
  // instead of one per question type.
  const handleUsePass = async () => {
    if (!currentUser?.uid || localPassCards <= 0 || isChecked) return;
    const result = await redeemPassCard(currentUser.uid);
    if (!result.ok) { setLocalPassCards(0); return; }
    setLocalPassCards(result.remaining);
    setIsCorrect(true); setIsChecked(true); setMissedArticle(false); setMissedAccent(false);
    setUsedPass(true);
    setAttempts(prev => prev + 1);
  };

  // Spends one Time Boost and adds TIME_BOOST_SECONDS to the ticking
  // isSpeedRound clock — purely a timer side effect, unlike Pass Card it
  // never touches grading/question state, so there's no question-type
  // special-casing needed. Only offered while the clock hasn't already hit
  // zero (handleTimeUp already ends the segment at that point, so there's
  // nothing left to extend).
  const handleUseTimeBoost = async () => {
    if (!currentUser?.uid || localTimeBoosts <= 0 || timeLeft <= 0) return;
    const result = await redeemTimeBoost(currentUser.uid);
    if (!result.ok) { setLocalTimeBoosts(0); return; }
    setLocalTimeBoosts(result.remaining);
    setTimeLeft((prev) => prev + TIME_BOOST_SECONDS);
  };

  const handleCheck = () => {
    const currentQ = questions[currentIndex];
    if (currentQ.type === 'matching') return;

    // 🚀 COMPLEX 2-PART CHECK LOGIC
    if (currentQ.type === 'sentence_builder_complex') {
        if (complexPhase === 'build') {
            // NFC-normalized before comparing — the same accented letter can
            // arrive as one precomposed character or as a base letter plus a
            // separate combining accent mark (common after a copy/paste from
            // Word or Google Docs); both render identically on screen but
            // fail a plain === compare, which would mark a visually-correct
            // arrangement wrong with no visible sign of why.
            const isSyntaxCorrect =
              builtSentence.join(' ').toLowerCase().normalize('NFC') === currentQ.correctSyntax.toLowerCase().normalize('NFC');
            if (isSyntaxCorrect) {
                setComplexPhase('conjugate');
                return;
            } else {
                setIsCorrect(false); setIsChecked(true); markMissed(currentQ.id);
                setQuestions(prev => [...prev, { ...currentQ, id: currentQ.id + '_retry_' + Date.now() }]);
                return;
            }
        } else {
            if (!userAnswer.trim()) return;
            // A verb can have two right forms (tuviera / tuviese).
            const results = [currentQ.targetVerb, ...(currentQ.altAnswers || [])].map((a) => checkAnswerLeniently(userAnswer, a, true));
            const { correct, missedArticle, missedAccent } = results.find((r) => r.correct) || results[0];
            setIsCorrect(correct); setMissedArticle(missedArticle); setMissedAccent(missedAccent); setIsChecked(true);
            if (!correct) {
                markMissed(currentQ.id);
                setQuestions(prev => [...prev, { ...currentQ, id: currentQ.id + '_retry_' + Date.now(), complexPhaseFallback: 'conjugate' }]);
            } else {
                setAttempts(prev => prev + 1);
            }
            return;
        }
    }

    // 🚀 MULTI-CLOZE CHECK LOGIC — every blank must match its own slot
    if (currentQ.type === 'multi_cloze') {
        const correct = currentQ.answers.every(
            (a, idx) => (multiClozeSelections[idx] || '').trim().toLowerCase() === a.trim().toLowerCase()
        );
        setIsCorrect(correct); setIsChecked(true);
        if (!correct) {
            markMissed(currentQ.id);
            setQuestions(prev => [...prev, { ...currentQ, id: currentQ.id + '_retry_' + Date.now() }]);
        } else {
            setAttempts(prev => prev + 1);
        }
        return;
    }

    let userString = '';
    if (currentQ.type === 'mc' || currentQ.type === 'logic_judgment') userString = selectedOption || '';
    else if (currentQ.type === 'sentence_builder') userString = builtSentence.join(' ');
    else userString = userAnswer;

    if (!userString.trim()) return;

    // A sentence can have more than one valid phrasing (e.g. a word-order
    // variant a sentence_builder's own fixed tile set still happens to
    // support, or an equally correct way to say the same thing for a
    // free-typed/dictation answer) — try the primary correctAnswer first,
    // and only fall back to altAnswers if it didn't match, so the
    // feedback shown (missedArticle/missedAccent) still reflects whichever
    // one actually matched rather than always the primary.
    let result = checkAnswerLeniently(userString, currentQ.correctAnswer, currentQ.isVerb);
    if (!result.correct && currentQ.altAnswers?.length > 0) {
      for (const alt of currentQ.altAnswers) {
        const altResult = checkAnswerLeniently(userString, alt, currentQ.isVerb);
        if (altResult.correct) { result = altResult; break; }
      }
    }
    const { correct, missedArticle, missedAccent } = result;
    setIsCorrect(correct); setMissedArticle(missedArticle); setMissedAccent(missedAccent); setIsChecked(true);

    if (!correct) {
      markMissed(currentQ.id);
      setQuestions(prev => [...prev, { ...currentQ, id: currentQ.id + '_retry_' + Date.now() }]);
    } else {
      setAttempts(prev => prev + 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      const nextQ = questions[currentIndex + 1];
      setCurrentIndex(currentIndex + 1);
      resetInteractiveState(nextQ.complexPhaseFallback || 'build');
    } else {
      // NOT initialCount/(initialCount+retries) — `retries` is a raw count
      // of every wrong SUBMISSION (a matching question's every mismatched
      // pair click, or every failed retry of the same hard question all
      // bump it once each), so it over-penalizes far past "how many of the
      // assigned questions did the student actually miss." `missedIds` (see
      // markMissed) instead counts each distinct original question at most
      // once no matter how many times it was retried, so missing 1 of 15
      // genuinely scores ~93%, not something in the 70s.
      recordMissedWords();
      const missedCount = Math.min(missedIds.size, initialCount);
      const correctCount = Math.max(0, initialCount - missedCount);
      const finalScore = Math.round((correctCount / (initialCount || 1)) * 100);
      onComplete(segment.id, finalScore, initialCount, initialRegularCount, initialSentenceCount);
    }
  };

  // Speaking questions behave like someone holding up a flashcard: get it
  // right and the next one appears on its own; get it wrong (or just
  // missed an accent) and it stays up so there's time to see/hear the
  // correct answer before moving on with "Continuar". Scoped to 'speak'
  // only — every other question type still waits for an explicit tap.
  // Excludes the final question: handleNext's "else" branch there calls
  // onComplete without resetting isChecked/isCorrect, so this effect's own
  // dependencies would never change to clean up a pending timer — a
  // manual "Continuar" tap right after a correct last answer (before this
  // timer fires) would otherwise call onComplete a second time ~1s later.
  useEffect(() => {
    const q = questions[currentIndex];
    if (q?.type === 'speak' && isChecked && isCorrect && currentIndex < questions.length - 1) {
      const timer = setTimeout(() => handleNext(), 1000);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isChecked, isCorrect, currentIndex]);

  if (isGenerating) {
    return (
      <div className="fixed inset-0 z-[100] bg-slate-50 flex items-center justify-center">
        <div className="text-xl font-bold text-slate-500 animate-pulse">Generando la ruta...</div>
      </div>
    );
  }

  if (!segment) return null;

  // A segment with no concepts/sentences pinned to it generates zero
  // questions — this used to render nothing at all (the overlay just
  // vanished), which looked identical to the segment silently failing to
  // open. Show it plainly instead so a teacher building the path sees
  // exactly what's missing, and a student isn't left wondering if the app
  // is broken.
  if (questions.length === 0) {
    return (
      <div className="fixed inset-0 z-[100] bg-slate-50 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="text-5xl">📭</div>
        <h2 className="text-xl font-black text-slate-700">Este segmento todavía no tiene preguntas</h2>
        <p className="text-sm text-slate-500 max-w-sm">
          No hay oraciones ni conceptos asignados a este segmento todavía. Pídele a tu profesor/a que lo complete.
        </p>
        <button
          onClick={onClose}
          className="mt-2 bg-slate-800 hover:bg-slate-700 text-white font-black uppercase tracking-widest text-xs px-6 py-3 rounded-xl transition-colors"
        >
          Volver
        </button>
      </div>
    );
  }
  const currentQ = questions[currentIndex];
  const progressPercent = Math.round(((currentIndex) / questions.length) * 100);

  const isButtonDisabled = (!isChecked && currentQ.type === 'matching') ||
                           (currentQ.type === 'sentence_builder_complex' && complexPhase === 'build' && builtSentence.length === 0 && !isChecked) ||
                           (currentQ.type === 'sentence_builder_complex' && complexPhase === 'conjugate' && !userAnswer.trim() && !isChecked) ||
                           (currentQ.type === 'multi_cloze' && multiClozeSelections.filter(Boolean).length < currentQ.answers.length && !isChecked) ||
                           (!selectedOption && !userAnswer.trim() && builtSentence.length === 0 && currentQ.type !== 'matching' && currentQ.type !== 'sentence_builder_complex' && currentQ.type !== 'multi_cloze' && !isChecked) ||
                           isListening;

  // A Spanish sentence with the verb left out, typed right inside it.
  const renderConjugateCard = (before, after) => (
    <div className="bg-white p-6 md:p-8 rounded-2xl border-2 border-slate-200 shadow-sm animate-fade-in">
      <div className="flex flex-wrap items-center justify-center gap-3 text-2xl md:text-3xl font-bold text-slate-800">
        {before && <span>{before}</span>}
        <input key={currentQ.id} autoFocus type="text" value={userAnswer} onChange={e => setUserAnswer(e.target.value)} readOnly={isChecked}
          className="w-56 max-w-full md:w-64 text-center border-b-4 border-blue-500 bg-blue-50 focus:bg-blue-100 text-blue-900 rounded-t-lg outline-none px-2 py-1 mx-1"
          onKeyDown={(e) => { if (e.key === 'Enter' && !isButtonDisabled) isChecked ? handleNext() : handleCheck(); }} />
        {after && <span>{after}</span>}
      </div>
      <p className="text-xs font-bold text-emerald-600 mt-6 uppercase tracking-widest">Conjuga el verbo: <span className="font-black text-emerald-800">{currentQ.infinitive}</span></p>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] bg-slate-50 flex flex-col font-sans">
      <div className="flex-none p-4 flex items-center justify-between gap-4 max-w-3xl mx-auto w-full bg-slate-50 z-10">
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600 font-bold text-xl px-2 transition-colors">✕</button>

        <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden shadow-inner">
          <div className="bg-emerald-500 h-3 transition-all duration-300" style={{ width: `${progressPercent}%` }}></div>
        </div>

        <span className="text-slate-500 font-black text-sm">{currentIndex + 1}/{questions.length}</span>

        {isSpeedRound && (
          <div className="flex items-center gap-2">
            <div className={`font-mono text-xl font-black flex items-center gap-1 transition-colors duration-300 ${
              timeLeft <= 10 ? 'text-rose-600 animate-pulse drop-shadow-md' : 'text-slate-700'
            }`}>
              ⏱️ {timeLeft}s
            </div>
            {localTimeBoosts > 0 && (
              <button
                type="button"
                onClick={handleUseTimeBoost}
                title={`Añade ${TIME_BOOST_SECONDS} segundos al reloj`}
                className="px-3 py-1.5 rounded-xl font-black text-xs shadow-sm transition-all active:scale-95 bg-cyan-600 hover:bg-cyan-700 text-white whitespace-nowrap"
              >
                ⏱️+{TIME_BOOST_SECONDS}s <span className="text-cyan-200">({localTimeBoosts})</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col items-center justify-start md:justify-center overflow-y-auto p-4 md:p-6 w-full">
        <div className="w-full max-w-3xl mx-auto text-center pb-8">
          <span className="text-xs font-black uppercase tracking-widest text-emerald-600 mb-6 block">
            {isSpeedRound && <span className="text-rose-600 mr-2">🔥 RETO DE VELOCIDAD</span>}
            {currentQ.topic}
          </span>

          {/* 🚀 COMPLEX 2-PART SENTENCE BUILDER UI */}
          {currentQ.type === 'sentence_builder_complex' && (
            <div className="animate-fade-in w-full max-w-2xl mx-auto text-center">
              <h2 className="text-2xl md:text-3xl font-black text-slate-800 mb-8">{currentQ.prompt}</h2>

              <div className="flex items-center justify-center gap-4 mb-6">
                 <div className={`px-4 py-1 rounded-full text-xs font-black uppercase tracking-widest transition-all ${complexPhase === 'build' ? 'bg-blue-600 text-white shadow-md scale-105' : 'bg-emerald-100 text-emerald-800'}`}>1. Ordena</div>
                 <div className={`px-4 py-1 rounded-full text-xs font-black uppercase tracking-widest transition-all ${complexPhase === 'conjugate' ? 'bg-blue-600 text-white shadow-md scale-105' : 'bg-slate-200 text-slate-500'}`}>2. Conjuga</div>
              </div>

              {complexPhase === 'build' ? (
                <>
                   <div className="min-h-[80px] w-full p-4 rounded-2xl border-2 border-slate-300 bg-white mb-6 flex flex-wrap gap-2 justify-center">
                     {builtSentence.map((word, i) => (
                       <button key={`ans-${i}`} onClick={() => setBuiltSentence(prev => prev.filter((_, idx) => idx !== i))}
                         className="bg-blue-100 border border-blue-300 text-blue-900 font-bold px-4 py-2 rounded-xl shadow-sm transition-transform active:scale-95">{word}</button>
                     ))}
                   </div>
                   <div className="flex flex-wrap gap-3 justify-center">
                     {currentQ.options.map((word, i) => {
                       if (builtSentence.filter(w => w === word).length >= currentQ.options.filter(w => w === word).length) return null;
                       return (
                         <button key={`opt-${i}`} onClick={() => setBuiltSentence([...builtSentence, word])}
                           className="bg-white border-2 border-slate-200 hover:bg-slate-50 text-slate-700 font-bold px-4 py-2 rounded-xl shadow-sm transition-transform active:scale-95">{word}</button>
                       );
                     })}
                   </div>
                </>
              ) : (
                (() => {
                    // The infinitive can be a multi-word phrase (e.g. "resolver
                    // dudas"), which never equals any single space-split word, so
                    // it's matched as a substring of the sentence instead — not
                    // word-by-word — then split into the text before/after it.
                    const syntax = currentQ.correctSyntax;
                    const infinitive = currentQ.infinitive;
                    const idx = syntax.toLowerCase().indexOf(infinitive.toLowerCase());
                    const before = idx === -1 ? syntax : syntax.slice(0, idx).trim();
                    const after = idx === -1 ? '' : syntax.slice(idx + infinitive.length).trim();
                    return renderConjugateCard(before, after);
                })()
              )}
            </div>
          )}

          {currentQ.type === 'conjugate' && currentQ.inSentence && (
            <div className="animate-fade-in w-full max-w-2xl mx-auto text-center">
              <h2 className="text-2xl md:text-3xl font-black text-slate-800 mb-8">{currentQ.engTrans}</h2>
              {renderConjugateCard(currentQ.inSentence.before, currentQ.inSentence.after)}
            </div>
          )}

          {currentQ.type === 'conjugate' && !currentQ.inSentence && (
            <div className="animate-fade-in">
              <div className="flex flex-wrap items-center justify-center gap-3 mb-1">
                <span className="bg-emerald-100 text-emerald-800 font-black px-4 py-2 rounded-xl border border-emerald-300 shadow-sm text-lg">
                    {currentQ.infinitive}
                </span>
                <span className="bg-slate-800 text-white font-bold px-3 py-1.5 rounded-lg text-xs uppercase tracking-widest shadow-sm">
                    {currentQ.tense}
                </span>
              </div>
              {currentQ.infinitiveEnglish && (
                <p className="text-center text-slate-400 text-sm font-medium mb-5">{currentQ.infinitiveEnglish}</p>
              )}

              <div className="flex items-end justify-center gap-4 mb-8">
                 <h2 className="text-3xl md:text-4xl font-black text-slate-800">{currentQ.subject}</h2>
                 <div className="w-48 border-b-4 border-slate-300 pb-1"></div>
              </div>

              <input type="text" value={userAnswer} onChange={(e) => setUserAnswer(e.target.value)} readOnly={isChecked} placeholder="Conjuga el verbo..."
                className="w-full max-w-md text-xl p-4 rounded-2xl border-2 text-center bg-white shadow-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-all font-bold text-slate-700"
                onKeyDown={(e) => { if (e.key === 'Enter' && !isButtonDisabled) isChecked ? handleNext() : handleCheck(); }} autoFocus />

              {currentQ.engTrans && <p className="text-slate-400 font-medium mt-6">{currentQ.engTrans}</p>}
            </div>
          )}

          {currentQ.type === 'matching' && (
            <>
              <div className="grid grid-cols-2 gap-3 md:gap-6 w-full max-w-2xl mx-auto mt-2">
                <div className="flex flex-col gap-2 md:gap-3">
                  {currentQ.esOptions.map((es, i) => {
                    const isMatched = matchedPairs.includes(es);
                    return (
                      <button key={`es-${i}`} onClick={() => setMatchSelEs(es)} disabled={isMatched}
                        className={`p-3 md:p-4 rounded-xl md:rounded-2xl border-2 text-sm md:text-base font-bold transition-all ${
                          isMatched ? 'opacity-0 cursor-default' :
                          matchSelEs === es ? 'bg-sky-100 border-sky-500 text-sky-800 ring-2' : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300'
                        }`}
                      >{es}</button>
                    )
                  })}
                </div>
                <div className="flex flex-col gap-2 md:gap-3">
                  {currentQ.enOptions.map((en, i) => {
                    const isMatched = currentQ.pairs.some(p => p.en === en && matchedPairs.includes(p.es));
                    return (
                      <button key={`en-${i}`} onClick={() => setMatchSelEn(en)} disabled={isMatched}
                        className={`p-3 md:p-4 rounded-xl md:rounded-2xl border-2 border-dashed text-sm md:text-base font-bold transition-all ${
                          isMatched ? 'opacity-0 cursor-default' :
                          matchSelEn === en ? 'bg-indigo-50 border-indigo-500 text-indigo-800 ring-2' : 'bg-white border-slate-300 text-slate-600 hover:border-indigo-300'
                        }`}
                      >{en}</button>
                    )
                  })}
                </div>
              </div>
            </>
          )}

          {currentQ.type === 'mc' && (
            <>
              {currentQ.infinitive && (
                <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
                  <span className="bg-emerald-100 text-emerald-800 font-black px-4 py-2 rounded-xl border border-emerald-300 shadow-sm text-lg">
                    {currentQ.infinitive}
                  </span>
                  {currentQ.infinitiveEnglish && (
                    <span className="text-slate-400 text-sm font-medium">{currentQ.infinitiveEnglish}</span>
                  )}
                </div>
              )}
              {/* Only for sentences that ask for it (por / para): in others the English gives the answer away. */}
              {currentQ.showEnglish && <p className="text-xl md:text-2xl font-bold text-slate-500 mb-4">{currentQ.engTrans}</p>}
              <h2 className="text-3xl md:text-4xl font-black text-slate-800 mb-8">{currentQ.prompt}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                {currentQ.options.map((opt, i) => {
                  const { correct } = checkAnswerLeniently(opt, currentQ.correctAnswer, currentQ.isVerb);
                  return (
                    <button key={i} disabled={isChecked} onClick={() => setSelectedOption(opt)}
                      className={`p-4 rounded-2xl border-2 font-bold text-lg transition-all ${
                        isChecked && correct ? 'bg-emerald-100 border-emerald-500 text-emerald-800' :
                        isChecked && selectedOption === opt && !correct ? 'bg-red-100 border-red-500 text-red-800' :
                        selectedOption === opt ? 'bg-blue-100 border-blue-500 text-blue-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >{opt}</button>
                  )
                })}
              </div>
            </>
          )}

          {currentQ.type === 'speak' && (
            <>
              <p className="text-slate-500 font-bold mb-2">
                {currentQ.isDictation
                  ? 'Escucha y repite en voz alta:'
                  : currentQ.isProduction
                    ? (currentQ.isVerb ? 'Conjuga en voz alta:' : 'Dilo en español, en voz alta:')
                    : 'Lee en voz alta:'}
              </p>

              <div className="flex flex-col items-center justify-center mb-8">
                  {currentQ.isDictation ? (
                    <button
                      onClick={() => playAudio(primaryAnswer(currentQ.correctAnswer))}
                      className="w-20 h-20 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-3xl shadow-lg transition-transform active:scale-95"
                      title="Escuchar de nuevo"
                    >
                        🔊
                    </button>
                  ) : currentQ.isProduction && currentQ.isVerb ? (
                    // Same cue a 'conjugate' question shows (infinitive + tense
                    // + subject) — no audio button here, since playing the
                    // conjugated form would hand over the answer this format
                    // is asking the student to produce from memory.
                    <div>
                      <div className="flex flex-wrap items-center justify-center gap-3 mb-1">
                        <span className="bg-emerald-100 text-emerald-800 font-black px-4 py-2 rounded-xl border border-emerald-300 shadow-sm text-lg">
                            {currentQ.infinitive}
                        </span>
                        <span className="bg-slate-800 text-white font-bold px-3 py-1.5 rounded-lg text-xs uppercase tracking-widest shadow-sm">
                            {currentQ.tense}
                        </span>
                      </div>
                      {currentQ.infinitiveEnglish && (
                        <p className="text-center text-slate-400 text-sm font-medium mb-3">{currentQ.infinitiveEnglish}</p>
                      )}
                      <h2 className="text-4xl md:text-5xl font-black text-slate-800 text-center">{currentQ.subject}</h2>
                    </div>
                  ) : currentQ.isProduction ? (
                    // Vocab production: English only, no audio button — same
                    // reasoning as the verb branch above.
                    <h2 className="text-4xl md:text-5xl font-black text-slate-800">{currentQ.prompt}</h2>
                  ) : (
                    <div className="flex items-center gap-4">
                        <h2 className="text-4xl md:text-5xl font-black text-slate-800">{currentQ.prompt}</h2>
                        <button
                          onClick={() => playAudio(primaryAnswer(currentQ.correctAnswer))}
                          className="p-3 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded-full transition-all active:scale-95"
                          title="Escuchar pronunciación"
                        >
                            🔊
                        </button>
                    </div>
                  )}
                  {!currentQ.isProduction && currentQ.engTrans && <p className="text-slate-400 font-medium mt-2">{currentQ.engTrans}</p>}
              </div>

              <div className="flex flex-col items-center justify-center gap-4 w-full">
                  <button
                    onClick={startListening}
                    disabled={isChecked || isListening}
                    className={`w-24 h-24 rounded-full flex items-center justify-center text-4xl shadow-lg transition-all active:scale-95 ${
                      isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    🎤
                  </button>
                  <p className="text-sm text-slate-400 font-bold">
                     {isListening ? 'Escuchando...' : 'Presiona el micrófono y habla'}
                  </p>

                  {userAnswer && !isChecked && (
                    <div className="mt-4 p-4 bg-white border-2 border-slate-200 rounded-2xl w-full max-w-md animate-fade-in">
                       <p className="text-slate-500 text-xs font-bold uppercase mb-1">El motor escuchó:</p>
                       <p className="text-lg font-bold text-slate-800">{userAnswer}</p>
                       <p className="text-xs text-slate-400 mt-2">Si no es correcto, presiona el micrófono para intentar de nuevo, o "Comprobar".</p>
                    </div>
                  )}

                  {!isChecked && !isListening && (
                    <button onClick={handleOptOut} className="mt-6 px-5 py-2 rounded-xl text-sm font-bold text-slate-400 border-2 border-slate-200 hover:bg-slate-100 transition-all active:scale-95">
                        🔇 No puedo hablar en este momento
                    </button>
                  )}
              </div>
            </>
          )}

          {currentQ.type === 'listen' && (
            <>
              <button onClick={() => playAudio(currentQ.prompt)} className="w-24 h-24 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-4xl shadow-lg mx-auto mb-8 transition-transform active:scale-95">🔊</button>
              <input type="text" value={userAnswer} onChange={(e) => setUserAnswer(e.target.value)} readOnly={isChecked} placeholder="Escribe en español..."
                className="w-full text-xl p-4 rounded-2xl border-2 text-center bg-white shadow-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-all"
                onKeyDown={(e) => { if (e.key === 'Enter' && !isButtonDisabled) isChecked ? handleNext() : handleCheck(); }} autoFocus />

              {!isChecked && !isListening && (
                <button onClick={handleOptOut} className="mt-6 px-5 py-2 rounded-xl text-sm font-bold text-slate-400 border-2 border-slate-200 hover:bg-slate-100 transition-all active:scale-95">
                    🔇 No puedo escuchar en este momento
                </button>
              )}
            </>
          )}

          {currentQ.type === 'sentence_builder' && (
            <>
              <h2 className="text-3xl font-black text-slate-800 mb-8">{currentQ.prompt}</h2>
              <div className="min-h-[80px] w-full p-4 rounded-2xl border-2 border-slate-300 bg-white mb-6 flex flex-wrap gap-2 justify-center">
                {builtSentence.map((word, i) => (
                  <button key={`ans-${i}`} onClick={() => { if(!isChecked) setBuiltSentence(prev => prev.filter((_, idx) => idx !== i)); }}
                    className="bg-blue-100 border border-blue-300 text-blue-900 font-bold px-4 py-2 rounded-xl shadow-sm transition-transform active:scale-95">{word}</button>
                ))}
              </div>
              <div className="flex flex-wrap gap-3 justify-center">
                {currentQ.options.map((word, i) => {
                  if (builtSentence.filter(w => w === word).length >= currentQ.options.filter(w => w === word).length) return null;
                  return (
                    <button key={`opt-${i}`} disabled={isChecked} onClick={() => setBuiltSentence([...builtSentence, word])}
                      className="bg-white border-2 border-slate-200 hover:bg-slate-50 text-slate-700 font-bold px-4 py-2 rounded-xl shadow-sm transition-transform active:scale-95">{word}</button>
                  );
                })}
              </div>
            </>
          )}

          {currentQ.type === 'write' && (
            <>
              {currentQ.infinitive && (
                <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
                  <span className="bg-emerald-100 text-emerald-800 font-black px-4 py-2 rounded-xl border border-emerald-300 shadow-sm text-lg">
                    {currentQ.infinitive}
                  </span>
                  {currentQ.infinitiveEnglish && (
                    <span className="text-slate-400 text-sm font-medium">{currentQ.infinitiveEnglish}</span>
                  )}
                </div>
              )}
              <h2 className="text-3xl font-black text-slate-800 mb-8">{currentQ.prompt}</h2>
              <input type="text" value={userAnswer} onChange={(e) => setUserAnswer(e.target.value)} readOnly={isChecked} placeholder="Escribe en español..."
                className="w-full text-xl p-4 rounded-2xl border-2 text-center bg-white shadow-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-all"
                onKeyDown={(e) => { if (e.key === 'Enter' && !isButtonDisabled) isChecked ? handleNext() : handleCheck(); }} autoFocus />
            </>
          )}

          {currentQ.type === 'multi_cloze' && (
            <div className="animate-fade-in text-left max-w-2xl mx-auto">
              <p className="text-2xl md:text-3xl font-bold text-slate-800 leading-relaxed">
                {currentQ.parts.map((part, idx) => {
                  if (idx % 2 === 0) return <span key={idx}>{part}</span>;
                  const blankIdx = (idx - 1) / 2;
                  const isBlankCorrect = (multiClozeSelections[blankIdx] || '').trim().toLowerCase() === currentQ.answers[blankIdx].trim().toLowerCase();
                  return (
                    <select
                      key={idx}
                      value={multiClozeSelections[blankIdx] || ''}
                      disabled={isChecked}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMultiClozeSelections((prev) => {
                          const next = [...prev];
                          next[blankIdx] = val;
                          return next;
                        });
                      }}
                      className={`mx-1 border-b-4 rounded-t-lg px-2 py-1 font-black outline-none bg-white ${
                        isChecked
                          ? (isBlankCorrect ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-red-500 bg-red-50 text-red-800')
                          : 'border-blue-400 bg-blue-50 text-blue-900'
                      }`}
                    >
                      <option value="" disabled>—</option>
                      {currentQ.options.map((opt, oi) => <option key={oi} value={opt}>{opt}</option>)}
                    </select>
                  );
                })}
              </p>
            </div>
          )}

          {currentQ.type === 'logic_judgment' && (
            <>
              <h2 className="text-2xl md:text-3xl font-black text-slate-800 mb-10 leading-relaxed">{currentQ.prompt}</h2>
              <div className="grid grid-cols-2 gap-4 w-full max-w-md mx-auto">
                {['lógico', 'ilógico'].map((opt) => (
                  <button key={opt} disabled={isChecked} onClick={() => setSelectedOption(opt)}
                    className={`p-5 rounded-2xl border-2 font-black text-lg uppercase tracking-wide transition-all ${
                      isChecked && opt === currentQ.correctAnswer ? 'bg-emerald-100 border-emerald-500 text-emerald-800' :
                      isChecked && selectedOption === opt && opt !== currentQ.correctAnswer ? 'bg-red-100 border-red-500 text-red-800' :
                      selectedOption === opt ? 'bg-blue-100 border-blue-500 text-blue-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >{opt === 'lógico' ? '✅ Lógico' : '❌ Ilógico'}</button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className={`flex-none border-t-2 p-4 md:p-6 transition-colors z-10 ${isChecked ? isCorrect ? 'bg-emerald-100 border-emerald-200' : 'bg-red-100 border-red-200' : 'bg-white border-slate-200'}`}>
        <div className="max-w-3xl mx-auto w-full flex items-center justify-between">
          <div>
            {isChecked && (
              <div className="flex flex-col animate-fade-in">
                <div className="flex items-center gap-3">
                  <span className={`text-xl md:text-2xl font-black ${isCorrect ? 'text-emerald-700' : 'text-red-700'}`}>{usedPass ? '🎫 ¡Pase usado!' : isCorrect ? '¡Excelente!' : 'Incorrecto'}</span>
                  {currentQ.type !== 'matching' && (
                    <button onClick={() => playAudio(primaryAnswer(currentQ.correctAnswer))} className={`p-2 rounded-full transition-transform active:scale-95 ${isCorrect ? 'bg-emerald-200 text-emerald-800 hover:bg-emerald-300' : 'bg-red-200 text-red-800 hover:bg-red-300'}`}>🔊</button>
                  )}
                </div>
                {/* usedPass shows the canonical correct answer the same way
                    an incorrect attempt does, even though isCorrect is true
                    here — otherwise a passed question would just say
                    "¡Excelente!" with nothing to show for it, since the
                    student's own typed/selected state was never touched. */}
                {(!isCorrect || usedPass) && currentQ.type !== 'matching' && (
                  <>
                    <span className={`text-sm md:text-base font-medium mt-1 ${isCorrect ? 'text-emerald-900' : 'text-red-900'}`}>Respuesta correcta: <strong className="font-black">{currentQ.correctAnswer}</strong></span>
                    {missedAccent && !usedPass && (
                      <span className="text-red-700 text-sm md:text-base font-bold mt-1">¡Cuidado! Te faltó un acento o lo pusiste donde no iba.</span>
                    )}
                  </>
                )}
                {usedPass && currentQ.type === 'matching' && (
                  <span className="text-emerald-900 text-sm md:text-base font-medium mt-1">
                    {currentQ.pairs.map((p) => `${p.es} = ${p.en}`).join(' · ')}
                  </span>
                )}
                {isCorrect && !usedPass && missedArticle && (
                  <span className="text-emerald-900 text-sm md:text-base font-medium mt-1">⚠️ No olvides el artículo: <strong className="font-black">{currentQ.correctAnswer}</strong></span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {!isChecked && localPassCards > 0 && (
              <button
                type="button"
                onClick={handleUsePass}
                title="Usa un pase: revela la respuesta correcta y cuenta como si la hubieras acertado"
                className="px-4 py-3 md:px-6 md:py-3 rounded-2xl font-black text-sm md:text-base shadow-md transition-all active:scale-95 bg-purple-600 hover:bg-purple-700 text-white whitespace-nowrap"
              >
                🎫 Usar Pase <span className="text-purple-200">({localPassCards})</span>
              </button>
            )}
            <button onClick={isChecked ? handleNext : handleCheck}
              disabled={isButtonDisabled}
              className={`px-6 py-3 md:px-8 md:py-3 rounded-2xl font-black text-base md:text-lg shadow-md transition-all active:scale-95 ${isChecked ? isCorrect ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50'}`}
            >
              {isChecked ? 'Continuar' : 'Comprobar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
