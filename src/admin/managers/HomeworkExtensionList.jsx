import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '../../firebase';

const when = (iso) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short' });

// Who spent an Extensión de Tarea, on what, and the new due day. Homework done
// on this site follows the new date by itself; for anything done elsewhere
// (VHL, KWL) this list is how the teacher finds out.
export default function HomeworkExtensionList() {
  const [uses, setUses] = useState([]);

  useEffect(() => {
    getDocs(query(collection(db, 'users'), orderBy('lastHomeworkExtensionAt', 'desc'), limit(40)))
      .then((snap) =>
        setUses(
          snap.docs
            .flatMap((d) => {
              const u = d.data();
              return Object.entries(u.homeworkExtensions || {}).map(([key, use]) => ({
                ...use,
                id: `${d.id}-${key}`,
                name: `${u.firstName || ''} ${u.lastName || ''}`.trim(),
                section: u.section,
              }));
            })
            .sort((a, b) => b.usedAt.localeCompare(a.usedAt))
            .slice(0, 40)
        )
      )
      .catch((err) => console.error('Error loading homework extensions:', err));
  }, []);

  if (!uses.length) return null;
  return (
    <div>
      <h2 className="text-lg font-black text-slate-800 mb-1!">Extensiones de tarea usadas</h2>
      <p className="text-sm text-slate-500 mb-3">
        Las rutas de este sitio ya usan la nueva fecha. Para VHL o KWL, acepta la tarea hasta ese día.
      </p>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100 max-h-80 overflow-y-auto">
        {uses.map((u) => (
          <p key={u.id} className="px-4 py-2 text-sm text-slate-700 m-0">
            <b>{u.name}</b> <span className="text-xs text-slate-500">{u.section}</span> · {u.titulo} ({u.tipo}) · nuevo
            límite: Día {u.dia} <span className="text-xs text-slate-500">· {when(u.usedAt)}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
