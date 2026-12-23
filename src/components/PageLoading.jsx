// Shown for the moment a page takes to download.
export default function PageLoading() {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center" role="status">
      <p className="text-slate-300 font-bold uppercase tracking-widest animate-pulse">Cargando...</p>
    </div>
  );
}
