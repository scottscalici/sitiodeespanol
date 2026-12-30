import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDocs, collection, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { invalidateCollectionCache } from '../../utils/firestoreCache';
import { isNonEmptyString, collectQuestionImageRefs, collectQuestionAudioRefs } from '../../utils/validateQuestion';
import { validateMediaRefs, resolveMediaRefs } from '../../utils/mediaImport';
import { uploadAdminImage, uploadAdminAudio, importImageFromUrl, importAudioFromUrl } from '../../utils/imageUpload';
import { QUESTION_TYPES, finalizeQuestion } from '../../shared/questionTypes';
import ImageCropAssist from '../shared/ImageCropAssist';

// Practice cards have no top-level img/audio field (unlike Curiosidades) —
// every media reference lives inside a question, so collecting refs for a
// whole card is just collecting them from its questions array.
const collectCardImageRefs = (card) => (card.questions || []).flatMap(collectQuestionImageRefs);
const collectCardAudioRefs = (card) => (card.questions || []).flatMap(collectQuestionAudioRefs);
const cardLabel = (item, idx) => `Tarjeta ${idx + 1}${item?.title ? ` ("${item.title}")` : ''}`;

const COURSE_IDS = new Set(['s2', 's4']);

// Accepts a single course string ("s2"/"s4", unchanged from before), the
// shorthand "both", or an explicit array like ["s2","s4"] — lets one card
// cover both classes without pasting the whole JSON twice under two ids.
// A plain single-string course keeps writing to exactly its given id, same
// as always; "both"/an array instead writes one doc PER course, each id
// suffixed `_${course}` so the two never collide and can still be
// scheduled independently per class afterward (in the Sequencer, each is
// just its own ordinary card).
const resolveCourses = (course) => {
  if (course === 'both') return ['s2', 's4'];
  if (Array.isArray(course)) return course;
  return isNonEmptyString(course) ? [course] : [];
};
const coursesNeedIdSuffix = (course) => course === 'both' || Array.isArray(course);

