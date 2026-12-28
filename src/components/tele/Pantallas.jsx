import { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import Pizarra from '../Pizarra';
import ScreenPlayer from '../video/ScreenPlayer';
import Arte from './Arte';
import Lista from './Lista';
import { renderFormattedText } from '../../utils/formattedText';
import { mainCountry } from '../../utils/countries';
import { countdown } from '../../utils/tele';
import { erroresOf } from '../../utils/teleErrores';
import { VERB_TENSES } from '../../utils/verbTenses';
import { videoSource } from '../../utils/videos';

const tenseName = (id) => VERB_TENSES.find((x) => x.id === id)?.label || '';
// Short enough to go beside each verb.
const SHORT = { imperativo_afirmativo: 'afirmativo', imperativo_negativo: 'negativo', subjuntivo_presente: 'subjuntivo', subjuntivo_imperfecto_ra: 'imperfecto de subjuntivo', subjuntivo_perfecto: 'perfecto de subjuntivo', pluscuamperfecto_subjuntivo_ra: 'pluscuamperfecto de subj.' };
const person = (subject, tense, several) => [subject, several && (SHORT[tense] || tenseName(tense).toLowerCase())].filter(Boolean).join(', ');
const says = (title, tense) => (title || '').toLowerCase().includes(tense.toLowerCase().replace(/\s*\(.*/, ''));
const ignore = () => {};

function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tl-tabs">
      {tabs.map((tab) => <button key={tab.id} type="button" aria-pressed={tab.id === value} onClick={() => onChange(tab.id)}>{tab.label}</button>)}
    </div>
  );
}

// A picture or the app's own art on the left, and what there is to read on the right.
const Split = ({ item, image, children }) => (
  <div className="tl-split">
    <div className="tl-pic">{image ? <img src={image} alt="" referrerPolicy="no-referrer" /> : <div className="tl-pic-art"><Arte item={item} /></div>}</div>
    <div className="tl-read">{children}</div>
  </div>
);

function Prueba({ item, t, opensAt, until }) {
  const waiting = opensAt && t < opensAt;
  return (
    <div className="tl-title">
      <h1 className="m-0! text-inherit!">{item.data.map((e) => e.label).join(' · ')}</h1>
      {waiting ? <p>La prueba empieza en</p> : <p>{item.data.every((e) => e.oral) ? 'Prueba oral' : t < until ? 'Quedan' : 'Se acabó el tiempo'}</p>}
      {(waiting || (opensAt && t < until)) && <strong role="timer">{countdown((waiting ? opensAt : until) - t)}</strong>}
      {waiting && <p>Un último repaso a tus notas.</p>}
    </div>
  );
}

function Calentamiento({ item }) {
  const { verbs, vocab } = item.data;
  const tabs = [...verbs.map((v) => ({ id: v.id, label: verbs.length > 1 ? v.title : 'Verbos' })), ...(vocab.length ? [{ id: 'vocab', label: 'Vocabulario' }] : [])];
  const [tab, setTab] = useState(tabs[0]?.id);
  const set = verbs.find((v) => v.id === tab);
  const questions = set?.bakedQuestions || [];
  const tenses = [...new Set(questions.map((q) => q.tense))];
  const rows = set
    ? questions.map((q, i) => ({ key: `${tab}-${i}`, front: q.palabra, hint: person(q.sujeto, q.tense, tenses.length > 1), back: q.forma }))
    : vocab.flatMap((v) => v.sequence || []).map((w, i) => ({ key: `v${i}`, front: w.palabra, hint: '', back: w.traduccion }));
  return (
      <Lista key={tab} rows={rows} numbered={Boolean(set)}>
        {tabs.length > 1 && <Tabs tabs={tabs} value={tab} onChange={setTab} />}
        <p>{set ? [set.title, tenses.length === 1 && !says(set.title, tenseName(tenses[0])) && tenseName(tenses[0])].filter(Boolean).join(' · ') : 'Palabras de hoy'}</p>
      </Lista>
  );
}

function Curiosidad({ item }) {
  const [at, setAt] = useState(0);
  const c = item.data[at];
  const count = c.questions?.length || 0;
  const teaser = !c.student_note && !c.readings?.length && c.questions?.find((q) => q.prompt)?.prompt;
  return (
    <>
      {item.data.length > 1 && <div className="tl-sub-row"><Tabs tabs={item.data.map((x, i) => ({ id: i, label: x.title }))} value={at} onChange={setAt} /></div>}
      <Split item={item} image={c.img}>
        <h1 className="m-0! text-inherit!">{c.title}</h1>
        {c.student_note && <p>{c.student_note}</p>}
        {c.readings?.length > 0 && <ul>{c.readings.map((r) => <li key={r.id}>{r.title}</li>)}</ul>}
        {teaser && <p>{teaser}</p>}
        {count > 0 && <p className="tl-soft">{count === 1 ? 'Una pregunta' : `${count} preguntas`} en el sitio</p>}
      </Split>
    </>
  );
}

