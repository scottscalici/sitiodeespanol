import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { doc, getDoc, setDoc, deleteField } from 'firebase/firestore';
import { db } from '../../../firebase';
import { getCachedCollection, getCachedBucketedCollection, getCachedDoc, invalidateDocCache } from '../../../utils/firestoreCache';
import { fetchEvaluacionOptions, resolveCurrentEvalDia } from '../../../utils/evaluaciones';
import { generateVerbQuestions } from '../../../utils/verbQuestionGenerator';
import { generateSentenceRecallQuestions } from '../../../utils/reassessmentSentenceGenerator';
import { generateVocabRecallQuestions } from '../../../utils/reassessmentVocabGenerator';
import { VERB_TENSES } from '../../../utils/verbTenses';
import { getAllowedTextbooks, textbookMatches } from '../../../utils/textbookAccess';
import { DEFAULT_QUIZ_POINT_SCALE } from '../../../utils/quizPoints';
import { drawExamSet, examQuestionKey, isAskable } from '../../../utils/examQuestions';
import { VERSIONS, VERSION_FIELD, drawTwinSet, otherVersion, repeatedQuestions } from '../../../utils/examVersions';
import { defaultVocabConfig, isVocabQuiz } from '../../../utils/classQuizzes';
import QuizPlanSettings from './QuizPlanSettings';
import UpcomingExams from './UpcomingExams';

const NO_PLAN = { delivery: null, format: 'typed', path: null };
const NO_VERSIONS = { A: null, B: null };

