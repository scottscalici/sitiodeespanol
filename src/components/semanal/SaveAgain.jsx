export default function SaveAgain({ onClick }) {
  return (
    <div role="alert" className="sticky bottom-0 z-20 bg-rose-700 text-white px-4 py-3 flex flex-wrap items-center justify-center gap-3 font-bold text-sm">
      No se guardó tu última respuesta. Revisa tu conexión.
      <button onClick={onClick} className="min-h-11 px-4 rounded-lg bg-white text-rose-800 font-black">Guardar otra vez</button>
    </div>
  );
}
