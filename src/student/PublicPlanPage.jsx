import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { fetchPublicPlanRaw, computePublicPlanDay, resolvePublicTodayDia } from '../utils/publicPlanData';

// The public, no-login "what we did in class" page — embedded once per
// Schoology course (see docs/schoology-parent-page.md). Reached at
// /plan-publico/:course with NO auth check anywhere in this component or
// its data source (publicPlanData.js) — App.jsx routes this one path
// outside the site's normal login gate entirely. Only the collections
// explicitly confirmed with Scott are readable without login (see
// firestore.rules), and publicPlanData.js only ever fetches those —
// deliberately plain styling, no theme system, per "plain and simple
// outline, not fancy."
const DAYS_PER_PAGE = 5;

const SECTION_LABELS_EN = {
  evaluacion: 'Assessment',
  calentamiento: 'Warm-up',
  curiosidad: 'Fun Fact',
  gramatica: 'Grammar / Structures',
  actividades: 'Activities',
  destacado: "Today's Highlight",
  anuncios: 'Announcements',
  tarea: 'Homework',
};

const COURSE_TITLES = { s2: 'Spanish 2', s4: 'Spanish 4 (IB)' };

const SectionBlock = ({ labelKey, children }) =>
  children ? (
    <div className="border-t border-slate-200 pt-3 mt-3 first:border-t-0 first:pt-0 first:mt-0">
      <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-1">
        {SECTION_LABELS_EN[labelKey] || labelKey}
      </h4>
      <div className="text-sm text-slate-800 leading-relaxed">{children}</div>
    </div>
  ) : null;

const DayCard = ({ day }) => {
  const {
    dia, activeDatesDisplay, calentamiento, curiosidad, gramatica,
    evaluacion, tarea, anuncios, destacado, actividades,
  } = day;

  const actividadLines = [
    ...actividades.videos.map((t) => `🎬 ${t}`),
    ...actividades.conversaciones.map((t) => `🗣️ ${t}`),
    ...actividades.musica.map((t) => `🎵 ${t}`),
    ...actividades.cultura.map((t) => `🌎 ${t}`),
    ...actividades.lecturas.map((t) => `📖 ${t}`),
  ];

  const tareaLines = [
    ...tarea.dueToday.map((t) => `Due today: ${t.titulo} (${t.tipo})`),
    ...tarea.assignedTodayDueLater.map((t) => `Assigned today, due Día ${t.day_due}: ${t.titulo} (${t.tipo})`),
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 mb-4">
      <div className="flex items-baseline justify-between mb-2">
        <h3 className="text-lg font-bold text-slate-900">Día {dia}</h3>
        <span className="text-xs text-slate-400">{activeDatesDisplay}</span>
      </div>

      {!day.hasAnyContent ? (
        <p className="text-sm text-slate-400 italic">No class content recorded for this day.</p>
      ) : (
        <>
          <SectionBlock labelKey="evaluacion">
            {evaluacion.length > 0 && <p className="font-bold">{evaluacion.join(', ')}</p>}
          </SectionBlock>
          <SectionBlock labelKey="calentamiento">
            {calentamiento > 0 && <p>Verb/vocabulary practice</p>}
          </SectionBlock>
          <SectionBlock labelKey="curiosidad">
            {curiosidad.length > 0 && (
              <ul className="list-disc pl-5 space-y-1">
                {curiosidad.map((c) => (
                  <li key={c.id}>
                    {c.title}
                    {c.student_note && <span className="text-slate-600"> — {c.student_note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </SectionBlock>
          <SectionBlock labelKey="gramatica">
            {gramatica.length > 0 && (
              <div className="space-y-1">
                {gramatica.map((g, idx) => (
                  <div key={idx}>
                    {g.introText && <p>Introduced: {g.introText}</p>}
                    {g.repasoText && <p>Reviewed: {g.repasoText}</p>}
                  </div>
                ))}
              </div>
            )}
          </SectionBlock>
          <SectionBlock labelKey="destacado">
            {destacado.length > 0 && (
              <div className="space-y-2">
                {destacado.map((d, idx) => (
                  <div key={idx}>
                    <p className="font-bold">{d.header}{d.location ? ` — ${d.location}` : ''}</p>
                    {d.word_of_the_day?.word && (
                      <p className="text-slate-600">Word of the day: {d.word_of_the_day.word}{d.word_of_the_day.translation ? ` (${d.word_of_the_day.translation})` : ''}</p>
                    )}
                    {d.content && <p>{d.content}</p>}
                  </div>
                ))}
              </div>
            )}
          </SectionBlock>
          <SectionBlock labelKey="actividades">
            {actividadLines.length > 0 && (
              <ul className="list-disc pl-5 space-y-1">
                {actividadLines.map((line, idx) => <li key={idx}>{line}</li>)}
              </ul>
            )}
          </SectionBlock>
          <SectionBlock labelKey="anuncios">
            {anuncios.length > 0 && (
              <ul className="list-disc pl-5 space-y-1">
                {anuncios.map((a, idx) => <li key={idx}>{a}</li>)}
              </ul>
            )}
          </SectionBlock>
          <SectionBlock labelKey="tarea">
            {tareaLines.length > 0 && (
              <ul className="list-disc pl-5 space-y-1">
                {tareaLines.map((line, idx) => <li key={idx}>{line}</li>)}
              </ul>
            )}
          </SectionBlock>
        </>
      )}
    </div>
  );
};

const PublicPlanPage = () => {
  const { course: rawCourse } = useParams();
  const course = rawCourse === 's4' ? 's4' : 's2';

  const [loading, setLoading] = useState(true);
  const [raw, setRaw] = useState(null);
  const [error, setError] = useState(false);
  const [visibleCount, setVisibleCount] = useState(DAYS_PER_PAGE);

  useEffect(() => {
    let cancelled = false;
    fetchPublicPlanRaw()
      .then((data) => {
        if (!cancelled) setRaw(data);
      })
      .catch((err) => {
        console.error('Error loading public plan data:', err);
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const todayDia = useMemo(() => (raw ? resolvePublicTodayDia(raw.rawDatesMap) : null), [raw]);

  const days = useMemo(() => {
    if (!raw || !todayDia) return [];
    const list = [];
    for (let i = 0; i < visibleCount && todayDia - i >= 1; i++) {
      list.push(computePublicPlanDay(raw, course, todayDia - i));
    }
    return list;
  }, [raw, todayDia, course, visibleCount]);

  const canLoadMore = todayDia != null && todayDia - visibleCount >= 1;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-1">{COURSE_TITLES[course]} — Class Updates</h1>
        <p className="text-sm text-slate-500 mb-6">
          A simple summary of what we covered in class, most recent first.
        </p>

        {loading && <p className="text-slate-400 italic">Loading...</p>}
        {error && <p className="text-rose-600">Something went wrong loading this page. Please try again later.</p>}
        {!loading && !error && todayDia == null && (
          <p className="text-slate-400 italic">No school calendar is set up yet.</p>
        )}

        {!loading && !error && days.map((day) => <DayCard key={day.dia} day={day} />)}

        {!loading && !error && canLoadMore && (
          <button
            type="button"
            onClick={() => setVisibleCount((v) => v + DAYS_PER_PAGE)}
            className="w-full mt-2 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-sm font-bold text-slate-600"
          >
            See more
          </button>
        )}
      </div>
    </div>
  );
};

export default PublicPlanPage;
