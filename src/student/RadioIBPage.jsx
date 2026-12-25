import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import RadioRoom from '../components/scenes/RadioRoom';
import Cassette from '../components/radio/Cassette';
import { Player } from '../components/oral/Sound';
import { fetchIbTests, loadIbSound, saveOpenTests } from '../utils/clips';

const nameOf = (g) => (g.anio ? `${g.mes} ${g.anio}` : 'Muestra');
const COLORS = { NS: '#a3231b', NM: '#24464b' };

function Tape({ test, isAdmin, open, onToggle }) {
  const [url, setUrl] = useState(null);
  const [ready, setReady] = useState(null);
  const [failed, setFailed] = useState(false);
  const gone = useRef(false);
  useEffect(() => () => { gone.current = true; }, []);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  const load = async () => {
    setFailed(false);
    setReady(0);
    try {
      const sound = await loadIbSound(test, (n) => !gone.current && setReady(n));
      if (!gone.current) setUrl(URL.createObjectURL(sound));
    } catch (err) {
      console.error('Error loading the IB recording:', err);
      setFailed(true);
      setReady(null);
    }
  };
  const loading = ready !== null && !url;
  return (
    <li className="rounded-2xl bg-stone-950/80 p-4">
      <Cassette title={nameOf(test)} level={test.nivel} color={COLORS[test.nivel]} turning={loading} className="mx-auto w-full max-w-60" />
      <h2 className="mt-3! mb-0! text-xl! font-black! text-white! first-letter:uppercase">{nameOf(test)}, {test.nivel === 'NS' ? 'nivel superior' : 'nivel medio'}</h2>
      <p className="text-amber-100">{Math.round(test.segundos / 60)} minutos</p>
      <div className="mt-3">
        {url ? (
          <Player src={url} label={`Grabación de ${nameOf(test)}, ${test.nivel}`} />
        ) : (
          <button type="button" disabled={loading} onClick={load} className="min-h-11 w-full rounded-lg bg-amber-300 px-4 py-2 font-bold text-stone-950 hover:bg-amber-200 disabled:opacity-70">
            {loading ? `Cargando ${Math.round((ready / test.partes) * 100)}%` : failed ? 'No cargó. Otra vez' : 'Poner la cinta'}
          </button>
        )}
      </div>
      {isAdmin && (
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 font-bold">
          <input type="checkbox" checked={open} onChange={onToggle} className="h-5 w-5" />
          Los estudiantes la pueden escuchar
        </label>
      )}
    </li>
  );
}

// The recordings of real IB listening tests. Students only see the ones the teacher opened.
export default function RadioIBPage() {
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetchIbTests()
      .then(setData)
      .catch((err) => {
        console.error('Error loading the IB tests:', err);
        setError('No se pudieron cargar las grabaciones. Vuelve a intentarlo.');
      });
  }, []);
  const shown = (data?.grabaciones || []).filter((g) => isAdmin || data.abiertas.includes(g.id));
  const toggle = async (id) => {
    const before = data.abiertas;
    const abiertas = before.includes(id) ? before.filter((x) => x !== id) : [...before, id];
    setError('');
    setData({ ...data, abiertas });
    try {
      await saveOpenTests(abiertas);
    } catch (err) {
      console.error('Error saving the open tests:', err);
      setData((d) => ({ ...d, abiertas: before }));
      setError('No se guardó el cambio.');
    }
  };

  return (
    <div className="relative min-h-screen pb-20">
      <RadioRoom />
      <div className="relative z-10 mx-auto max-w-5xl px-4 pt-6 text-left text-white">
        <Link to="/radio" className="mb-4 inline-block py-2 font-bold hover:underline">← Todos los audios</Link>
        <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! text-white! m-0!">Las cintas del IB</h1>
        <p className="mt-2! max-w-2xl text-lg">Grabaciones de exámenes de comprensión auditiva. Tu profesor te da las preguntas en papel.</p>
        {isAdmin && <p className="mt-2! max-w-2xl rounded-lg bg-amber-200 px-4 py-2 font-bold text-stone-950">Solo ven las que marques aquí. Las demás siguen guardadas para tus exámenes.</p>}
        {error && <p role="alert" className="mt-3! font-bold text-amber-200">{error}</p>}
        {!data && !error && <p className="mt-4! text-lg">Buscando las cintas…</p>}
        {data && !shown.length && <p className="mt-4! text-lg">Todavía no hay ninguna abierta.</p>}
        <ul className="m-0 mt-6 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((g) => <Tape key={g.id} test={g} isAdmin={isAdmin} open={data.abiertas.includes(g.id)} onToggle={() => toggle(g.id)} />)}
        </ul>
      </div>
    </div>
  );
}