// The class's mistakes from the day's own work. Read when it opens, and again on request.
function Repaso({ item, session }) {
  const [state, setState] = useState({ busy: true });
  const [tab, setTab] = useState(null);
  const load = useCallback(() => {
    getDocs(query(collection(db, 'users'), where('section', '==', session.section)))
      .then((snap) => {
        const students = snap.docs.map((d) => ({ ...d.data(), uid: d.id })).filter((u) => u.role === 'student' && !u.independent);
        setState({ groups: erroresOf(students, item.data, session), total: students.length });
      })
      .catch((err) => {
        console.error('Error loading the class mistakes:', err);
        setState({ failed: true });
      });
  }, [item.data, session]);
  useEffect(load, [load]);
  const refresh = () => {
    setState((old) => ({ ...old, failed: false, busy: true }));
    load();
  };

  const groups = (state.groups || []).filter((g) => g.list.length);
  const group = groups.find((g) => g.id === tab) || groups[0];
  const done = state.groups?.[0].done;
  const again = <button type="button" onClick={refresh} disabled={state.busy} className="tl-btn">{state.busy ? 'Buscando...' : 'Actualizar'}</button>;
  if (!group) {
    return (
      <div className="tl-title">
        <h1 className="m-0! text-inherit!">{state.failed ? 'No se pudieron cargar los errores' : state.busy ? 'Buscando los errores de hoy...' : 'Todavía no hay errores en común'}</h1>
        {!state.failed && !state.busy && <p>{item.data.calentamiento.verbs.length ? `${done} de ${state.total} estudiantes ya trabajaron en el calentamiento.` : 'Aparecen cuando la clase trabaja en el sitio.'}</p>}
        {again}
      </div>
    );
  }
  return (
      <Lista
        key={`${group.id}${group.list.map((x) => x.key).join()}`}
        page={group.id === 'practica' ? 6 : 10}
        rows={group.list.slice(0, 20).map((x) => ({
          key: x.key,
          front: x.front,
          hint: x.hint && person(x.hint, x.tense, new Set(group.list.map((y) => y.tense)).size > 1),
          back: x.back,
          note: `${x.of ? `${x.count} de ${x.of}` : x.count} estudiantes${x.typed ? `. Varios escribieron «${x.typed}»` : ''}`,
        }))}
      >
        {groups.length > 1 ? <Tabs tabs={groups} value={group.id} onChange={setTab} /> : <p>{group.label}</p>}
        {again}
      </Lista>
  );
}

const Grammar = ({ item }) => {
  const lines = [['nuevo', item.data.introText], ['repaso', item.data.repasoText]].flatMap(([type, text]) => (text || '').split('\n').filter((x) => x.trim()).map((x) => [type, x]));
  return (
    <div className="tl-dict">
      <ol>{lines.map(([type, text], i) => <li key={i}><b>{i + 1}.</b> <i>{type}</i> {renderFormattedText(text)}</li>)}</ol>
    </div>
  );
};

function Video({ item }) {
  const [blocked, setBlocked] = useState(false);
  const onBlocked = useCallback(() => setBlocked(true), []);
  const source = videoSource(item.data.video_url);
  if (!source || source.kind === 'page') return <Generic item={item} />;
  return (
    <div className="tl-video">
      <ScreenPlayer source={source} title={item.title} onState={ignore} onBlocked={onBlocked} />
      {blocked && <p role="status">YouTube está bloqueado en esta red.</p>}
    </div>
  );
}

function Destacado({ item }) {
  const [at, setAt] = useState(0);
  const d = item.data[at];
  const word = d.word_of_the_day;
  return (
    <>
      {item.data.length > 1 && <div className="tl-sub-row"><Tabs tabs={item.data.map((x, i) => ({ id: i, label: x.titulo || x.location }))} value={at} onChange={setAt} /></div>}
      <Split item={item} image={d.image_url}>
        <h1 className="m-0! text-inherit!">{d.titulo || mainCountry(d.location || '')}</h1>
        <p>{d.content?.spanish || d.body_es}</p>
        {word?.word && <p className="tl-soft"><b>{word.word}</b>: {word.translation}</p>}
      </Split>
    </>
  );
}

function Conversacion({ item }) {
  const c = item.data;
  const points = [c.escenario, ...(c.incluye?.length ? c.incluye : c.instrucciones || [])].filter(Boolean);
  return (
    <Split item={item} image={c.imagen}>
      <h1 className="m-0! text-inherit!">{item.title}</h1>
      {points.length > 0 && <ul>{points.slice(0, 5).map((x) => <li key={x}>{x}</li>)}</ul>}
      {c.banco_palabras?.length > 0 && <p className="tl-soft">{c.banco_palabras.slice(0, 10).join(', ')}</p>}
    </Split>
  );
}

const Pizarras = ({ item }) => <div className="tl-boards font-sans">{item.data.map((set) => <Pizarra key={set.id} set={set} big isAdmin />)}</div>;

function Generic({ item }) {
  const count = item.kind === 'practica' ? item.data.reduce((sum, c) => sum + (c.questions?.length || 0), 0) : 0;
  return (
    <Split item={item} image={['musica', 'cultura'].includes(item.kind) ? item.image : null}>
      <h1 className="m-0! text-inherit!">{item.title || item.label}</h1>
      {item.kind === 'musica' && item.data.artista && <p>{item.data.artista}</p>}
      {item.data?.description && <p>{item.data.description}</p>}
      {count > 0 && <p className="tl-soft">{count} preguntas en el sitio</p>}
    </Split>
  );
}

const Despedida = ({ item, homework }) => <Split item={item}><h1 className="m-0! text-inherit!">Antes de salir</h1>{homework}</Split>;

const SCREENS = {
  evaluacion: Prueba, calentamiento: Calentamiento, curiosidad: Curiosidad, errores: Repaso, gramatica: Grammar, video: Video,
  destacado: Destacado, conversacion: Conversacion, oraciones: Pizarras, cierre: Despedida,
};

// What an app shows when it opens.
export default function Pantalla(props) {
  const Screen = SCREENS[props.item.kind] || Generic;
  return <Screen {...props} />;
}
