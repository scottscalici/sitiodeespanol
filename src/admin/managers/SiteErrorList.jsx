import { useEffect, useState } from 'react';
import { collection, deleteField, doc, getDocs, limit, orderBy, query, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';

const when = (iso) => new Date(iso).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });

// Pages that broke for someone (see utils/siteErrors.js). One per person: their
// latest. "Copiar" gives the text to paste to whoever fixes the site, without
// the student's name.
export default function SiteErrorList() {
  const [people, setPeople] = useState([]);
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    getDocs(query(collection(db, 'users'), orderBy('lastSiteError.at', 'desc'), limit(20)))
      .then((snap) => setPeople(snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((u) => u.lastSiteError?.at)))
      .catch((err) => console.error('Error loading site errors:', err));
  }, []);

  if (!people.length) return null;

  const copy = async (u) => {
    const e = u.lastSiteError;
    await navigator.clipboard.writeText(`${e.page}\n${e.message}\n${e.detail}\n${e.browser}\n${e.at}`);
    setCopied(u.id);
  };
  const remove = async (u) => {
    await updateDoc(doc(db, 'users', u.id), { lastSiteError: deleteField() });
    setPeople((prev) => prev.filter((p) => p.id !== u.id));
  };

  const button = 'shrink-0 px-3 py-1.5 text-xs font-black uppercase tracking-widest rounded-lg';
  return (
    <div>
      <h2 className="text-lg font-black text-slate-800 mb-1">Páginas que fallaron</h2>
      <p className="text-sm text-slate-500 mb-3">
        A estas personas se les rompió una página. Copia los detalles y pégaselos a Claude para arreglarlo.
      </p>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
        {people.map((u) => (
          <div key={u.id} className="p-4 flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1 basis-60">
              <p className="text-sm font-bold text-slate-800">
                {u.firstName} {u.lastName} <span className="text-xs font-normal text-slate-500">{u.section}</span>
              </p>
              <p className="text-xs text-slate-500">{u.lastSiteError.page} · {when(u.lastSiteError.at)}</p>
              <p className="text-xs text-rose-700 font-mono break-words">{u.lastSiteError.message}</p>
            </div>
            <button type="button" onClick={() => copy(u)} className={`${button} bg-amber-400 hover:bg-amber-300 text-slate-900`}>
              {copied === u.id ? 'Copiado' : 'Copiar'}
            </button>
            <button type="button" onClick={() => remove(u)} className={`${button} bg-slate-100 hover:bg-slate-200 text-slate-600`}>
              Borrar
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