// Deliberately lighter than a full per-field schema check for every type —
// just enough to catch an obviously malformed question (wrong shape, a
// typo'd type key) before it's written. image_select and hotspot both now
// get their image resolved the same way every other type's promptImage
// does (a picked file, a raw-GitHub URL, or a cropped file from
// ImageCropAssist) — hotspot's click-target coordinates still can't be
// guessed from a photo, though, so that one still needs a manual pass in
// the regular editor afterward.
const QUESTION_VALIDATORS = {
  multiple_choice: (q) => {
    const errs = [];
    if (!Array.isArray(q.options) || q.options.length < 2) errs.push('"options" debe tener al menos 2 elementos.');
    if (!isNonEmptyString(q.answer)) errs.push('falta "answer".');
    else if (Array.isArray(q.options) && !q.options.includes(q.answer)) errs.push('"answer" debe ser uno de los valores en "options".');
    return errs;
  },
  matching: (q) => {
    const errs = [];
    if (!Array.isArray(q.pairs) || q.pairs.length === 0) errs.push('"pairs" debe ser un arreglo no vacío.');
    else {
      q.pairs.forEach((p, i) => {
        if (!p.left || (!p.left.text && !p.left.image)) errs.push(`pairs[${i}].left necesita "text" o "image".`);
        if (!p.right || (!p.right.text && !p.right.image)) errs.push(`pairs[${i}].right necesita "text" o "image".`);
      });
    }
    return errs;
  },
  ordering: (q) => {
    const errs = [];
    if (!Array.isArray(q.items) || q.items.length < 2) errs.push('"items" debe tener al menos 2 elementos, YA en el orden correcto.');
    return errs;
  },
  write: (q) => {
    const errs = [];
    if (!isNonEmptyString(q.answer)) errs.push('falta "answer".');
    return errs;
  },
  listen: (q) => {
    const errs = [];
    if (!isNonEmptyString(q.prompt)) errs.push('falta "prompt" (el texto que se convierte en audio).');
    if (!isNonEmptyString(q.answer)) errs.push('falta "answer".');
    return errs;
  },
  dropdown_cloze: (q) => {
    const errs = [];
    const blankCount = (q.text || '').split('{{blank}}').length - 1;
    if (blankCount === 0) errs.push('"text" debe contener al menos un "{{blank}}".');
    if (!Array.isArray(q.blanks) || q.blanks.length !== blankCount) errs.push(`"blanks" debe tener ${blankCount} elemento(s), uno por cada "{{blank}}" en "text".`);
    else q.blanks.forEach((b, i) => {
      if (!isNonEmptyString(b.answer)) errs.push(`blanks[${i}] necesita "answer".`);
      if (!Array.isArray(b.options) || b.options.length < 2) errs.push(`blanks[${i}].options debe tener al menos 2 elementos.`);
    });
    return errs;
  },
  // Accepts the editor's raw authoring shape (rawText with inline {{answer}}
  // tokens + distractorsText) — finalizeQuestion converts it to the real
  // persisted shape at save time below, same as the admin editor does.
  word_bank_cloze: (q) => {
    const errs = [];
    if (!isNonEmptyString(q.rawText) || !/\{\{.+?\}\}/.test(q.rawText)) {
      errs.push('"rawText" debe contener al menos una respuesta marcada como {{así}}.');
    }
    return errs;
  },
  // Same raw rawText shape as word_bank_cloze, minus the word bank — every
  // blank is free-typed instead of picked.
  text_cloze: (q) => {
    const errs = [];
    if (!isNonEmptyString(q.rawText) || !/\{\{.+?\}\}/.test(q.rawText)) {
      errs.push('"rawText" debe contener al menos una respuesta marcada como {{así}}.');
    }
    return errs;
  },
  line_bank_cloze: (q) => {
    const errs = [];
    if (!Array.isArray(q.lines) || q.lines.length === 0) errs.push('"lines" debe ser un arreglo no vacío.');
    else q.lines.forEach((l, i) => {
      if (!isNonEmptyString(l.rawText) || !/\{\{.+?\}\}/.test(l.rawText)) errs.push(`lines[${i}].rawText debe contener al menos una respuesta marcada como {{así}}.`);
    });
    return errs;
  },
  image_select: (q) => {
    const errs = [];
    if (!Array.isArray(q.options) || q.options.length < 2) errs.push('"options" debe tener al menos 2 elementos.');
    if (!Array.isArray(q.correctIndices) || q.correctIndices.length === 0) errs.push('"correctIndices" debe ser un arreglo no vacío.');
    return errs;
  },
  hotspot: (q) => {
    const errs = [];
    if (!q.target) errs.push('falta "target".');
    return errs;
  },
  true_false: (q) => {
    const errs = [];
    if (typeof q.answer !== 'boolean') errs.push('"answer" debe ser true o false.');
    return errs;
  },
  open_ended: () => [],
};

// Only hotspot still needs a manual pass afterward — its click-target
// coordinates can't be guessed from a photo. image_select's own image is
// now resolved like any other (file/URL/crop), so it's no longer flagged.
const NEEDS_MANUAL_COORDINATES = new Set(['hotspot']);

const validateQuestion = (q, qNum, label) => {
  const tag = `${label}, pregunta ${qNum}`;
  if (!q || typeof q !== 'object') return [`${tag}: no es un objeto.`];
  const validator = QUESTION_VALIDATORS[q.type];
  if (!validator) return [`${tag}: "type" desconocido ("${q.type}"). Debe ser uno de: ${Object.keys(QUESTION_TYPES).join(', ')}.`];
  const errs = validator(q).map((e) => `${tag}: ${e}`);
  // Optional and type-agnostic (applies the same regardless of question
  // type) — just a short grouping label, so it's lightly checked, not
  // required. Existing questions with no "section" at all keep working
  // exactly as they do now (one implicit, unlabeled section).
  if (q.section !== undefined && q.section !== null && typeof q.section !== 'string') {
    errs.push(`${tag}: "section" debe ser texto (ej. "A", "Noticias") si se incluye.`);
  }
  return errs;
};

