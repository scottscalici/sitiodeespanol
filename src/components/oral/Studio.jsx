import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useEntrega from '../../hooks/useEntrega';
import { PREPARACION, PREPARACION_PASAJE, clock, loadSound, maxSeconds, questionsFor } from '../../utils/oral';
import { CARD, H2 } from './estilo';
import { Ayuda, Entregar, Estimulo, Notes, Questions } from './Partes';
import Recorder from './Recorder';
import Reloj from './Reloj';
import Review from './Review';
import { SavedSound } from './Sound';

// The four things a presentation needs, in order (they are what the rubric grades).
const GUION = [
  ['Describe', 'Quiénes son, dónde están y qué hacen.', 'En la foto se ve… / En primer plano hay… / Al fondo…'],
  ['Interpreta', 'Qué mensaje o problema ves.', 'Me parece que… / Esta imagen muestra que…'],
  ['Conecta', 'Compárala con un país hispanohablante.', 'Esto me recuerda a… / En México, por ejemplo,…'],
  ['Opina', 'Qué piensas tú y por qué.', 'En mi opinión… / Estoy de acuerdo con… porque…'],
];

const GUION_PASAJE = [
  ['Sitúa', 'Qué pasa en el pasaje, quiénes están y en qué momento de la obra.', 'El pasaje trata de… / En este momento de la novela…'],
  ['Analiza', 'Cómo son los personajes, qué sienten y cómo lo cuenta el narrador.', 'El narrador describe… / Con esta imagen, la autora o el autor…'],
  ['Apóyate', 'Di qué palabras del texto lo muestran.', 'Por ejemplo, el texto dice que… / Esto se ve cuando…'],
  ['Opina', 'Qué significa para ti y por qué importa.', 'A mi parecer… / Me llama la atención que… porque…'],
];

const Guion = ({ pasos }) => (
  <ol className="m-0! mt-4! grid list-none! gap-x-8 gap-y-4 p-0! sm:grid-cols-2">
    {pasos.map(([name, what, how]) => (
      <li key={name}>
        <strong className="text-lg font-black">{name}.</strong> {what}
        <span className="mt-1 block text-stone-700 italic">{how}</span>
      </li>
    ))}
  </ol>
);

const Saved = ({ record, tramo }) =>
  record?.tramos[tramo] ? (
    <div className="mt-4">
      <p className="m-0! mb-2! font-bold">Ya entregaste una de {clock(record.tramos[tramo].segundos)}. Si grabas otra, la reemplaza.</p>
      <SavedSound key={record.submittedAt} load={() => loadSound(record, tramo)} label="Tu grabación entregada">Escucharla</SavedSound>
    </div>
  ) : null;

// One photo, or one passage (`texto`), to practice: prepare, present it and answer about it, in any order.
export default function Studio({ foto, tema, number, saved, onSaved, base, back }) {
  const { userData } = useAuth();
  const isText = Boolean(foto.texto);
  const isHL = userData?.ibLevel === 'hl';
  const [notes, setNotes] = useState('');
  const entrega = useEntrega({ foto, saved, onSaved });
  const questions = useMemo(() => questionsFor(foto, tema), [foto, tema]);

  return (
    <div className="flex flex-col gap-6">
      <Estimulo foto={foto} tema={tema} number={number} hint isAdmin={userData?.role === 'admin'} />

      {saved && <Review record={saved} />}

      <Reloj className={CARD} start={(isText || isHL ? PREPARACION_PASAJE : PREPARACION) / 60} simulacro={`${base}/examen${isText || (isHL && !foto.secret) ? '?pasajes' : ''}`} />

      <section className={CARD}>
        <h2 className={H2}>Prepárate</h2>
        <Guion pasos={isText ? GUION_PASAJE : GUION} />
        {foto.ayuda && <Ayuda foto={foto} />}
        <Notes value={notes} onChange={setNotes} />
      </section>

      <section className={CARD}>
        <h2 className={H2}>{isText ? 'Preséntalo' : 'Preséntala'}</h2>
        <p className="mt-2! text-lg">Habla {isText ? 'del pasaje' : 'de la foto'}. En el examen son de 3 a 4 minutos, pero puedes empezar con uno.</p>
        <div className="mt-4"><Recorder max={maxSeconds('presentacion')} onClip={entrega.keep('presentacion')} startLabel="Grabar tu presentación" /></div>
        <Saved record={saved} tramo="presentacion" />
      </section>

      <section className={CARD}>
        <h2 className={H2}>Contesta</h2>
        <p className="mt-2! text-lg">Empieza a grabar y contesta varias preguntas seguidas. Da razones y ejemplos.</p>
        <Questions list={questions} />
        <div className="mt-4"><Recorder max={maxSeconds('preguntas')} onClip={entrega.keep('preguntas')} startLabel="Grabar tus respuestas" /></div>
        <Saved record={saved} tramo="preguntas" />
      </section>

      {saved?.tramos.tema && (
        <section className={CARD}>
          <h2 className={H2}>Interacción 2 de tu simulacro</h2>
          <div className="mt-4"><SavedSound key={saved.submittedAt} load={() => loadSound(saved, 'tema')} label="Tu segunda interacción">Escucharla ({clock(saved.tramos.tema.segundos)})</SavedSound></div>
        </section>
      )}

      <section className={CARD}>
        <Entregar entrega={entrega} empty="Graba una parte o las dos.">
          <Link to={back || `${base}?tema=${foto.tema}`} className="mt-4 inline-block font-bold underline underline-offset-4">{isText ? 'Elegir otro pasaje' : 'Elegir otra foto'}</Link>
        </Entregar>
      </section>
    </div>
  );
}