// Phase A of Reassessments: define, per gate-enabled Practice Hub circle
// (the same circleId `${path_id}__${pod.id}` the recuperación gate already
// uses — see Recuperacion.jsx), which verbGroups to draw from, how many
// questions per group, and a time limit — then preview a live random draw
// using the site's existing generateVerbQuestions. No gating/enforcement
// yet (that's a later phase): this only builds and verifies the
// question-generation side in isolation, config saved to
// reassessment_configs/{circleId}.
export default function ReassessmentConfigManager() {
  const [course, setCourse] = useState('s2');
  const [circles, setCircles] = useState([]);
  const [verbGroups, setVerbGroups] = useState([]);
  const [masterVerbsMap, setMasterVerbsMap] = useState({});
  const [sentenceBank, setSentenceBank] = useState([]);
  const [vocabulary, setVocabulary] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCircleId, setSelectedCircleId] = useState('');
  const [groupRows, setGroupRows] = useState([]); // { groupId, tense, count }
  const [sentenceRows, setSentenceRows] = useState([]); // { tag, count } — discernment questions drawn from tagged Sentence Bank [[forma|infinitivo]] entries
  const [vocabRows, setVocabRows] = useState([]); // { section, count } — "translate this word" questions drawn from vocabulary.metadata.secciones
  const [plan, setPlan] = useState(NO_PLAN); // oral or written, typed or matching, path checkpoints
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(15);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(30);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  // The exam has two versions (see examVersions.js); everything about its
  // questions below works on the one being looked at.
  const [version, setVersion] = useState('A');
  const [previews, setPreviews] = useState(NO_VERSIONS);
  const previewQuestions = previews[version];
  const setPreviewQuestions = (next) =>
    setPreviews((prev) => ({ ...prev, [version]: typeof next === 'function' ? next(prev[version]) : next }));
  // The quiz-only curated set (see ReassessmentEngine.jsx's handleStart) —
  // null means "no curated set saved yet, /examen falls back to the same
  // random draw /reevaluacion always uses". Loaded alongside the rest of
  // the config in loadExistingConfig, saved/cleared independently of
  // groups/sentenceBlocks/vocabBlocks (the pool definition, untouched
  // either way — /reevaluacion always draws from that pool at random,
  // curated or not).
  const [savedVersions, setSavedVersions] = useState(NO_VERSIONS);
  const curatedQuestions = savedVersions[version];
  const [curatingStatus, setCuratingStatus] = useState('');
  // True once this evaluación has something saved to try out.
  const [hasSavedConfig, setHasSavedConfig] = useState(false);
  const [searchParams] = useSearchParams();
  const [evalsByCourse, setEvalsByCourse] = useState({});
  // Goes up when questions are saved or cleared here, so the list of upcoming
  // exams reads them again.
  const [examsVersion, setExamsVersion] = useState(0);
  const editorRef = useRef(null);

  // Global (not per-circle) bonus-ranking-points scale for a finished QUIZ
  // (/examen only — never /reevaluacion) — see src/utils/quizPoints.js and
  // ReassessmentEngine.jsx's handleSubmit. Shown once at the top of the
  // page since it applies to every quiz, not the circle picked below.
  const [quizPointScale, setQuizPointScale] = useState(DEFAULT_QUIZ_POINT_SCALE);
  const [savingQuizScale, setSavingQuizScale] = useState(false);
  const [quizScaleStatus, setQuizScaleStatus] = useState('');

  const loadExistingConfig = async (circleId, { showQuestions = false, from = circles } = {}) => {
    setSelectedCircleId(circleId);
    setVersion('A');
    setPreviews(NO_VERSIONS);
    setSavedVersions(NO_VERSIONS);
    setStatus('');
    setCuratingStatus('');
    setHasSavedConfig(false);
    setPlan(NO_PLAN);
    if (!circleId) {
      setGroupRows([]);
      setSentenceRows([]);
      setVocabRows([]);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'reassessment_configs', circleId));
      if (snap.exists()) {
        const data = snap.data();
        setHasSavedConfig(true);
        setPlan({ delivery: data.delivery || null, format: data.format || 'typed', path: data.path || null });
        setGroupRows(data.groups || []);
        setSentenceRows(data.sentenceBlocks || []);
        setVocabRows(data.vocabBlocks || []);
        setTimeLimitMinutes(Math.round((data.timeLimitSeconds || 900) / 60));
        setSecondsPerQuestion(data.secondsPerQuestion || 30);
        const saved = Object.fromEntries(VERSIONS.map((v) => [v, data[VERSION_FIELD[v]]?.length ? data[VERSION_FIELD[v]] : null]));
        setSavedVersions(saved);
        if (showQuestions) setPreviews(saved);
      } else {
        // A vocab quiz nobody has set up starts with ten words of its section.
        const circle = from.find((c) => c.id === circleId);
        const fresh = circle && isVocabQuiz(circle.evalLabel) ? defaultVocabConfig(circle) : null;
        setGroupRows([]);
        setSentenceRows([]);
        setVocabRows(fresh?.vocabBlocks || []);
        setTimeLimitMinutes(fresh?.vocabBlocks.length ? 5 : 15);
        setSecondsPerQuestion(30);
      }
    } catch (err) {
      console.error('Error loading reassessment config:', err);
    }
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [podDocs, groups, verbsArray, s2Options, s4Options, sentences, vocabItems, quizPointsDoc] = await Promise.all([
          getCachedCollection('practice_pods'),
          getCachedCollection('verbGroups'),
          getCachedBucketedCollection('verbs'),
          fetchEvaluacionOptions('s2'),
          fetchEvaluacionOptions('s4'),
          getCachedCollection('sentence_bank'),
          getCachedCollection('vocabulary'),
          getCachedDoc('config', 'quiz_points'),
        ]);
        setSentenceBank(sentences);
        setVocabulary(vocabItems);
        setQuizPointScale(quizPointsDoc?.scale?.length ? quizPointsDoc.scale : DEFAULT_QUIZ_POINT_SCALE);
        const evalOptionsByCourse = { s2: s2Options, s4: s4Options };
        setEvalsByCourse(evalOptionsByCourse);

        const allCircles = [];
        podDocs
          // A speaking-twin doc (`mode === 'speaking'`, see CLAUDE.md's note)
          // is excluded from recuperación/reassessment entirely — Scott's
          // call: only the typing circle ever gates a quiz, so there's one
          // reassessment set per quiz, not a confusing duplicate pair. A
          // twin that already carries a stray gateConfig/evalLink (copied
          // along when it was cloned from its typing sibling) is simply
          // never surfaced here — same filter applied in Recuperacion.jsx
          // and TeacherRecuperacionTab.jsx so all three stay consistent.
          .filter((d) => Array.isArray(d.pods) && d.mode !== 'speaking')
          .forEach((d) => {
            d.pods.forEach((pod) => {
              if (!pod.gateConfig || !pod.evalLink) return;
              allCircles.push({
                id: `${d.path_id}__${pod.id}`,
                course: d.course,
                title: pod.title,
                evalLabel: pod.evalLink.label,
                evalDia: resolveCurrentEvalDia(evalOptionsByCourse[d.course] || [], pod.evalLink),
                // May be '' for grammar/verb-content pods (FormLearningPath
                // only sets it for contentType==='vocab') — not every
                // gated circle is about a single specific book, so this is
                // a best-effort narrowing on top of the course-level
                // allowedTextbooks filter below, not a required field.
                textbook: d.textbook || '',
                segment: pod.segments?.[0] || null,
              });
            });
          });
        allCircles.sort((a, b) => (b.evalDia || 0) - (a.evalDia || 0));
        setCircles(allCircles);
        setVerbGroups([...groups].sort((a, b) => (a.name || '').localeCompare(b.name || '')));

        const verbsMap = {};
        verbsArray.forEach((v) => {
          verbsMap[v.id] = v;
        });
        setMasterVerbsMap(verbsMap);

        // Coming back from trying out an exam: reopen the same one.
        const returning = allCircles.find((c) => c.id === searchParams.get('circle'));
        if (returning) {
          setCourse(returning.course);
          await loadExistingConfig(returning.id, { from: allCircles });
        }
      } catch (err) {
        console.error('Error loading reassessment config data:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleCircles = circles.filter((c) => c.course === course);
  const selectedCircle = circles.find((c) => c.id === selectedCircleId) || null;

  const addGroupRow = () => setGroupRows([...groupRows, { groupId: '', tense: 'presente', count: 3, targetSubject: 'any' }]);
  const updateGroupRow = (idx, patch) => setGroupRows(groupRows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const removeGroupRow = (idx) => setGroupRows(groupRows.filter((_, i) => i !== idx));

  // Only tags that actually have at least one [[forma|infinitivo]] sentence
  // are offered — a tag used only for [[respuesta]]/other sentence shapes
  // would silently draw zero questions (generateSentenceRecallQuestions
  // skips anything without that marker), so there's no point listing it here.
  const availableSentenceTags = [...new Set(
    sentenceBank.filter((s) => /\[\[(.*?)\|(.*?)\]\]/.test(s.spanish || '')).flatMap((s) => s.grammarTags || [])
  )].sort();

  const addSentenceRow = () => setSentenceRows([...sentenceRows, { tag: '', count: 3 }]);
  const updateSentenceRow = (idx, patch) => setSentenceRows(sentenceRows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const removeSentenceRow = (idx) => setSentenceRows(sentenceRows.filter((_, i) => i !== idx));

  // A section label like "2.1" is free text per textbook, not course-unique
  // — S2's Descubre book and S4's Reporteros 4 book can each use "2.1" in
  // their own numbering. Scope the pool to the selected circle's own book
  // when known, else fall back to every book that course is allowed to pull
  // from (textbookAccess.js) — this is what actually stops the dropdown
  // from ever offering a section that would silently draw the other
  // course's vocab at quiz time (see reassessmentVocabGenerator.js).
  const allowedTextbooksForCircle = selectedCircle ? getAllowedTextbooks(selectedCircle.course) : [];
  const vocabPoolForCircle = selectedCircle
    ? vocabulary.filter((v) =>
        selectedCircle.textbook
          ? textbookMatches(v.metadata?.textbook, selectedCircle.textbook)
          : allowedTextbooksForCircle.some((t) => textbookMatches(v.metadata?.textbook, t))
      )
    : vocabulary;

  // Only sections that actually have at least one vocabulary word are
  // offered — matches the section tagging convention vocab docs already use
  // (metadata.secciones), same way availableSentenceTags only lists tags
  // that have real [[forma|infinitivo]] content behind them.
  const availableVocabSections = [...new Set(vocabPoolForCircle.flatMap((v) => v.metadata?.secciones || []))].sort();

  const addVocabRow = () => setVocabRows([...vocabRows, { section: '', count: 10 }]);
  const updateVocabRow = (idx, patch) => setVocabRows(vocabRows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const removeVocabRow = (idx) => setVocabRows(vocabRows.filter((_, i) => i !== idx));

  const validRows = groupRows.filter((r) => r.groupId);
  const validSentenceRows = sentenceRows.filter((r) => r.tag);
  const validVocabRows = vocabRows.filter((r) => r.section);
  const totalQuestions =
    validRows.reduce((sum, r) => sum + (Number(r.count) || 0), 0) +
    validSentenceRows.reduce((sum, r) => sum + (Number(r.count) || 0), 0) +
    validVocabRows.reduce((sum, r) => sum + (Number(r.count) || 0), 0);

  const vocabBlocksFromRows = () =>
    validVocabRows.map((r) => ({
      label: r.section,
      section: r.section,
      count: Number(r.count) || 0,
      // Saved so a book-level-known circle stays precisely scoped even if a
      // course's allowed-textbook list changes later — ReassessmentEngine.jsx
      // still re-derives allowedTextbooks fresh from config.course at quiz
      // time regardless, so this is a refinement on top, not the only guard.
      textbook: selectedCircle?.textbook || null,
    }));

  const questionSource = useMemo(
    () => ({
      verbGroupsById: Object.fromEntries(verbGroups.map((g) => [g.id, g])),
      masterVerbsMap,
      sentenceBank,
      vocabulary,
    }),
    [verbGroups, masterVerbsMap, sentenceBank, vocabulary]
  );

  const handlePreview = () =>
    setPreviewQuestions(
      version === 'B'
        ? drawTwinSet(settingsPayload(), savedVersions.A, questionSource, selectedCircle.textbook)
        : drawExamSet(settingsPayload(), questionSource, selectedCircle.textbook)
    );

  const inBoth = repeatedQuestions(savedVersions.A, savedVersions.B).length;

  const openExam = async (circle) => {
    setCourse(circle.course);
    await loadExistingConfig(circle.id, { showQuestions: true });
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleRemovePreviewQuestion = (idx) => {
    setPreviewQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  // Brings the already-SAVED curated set back into the editable preview
  // panel — without this, the only way to change one bad question in an
  // otherwise-good set was "Vista previa (nuevo sorteo)", which re-rolls
  // EVERYTHING and throws away every question already liked.
  const handleLoadCuratedForEditing = () => {
    if (!curatedQuestions?.length) return;
    setPreviewQuestions([...curatedQuestions]);
    setCuratingStatus('');
  };

  // Regenerates ONE question's slot in place — e.g. swap the 1 bad
  // question out of an otherwise-good set of 9, without re-rolling (and
  // losing) the other 9. Reuses whatever fields the slot ALREADY carries
  // (tense + allowedVerbs for a verb question, topic for sentence/vocab —
  // `topic` is just the original block's own tag/section) rather than
  // needing to remember which configured row produced it, so this also
  // works on a previously-saved curated set loaded back in via
  // handleLoadCuratedForEditing, not only a freshly-generated preview.
  // Draws a small batch (not just 1) so there's a real chance of landing
  // on something that isn't already elsewhere in the set.
  const handleRerollPreviewQuestion = (idx) => {
    const q = previewQuestions?.[idx];
    if (!q) return;

    let candidates;
    if (q.type === 'sentence_recall') {
      candidates = generateSentenceRecallQuestions(
        [{ label: q.topic, tag: q.topic, count: 30 }],
        sentenceBank,
        { withoutReplacement: true }
      );
    } else if (q.type === 'vocab_recall') {
      candidates = generateVocabRecallQuestions(
        [{ label: q.topic, section: q.topic, count: 30, textbook: selectedCircle?.textbook || null, allowedTextbooks: allowedTextbooksForCircle }],
        vocabulary.filter(isAskable),
        { withoutReplacement: true }
      );
    } else {
      // Keep to one person when that's how the exam is set up (only tú, say).
      const sameVerbs = (row) => String(questionSource.verbGroupsById[row.groupId]?.verbIds) === String(q.allowedVerbs);
      const row = groupRows.find((r) => r.tense === q.tense && sameVerbs(r) && !!r.bonus === !!q.bonus);
      candidates = generateVerbQuestions(
        [{ tense: q.tense, allowedVerbs: q.allowedVerbs, count: 30, specificVerb: 'any', targetSubject: row?.targetSubject || 'any' }],
        masterVerbsMap,
        { withoutReplacement: true }
      );
    }

    if (candidates.length === 0) {
      setCuratingStatus('⚠️ No se encontró otra opción para esa pregunta — agrega más al grupo/etiqueta de origen.');
      return;
    }
    const existingKeys = new Set(previewQuestions.map(examQuestionKey));
    const otherKeys = new Set((savedVersions[otherVersion(version)] || []).map(examQuestionKey));
    const unused = candidates.filter((c) => !existingKeys.has(examQuestionKey(c)));
    const replacement = unused.find((c) => !otherKeys.has(examQuestionKey(c))) || unused[0] || candidates[0];
    setCuratingStatus('');
    const swapped = q.bonus ? { ...replacement, bonus: true } : replacement;
    setPreviewQuestions((prev) => prev.map((item, i) => (i === idx ? swapped : item)));
  };

  // Global quiz-points scale (config/quiz_points) — applies to every quiz
  // site-wide, not the one circle picked below, so it's edited/saved
  // independently of everything else on this page.
  const handleQuizScaleRowChange = (idx, field, value) => {
    setQuizPointScale((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const handleAddQuizScaleRow = () => {
    setQuizPointScale((prev) => [...prev, { minPercent: 0, points: 0 }]);
  };

  const handleRemoveQuizScaleRow = (idx) => {
    setQuizPointScale((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveQuizScale = async () => {
    setSavingQuizScale(true);
    setQuizScaleStatus('');
    try {
      const cleaned = quizPointScale
        .map((row) => ({ minPercent: Number(row.minPercent) || 0, points: Number(row.points) || 0 }))
        .sort((a, b) => a.minPercent - b.minPercent);
      await setDoc(doc(db, 'config', 'quiz_points'), { scale: cleaned, updatedAt: new Date().toISOString() }, { merge: true });
      setQuizPointScale(cleaned);
      invalidateDocCache('config', 'quiz_points');
      setQuizScaleStatus('✅ Guardado');
    } catch (err) {
      console.error('Error saving quiz point scale:', err);
      setQuizScaleStatus('❌ Error al guardar');
    } finally {
      setSavingQuizScale(false);
    }
  };

  // One-click suggestion, not a live auto-recompute — so it never fights a
  // manual total a teacher typed in afterward. Rounds up so a partial
  // question's worth of time is never shaved off.
  const handleCalculateTimeBudget = () => {
    const seconds = Number(secondsPerQuestion) || 30;
    setTimeLimitMinutes(Math.max(1, Math.ceil((totalQuestions * seconds) / 60)));
  };

  // Always merged into the doc: the exam's saved questions live on it too, and
  // saving the settings must not erase them.
  const settingsPayload = () => ({
    circleId: selectedCircle.id,
    course: selectedCircle.course,
    evalLabel: selectedCircle.evalLabel,
    groups: validRows,
    sentenceBlocks: validSentenceRows,
    vocabBlocks: vocabBlocksFromRows(),
    // The 60-second floor must apply to the final SECONDS value, not to
    // the minutes input — applying it before multiplying (the old
    // `Math.max(60, minutes) * 60`) silently forced anything under 60
    // MINUTES up to a full hour, since 5 < 60 triggered the clamp.
    timeLimitSeconds: Math.max(60, (Number(timeLimitMinutes) || 15) * 60),
    secondsPerQuestion: Number(secondsPerQuestion) || 30,
    // Only once chosen: until then the course's own default applies.
    ...(plan.delivery ? { delivery: plan.delivery } : {}),
    format: plan.format,
    path: plan.path,
    updatedAt: new Date().toISOString(),
  });

  // Freezes the CURRENT previewQuestions (after any ✕ removals) as the
  // fixed set /examen draws from — see ReassessmentEngine.jsx's
  // handleStart, which shuffles ORDER only, never which questions appear.
  // groups/sentenceBlocks/vocabBlocks (the pool definition) are untouched —
  // /reevaluacion keeps drawing from them at random regardless of this.
  const handleSaveCurated = async () => {
    if (!selectedCircle || !previewQuestions?.length) return;
    setSaving(true);
    setCuratingStatus('');
    try {
      const fields = { [VERSION_FIELD[version]]: previewQuestions };
      // Saving A the first time prepares B too.
      const twin =
        version === 'A' && !savedVersions.B ? drawTwinSet(settingsPayload(), previewQuestions, questionSource, selectedCircle.textbook) : null;
      if (twin) fields.curatedQuestionsB = twin;
      await setDoc(
        doc(db, 'reassessment_configs', selectedCircle.id),
        { ...settingsPayload(), ...fields, curatedQuestionsSavedAt: new Date().toISOString() },
        { merge: true }
      );
      setSavedVersions((prev) => ({ ...prev, [version]: previewQuestions, ...(twin ? { B: twin } : {}) }));
      if (twin) setPreviews((prev) => ({ ...prev, B: twin }));
      setHasSavedConfig(true);
      setExamsVersion((v) => v + 1);
      setCuratingStatus(twin ? '✅ Versión A guardada. También preparé la versión B: revísala.' : `✅ Versión ${version} guardada`);
    } catch (err) {
      console.error('Error saving curated questions:', err);
      setCuratingStatus('❌ Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleClearCurated = async () => {
    if (!selectedCircle) return;
    setSaving(true);
    setCuratingStatus('');
    try {
      await setDoc(
        doc(db, 'reassessment_configs', selectedCircle.id),
        version === 'A'
          ? { curatedQuestions: deleteField(), curatedQuestionsB: deleteField(), curatedQuestionsSavedAt: deleteField() }
          : { curatedQuestionsB: deleteField() },
        { merge: true }
      );
      setSavedVersions((prev) => (version === 'A' ? NO_VERSIONS : { ...prev, B: null }));
      setExamsVersion((v) => v + 1);
      setCuratingStatus(
        version === 'A'
          ? '✅ Versiones A y B borradas — el examen volverá a usar preguntas al azar'
          : '✅ Versión B borrada — todos recibirán la versión A'
      );
    } catch (err) {
      console.error('Error clearing curated questions:', err);
      setCuratingStatus('❌ Error al borrar');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!selectedCircle) return;
    setSaving(true);
    setStatus('');
    try {
      await setDoc(doc(db, 'reassessment_configs', selectedCircle.id), settingsPayload(), { merge: true });
      setHasSavedConfig(true);
      setExamsVersion((v) => v + 1);
      setStatus('✅ Guardado');
    } catch (err) {
      console.error('Error saving reassessment config:', err);
      setStatus('❌ Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-white text-center p-10 font-bold animate-pulse uppercase tracking-widest">Cargando...</div>;
  }

  return (
    <div className="max-w-5xl mx-auto p-6 text-white font-sans">
      <div className="flex justify-between items-start mb-6">
        <h2 className="text-2xl font-black uppercase tracking-widest text-violet-400 flex items-center gap-3">
          <span>📝</span> Exámenes y Reevaluaciones
        </h2>
        <div className="flex gap-2">
          <Link to="/admin-class-schedule" className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-700">
            🕐 Horario
          </Link>
          <Link to="/admin-secret-portal-master" className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-700">
            ← Volver
          </Link>
        </div>
      </div>

      <UpcomingExams
        circles={circles}
        evalsByCourse={evalsByCourse}
        source={questionSource}
        onOpen={openExam}
        refreshKey={examsVersion}
      />

      <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 mb-6">
        <h3 className="font-bold text-white text-sm mb-1 flex items-center gap-2">
          <span>⚙️</span> Puntos de Bono por Examen (ajuste global)
        </h3>
        <p className="text-xs text-slate-500 italic mb-3">
          Puntos de ranking extra al terminar un examen (/examen) — separados de la nota real. Se otorgan UNA sola
          vez por circuito, aunque el profesor reinicie el intento más tarde. No aplica a reevaluaciones.
        </p>
        <div className="space-y-2 mb-3">
          {quizPointScale.map((row, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="100"
                value={row.minPercent}
                onChange={(e) => handleQuizScaleRowChange(idx, 'minPercent', e.target.value)}
                className="w-20 bg-slate-800 border border-slate-700 rounded-md p-2 text-center text-sm font-bold"
              />
              <span className="text-xs text-slate-500">% o más →</span>
              <input
                type="number"
                min="0"
                value={row.points}
                onChange={(e) => handleQuizScaleRowChange(idx, 'points', e.target.value)}
                className="w-20 bg-slate-800 border border-slate-700 rounded-md p-2 text-center text-sm font-bold"
              />
              <span className="text-xs text-slate-500">puntos</span>
              <button
                type="button"
                onClick={() => handleRemoveQuizScaleRow(idx)}
                className="ml-auto text-rose-400 hover:text-rose-300 text-xs font-black px-2"
                title="Quitar este escalón"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2 items-center">
          <button
            type="button"
            onClick={handleAddQuizScaleRow}
            className="text-[10px] font-black uppercase tracking-widest bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg"
          >
            + Agregar escalón
          </button>
          <button
            type="button"
            onClick={handleSaveQuizScale}
            disabled={savingQuizScale}
            className="text-[10px] font-black uppercase tracking-widest bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 rounded-lg disabled:opacity-50"
          >
            {savingQuizScale ? '...' : 'Guardar Escala'}
          </button>
          {quizScaleStatus && <span className="text-xs font-bold text-slate-400">{quizScaleStatus}</span>}
        </div>
      </div>

      <div ref={editorRef} className="flex gap-1.5 mb-4 scroll-mt-4">
        {['s2', 's4'].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCourse(c);
              loadExistingConfig('');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest border ${
              course === c ? 'bg-violet-600 border-violet-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            {c.toUpperCase()}
          </button>
        ))}
      </div>

      <select
        value={selectedCircleId}
        onChange={(e) => loadExistingConfig(e.target.value)}
        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-white mb-6 outline-none focus:border-violet-500"
      >
        <option value="">Elige una evaluación con gate habilitado...</option>
        {visibleCircles.map((c) => (
          <option key={c.id} value={c.id}>
            Día {c.evalDia ?? '?'} — {c.evalLabel} ({c.title})
          </option>
        ))}
      </select>

      {visibleCircles.length === 0 && (
        <p className="text-sm text-slate-500 italic text-center py-6">
          Ningún pod de este curso tiene gate + evaluación vinculada todavía (configúralo en el Pod Creator).
        </p>
      )}

      {selectedCircle && (
        <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 space-y-4">
          <QuizPlanSettings
            key={selectedCircle.id}
            circle={selectedCircle}
            config={{ groups: validRows, sentenceBlocks: validSentenceRows, vocabBlocks: validVocabRows }}
            plan={plan}
            onChange={(next) => {
              setPlan(next);
              setStatus('Cambios sin guardar');
            }}
          />
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm">Grupos de verbos</h3>
            <button
              type="button"
              onClick={addGroupRow}
              className="text-[10px] font-black uppercase tracking-widest bg-violet-600 hover:bg-violet-500 px-3 py-1.5 rounded-lg"
            >
              + Agregar grupo
            </button>
          </div>

          {groupRows.length === 0 ? (
            <p className="text-sm text-slate-500 italic">Agrega al menos un grupo de verbos.</p>
          ) : (
            <div className="space-y-2">
              {groupRows.map((row, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <select
                    value={row.groupId}
                    onChange={(e) => updateGroupRow(idx, { groupId: e.target.value })}
                    className="flex-1 min-w-[160px] bg-slate-800 border border-slate-700 rounded-md p-2 text-xs"
                  >
                    <option value="">Elige un grupo...</option>
                    {verbGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.verbIds?.length || 0} verbos)
                      </option>
                    ))}
                  </select>
                  <select
                    value={row.tense}
                    onChange={(e) => updateGroupRow(idx, { tense: e.target.value })}
                    className="bg-slate-800 border border-slate-700 rounded-md p-2 text-xs"
                  >
                    {VERB_TENSES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={row.targetSubject || 'any'}
                    onChange={(e) => updateGroupRow(idx, { targetSubject: e.target.value })}
                    className="bg-slate-800 border border-slate-700 rounded-md p-2 text-xs"
                    title="Restringe a una sola persona gramatical (ej. solo tú, para mandatos informales) en vez de cualquiera disponible en este tiempo"
                  >
                    <option value="any">Cualquiera</option>
                    <option value="yo">yo</option>
                    <option value="tú">tú</option>
                    <option value="él_ella_ud">él/ella/Ud.</option>
                    <option value="nosotros">nosotros</option>
                    <option value="vosotros">vosotros</option>
                    <option value="ellos_ellas_uds">ellos/ellas/Uds.</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={row.count}
                    onChange={(e) => updateGroupRow(idx, { count: e.target.value })}
                    className="w-20 bg-slate-800 border border-slate-700 rounded-md p-2 text-center text-sm font-bold"
                  />
                  <label
                    className="flex items-center gap-1.5 min-h-11 text-xs font-bold text-amber-300"
                    title="Crédito extra: sube la nota si está bien y no la baja si está mal"
                  >
                    <input type="checkbox" checked={!!row.bonus} onChange={(e) => updateGroupRow(idx, { bonus: e.target.checked })} />
                    ⭐ Extra
                  </label>
                  <button type="button" onClick={() => removeGroupRow(idx)} className="text-rose-400 hover:text-rose-300 text-xs font-black px-2">
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <h3 className="font-bold text-white text-sm">Oraciones de discernimiento (Sentence Bank)</h3>
            <button
              type="button"
              onClick={addSentenceRow}
              className="text-[10px] font-black uppercase tracking-widest bg-violet-600 hover:bg-violet-500 px-3 py-1.5 rounded-lg"
            >
              + Agregar etiqueta
            </button>
          </div>
          <p className="text-xs text-slate-500 italic -mt-2">
            Para gramática donde lo que se evalúa es ELEGIR el tiempo correcto (ej. pretérito vs. imperfecto) a partir de
            una pista en la oración — saca al azar oraciones [[forma|infinitivo]] etiquetadas con esta etiqueta.
          </p>

          {sentenceRows.length > 0 && (
            <div className="space-y-2">
              {sentenceRows.map((row, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <select
                    value={row.tag}
                    onChange={(e) => updateSentenceRow(idx, { tag: e.target.value })}
                    className="flex-1 min-w-[160px] bg-slate-800 border border-slate-700 rounded-md p-2 text-xs"
                  >
                    <option value="">Elige una etiqueta...</option>
                    {availableSentenceTags.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={row.count}
                    onChange={(e) => updateSentenceRow(idx, { count: e.target.value })}
                    className="w-20 bg-slate-800 border border-slate-700 rounded-md p-2 text-center text-sm font-bold"
                  />
                  <button type="button" onClick={() => removeSentenceRow(idx)} className="text-rose-400 hover:text-rose-300 text-xs font-black px-2">
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
          {availableSentenceTags.length === 0 && (
            <p className="text-xs text-slate-600 italic">
              Ninguna oración en Sentence Bank tiene todavía el formato [[forma|infinitivo]] con una etiqueta — agrega
              algunas desde el Sentence Manager para poder usarlas aquí.
            </p>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <h3 className="font-bold text-white text-sm">Vocabulario (traducir al español)</h3>
            <button
              type="button"
              onClick={addVocabRow}
              className="text-[10px] font-black uppercase tracking-widest bg-violet-600 hover:bg-violet-500 px-3 py-1.5 rounded-lg"
            >
              + Agregar sección
            </button>
          </div>
          <p className="text-xs text-slate-500 italic -mt-2">
            Para una reevaluación de vocabulario — saca al azar palabras de esta sección del Vocabulario (misma
            etiqueta metadata.secciones que usa el picker de rutas de aprendizaje) y pide traducirlas al español.
          </p>

          {vocabRows.length > 0 && (
            <div className="space-y-2">
              {vocabRows.map((row, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <select
                    value={row.section}
                    onChange={(e) => updateVocabRow(idx, { section: e.target.value })}
                    className="flex-1 min-w-[160px] bg-slate-800 border border-slate-700 rounded-md p-2 text-xs"
                  >
                    <option value="">Elige una sección...</option>
                    {availableVocabSections.map((section) => (
                      <option key={section} value={section}>
                        {section}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={row.count}
                    onChange={(e) => updateVocabRow(idx, { count: e.target.value })}
                    className="w-20 bg-slate-800 border border-slate-700 rounded-md p-2 text-center text-sm font-bold"
                  />
                  <button type="button" onClick={() => removeVocabRow(idx)} className="text-rose-400 hover:text-rose-300 text-xs font-black px-2">
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
          {availableVocabSections.length === 0 && (
            <p className="text-xs text-slate-600 italic">
              Ninguna palabra en Vocabulario tiene todavía una sección asignada (metadata.secciones) — agrega
              secciones desde VocabVault para poder usarlas aquí.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-800">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Segundos por pregunta</label>
            <input
              type="number"
              min="1"
              value={secondsPerQuestion}
              onChange={(e) => setSecondsPerQuestion(e.target.value)}
              className="w-20 bg-slate-800 border border-slate-700 rounded-md p-2 text-center text-sm font-bold"
            />
            <button
              type="button"
              onClick={handleCalculateTimeBudget}
              className="text-[10px] font-black uppercase tracking-widest bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg"
              title="Calcula el límite de tiempo de abajo según preguntas × segundos por pregunta"
            >
              ⏱ Calcular según preguntas
            </button>
          </div>

          <div className="flex items-center gap-4">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Límite de tiempo (min)</label>
            <input
              type="number"
              min="1"
              value={timeLimitMinutes}
              onChange={(e) => setTimeLimitMinutes(e.target.value)}
              className="w-20 bg-slate-800 border border-slate-700 rounded-md p-2 text-center text-sm font-bold"
            />
            <span className="text-xs text-slate-500 font-bold ml-auto">{totalQuestions} preguntas totales</span>
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Versión del examen">
              {VERSIONS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={version === v}
                  onClick={() => {
                    setVersion(v);
                    setCuratingStatus('');
                  }}
                  className={`rounded-lg px-4 py-2 text-xs font-black ${version === v ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}
                >
                  Versión {v}
                  {savedVersions[v] ? ' ✓' : ''}
                </button>
              ))}
              <span className="text-xs text-slate-300">
                A: 4A. B: 1B y 4B. Quien lo hace tarde recibe la otra.
              </span>
            </div>
            {inBoth > 0 && (
              <p className="text-xs font-bold text-amber-300">
                {inBoth === 1 ? '1 pregunta está' : `${inBoth} preguntas están`} en las dos versiones.
              </p>
            )}
            {version === 'B' && !savedVersions.A ? (
              <p className="text-xs font-bold text-amber-400">
                Primero guarda la versión A. La B se prepara sola, con preguntas parecidas.
              </p>
            ) : version === 'B' && !curatedQuestions ? (
              <p className="text-xs font-bold text-amber-400">⚠️ Todavía no hay versión B: todos recibirían la A.</p>
            ) : curatedQuestions ? (
              <p className="text-xs font-bold text-emerald-400">
                ✅ Versión {version} lista: {curatedQuestions.length} preguntas guardadas. Toda la clase recibe estas
                mismas preguntas, en distinto orden.
              </p>
            ) : (
              <p className="text-xs font-bold text-amber-400">
                ⚠️ Todavía no has elegido las preguntas del examen: cada estudiante recibiría preguntas distintas al
                azar. Genera las preguntas abajo, cambia las que no te gusten y guárdalas.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={handlePreview}
              disabled={(version === 'B' && !savedVersions.A) || (validRows.length === 0 && validSentenceRows.length === 0 && validVocabRows.length === 0)}
              className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-black uppercase tracking-widest rounded-lg disabled:opacity-50"
            >
              🎲 {curatedQuestions ? 'Generar preguntas nuevas' : 'Generar preguntas'}
            </button>
            {curatedQuestions && (
              <button
                type="button"
                onClick={handleLoadCuratedForEditing}
                className="px-4 py-2 bg-violet-700 hover:bg-violet-600 text-white text-xs font-black uppercase tracking-widest rounded-lg"
                title="Abre las preguntas ya guardadas: reemplaza o quita una sin perder las demás"
              >
                ✏️ Editar preguntas del examen
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || (validRows.length === 0 && validSentenceRows.length === 0 && validVocabRows.length === 0)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-widest rounded-lg disabled:opacity-50"
            >
              {saving ? '...' : 'Guardar configuración'}
            </button>
            {hasSavedConfig && (
              <Link
                to={`/examen/${selectedCircle.id}`}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-black uppercase tracking-widest rounded-lg"
                title="Haz el examen como lo ve un estudiante. No se guarda nada."
              >
                👁️ Probar el examen
              </Link>
            )}
            {status && <span className="text-xs font-bold text-slate-400 self-center">{status}</span>}
          </div>
        </div>
      )}

      {previewQuestions && (
        <div className="mt-6 bg-slate-900 border border-slate-700 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h3 className="font-bold text-white text-sm">
              Preguntas, versión {version} — {previewQuestions.length} de {totalQuestions}
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSaveCurated}
                disabled={saving || previewQuestions.length === 0}
                className="text-[10px] font-black uppercase tracking-widest bg-violet-600 hover:bg-violet-500 px-3 py-1.5 rounded-lg disabled:opacity-50"
                title="El examen usará exactamente estas preguntas"
              >
                🔒 Guardar versión {version}
              </button>
              {curatedQuestions && (
                <button
                  type="button"
                  onClick={handleClearCurated}
                  disabled={saving}
                  className="text-[10px] font-black uppercase tracking-widest bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg disabled:opacity-50"
                >
                  🗑️ {version === 'A' ? 'Borrar las dos versiones' : 'Borrar versión B'}
                </button>
              )}
              {curatingStatus && <span className="text-xs font-bold text-slate-400 self-center">{curatingStatus}</span>}
            </div>
          </div>
          <p className="text-xs text-slate-500 italic mb-3">
            Quita una pregunta con ✕ o cámbiala por otra con 🔄. Cuando te gusten todas, guárdalas: toda la
            clase recibe exactamente estas, en distinto orden.
          </p>
          {previewQuestions.length < totalQuestions && (
            <p className="text-amber-400 text-xs font-bold mb-3">
              ⚠️ Algunos grupos/etiquetas no tienen suficientes verbos u oraciones con datos para esto — agrega más al
              grupo/etiqueta o baja el conteo.
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {previewQuestions.map((q, i) => {
              const removeBtn = (
                <button
                  type="button"
                  onClick={() => handleRemovePreviewQuestion(i)}
                  className="float-right text-rose-400 hover:text-rose-300 text-xs font-black px-1 -mt-1"
                  title="Quitar esta pregunta del conjunto"
                >
                  ✕
                </button>
              );
              const rerollBtn = (
                <button
                  type="button"
                  onClick={() => handleRerollPreviewQuestion(i)}
                  className="float-right text-sky-400 hover:text-sky-300 text-xs font-black px-1 -mt-1"
                  title="Reemplazar SOLO esta pregunta por otra al azar — las demás no cambian"
                >
                  🔄
                </button>
              );
              if (q.type === 'sentence_recall') {
                return (
                  <div key={i} className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm">
                    {removeBtn}
                    {rerollBtn}
                    <span className="text-white">{q.subject}</span>
                    <span className="text-slate-500"> ({q.infinitive})</span>
                    <p className="text-emerald-400 font-black mt-1">{q.forma}</p>
                  </div>
                );
              }
              if (q.type === 'vocab_recall') {
                return (
                  <div key={i} className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm">
                    {removeBtn}
                    {rerollBtn}
                    <span className="text-slate-400">Traduce:</span> <span className="font-bold text-white">{q.prompt}</span>
                    <p className="text-emerald-400 font-black mt-1">{q.forma}</p>
                  </div>
                );
              }
              return (
                <div key={i} className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm">
                  {removeBtn}
                  {rerollBtn}
                  {q.bonus && <span className="text-amber-300 font-bold">⭐ Extra · </span>}
                  <span className="text-slate-400">{q.sujeto}</span> <span className="font-bold text-white">{q.palabra}</span>
                  <span className="text-slate-500"> ({q.tense})</span>
                  <p className="text-emerald-400 font-black mt-1">{q.forma}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