const validateCard = (item, idx) => {
  const label = `Tarjeta ${idx + 1}${item?.title ? ` ("${item.title}")` : ''}`;
  if (!item || typeof item !== 'object') return { errors: [`${label}: no es un objeto válido.`], needsCoordinates: false };
  const errors = [];
  if (!isNonEmptyString(item.id)) errors.push(`${label}: falta "id" (requerido — este importador nunca genera ids automáticamente).`);
  if (!isNonEmptyString(item.title)) errors.push(`${label}: falta "title".`);
  const courses = resolveCourses(item.course);
  if (courses.length === 0 || new Set(courses).size !== courses.length || courses.some((c) => !COURSE_IDS.has(c))) {
    errors.push(`${label}: "course" debe ser "s2", "s4", "both", o un arreglo como ["s2","s4"].`);
  }
  if (item.dia !== null && item.dia !== undefined && typeof item.dia !== 'number') {
    errors.push(`${label}: "dia" debe ser un número, o null/omitido para guardarla en el 📦 Banco sin asignar.`);
  }
  if (item.countsAs === 'practica' && (!isNonEmptyString(item.lesson) || item.dia != null)) {
    errors.push(`${label}: una actividad que cuenta como "practica" necesita "lesson" (ej. "Práctica de lección 3") y no lleva "dia": la fecha se pone en Tareas.`);
  }
  let needsCoordinates = false;
  if (!Array.isArray(item.questions) || item.questions.length === 0) {
    errors.push(`${label}: "questions" debe ser un arreglo no vacío.`);
  } else {
    item.questions.forEach((q, qi) => {
      errors.push(...validateQuestion(q, qi + 1, label));
      if (NEEDS_MANUAL_COORDINATES.has(q?.type)) needsCoordinates = true;
    });
  }
  return { errors, needsCoordinates };
};

