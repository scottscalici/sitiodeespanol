import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCachedDoc } from '../../utils/firestoreCache';
import { saveGuion } from '../../utils/clips';

const COURSE = { s2: 'Español II', s4: 'Español 4' };

// The clips the site's own voice reads. Here the teacher moves them to another day.
export default function GuionesPanel({ activeFilter, calendarMap }) {
  const [clips, setClips] = useState(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    getCachedDoc('audio_guiones', '_bundle', { force: true })
      .then((d) => setClips(Object.entries(d?.items || {}).map(([id, c]) => ({ ...c, id }))))
      .catch((err) => {
        console.error('Error loading the scripts:', err);
        setClips([]);
        setMessage('No se pudieron cargar.');
      });
  }, []);
  const move = async (clip, value) => {
    const dia = value === '' ? null : Number(value);
    if (dia === (clip.dia ?? null)) return;
    try {
      await saveGuion(clip.id, { dia });
      setClips((all) => all.map((c) => (c.id === clip.id ? { ...c, dia } : c)));
      setMessage(`Guardado: "${clip.title}", ${dia == null ? 'sin día' : `día ${dia}`}.`);
    } catch (err) {
      console.error('Error moving the clip:', err);
      setMessage(`No se guardó "${clip.title}".`);
    }
  };
  if (!clips?.length) return null;
  const shown = clips.filter((c) => activeFilter === 'all' || c.tags?.includes(activeFilter)).sort((a, b) => (a.dia ?? 999) - (b.dia ?? 999));

  return (
    <details className="border-b border-slate-200 p-4 text-left" open>
      <summary className="cursor-pointer py-2 text-base font-bold text-slate-800">Audios que lee la voz del sitio ({shown.length})</summary>
      <p className="mb-3! text-sm text-slate-600">Para moverlos de día, cambia el número. Se guarda al salir de la casilla. Déjalo vacío y nadie lo ve.</p>
      <p role="status" className="min-h-5 text-sm font-bold text-emerald-700">{message}</p>
      <ul className="m-0 list-none divide-y divide-slate-100 p-0">
        {shown.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm">
            <label className="flex items-center gap-2 font-bold text-slate-600">
              Día
              <input type="number" defaultValue={c.dia ?? ''} onBlur={(e) => move(c, e.target.value)} className="w-16 rounded-md border border-slate-300 p-2 text-center" />
            </label>
            <span className="w-28 text-slate-500">{(calendarMap[c.dia] || []).join(', ')}</span>
            <Link to={`/radio/${c.id}`} className="min-w-48 flex-1 font-bold text-indigo-700 underline">{c.title}</Link>
            <span className="text-slate-600">{(c.tags || []).map((t) => COURSE[t] || t).join(', ')}, {c.questions?.length || 0} preguntas</span>
            <details className="basis-full pl-2 text-slate-700">
              <summary className="cursor-pointer text-slate-500">Texto</summary>
              {c.guion.map((g, i) => <p key={i} className="m-0!"><b>{g.q}:</b> {g.t}</p>)}
            </details>
          </li>
        ))}
      </ul>
    </details>
  );
}
