// How much of a note is set: one slot for each of its practices, filled with metal
// once it is done.
export default function Tray({ total, count, className = '' }) {
  return (
    <span role="img" aria-label={`${count} de ${total} líneas listas`} className={`inline-flex flex-wrap gap-1 rounded-sm border-2 border-[#8a5a34] bg-[#6b452a] p-1 ${className}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-4 w-3 rounded-[1px] ${i < count ? 'bg-gradient-to-b from-[#f4f6f7] via-[#c3cacf] to-[#8f989f]' : 'bg-[#3d2716] shadow-inner'}`} />
      ))}
    </span>
  );
}
