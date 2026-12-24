export default function TopTen({ title, rows, uid }) {
  if (!rows.length) return null;
  return (
    <section className="mt-4">
      <h3 className="mb-1! mt-0! text-base! font-black! text-[#2b1608]!">{title}</h3>
      <ol className="m-0 list-none space-y-0.5 p-0 text-sm">
        {rows.map((s, i) => (
          <li key={s.uid} className={`flex justify-between rounded px-2 py-0.5 ${s.uid === uid ? 'bg-amber-300 font-black' : ''}`}><span>{i + 1}. {s.name}</span><b>{s.personalBest}</b></li>
        ))}
      </ol>
    </section>
  );
}
