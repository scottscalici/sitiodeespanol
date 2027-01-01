import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { getCachedCollection, invalidateCollectionCache, invalidateDocCache } from '../../utils/firestoreCache';
import RoomChrome from '../../components/RoomChrome';
import { ROOM_PODS, ROOM_GRID_STYLE, chartIdFor, draftChartIdFor, emptyAssignments, podById, seatStudents } from '../../utils/seatingLayout';
import { getDisplayName as displayName } from '../../utils/studentDisplay';

export default function SeatingChartManager() {
  const [allUsers, setAllUsers] = useState([]);
  const [notesById, setNotesById] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedPairOverride, setSelectedPairOverride] = useState(null); // { course, section } once the user picks one
  const [assignments, setAssignments] = useState(emptyAssignments());
  const [status, setStatus] = useState('');
  const [editingNoteFor, setEditingNoteFor] = useState(null);
  const [addingToPod, setAddingToPod] = useState(null);
  const [editingNameFor, setEditingNameFor] = useState(null);
  // 'live' = the chart as it exists in the room today. 'draft' = a second,
  // independent doc for whatever Scott is building next (e.g. next month's
  // chart) — kept entirely separate so a seat-pick grant never collides with
  // however full the live chart already is. See seatingLayout.js's
  // draftChartIdFor for why this needed its own doc rather than a field on
  // the same one.
  const [mode, setMode] = useState('live');
  const [chartDocExists, setChartDocExists] = useState(false);
  const [publishing, setPublishing] = useState(false);
  // Who the last "Llenar lugares vacíos" seated ({ chartId, ids }), so it can be undone.
  const [lastFill, setLastFill] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [users, notes] = await Promise.all([
          getCachedCollection('users', { force: true }),
          getCachedCollection('seating_notes'),
        ]);
        setAllUsers(users);
        setNotesById(Object.fromEntries(notes.map((n) => [n.id, n])));
      } catch (err) {
        console.error('Error loading roster for seating chart:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const students = useMemo(() => allUsers.filter((u) => u.role === 'student' && !u.independent), [allUsers]);

  const coursePairs = useMemo(() => {
    const set = new Set(students.filter((s) => s.course && s.section).map((s) => `${s.course}|${s.section}`));
    return [...set].sort().map((key) => {
      const [course, section] = key.split('|');
      return { course, section };
    });
  }, [students]);

  // Defaults to the first course/section once the roster loads, without a
  // setState-in-effect sync — the user's own pick (once made) always wins.
  const selectedPair = selectedPairOverride || coursePairs[0] || null;

  const liveChartId = selectedPair ? chartIdFor(selectedPair.course, selectedPair.section) : null;
  const draftChartId = selectedPair ? draftChartIdFor(selectedPair.course, selectedPair.section) : null;
  const chartId = mode === 'draft' ? draftChartId : liveChartId;

  // A live listener (not a one-time cached fetch) — so when a student
  // submits their own seat pick (SeatPickPrompt.jsx), this view updates on
  // its own instead of showing stale assignments until the page is reloaded.
  // Also tracks whether the doc exists at all (distinct from "empty"),
  // since switching to Draft mode before Scott has ever built one shows an
  // empty room with nothing persisted yet.
  useEffect(() => {
    if (!chartId) return;
    const unsub = onSnapshot(
      doc(db, 'seating_charts', chartId),
      (snap) => {
        setChartDocExists(snap.exists());
        setAssignments(snap.exists() ? snap.data().assignments || emptyAssignments() : emptyAssignments());
      },
      (err) => console.error('Error watching seating chart:', err)
    );
    return unsub;
  }, [chartId]);

  const roster = useMemo(
    () => (selectedPair ? students.filter((s) => s.course === selectedPair.course && s.section === selectedPair.section) : []),
    [students, selectedPair]
  );

  const studentsById = useMemo(() => Object.fromEntries(roster.map((s) => [s.id, s])), [roster]);

  const assignedIdSet = useMemo(() => new Set(Object.values(assignments).flat()), [assignments]);
  const unassigned = useMemo(
    () => roster.filter((s) => !assignedIdSet.has(s.id)).sort((a, b) => displayName(a).localeCompare(displayName(b))),
    [roster, assignedIdSet]
  );

  const persist = async (next) => {
    setAssignments(next);
    try {
      await setDoc(doc(db, 'seating_charts', chartId), {
        course: selectedPair.course,
        section: selectedPair.section,
        assignments: next,
        updatedAt: new Date().toISOString(),
      });
      invalidateDocCache('seating_charts', chartId);
      return true;
    } catch (err) {
      console.error('Error saving seating chart:', err);
      setStatus('❌ Error al guardar.');
      return false;
    }
  };

  // Adds a student to a table — if they're already seated somewhere else,
  // this moves them (pulls them out of their old table first) so switching
  // two students' tables is a single pick per student instead of a
  // remove-then-re-add round trip.
  const moveToPod = async (podId, studentId) => {
    const pod = podById(podId);
    const withoutStudent = Object.fromEntries(
      Object.entries(assignments).map(([id, occupants]) => [id, occupants.filter((o) => o !== studentId)])
    );
    if ((withoutStudent[podId] || []).length >= pod.capacity) {
      setStatus(`❌ ${pod.label} ya está lleno.`);
      return;
    }
    await persist({ ...withoutStudent, [podId]: [...(withoutStudent[podId] || []), studentId] });
    setAddingToPod(null);
  };

  const removeFromPod = async (podId, studentId) => {
    await persist({ ...assignments, [podId]: (assignments[podId] || []).filter((id) => id !== studentId) });
  };

  const resultText = (ok, { conflicts, sinMesa }) =>
    sinMesa.length > 0
      ? `⚠️ ${ok} — no hay lugar para todos: ${sinMesa.length} sin mesa.`
      : conflicts > 0
      ? `${ok} — algunas restricciones de "evitar" no se pudieron respetar del todo.`
      : `${ok}.`;

  const randomize = async () => {
    const seated = roster.length - unassigned.length;
    if (
      !window.confirm(
        seated > 0
          ? `¿Volver a mezclar TODAS las mesas? También mueve a los ${seated} que ya tienen mesa, incluso a los que la eligieron. Para dejarlos donde están, usa "Llenar lugares vacíos".`
          : '¿Mezclar todas las mesas?'
      )
    )
      return;
    const result = seatStudents({ start: {}, ids: roster.map((s) => s.id), notesById });
    if (!(await persist(result.assignments))) return;
    setLastFill(null);
    setStatus(resultText('🎲 Mezclado', result));
  };

  // Seats only the students without a table; nobody who already has one moves.
  // Reads the chart again first, in case a student picked a table just now.
  const fillEmptySeats = async () => {
    const waiting = mode === 'draft' ? roster.filter((s) => s.seatPickGrant?.chartId === chartId) : [];
    if (
      waiting.length > 0 &&
      !window.confirm(
        `${waiting.map(displayName).join(', ')} todavía no ha elegido mesa. Si llenas los lugares ahora, casi no le quedará dónde elegir. ¿Continuar?`
      )
    )
      return;
    try {
      const snap = await getDoc(doc(db, 'seating_charts', chartId));
      const start = snap.exists() ? snap.data().assignments || {} : {};
      const seated = new Set(Object.values(start).flat());
      const ids = roster.map((s) => s.id).filter((id) => !seated.has(id));
      const result = seatStudents({ start, ids, notesById });
      if (!(await persist(result.assignments))) return;
      const placed = ids.filter((id) => !result.sinMesa.includes(id));
      setLastFill({ chartId, ids: placed });
      setStatus(resultText(`🧩 ${placed.length} con mesa nueva; los demás siguen donde estaban`, result));
    } catch (err) {
      console.error('Error filling empty seats:', err);
      setStatus('❌ Error al llenar los lugares.');
    }
  };

  const undoFill = async () => {
    const ids = new Set(lastFill.ids);
    const next = Object.fromEntries(Object.entries(assignments).map(([podId, list]) => [podId, list.filter((id) => !ids.has(id))]));
    if (!(await persist(next))) return;
    setLastFill(null);
    setStatus('↩ Deshecho. Puedes llenarlos otra vez para otra mezcla.');
  };

  const savePreferredName = async (studentId, preferredName) => {
    try {
      await updateDoc(doc(db, 'users', studentId), { preferredName: preferredName.trim() });
      invalidateCollectionCache('users');
      setAllUsers((prev) => prev.map((u) => (u.id === studentId ? { ...u, preferredName: preferredName.trim() } : u)));
      setEditingNameFor(null);
    } catch (err) {
      console.error('Error saving preferred name:', err);
      setStatus('❌ Error al guardar el nombre preferido.');
    }
  };

  const saveNote = async (studentId, data) => {
    try {
      await setDoc(doc(db, 'seating_notes', studentId), data);
      invalidateCollectionCache('seating_notes');
      setNotesById((prev) => ({ ...prev, [studentId]: { id: studentId, ...data } }));
      setEditingNoteFor(null);
    } catch (err) {
      console.error('Error saving seating note:', err);
      setStatus('❌ Error al guardar la nota.');
    }
  };

  const topEarners = useMemo(
    () => [...roster].sort((a, b) => (b.monthly_points || 0) - (a.monthly_points || 0)).slice(0, 3),
    [roster]
  );

  // Creates the draft doc (empty) if it doesn't exist yet — a no-op if one's
  // already there, so this is safe to call before every grant without ever
  // clobbering seats other students already picked into an in-progress draft.
  const ensureDraftExists = async () => {
    if (!draftChartId) return;
    const snap = await getDoc(doc(db, 'seating_charts', draftChartId));
    if (snap.exists()) return;
    await setDoc(doc(db, 'seating_charts', draftChartId), {
      course: selectedPair.course,
      section: selectedPair.section,
      assignments: emptyAssignments(),
      updatedAt: new Date().toISOString(),
    });
    invalidateDocCache('seating_charts', draftChartId);
  };

  const createDraft = async () => {
    await ensureDraftExists();
    setMode('draft');
  };

  // Copies the draft's assignments onto the live chart, then deletes the
  // draft so the next build starts empty again — matches how a "Mezclar" on
  // the live chart already replaces it in place, just staged through a
  // draft first instead of editing the live room directly.
  const publishDraft = async () => {
    if (!selectedPair || !draftChartId || !liveChartId) return;
    const pendingGrants = roster.filter((s) => s.seatPickGrant?.chartId === draftChartId);
    const confirmMsg =
      pendingGrants.length > 0
        ? `${pendingGrants.length} estudiante(s) todavía no han elegido su mesa en este borrador — publicar cancelará esas invitaciones. ¿Continuar?`
        : '¿Publicar este borrador como la mesa actual? Esto reemplaza la mesa actual.';
    if (!window.confirm(confirmMsg)) return;
    setPublishing(true);
    try {
      const draftSnap = await getDoc(doc(db, 'seating_charts', draftChartId));
      const draftAssignments = draftSnap.exists() ? draftSnap.data().assignments || emptyAssignments() : emptyAssignments();
      await setDoc(doc(db, 'seating_charts', liveChartId), {
        course: selectedPair.course,
        section: selectedPair.section,
        assignments: draftAssignments,
        updatedAt: new Date().toISOString(),
      });
      invalidateDocCache('seating_charts', liveChartId);
      await deleteDoc(doc(db, 'seating_charts', draftChartId));
      invalidateDocCache('seating_charts', draftChartId);
      if (pendingGrants.length > 0) {
        await Promise.all(pendingGrants.map((s) => updateDoc(doc(db, 'users', s.id), { seatPickGrant: deleteField() })));
        invalidateCollectionCache('users');
        setAllUsers((prev) =>
          prev.map((u) => (pendingGrants.some((p) => p.id === u.id) ? { ...u, seatPickGrant: undefined } : u))
        );
      }
      setMode('live');
      setStatus('✅ Borrador publicado como la mesa actual.');
    } catch (err) {
      console.error('Error publishing draft:', err);
      setStatus('❌ Error al publicar.');
    } finally {
      setPublishing(false);
    }
  };

  // Always targets the DRAFT chart, regardless of which tab (live/draft) is
  // currently being viewed — picking a seat is always about reserving a
  // spot in whatever comes next, never about moving within the room as it
  // exists today (that was the original bug: a grant against the live chart
  // meant a fully-built room had zero open seats anywhere, so the student
  // could never actually submit a pick).
  const grantSeatPick = async (studentId) => {
    const student = studentsById[studentId];
    if (!window.confirm(`¿Darle a ${displayName(student)} la oportunidad de elegir su mesa en la próxima mesa (y traer hasta 2 amigos)?`))
      return;
    try {
      await ensureDraftExists();
      const grant = { chartId: draftChartId, allowedFriends: 2, grantedAt: new Date().toISOString() };
      await updateDoc(doc(db, 'users', studentId), { seatPickGrant: grant });
      invalidateCollectionCache('users');
      setAllUsers((prev) => prev.map((u) => (u.id === studentId ? { ...u, seatPickGrant: grant } : u)));
      setStatus(`✅ ${displayName(student)} verá la invitación la próxima vez que entre (para la próxima mesa).`);
    } catch (err) {
      console.error('Error granting seat pick:', err);
      setStatus('❌ Error al enviar la invitación.');
    }
  };

  const revokeSeatPick = async (studentId) => {
    const student = studentsById[studentId];
    if (!window.confirm(`¿Quitarle a ${displayName(student)} la invitación para elegir mesa?`)) return;
    try {
      await updateDoc(doc(db, 'users', studentId), { seatPickGrant: deleteField() });
      invalidateCollectionCache('users');
      setAllUsers((prev) => prev.map((u) => (u.id === studentId ? { ...u, seatPickGrant: undefined } : u)));
      setStatus(`✅ Invitación de ${displayName(student)} cancelada.`);
    } catch (err) {
      console.error('Error revoking seat pick:', err);
      setStatus('❌ Error al cancelar.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 font-bold uppercase tracking-widest">
        Cargando...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans p-4 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <h2 className="text-2xl font-black uppercase tracking-widest text-amber-400 flex items-center gap-2">
            <span>🪑</span> Mapa de Asientos
          </h2>
          <Link to="/admin-daily-plan-hub" className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-700">
            ← Hub
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedPair ? `${selectedPair.course}|${selectedPair.section}` : ''}
            onChange={(e) => {
              const [course, section] = e.target.value.split('|');
              setSelectedPairOverride({ course, section });
              setMode('live');
            }}
            className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm font-bold"
          >
            {coursePairs.map((p) => (
              <option key={`${p.course}|${p.section}`} value={`${p.course}|${p.section}`}>
                {p.course} · {p.section}
              </option>
            ))}
          </select>

          <div className="flex bg-slate-800 border border-slate-700 rounded-xl p-1 gap-1">
            <button
              onClick={() => setMode('live')}
              className={`text-xs font-black uppercase tracking-widest px-3 py-2 rounded-lg transition-colors ${
                mode === 'live' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Mesa Actual
            </button>
            <button
              onClick={() => setMode('draft')}
              className={`text-xs font-black uppercase tracking-widest px-3 py-2 rounded-lg transition-colors ${
                mode === 'draft' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              🚧 Próxima Mesa
            </button>
          </div>

          {mode === 'draft' && !chartDocExists && (
            <button
              onClick={createDraft}
              className="bg-amber-600 hover:bg-amber-500 text-white font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl"
            >
              + Crear Borrador
            </button>
          )}

          {mode === 'draft' && chartDocExists && (
            <button
              onClick={publishDraft}
              disabled={publishing}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl"
            >
              {publishing ? 'Publicando...' : '🚀 Publicar como Mesa Actual'}
            </button>
          )}

          <button
            onClick={randomize}
            disabled={!chartId || (mode === 'draft' && !chartDocExists)}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl"
          >
            🎲 Mezclar todo
          </button>

          <button
            onClick={fillEmptySeats}
            disabled={!chartId || unassigned.length === 0 || (mode === 'draft' && !chartDocExists)}
            title="Solo pone a los que no tienen mesa. Nadie más se mueve."
            className="bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl"
          >
            🧩 Llenar lugares vacíos{unassigned.length > 0 ? ` (${unassigned.length})` : ''}
          </button>

          {lastFill && lastFill.chartId === chartId && (
            <button
              onClick={undoFill}
              className="bg-slate-700 hover:bg-slate-600 text-white font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl"
            >
              ↩ Deshacer
            </button>
          )}

          {chartId && chartDocExists && (
            <Link
              to={`/print-seating-chart/${chartId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-sky-600 hover:bg-sky-500 text-white font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl"
            >
              🖨️ Imprimir
            </Link>
          )}

          {selectedPair && (
            <Link
              to={`/admin-asistencia?clase=${selectedPair.section}`}
              className="bg-slate-700 hover:bg-slate-600 text-white font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl"
            >
              ✋ Asistencia
            </Link>
          )}

          {status && <p className="text-xs font-bold text-amber-300">{status}</p>}
        </div>

        {topEarners.length > 0 && (
          <div className="bg-slate-900 border border-amber-700/40 rounded-xl p-4 flex flex-wrap items-center gap-4">
            <p className="text-xs font-black text-amber-400 uppercase tracking-widest">🌟 Más puntos este mes</p>
            {topEarners.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2 bg-slate-800 rounded-lg px-3 py-1.5">
                <span className="text-xs font-bold text-white">
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'} {displayName(s)} — {s.monthly_points || 0} pts
                </span>
                {i === 0 &&
                  (s.seatPickGrant ? (
                    <span className="flex items-center gap-1">
                      <span className="text-[10px] font-black uppercase text-amber-300">🪑 Invitación pendiente</span>
                      <button
                        onClick={() => revokeSeatPick(s.id)}
                        className="text-[10px] font-black uppercase bg-rose-700 hover:bg-rose-600 text-white px-2 py-1 rounded"
                      >
                        Quitar
                      </button>
                    </span>
                  ) : (
                    <button
                      onClick={() => grantSeatPick(s.id)}
                      className="text-[10px] font-black uppercase bg-amber-600 hover:bg-amber-500 text-white px-2 py-1 rounded"
                    >
                      Dejar elegir mesa
                    </button>
                  ))}
              </div>
            ))}
            <p className="text-[10px] text-slate-500 italic">
              (calculado en vivo con los puntos del mes actuales — no es un registro oficial; la invitación siempre es
              para la próxima mesa, no la actual)
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr,280px] gap-5">
          <div
            className="grid gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4"
            style={{ ...ROOM_GRID_STYLE, minHeight: 520 }}
          >
            <RoomChrome idLabel={selectedPair?.section} bannerText="" />
            {ROOM_PODS.map((pod) => {
              const occupantIds = assignments[pod.id] || [];
              return (
                <div
                  key={pod.id}
                  style={{ gridArea: pod.area }}
                  className="bg-slate-800 border-2 border-slate-700 rounded-xl p-2 flex flex-col"
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400">{pod.label}</span>
                    <span className="text-[9px] text-slate-500 font-bold">
                      {occupantIds.length}/{pod.capacity}
                    </span>
                  </div>
                  <div className="flex-1 space-y-1 overflow-y-auto">
                    {occupantIds.map((id) =>
                      editingNameFor === id ? (
                        <input
                          key={id}
                          autoFocus
                          type="text"
                          defaultValue={displayName(studentsById[id])}
                          placeholder="Nombre preferido"
                          onBlur={(e) => savePreferredName(id, e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
                          className="w-full bg-slate-700 text-white text-[11px] rounded px-1.5 py-0.5"
                        />
                      ) : (
                        <div key={id} className="flex justify-between items-center bg-slate-900/70 rounded px-1.5 py-0.5">
                          <span className="text-[11px] text-white truncate">
                            {displayName(studentsById[id])}
                            {notesById[id] && <span title={notesById[id].note || ''}> 📝</span>}
                          </span>
                          <span className="shrink-0 flex items-center gap-1">
                            <button
                              onClick={() => setEditingNameFor(id)}
                              title="Editar nombre preferido"
                              className="text-slate-400 hover:text-cyan-300 text-[10px] px-1"
                            >
                              ✏️
                            </button>
                            <button onClick={() => removeFromPod(pod.id, id)} className="text-rose-400 hover:text-rose-300 text-[10px] px-1">
                              ✕
                            </button>
                          </span>
                        </div>
                      )
                    )}
                  </div>
                  {occupantIds.length < pod.capacity &&
                    (addingToPod === pod.id ? (
                      <select
                        autoFocus
                        defaultValue=""
                        onChange={(e) => e.target.value && moveToPod(pod.id, e.target.value)}
                        onBlur={() => setAddingToPod(null)}
                        className="mt-1 bg-slate-700 text-white text-[10px] rounded px-1 py-1"
                      >
                        <option value="" disabled>
                          + agregar / mover...
                        </option>
                        {roster
                          .filter((s) => !occupantIds.includes(s.id))
                          .sort((a, b) => displayName(a).localeCompare(displayName(b)))
                          .map((s) => {
                            const currentPodId = ROOM_PODS.find((p) => (assignments[p.id] || []).includes(s.id))?.id;
                            return (
                              <option key={s.id} value={s.id}>
                                {displayName(s)}
                                {currentPodId ? ` (en ${podById(currentPodId).label})` : ''}
                              </option>
                            );
                          })}
                      </select>
                    ) : (
                      <button
                        onClick={() => setAddingToPod(pod.id)}
                        className="mt-1 text-[10px] text-slate-500 hover:text-cyan-400 text-left"
                      >
                        + agregar
                      </button>
                    ))}
                </div>
              );
            })}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 max-h-[600px] overflow-y-auto">
            <p className="text-xs font-black text-slate-400 uppercase tracking-widest">
              Sin mesa ({unassigned.length})
            </p>
            {unassigned.map((s) => (
              <div key={s.id} className="text-xs text-slate-300 bg-slate-800 rounded px-2 py-1">
                {displayName(s)}
              </div>
            ))}

            <div className="border-t border-slate-800 pt-3">
              <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Notas / Preferencias</p>
              {roster
                .slice()
                .sort((a, b) => displayName(a).localeCompare(displayName(b)))
                .map((s) => (
                  <div key={s.id} className="mb-2">
                    <button
                      onClick={() => setEditingNoteFor(editingNoteFor === s.id ? null : s.id)}
                      className="text-[11px] text-left w-full text-slate-300 hover:text-white flex justify-between"
                    >
                      <span>{displayName(s)}</span>
                      {notesById[s.id] && <span>📝</span>}
                    </button>
                    {editingNoteFor === s.id && (
                      <NoteEditor
                        student={s}
                        note={notesById[s.id]}
                        roster={roster}
                        onSave={(data) => saveNote(s.id, data)}
                        onCancel={() => setEditingNoteFor(null)}
                      />
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function NoteEditor({ student, note, roster, onSave, onCancel }) {
  const [text, setText] = useState(note?.note || '');
  const [preferFront, setPreferFront] = useState(!!note?.preferFront);
  const [avoidIds, setAvoidIds] = useState(note?.avoidIds || []);

  const toggleAvoid = (id) => {
    setAvoidIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-2 mt-1 space-y-2">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Nota (ej. pidió el frente de la clase)"
        rows={2}
        className="w-full bg-slate-900 border border-slate-700 text-white rounded px-2 py-1 text-[11px]"
      />
      <label className="flex items-center gap-1.5 text-[10px] text-slate-300">
        <input type="checkbox" checked={preferFront} onChange={(e) => setPreferFront(e.target.checked)} />
        Prefiere el frente de la clase
      </label>
      <div>
        <p className="text-[10px] text-slate-500 mb-1">Evitar sentarse con:</p>
        <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
          {roster
            .filter((r) => r.id !== student.id)
            .map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => toggleAvoid(r.id)}
                className={`text-[9px] px-1.5 py-0.5 rounded ${
                  avoidIds.includes(r.id) ? 'bg-rose-700 text-white' : 'bg-slate-900 text-slate-400'
                }`}
              >
                {displayName(r)}
              </button>
            ))}
        </div>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onSave({ note: text.trim(), preferFront, avoidIds })}
          className="text-[10px] font-black uppercase bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded"
        >
          Guardar
        </button>
        <button onClick={onCancel} className="text-[10px] text-slate-500 hover:text-white px-2 py-1">
          Cancelar
        </button>
      </div>
    </div>
  );
}
