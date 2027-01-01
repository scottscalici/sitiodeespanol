import { criteriosFor, pointsFor } from '../../utils/oral';

// What the teacher said about a recording, for the student who made it.
export default function Review({ record }) {
  const { revision, submittedAt } = record;
  if (!revision) return null;
  const points = criteriosFor(record.foto).map((c) => ({ ...c, got: pointsFor(c, revision.niveles) })).filter((c) => c.got !== null);
  return (
    <section aria-labelledby="comentario" className="rounded-xl bg-[#fff6d6] p-5 text-stone-900 ring-1 ring-[#dcc36a]">
      <h2 id="comentario" className="text-xl! font-black! text-stone-900! m-0!">{revision.fecha >= submittedAt ? 'Comentario de tu profe' : 'Comentario sobre tu grabación anterior'}</h2>
      {revision.comentario && <p className="mt-2! mb-0! max-w-prose text-lg whitespace-pre-wrap">{revision.comentario}</p>}
      {points.length > 0 && (
        <dl className="mt-3! mb-0! grid gap-x-8 gap-y-1 sm:grid-cols-2">
          {points.map((c) => (
            <div key={c.id} className="flex justify-between gap-4 border-b border-[#dcc36a] py-1">
              <dt>{c.nombre}</dt>
              <dd className="m-0 font-black tabular-nums">{c.got} de {c.max}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
