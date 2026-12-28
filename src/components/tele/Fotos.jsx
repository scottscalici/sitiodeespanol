import { useState } from 'react';
import { COUNTRIES } from '../../utils/lecturas';
import { ANY, SMALL, addPlace, removePlace, shrink } from '../../utils/telePlaces';

const BUTTON = 'min-h-11 rounded-lg bg-white/10 px-4 font-bold hover:bg-white/20 disabled:opacity-35';
const FIELD = 'min-h-11 rounded-lg border-0 bg-white px-3 font-bold text-stone-900';
const LIST = Object.entries(COUNTRIES).filter(([code]) => code !== 'XX');

// The photos behind the screen: which one shows, and the teacher's own new ones.
export default function Fotos({ places, setPlaces, choice, onChoice }) {
  const [file, setFile] = useState(null);
  const [name, setName] = useState('');
  const [country, setCountry] = useState('');
  const [by, setBy] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const missing = LIST.filter(([code]) => !places.some((p) => p.country === code)).map(([, label]) => label);

  const add = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setNote('');
    try {
      const { blob, width } = await shrink(file);
      const place = await addPlace({ blob, name: name.trim() ? `${name.trim()}, ${COUNTRIES[country]}` : COUNTRIES[country], country, by: by.trim() });
      setPlaces((old) => [...old, place]);
      setNote(`${place.name}: guardada.${width < SMALL ? ' Es una foto pequeña, así que puede verse un poco borrosa en el proyector.' : ''}`);
      form.reset();
      setFile(null);
      setName('');
      setCountry('');
      setBy('');
    } catch (err) {
      console.error('Error saving the photo:', err);
      setNote('No se pudo guardar esa foto. Prueba con un archivo JPG o PNG y revisa tu conexión.');
    }
    setBusy(false);
  };
  const remove = async (place) => {
    if (!window.confirm(`¿Borrar la foto de ${place.name}?`)) return;
    setBusy(true);
    setNote('');
    try {
      await removePlace(place);
      setPlaces((old) => old.filter((p) => p.id !== place.id));
      if (choice === place.id) onChoice('');
    } catch (err) {
      console.error('Error deleting the photo:', err);
      setNote('No se pudo borrar la foto. Revisa tu conexión.');
    }
    setBusy(false);
  };

  return (
    <section>
      <h3 className="m-0! mb-2! text-lg! font-extrabold! text-white!">Las fotos de fondo</h3>
      <label className="flex flex-col gap-1">Qué foto se ve
        <select value={choice} onChange={(e) => onChoice(e.target.value)} className={FIELD}>
          <option value="">Del país del destacado</option>
          <option value={ANY}>Una distinta en cada actividad</option>
          {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      {missing.length > 0 && <p className="m-0! mt-2! text-sm text-white/75">Todavía no hay foto de: {missing.join(', ')}. Esos días sale cualquiera de las otras.</p>}

      <form onSubmit={add} className="mt-4 flex flex-col gap-2 rounded-xl bg-white/5 p-3">
        <p className="m-0! font-bold">Añadir una foto</p>
        <input type="file" accept="image/*" required aria-label="Archivo de la foto" onChange={(e) => setFile(e.target.files[0] || null)} className="min-h-11 w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-white/15 file:px-4 file:font-bold file:text-white" />
        <div className="flex flex-wrap gap-2">
          <select required value={country} aria-label="País" onChange={(e) => setCountry(e.target.value)} className={`${FIELD} flex-1 basis-40`}>
            <option value="">País</option>
            {LIST.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
          <input value={name} maxLength="40" onChange={(e) => setName(e.target.value)} placeholder="Ciudad o lugar" aria-label="Ciudad o lugar" className={`${FIELD} min-w-0 flex-1 basis-40`} />
        </div>
        <input value={by} maxLength="60" onChange={(e) => setBy(e.target.value)} placeholder="Fotógrafo (opcional)" aria-label="Fotógrafo (opcional)" className={FIELD} />
        <button type="submit" disabled={busy || !file || !country} className={BUTTON}>{busy ? 'Guardando...' : 'Añadir foto'}</button>
        <p className="m-0! text-sm text-white/75">Se ven mejor las horizontales de 1920 píxeles de ancho o más. Solo tú puedes abrirlas.</p>
      </form>
      {note && <p role="status" className="m-0! mt-2! font-bold">{note}</p>}

      <details className="mt-3">
        <summary className="flex min-h-11 cursor-pointer items-center font-bold">Todas las fotos ({places.length})</summary>
        <ul className="m-0! flex list-none flex-col gap-1 p-0!">
          {places.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-lg bg-white/5 p-1 pl-3">
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <button type="button" onClick={() => onChoice(p.id)} className={BUTTON} aria-label={`Ver ${p.name}`}>Ver</button>
              <button type="button" onClick={() => remove(p)} disabled={busy} className={BUTTON} aria-label={`Borrar ${p.name}`}>Borrar</button>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
