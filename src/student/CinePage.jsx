import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Auditorium from '../components/cine/Auditorium';
import Hallway from '../components/cine/Hallway';
import useClassDays from '../hooks/useClassDays';
import useDone from '../hooks/useDone';
import { longDate } from '../utils/examFlights';
import { getCachedCollection } from '../utils/firestoreCache';
import { fetchClips } from '../utils/ticotalk';
import { videoPictures, videoSource } from '../utils/videos';

// The theater: every video this student's class has had, newest first, plus the
// Drive ones the teacher sent straight here. Going in to watch leaves a "Vista"
// ticket on the poster; there are no points and no grade.
export default function CinePage() {
  const { id } = useParams();
  const { course, days, today, ready } = useClassDays();
  const { done, mark } = useDone('cine');
  const [videos, setVideos] = useState(null);
  const [clips, setClips] = useState(null);

  useEffect(() => {
    getCachedCollection('videos').then(setVideos).catch((err) => {
      console.error('Error loading the videos:', err);
      setVideos([]);
    });
    fetchClips().then(setClips).catch((err) => {
      console.error('Error loading the clips:', err);
      setClips([]);
    });
  }, []);

  const { films, all } = useMemo(() => {
    const own = (videos || [])
      .filter((v) => (v.tags || []).includes(course) || v.id === id)
      .map((v) => ({ id: v.id, title: v.title || v.titulo || 'Video', text: v.description, page: v.page_url, picture: v.thumbnail_url, fecha: Number(v.dia) > 0 && days.get(Number(v.dia)), source: videoSource(v.video_url) }));
    const sent = (clips || [])
      .filter((c) => c.cine === course || c.cine === 'ambos')
      .map((c) => ({ id: c.id.replace(':', '-'), title: c.title || 'Video', fecha: c.desde, source: videoSource(c.url) }));
    const seen = new Set();
    const all = [...own, ...sent].filter((f) => f.source).map((f) => ({ ...f, when: f.fecha ? longDate(f.fecha) : '', pictures: videoPictures(f.source, f.picture) }));
    const films = all
      .filter((f) => f.fecha && f.fecha <= today)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .filter((f) => !seen.has(f.source.id) && seen.add(f.source.id));
    return { films, all };
  }, [videos, clips, course, days, today, id]);

  const onSeen = useCallback((film) => !done[film] && mark(film, new Date().toISOString()), [done, mark]);

  if (videos === null || clips === null || !ready) {
    return <div className="flex min-h-dvh items-center justify-center bg-[#2a0b10] text-xl font-bold text-[#ffeec2]">Abriendo el cine…</div>;
  }
  if (!id) return <Hallway films={films} today={today} seen={done} />;

  // A link from the Dashboard always opens, also while the teacher looks at a día to come.
  const film = all.find((f) => f.id === id);
  if (!film) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#2a0b10] p-6 text-center text-[#ffeec2]">
        <p className="text-xl font-bold">Esta sala está cerrada.</p>
        <Link to="/cine" className="inline-flex min-h-11 items-center rounded-lg bg-[#ffd766] px-4 font-bold text-[#2a0b10]">Ir al pasillo</Link>
      </div>
    );
  }
  return <Auditorium key={id} film={film} next={films.filter((f) => f.source.id !== film.source.id)[Math.max(0, films.indexOf(film)) % Math.max(1, films.length - 1)]} onSeen={onSeen} />;
}
