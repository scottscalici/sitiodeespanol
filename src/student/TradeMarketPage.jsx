import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection } from '../utils/firestoreCache';
import { getChestConfig, DEFAULT_CHEST_CONFIG } from '../utils/chests';
import {
  getSpareBreakdown,
  nextTierUp,
  nextTierDown,
  convertQtyFor,
  listingQtyFor,
  convertSparesToChest,
  listItemForTrade,
  cancelListing,
  buyListing,
  fetchMySales,
  fetchOpenListings,
  traderName,
  SAME_TIER_SWAP_QTY,
} from '../utils/tradeMarket';
import { lastSeen, saveSeen } from '../utils/lastSeen';
import Awning from '../components/mercado/Awning';
import SparePicker from '../components/mercado/SparePicker';
import Stall from '../components/mercado/Stall';
import MarketHall from '../components/scenes/MarketHall';

const TIER_COLORS = ['#b3261e', '#d97706', '#7c3aed', '#2563a8', '#3f7d4e']; // rarest first
const BUY = 'rounded-lg px-4 py-3 font-black disabled:cursor-not-allowed disabled:opacity-40';

// What the student has more than one of, by rarity. Accessories and pets are two
// separate lists because they never trade for each other.
function Duplicates({ kind, title, breakdown, tiers, tierLabel, openPanel, setOpenPanel, busy, onConvert, onList }) {
  const rows = tiers.filter((t) => breakdown[t.id]?.length);
  if (!rows.length) return null;
  return (
    <div className="rounded-xl bg-[#fffaf0] p-5 shadow-md ring-1 ring-[#d9c7a3]">
      <h3 className="text-xl! font-black! text-stone-900! m-0!">{title}</h3>
      {rows.map((t) => {
        const items = breakdown[t.id];
        const total = items.reduce((s, it) => s + it.spareCount, 0);
        const need = convertQtyFor(tiers, t.id);
        const chest = tierLabel(nextTierUp(tiers, t.id));
        const price = `${listingQtyFor(tiers, t.id)} de nivel ${tierLabel(nextTierDown(tiers, t.id))}`;
        const panelKey = `convert:${kind}:${t.id}`;
        return (
          <div key={t.id} className="mt-4 border-t-2 border-dashed border-[#d9c7a3] pt-4">
            <p className="font-bold">Nivel {tierLabel(t.id)}: {total} {total === 1 ? 'duplicado' : 'duplicados'}</p>
            <ul className="m-0 mt-2 list-none space-y-2 p-0">
              {items.map((it) => (
                <li key={it.itemId} className="flex flex-wrap items-center gap-3">
                  {it.imageUrl && <img src={it.imageUrl} alt="" className="h-11 w-11 shrink-0 object-contain" />}
                  <span className="min-w-[6rem] flex-1 leading-tight">
                    <strong className="block">{it.label}{it.spareCount > 1 && ` (${it.spareCount})`}</strong>
                    <span className="text-sm text-stone-600">Se vende por {price}</span>
                  </span>
                  <button type="button" disabled={busy} onClick={() => onList(it.itemId)} aria-label={`Vender ${it.label}`} className={`${BUY} bg-[#1f6f5c] text-white hover:bg-[#185a4b]`}>Vender</button>
                </li>
              ))}
            </ul>
            <button type="button" disabled={total < need} onClick={() => setOpenPanel(openPanel === panelKey ? null : panelKey)} aria-expanded={openPanel === panelKey} className={`${BUY} mt-3 bg-[#f2c14e] text-stone-950 hover:bg-[#e9b339]`}>
              Cambiar {need} por un cofre {chest}
            </button>
            {openPanel === panelKey && (
              <div className="mt-3">
                <SparePicker items={items} target={need} busy={busy} confirmLabel={`Cambiar por un cofre ${chest}`} onConfirm={(chosen) => onConvert(t.id, chosen)} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function TradeMarketPage() {
  const { currentUser, userData, refreshUserData } = useAuth();
  const [catalogItems, setCatalogItems] = useState([]);
  const [chestConfig, setChestConfig] = useState(DEFAULT_CHEST_CONFIG);
  const [listings, setListings] = useState([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [openPanel, setOpenPanel] = useState(null); // 'convert:<tier>' | 'buy:<listingId>' | null
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // { ok, text }
  const [sales, setSales] = useState([]); // own offers that sold since the last visit
  const [bought, setBought] = useState([]); // offers taken just now, still on show with their stamp
  const [known] = useState(() => lastSeen('puestos')); // stalls this browser has seen open
  const duplicates = useRef(null);

  // Only the first load shows "Cargando"; after an action the list just changes.
  const reloadListings = () =>
    fetchOpenListings({ force: true })
      .then((open) => {
        setListings(open);
        saveSeen('puestos', open.map((l) => l.id));
      })
      .catch((err) => console.error('Error loading trade listings:', err))
      .finally(() => setLoadingListings(false));

  useEffect(() => {
    getCachedCollection('unlockables')
      .then((items) => setCatalogItems(items.filter((u) => u.type === 'avatar_accessory' || u.type === 'pet')))
      .catch((err) => console.error('Error loading catalog:', err));
    getChestConfig()
      .then(setChestConfig)
      .catch((err) => console.error('Error loading chest config:', err));
    reloadListings();
  }, []);

  const uid = currentUser?.uid;
  useEffect(() => {
    if (!uid) return;
    fetchMySales(uid, { force: true })
      .then((all) => {
        const seen = lastSeen('ventas') || [];
        setSales(all.filter((l) => !seen.includes(l.id)));
        saveSeen('ventas', all.map((l) => l.id));
      })
      .catch((err) => console.error('Error loading own sales:', err));
  }, [uid]);

  const tiers = chestConfig.tiers;
  const tierLabel = (id) => tiers.find((t) => t.id === id)?.label || id;

  // Two separate, non-mixing breakdowns — pets and accessories never trade
  // for each other (see tradeMarket.js's header comment). getSpareBreakdown
  // only ever looks up ids that are actual keys in whichever counts object
  // is passed in, so handing it the same merged catalogItems for both calls
  // is safe — a pet id simply never appears as a key in accessoryCounts.
  const spareBreakdown = useMemo(
    () => getSpareBreakdown(userData?.accessoryCounts || {}, catalogItems),
    [userData?.accessoryCounts, catalogItems]
  );
  const petSpareBreakdown = useMemo(
    () => getSpareBreakdown(userData?.petCounts || {}, catalogItems),
    [userData?.petCounts, catalogItems]
  );
  const breakdownForKind = (kind) => (kind === 'pet' ? petSpareBreakdown : spareBreakdown);

  const myListings = listings.filter((l) => l.sellerUid === uid);
  const marketListings = listings.filter((l) => l.sellerUid !== uid);

  const withBusy = async (fn) => {
    setBusy(true);
    setStatus(null);
    try {
      await fn();
      await refreshUserData();
      reloadListings();
      setOpenPanel(null);
    } catch (err) {
      setStatus({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleConvert = (tier, chosen) =>
    withBusy(async () => {
      const newTier = await convertSparesToChest(currentUser.uid, tier, chosen, tiers, catalogItems);
      setStatus({ ok: true, text: `¡Nuevo cofre ${tierLabel(newTier)}! Ábrelo en Mis Cofres.` });
    });

  const handleList = (itemId) =>
    withBusy(async () => {
      const studentName = userData?.firstName ? `${userData.firstName} ${userData.lastName || ''}`.trim() : 'Estudiante';
      await listItemForTrade(currentUser.uid, studentName, itemId, tiers, catalogItems);
      setStatus({ ok: true, text: 'Tu puesto está abierto.' });
    });

  const handleCancel = (listingId) =>
    withBusy(async () => {
      await cancelListing(currentUser.uid, listingId);
      setStatus({ ok: true, text: 'Puesto cerrado. Tu artículo volvió contigo.' });
    });

  const handleBuy = (listing, offered) =>
    withBusy(async () => {
      const buyerName = userData?.firstName ? `${userData.firstName} ${userData.lastName || ''}`.trim() : 'Estudiante';
      await buyListing(currentUser.uid, buyerName, listing.id, offered, catalogItems);
      setBought((all) => [listing, ...all]);
      setStatus({ ok: true, text: `¡Trato hecho! ${listing.itemLabel} es tuyo.` });
    });

  const colorOf = (tier) => TIER_COLORS[Math.max(0, tiers.findIndex((t) => t.id === tier)) % TIER_COLORS.length];
  const hasDuplicates = Object.keys(spareBreakdown).length + Object.keys(petSpareBreakdown).length > 0;
  const stallOf = (l) => ({
    item: l.itemLabel,
    image: l.itemImageUrl,
    tier: `${l.kind === 'pet' ? 'Mascota' : 'Accesorio'}, nivel ${tierLabel(l.tier)}`,
    color: colorOf(l.tier),
  });
  const wants = (l) => (
    <p>
      Pide <strong>{l.priceQty} de nivel {tierLabel(l.priceTier)}</strong>
      {l.tier !== l.priceTier && <>, o <strong>{SAME_TIER_SWAP_QTY} de nivel {tierLabel(l.tier)}</strong></>}
    </p>
  );
  const isNew = (l) => Boolean(known) && !known.includes(l.id);
  const shared = { tiers, tierLabel, openPanel, setOpenPanel, busy, onConvert: handleConvert, onList: handleList };

  return (
    <div className="relative min-h-screen font-sans text-stone-900">
      <MarketHall />
      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-36 pb-16 text-left">
        <Link to="/" className="font-bold text-[#1f5b52] hover:underline">← Volver al Dashboard</Link>
        <h1 className="mt-4! text-3xl! sm:text-4xl! font-black! tracking-tight! text-stone-900! mb-1!">El mercado</h1>
        <p className="text-lg">Aquí se cambian los duplicados que salen en los cofres.</p>
        <details className="mt-2 max-w-2xl">
          <summary className="cursor-pointer py-1 font-bold text-[#1f5b52]">Cómo funciona</summary>
          <ul className="mt-2 list-disc space-y-1.5 pl-6">
            <li>Un duplicado es cada copia de más. Tu primera copia siempre se queda contigo.</li>
            <li>Un artículo cuesta 5 duplicados del nivel de abajo, o 1 duplicado de su mismo nivel.</li>
            <li>También puedes cambiar 5 duplicados de un nivel por un cofre del nivel de arriba.</li>
            <li>Las mascotas se cambian por mascotas, y los accesorios por accesorios.</li>
          </ul>
        </details>
        <p role="status" className={status ? `mt-4! rounded-lg px-4 py-3 font-bold text-white ${status.ok ? 'bg-[#15803d]' : 'bg-[#b3261e]'}` : ''}>{status?.text}</p>

        <section aria-label="Puestos" className="mt-8">
          {loadingListings ? (
            <p className="text-lg">Abriendo el mercado…</p>
          ) : !listings.length && !bought.length && !sales.length ? (
            <div className="mx-auto max-w-md text-center">
              <Awning color="#a8a29e" className="h-12 opacity-80" />
              <div className="mx-3 -mt-2 rounded-b-lg bg-[#fffaf0]/80 px-5 pt-8 pb-6 ring-1 ring-[#d9c7a3]">
                <p className="text-xl font-black">El mercado está tranquilo</p>
                {hasDuplicates ? (
                  <button type="button" onClick={() => duplicates.current?.scrollIntoView({ block: 'start' })} className={`${BUY} mt-4 bg-[#1f6f5c] text-white hover:bg-[#185a4b]`}>
                    Pon la primera oferta
                  </button>
                ) : (
                  <p className="mt-2!">Cuando te salga un duplicado en un cofre, podrás poner la primera oferta.</p>
                )}
              </div>
            </div>
          ) : (
            <ul className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-9 p-0 min-[480px]:grid-cols-2 lg:grid-cols-3">
              {sales.map((l) => (
                <Stall key={l.id} {...stallOf(l)} mine done justDone>
                  <p className="font-bold">¡Tu artículo se vendió! Lo tiene {traderName(l.buyerName)}, y sus duplicados ya son tuyos.</p>
                </Stall>
              ))}
              {bought.map((l) => (
                <Stall key={l.id} {...stallOf(l)} done justDone>
                  <Link to="/mi-avatar" className="font-bold text-[#1f5b52] underline underline-offset-4">Ponérmelo en Mi Avatar</Link>
                </Stall>
              ))}
              {myListings.map((l) => (
                <Stall key={l.id} {...stallOf(l)} mine opening={isNew(l)}>
                  <p className="font-bold text-[#8a5a00]">Tu puesto</p>
                  {wants(l)}
                  <button type="button" disabled={busy} onClick={() => handleCancel(l.id)} className={`${BUY} bg-stone-200 text-stone-900 hover:bg-stone-300`}>Cerrar mi puesto</button>
                </Stall>
              ))}
              {marketListings.map((l) => {
                // A pet is only paid for with pets (an offer without `kind` is an
                // older one, always an accessory).
                const mine = breakdownForKind(l.kind);
                const pay = [{ key: `buy:${l.id}`, tier: l.priceTier, qty: l.priceQty, verb: 'Comprar' }];
                // At the lowest level both ways to pay are the same one.
                if (l.tier !== l.priceTier) pay.push({ key: `swap:${l.id}`, tier: l.tier, qty: SAME_TIER_SWAP_QTY, verb: 'Cambiar' });
                const can = (p) => (mine[p.tier] || []).reduce((s, it) => s + it.spareCount, 0) >= p.qty;
                const chosen = pay.find((p) => p.key === openPanel);
                return (
                  <Stall key={l.id} {...stallOf(l)} seller={traderName(l.sellerName)} opening={isNew(l)}>
                    {wants(l)}
                    {pay.some(can) ? (
                      <div className="flex flex-wrap gap-2">
                        {pay.filter(can).map((p) => (
                          <button key={p.key} type="button" onClick={() => setOpenPanel(openPanel === p.key ? null : p.key)} aria-expanded={openPanel === p.key} className={`${BUY} flex-1 bg-[#1f6f5c] text-white hover:bg-[#185a4b]`}>
                            {p.verb}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-stone-600">Todavía no tienes los duplicados que pide.</p>
                    )}
                    {chosen && <SparePicker key={chosen.key} items={mine[chosen.tier]} target={chosen.qty} busy={busy} confirmLabel="Cerrar el trato" onConfirm={(offered) => handleBuy(l, offered)} />}
                  </Stall>
                );
              })}
            </ul>
          )}
        </section>

        <section ref={duplicates} aria-label="Tus duplicados" className="mt-14 scroll-mt-4">
          <h2 className="mb-4! text-2xl! font-black! text-stone-900!">Tus duplicados</h2>
          {hasDuplicates ? (
            <div className="grid items-start gap-6 md:grid-cols-2">
              <Duplicates kind="accessory" title="Accesorios" breakdown={spareBreakdown} {...shared} />
              <Duplicates kind="pet" title="Mascotas" breakdown={petSpareBreakdown} {...shared} />
            </div>
          ) : (
            <p className="text-lg">
              No tienes ninguno todavía. Salen al abrir <Link to="/mis-cofres" className="font-bold text-[#1f5b52] underline underline-offset-4">tus cofres</Link>.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
