import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, updateDoc, arrayRemove, addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useActiveTheme } from '../context/ThemeContext';
import { parseHeaderGradientStyle } from '../utils/parseHeaderGradient';
import { redeemNearMissPass, listEligibleNearMissCircles, describeGateReduction } from '../utils/perkRedemption';
import { buildMultiplierGrant } from '../utils/perkMultiplier';
import { PERK_KINDS } from '../utils/perkKinds';
import HomeworkExtensionPicker from '../components/HomeworkExtensionPicker';

export default function MisRecompensasPage() {
  const { currentUser, userData } = useAuth();
  const { theme } = useActiveTheme() || {};
  const pageBgClass = theme?.styles?.pageBackground || 'bg-slate-900';
  const pageBgStyle = parseHeaderGradientStyle(pageBgClass);

  const tokens = userData?.perkTokens || [];
  const [eligibleByToken, setEligibleByToken] = useState({}); // tokenId -> circles[]
  const [status, setStatus] = useState({}); // tokenId -> '✅ Listo' | '❌ error text'
  const [songForm, setSongForm] = useState({ title: '', artist: '', link: '' });

  const nearMissTokens = tokens.filter((t) => t.kind === 'near_miss_pass');

  useEffect(() => {
    if (!currentUser?.uid || nearMissTokens.length === 0) return;
    nearMissTokens.forEach((token) => {
      listEligibleNearMissCircles(currentUser.uid, token.params?.tolerancePercent ?? 10)
        .then((circles) => setEligibleByToken((prev) => ({ ...prev, [token.id]: circles })))
        .catch((err) => console.error('Error loading near-miss-eligible circles:', err));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.uid, tokens.length]);

  const handleNearMiss = async (token, circleId) => {
    const result = await redeemNearMissPass(currentUser.uid, token, circleId);
    setStatus((prev) => ({
      ...prev,
      [token.id]: result.ok ? '✅ ¡Aprobado!' : '❌ Ya no califica — inténtalo de nuevo',
    }));
  };

  const handleActivateMultiplier = async (token) => {
    const grant = buildMultiplierGrant(token.params?.multiplier ?? 2, token.params?.durationMinutes ?? 15);
    await updateDoc(doc(db, 'users', currentUser.uid), {
      activeMultiplier: grant,
      perkTokens: arrayRemove(token),
    });
    setStatus((prev) => ({ ...prev, [token.id]: '✅ ¡Activado!' }));
  };

  const handleSubmitSong = async (token) => {
    if (!songForm.title.trim()) return;
    await addDoc(collection(db, 'song_submissions'), {
      uid: currentUser.uid,
      studentName: userData?.firstName ? `${userData.firstName} ${userData.lastName}` : 'Estudiante',
      title: songForm.title.trim(),
      artist: songForm.artist.trim(),
      link: songForm.link.trim(),
      status: 'pending',
      submittedAt: new Date().toISOString(),
    });
    await updateDoc(doc(db, 'users', currentUser.uid), { perkTokens: arrayRemove(token) });
    setSongForm({ title: '', artist: '', link: '' });
    setStatus((prev) => ({ ...prev, [token.id]: '✅ Enviado — en espera de aprobación' }));
  };

  const grouped = tokens.reduce((acc, t) => {
    (acc[t.kind] = acc[t.kind] || []).push(t);
    return acc;
  }, {});

  return (
    <div
      className={`min-h-screen text-white font-sans relative ${pageBgStyle ? '' : pageBgClass}`}
      style={pageBgStyle || undefined}
    >
      <div className="w-full max-w-2xl mx-auto px-4 py-8 relative z-10">
        <Link
          to="/"
          className="text-indigo-400 font-bold mb-8 inline-flex items-center gap-2 hover:text-indigo-300 transition-colors group"
        >
          <span className="text-xl leading-none group-hover:-translate-x-1 transition-transform">←</span>
          Volver al Dashboard
        </Link>

        <h1 className="text-white! text-3xl sm:text-4xl font-black uppercase tracking-tighter mt-6 mb-2">Mis Recompensas</h1>
        <p className="text-sm text-slate-400 mb-8">Tus poderes ganados en cofres — úsalos cuando quieras.</p>

        {tokens.length === 0 && (userData?.passCards || 0) === 0 && (userData?.timeBoosts || 0) === 0 && (
          <p className="text-slate-500 italic">Todavía no tienes ningún poder — ¡abre un cofre para conseguir uno!</p>
        )}

        {/* Pass Cards are a flat counter (users.passCards), not a perkTokens
            entry — earned by completing a collection (see Mi Pasaporte), and
            spent from the "Usar Pase" button inside a Learning Path segment
            or a Recuperación's gate practice, never shown or used here. */}
        {(userData?.passCards || 0) > 0 && (
          <div className="bg-slate-800/60 border border-white/10 rounded-2xl p-5 mb-6">
            <h2 className="text-white! text-lg font-black uppercase tracking-tight mb-2 flex items-center gap-2">
              <span>🎫</span> Pases <span className="text-xs text-slate-500 font-bold">×{userData.passCards}</span>
            </h2>
            <p className="text-sm text-slate-400">
              Úsalos con el botón "Usar Pase" en una Ruta de Aprendizaje o en la práctica de una Recuperación —
              revela la respuesta correcta y cuenta como acertada.
            </p>
          </div>
        )}

        {/* Same flat-counter shape as Pass Cards above (users.timeBoosts),
            also never shown/used from this page — spent from the button
            next to the countdown clock during a speed round. */}
        {(userData?.timeBoosts || 0) > 0 && (
          <div className="bg-slate-800/60 border border-white/10 rounded-2xl p-5 mb-6">
            <h2 className="text-white! text-lg font-black uppercase tracking-tight mb-2 flex items-center gap-2">
              <span>⏱️</span> Boosts de Tiempo <span className="text-xs text-slate-500 font-bold">×{userData.timeBoosts}</span>
            </h2>
            <p className="text-sm text-slate-400">
              Úsalos con el botón junto al cronómetro durante un reto de velocidad en una Ruta de Aprendizaje o en
              la práctica de una Recuperación — cada uno añade 30 segundos al reloj.
            </p>
          </div>
        )}

        <div className="space-y-6">
          {Object.entries(grouped).map(([kind, kindTokens]) => (
            <div key={kind} className="bg-slate-800/60 border border-white/10 rounded-2xl p-5">
              <h2 className="text-white! text-lg font-black uppercase tracking-tight mb-3 flex items-center gap-2">
                <span>{PERK_KINDS[kind]?.emoji}</span> {PERK_KINDS[kind]?.label || kind}
                <span className="text-xs text-slate-500 font-bold">×{kindTokens.length}</span>
              </h2>

              {kind === 'streak_freeze' && (
                <p className="text-sm text-slate-400">
                  Armado — protegerá tu racha automáticamente si faltas un día. No necesitas hacer nada.
                </p>
              )}

              {/* One at a time: each use needs its own homework. */}
              {kind === 'homework_extension' && <HomeworkExtensionPicker token={kindTokens[0]} />}

              {kind === 'chancla' && (
                <p className="text-sm text-slate-300">
                  Derriba a todos los monstruos que hay en el jardín. Se usa durante una batalla de{' '}
                  <Link to="/recreo/comida-cultura" className="underline text-sky-300">Comida con Cultura</Link>.
                </p>
              )}

              {kind === 'skip_segment' && (
                <p className="text-sm text-slate-400">
                  Ve a tu Ruta de Aprendizaje y busca el botón para saltar tu segmento actual.
                </p>
              )}

              {kind === 'gate_reduction' && kindTokens.map((token) => (
                <p key={token.id} className="text-sm text-slate-400">
                  {describeGateReduction(token.params)} — ve a Recuperación, abre la evaluación que quieres, y
                  aplícalo antes de empezar tu intento de práctica.
                </p>
              ))}

              {kind === 'grade_bump' && kindTokens.map((token) => (
                <p key={token.id} className="text-sm text-slate-400">
                  +{token.params?.boostPercent ?? 10}% — si no apruebas un segmento en tu Ruta de
                  Aprendizaje por poco, el botón "Usar Bono de Nota" aparecerá ahí para aplicarlo.
                </p>
              ))}

              {kind === 'double_points' && kindTokens.map((token) => (
                <div key={token.id} className="flex items-center justify-between gap-3 py-1">
                  <p className="text-sm text-slate-300">
                    x{token.params?.multiplier ?? 2} puntos por {token.params?.durationMinutes ?? 15} minutos
                  </p>
                  <button
                    type="button"
                    onClick={() => handleActivateMultiplier(token)}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-900 font-black uppercase text-xs tracking-widest px-4 py-2 rounded-xl transition-colors shrink-0"
                  >
                    Activar
                  </button>
                  {status[token.id] && <span className="text-xs text-slate-400">{status[token.id]}</span>}
                </div>
              ))}

              {kind === 'near_miss_pass' && nearMissTokens.map((token) => {
                const circles = eligibleByToken[token.id] || [];
                return (
                  <div key={token.id} className="py-1">
                    <p className="text-xs text-slate-500 mb-2">
                      Tolerancia: {token.params?.tolerancePercent ?? 10} puntos bajo el umbral
                    </p>
                    {circles.length === 0 ? (
                      <p className="text-sm text-slate-500 italic">
                        No tienes ningún intento lo suficientemente cerca todavía.
                      </p>
                    ) : (
                      circles.map((c) => (
                        <div key={c.circleId} className="flex items-center justify-between gap-3 py-1">
                          <p className="text-sm text-slate-300">
                            {c.evalLabel} — {c.bestScore}% (necesitas {c.passThreshold}%)
                          </p>
                          <button
                            type="button"
                            onClick={() => handleNearMiss(token, c.circleId)}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase text-xs tracking-widest px-4 py-2 rounded-xl transition-colors shrink-0"
                          >
                            Usar pase
                          </button>
                        </div>
                      ))
                    )}
                    {status[token.id] && <span className="text-xs text-slate-400">{status[token.id]}</span>}
                  </div>
                );
              })}

              {kind === 'song_ticket' && kindTokens.map((token) => (
                <div key={token.id} className="space-y-2 py-1">
                  <input
                    type="text"
                    placeholder="Título de la canción"
                    value={songForm.title}
                    onChange={(e) => setSongForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Artista"
                    value={songForm.artist}
                    onChange={(e) => setSongForm((p) => ({ ...p, artist: e.target.value }))}
                    className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Enlace (YouTube, Spotify, etc.)"
                    value={songForm.link}
                    onChange={(e) => setSongForm((p) => ({ ...p, link: e.target.value }))}
                    className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => handleSubmitSong(token)}
                    className="bg-rose-600 hover:bg-rose-500 text-white font-black uppercase text-xs tracking-widest px-4 py-2 rounded-xl transition-colors"
                  >
                    Enviar
                  </button>
                  {status[token.id] && <span className="text-xs text-slate-400 block">{status[token.id]}</span>}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