const PracticeCardsUploader = () => {
  const [jsonInput, setJsonInput] = useState('');
  const [pickedFiles, setPickedFiles] = useState([]);
  const [croppedFiles, setCroppedFiles] = useState([]);
  const [status, setStatus] = useState('');
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    setStatus('');
    setErrors([]);

    if (!jsonInput.trim()) {
      setErrors(['Pega el JSON primero.']);
      return;
    }
    let parsedData;
    try {
      parsedData = JSON.parse(jsonInput);
    } catch (e) {
      setErrors([`JSON inválido: ${e.message}`]);
      return;
    }
    if (!Array.isArray(parsedData)) {
      setErrors(['El JSON debe ser un arreglo [ ] de objetos.']);
      return;
    }

    const validated = parsedData.map((item, idx) => validateCard(item, idx));
    const shapeErrors = validated.flatMap((v) => v.errors);
    // Cropped files take priority over a same-named picked file (the admin
    // adjusted it on purpose), then fall back to whatever was picked by hand.
    const fileMap = new Map([...pickedFiles, ...croppedFiles].map((f) => [f.name, f]));
    const imageErrors = validateMediaRefs(parsedData, fileMap, collectCardImageRefs, 'la imagen', cardLabel);
    const audioErrors = validateMediaRefs(parsedData, fileMap, collectCardAudioRefs, 'el audio', cardLabel);
    const allErrors = [...shapeErrors, ...imageErrors, ...audioErrors];
    if (allErrors.length > 0) {
      setErrors(allErrors);
      return;
    }
    const anyNeedsCoordinates = validated.some((v) => v.needsCoordinates);

    setLoading(true);
    try {
      setStatus('Subiendo imágenes...');
      await resolveMediaRefs(parsedData, collectCardImageRefs, fileMap, 'practice_cards', uploadAdminImage, importImageFromUrl, 'imagen.png');

      setStatus('Subiendo audio...');
      await resolveMediaRefs(parsedData, collectCardAudioRefs, fileMap, 'practice_cards', uploadAdminAudio, importAudioFromUrl, 'audio.mp3');

      // One card can resolve to MULTIPLE Firestore writes — "both"/an array
      // course expands into one doc per course, id suffixed `_${course}` so
      // the two never collide (see resolveCourses above); a plain single
      // string course still writes exactly to its own given id, unchanged.
      const writes = parsedData.flatMap((item) => {
        const courses = resolveCourses(item.course);
        const suffix = coursesNeedIdSuffix(item.course);
        return courses.map((course) => ({ item, course, outputId: suffix ? `${item.id}_${course}` : item.id }));
      });

      setStatus('Revisando ids existentes...');
      const snap = await getDocs(collection(db, 'practice_cards'));
      const existingIds = new Set(snap.docs.map((d) => d.id));

      // Same never-overwrite rule as every other bulk importer here — unlike
      // Calentamientos, multiple practice cards sharing a (course, día) is
      // normal and already supported, so there's no day-collision check.
      const idErrors = [];
      const seenIds = new Map();
      writes.forEach(({ outputId }, idx) => {
        if (seenIds.has(outputId)) {
          idErrors.push(`"${outputId}" aparece más de una vez en este lote (tarjetas ${seenIds.get(outputId) + 1} y ${idx + 1}).`);
        } else {
          seenIds.set(outputId, idx);
        }
        if (existingIds.has(outputId)) {
          idErrors.push(`"${outputId}" ya existe en Firestore — este importador no sobrescribe tarjetas existentes (edítala en el Creador si quieres cambiarla).`);
        }
      });

      if (idErrors.length > 0) {
        setErrors(idErrors);
        return;
      }

      setStatus('Subiendo a Firestore...');
      for (const { item, course, outputId } of writes) {
        const payload = {
          id: outputId,
          title: item.title,
          course,
          dia: item.dia ?? null,
          gradeWeight: Number(item.gradeWeight) || 5,
          excused: !!item.excused,
          topic: (item.topic || '').trim(),
          ...(item.countsAs === 'practica' && { countsAs: 'practica', lesson: item.lesson.trim(), points: Number(item.points) || null }),
          // Same transform the single-card editor runs at save time — lets a
          // question be authored in its more natural raw shape (e.g.
          // word_bank_cloze's {{answer}}-tagged rawText) instead of the
          // fully-computed persisted shape.
          questions: item.questions.map(finalizeQuestion),
          createdAt: new Date().toISOString(),
        };
        await setDoc(doc(db, 'practice_cards', outputId), payload);
      }
      invalidateCollectionCache('practice_cards');

      setStatus(
        `✅ ¡Éxito! Se subieron ${writes.length} tarjeta(s) a Firestore` +
        (writes.length !== parsedData.length ? ` (${parsedData.length} en el JSON, expandidas por curso).` : '.') +
        (anyNeedsCoordinates ? ' ⚠️ Una o más preguntas "hotspot" necesitan que coloques las coordenadas del punto en el Creador.' : '')
      );
      setJsonInput('');
      setPickedFiles([]);
      setCroppedFiles([]);
    } catch (error) {
      console.error('Error uploading practice cards:', error);
      setErrors([`Error al subir: ${error.message}`]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="flex justify-between items-start mb-2">
          <h1 className="text-3xl font-black text-slate-800">Tarjetas de Práctica — Bulk Uploader</h1>
          <Link to="/admin-secret-portal-practice-cards" className="shrink-0 text-slate-500 hover:text-slate-800 text-xs font-bold border border-slate-200 px-3 py-1.5 rounded-lg">
            ← Creador de Tarjetas
          </Link>
        </div>
        <p className="text-slate-500 font-medium mb-6">
          Pega tu arreglo JSON completo abajo. Cada tarjeta necesita su propio <code className="bg-slate-100 px-1 rounded">"id"</code> explícito
          — este importador nunca sobrescribe una tarjeta existente ni genera ids automáticamente. Deja <code className="bg-slate-100 px-1 rounded">"dia"</code>{' '}
          en null/omitido para guardarla en el 📦 Banco sin asignar. <code className="bg-slate-100 px-1 rounded">"course"</code> puede ser{' '}
          <code className="bg-slate-100 px-1 rounded">"s2"</code>, <code className="bg-slate-100 px-1 rounded">"s4"</code>,{' '}
          <code className="bg-slate-100 px-1 rounded">"both"</code>, o un arreglo como <code className="bg-slate-100 px-1 rounded">["s2","s4"]</code> — eso
          crea una tarjeta independiente por curso (ids <code className="bg-slate-100 px-1 rounded">tu_id_s2</code> /{' '}
          <code className="bg-slate-100 px-1 rounded">tu_id_s4</code>), cada una programable por separado en el Secuenciador. Tipos de pregunta
          soportados: {Object.keys(QUESTION_TYPES).join(', ')}.
          Si una pregunta referencia una imagen o audio local (p. ej. <code className="bg-slate-100 px-1 rounded">"promptImage": "pic1.png"</code>),
          selecciónalo abajo (ya sea el archivo original o uno ya recortado) o usa un enlace{' '}
          <code className="bg-slate-100 px-1 rounded">raw.githubusercontent.com</code> directamente en el JSON — la herramienta de recorte de abajo es
          opcional, solo necesaria si quieres extraer una parte de una foto más grande.
          La pregunta de tipo <code className="bg-slate-100 px-1 rounded">hotspot</code> igual necesita que coloques las coordenadas del punto a mano en el Creador después.
        </p>

        <textarea
          rows="14"
          value={jsonInput}
          onChange={(e) => setJsonInput(e.target.value)}
          placeholder={
            '[\n' +
            '  {\n' +
            '    "id": "practica_s2_imperfecto_1",\n' +
            '    "title": "Imperfecto — Repaso",\n' +
            '    "course": "s2",\n' +
            '    "dia": null,\n' +
            '    "questions": [\n' +
            '      { "type": "write", "prompt": "Escribe el imperfecto: yo (hablar)", "answer": "hablaba" }\n' +
            '    ]\n' +
            '  }\n' +
            ']'
          }
          className="w-full font-mono text-xs bg-slate-100 border border-slate-200 rounded-xl p-4 mb-4 focus:ring-2 focus:ring-indigo-500 outline-none"
        ></textarea>

        <div className="mb-4">
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
            Imágenes o audio locales referenciados en el JSON (opcional)
          </label>
          <input
            type="file"
            multiple
            accept="image/*,audio/*"
            onChange={(e) => setPickedFiles(Array.from(e.target.files || []))}
            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-700 file:text-white file:text-[10px] file:font-black file:uppercase file:tracking-widest hover:file:bg-slate-600"
          />
          {pickedFiles.length > 0 && (
            <p className="text-[10px] text-slate-500 mt-1">{pickedFiles.length} archivo(s) seleccionados: {pickedFiles.map((f) => f.name).join(', ')}</p>
          )}
        </div>

        <div className="mb-6">
          <ImageCropAssist onCroppedFiles={setCroppedFiles} />
        </div>

        {errors.length > 0 && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-300 rounded-xl max-h-64 overflow-y-auto">
            <p className="text-xs font-black text-rose-800 uppercase tracking-widest mb-2">❌ {errors.length} error(es) — nada se ha subido todavía</p>
            <ul className="list-disc list-inside space-y-1">
              {errors.map((e, i) => (
                <li key={i} className="text-xs text-rose-700 font-mono">
                  {e}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-between">
          <button
            onClick={handleUpload}
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-black px-8 py-3 rounded-xl uppercase tracking-widest text-xs transition-colors disabled:opacity-50 shadow-sm"
          >
            {loading ? 'Subiendo...' : 'Subir Tarjetas a Firebase'}
          </button>
          {status && <p className="text-sm font-bold text-slate-700">{status}</p>}
        </div>
      </div>
    </div>
  );
};

export default PracticeCardsUploader;
