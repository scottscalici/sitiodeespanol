import { Component } from 'react';
import { reloadForMissingFile, saveSiteError } from '../utils/siteErrors';

// Without this, one bad value anywhere makes React throw the whole page away
// and leave it blank. `resetKey` (the address) clears the error when the person
// moves to another page. Links are plain <a> tags on purpose: they load the
// page fresh, and they work even when the router itself is what broke.
export default class ErrorBoundary extends Component {
  state = { error: null, reloading: false };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (reloadForMissingFile(error)) {
      this.setState({ reloading: true });
      return;
    }
    saveSiteError(error);
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && !this.state.reloading && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    const { error, reloading } = this.state;
    if (!error) return this.props.children;
    if (reloading) return null;
    const link = 'rounded-xl border-2 border-white/20 hover:border-white/50 px-4 py-2 text-sm font-bold text-white';
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6 text-center">
        <div className="max-w-md" role="alert">
          <p className="text-5xl mb-4">🛠️</p>
          <p className="text-2xl font-black mb-2">Algo salió mal en esta página</p>
          <p className="text-slate-300 mb-6">
            Lo que ya guardaste está a salvo. Intenta cargarla otra vez. Si sigue pasando, avísale a tu profesor.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full bg-amber-400 hover:bg-amber-300 text-slate-900 font-black uppercase tracking-widest py-3 rounded-xl mb-4"
          >
            🔄 Cargar otra vez
          </button>
          <div className="flex flex-wrap justify-center gap-2 mb-6">
            <a href="/" className={link}>Inicio</a>
            <a href="/student-learning-path" className={link}>Ruta de Aprendizaje</a>
            <a href="/practice-hub" className={link}>Práctica</a>
          </div>
          <details className="text-left text-xs text-slate-400">
            <summary className="cursor-pointer">Detalles para tu profesor</summary>
            <p className="mt-2 font-mono break-words select-all">
              {window.location.pathname}: {String(error?.message || error)}
            </p>
          </details>
        </div>
      </div>
    );
  }
}
