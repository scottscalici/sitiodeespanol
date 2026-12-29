import { rubricOf } from '../../../utils/selfEvaluation';

// What one student said about their own speaking, opened from their 100 in the gradebook.
export default function SelfEvaluationModal({ name, title, record, onClose }) {
  const rubric = rubricOf(record);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-label={`Autoevaluación de ${name}`} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-800 p-6 text-left shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-black text-white">{name}</h3>
            <p className="text-sm text-slate-300">
              {title}, {new Date(record.submittedAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}
              {rubric.name && ` · ${rubric.name}`}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-2xl font-bold leading-none text-slate-400 hover:text-white">×</button>
        </div>
        <dl className="space-y-4">
          {rubric.criteria.map((c) => {
            const level = record.respuestas?.[c.id];
            return (
              <div key={c.id}>
                <dt className="font-bold text-white">{c.name}</dt>
                <dd className="m-0 text-sm leading-relaxed text-slate-300">{level ? <><strong className="text-emerald-300">{rubric.names?.[level] ? `${rubric.names[level]}:` : `${level}.`}</strong> {c[level]}</> : '—'}</dd>
              </div>
            );
          })}
        </dl>
      </div>
    </div>
  );
}
