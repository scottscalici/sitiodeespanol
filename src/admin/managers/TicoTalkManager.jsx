import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import VideoPicture from '../../components/video/VideoPicture';
import { plain } from '../../utils/lecturas';
import { fetchClips, fetchSheet, joinClips, saveClips } from '../../utils/ticotalk';
import { videoPictures, videoSource } from '../../utils/videos';

const FIELD = 'min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900';
const CINE = [['', 'No'], ['s2', 'Español 2'], ['s4', 'Español 4'], ['ambos', 'Los dos cursos']];

// Where each Drive clip shows: TicoTalk, the theater, both or neither.
export default function TicoTalkManager() {
  const [clips, setClips] = useState(null);
  const [fresh, setFresh] = useState(() => new Set()); // in the Sheet, not saved here yet
  const [sheetDown, setSheetDown] = useState(false);
  const [link, setLink] = useState('');
  const [wrong, setWrong] = useState('');
  const [search, setSearch] = useState('');
  const [show, setShow] = useState('');
  const [changed, setChanged] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    let gone = false;
    (async () => {
      const saved = await fetchClips();
      const sheet = await fetchSheet().catch((err) => {
        console.error('Error loading the Sheet:', err);
        if (!gone) setSheetDown(true);
        return [];
      });
      if (gone) return;
      const all = joinClips(saved, sheet);
      const added = all.slice(saved.length);
      setClips([...added, ...saved]);
      setFresh(new Set(added.map((c) => c.id)));
      setChanged(added.length > 0);
    })().catch((err) => {
      console.error('Error loading the clips:', err);
      if (!gone) setClips(null);
      setStatus('No se pudo abrir la lista. Vuelve a cargar la página.');
    });
    return () => {
      gone = true;
    };
  }, []);

  const edit = (id, next) => {
    setClips((all) => all.map((c) => (c.id === id ? { ...c, ...next } : c)));
    setChanged(true);
    setStatus('');
  };
  const add = (e) => {
    e.preventDefault();
    const source = videoSource(link);
    if (!source || source.kind === 'page') return setWrong('Ese enlace no es de un video. En Drive: Compartir, Copiar enlace.');
    const id = `${source.kind}:${source.id}`;
    if (clips.some((c) => c.id === id)) return setWrong('Ese video ya está en la lista.');
    setClips([{ id, url: source.url, title: '', cat: '', tico: false, cine: 'ambos', desde: new Date().toLocaleDateString('en-CA') }, ...clips]);
    setChanged(true);
    setLink('');
    setWrong('');
    setSearch('');
    setShow('');
  };
  const save = async () => {
    setStatus('Guardando…');
    try {
      await saveClips(clips);
      setFresh(new Set());
      setChanged(false);
      setStatus('Guardado.');
    } catch (err) {
      console.error('Error saving the clips:', err);
      setStatus('No se pudo guardar. Inténtalo otra vez.');
    }
  };

  const words = plain(search);
  const list = (clips || []).filter((c) => plain(`${c.title} ${c.cat}`).includes(words) && (!show || (show === 'tico' ? c.tico : show === 'cine' ? c.cine : !c.tico && !c.cine)));

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 text-left text-slate-900">
      <div className="mx-auto max-w-4xl">
        <Link to="/admin-secret-portal" className="font-bold text-sky-800 underline underline-offset-4">← Volver al panel</Link>
        <h1 className="mt-3! mb-1! text-3xl! font-black! tracking-tight! text-slate-900!">TicoTalk y Cine</h1>
        <p className="text-lg">Elige dónde sale cada video. Los de tu hoja de Google llegan solos y empiezan en TicoTalk. Si en la hoja les pones la categoría <strong>cine</strong> o <strong>largo</strong>, no salen en TicoTalk.</p>
        {sheetDown && <p role="alert" className="mt-3 rounded-lg bg-amber-200 p-3 font-bold">No se pudo leer la hoja de Google. Aquí están solo los que ya guardaste.</p>}

        <form onSubmit={add} className="mt-5 flex flex-wrap items-end gap-3 rounded-xl bg-white p-4 shadow-sm">
          <label className="min-w-0 flex-1 basis-72 font-bold">Agregar un video de Drive
            <input value={link} onChange={(e) => { setLink(e.target.value); setWrong(''); }} placeholder="Pega el enlace de Compartir" className={`${FIELD} mt-1 font-normal`} />
          </label>
          <button type="submit" disabled={!link.trim() || !clips} className="min-h-10 cursor-pointer rounded-lg bg-slate-900 px-5 font-bold text-white disabled:opacity-40">Agregar</button>
          <p className="m-0! w-full text-slate-700">{wrong ? <strong className="text-red-700">{wrong}</strong> : 'En Drive debe decir "Cualquier persona con el enlace".'}</p>
        </form>

        <div className="sticky top-0 z-10 mt-4 flex flex-wrap items-center gap-3 bg-slate-100 py-3">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar" aria-label="Buscar un video" className={`${FIELD} max-w-60`} />
          <select value={show} onChange={(e) => setShow(e.target.value)} aria-label="Cuáles ver" className={`${FIELD} max-w-52`}>
            <option value="">Todos ({clips?.length || 0})</option><option value="tico">En TicoTalk</option><option value="cine">En el Cine</option><option value="nada">En ninguno</option>
          </select>
          <button type="button" onClick={save} disabled={!changed || !clips} className="ml-auto min-h-11 cursor-pointer rounded-lg bg-emerald-700 px-6 font-bold text-white disabled:opacity-40">Guardar</button>
          <span role="status" className="font-bold">{status}</span>
        </div>

        {!clips ? (
          !status && <p className="py-10 text-xl font-bold">Buscando los videos…</p>
        ) : (
          <ul className="m-0! list-none space-y-3 p-0!">
            {list.map((clip) => {
              const source = videoSource(clip.url);
              return (
                <li key={clip.id} className="flex flex-wrap items-center gap-4 rounded-xl bg-white p-3 shadow-sm">
                  <a href={source?.url} target="_blank" rel="noopener noreferrer" aria-label={`Ver ${clip.title || 'el video'}`} className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-800 text-center text-sm font-bold text-white">
                    <VideoPicture pictures={videoPictures(source)} className="h-full w-full object-cover">Ver video</VideoPicture>
                  </a>
                  <div className="grid min-w-0 flex-1 basis-60 gap-2">
                    <input value={clip.title} onChange={(e) => edit(clip.id, { title: e.target.value })} placeholder="Título" aria-label="Título" className={`${FIELD} font-bold`} />
                    <input value={clip.cat} onChange={(e) => edit(clip.id, { cat: e.target.value })} placeholder="Categoría" aria-label="Categoría" className={FIELD} />
                  </div>
                  <div className="grid gap-2">
                    <label className="flex min-h-10 cursor-pointer items-center gap-2 font-bold"><input type="checkbox" className="h-5 w-5" checked={!!clip.tico} onChange={(e) => edit(clip.id, { tico: e.target.checked })} />TicoTalk</label>
                    <label className="flex items-center gap-2 font-bold">Cine
                      <select value={clip.cine || ''} onChange={(e) => edit(clip.id, { cine: e.target.value, desde: clip.desde || new Date().toLocaleDateString('en-CA') })} className={`${FIELD} w-auto font-normal`}>
                        {CINE.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                      </select>
                    </label>
                  </div>
                  {(fresh.has(clip.id) || source?.kind === 'youtube') && (
                    <p className="m-0! w-full text-slate-700">{[fresh.has(clip.id) && 'Nuevo en la hoja.', source?.kind === 'youtube' && 'Es de YouTube: en la escuela los estudiantes no lo pueden ver.'].filter(Boolean).join(' ')}</p>
                  )}
                </li>
              );
            })}
            {!list.length && <li className="py-8 text-lg font-bold">No hay ningún video así.</li>}
          </ul>
        )}
      </div>
    </div>
  );
}
