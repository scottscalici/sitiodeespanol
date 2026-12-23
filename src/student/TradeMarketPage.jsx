import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useActiveTheme } from '../context/ThemeContext';
import { parseHeaderGradientStyle } from '../utils/parseHeaderGradient';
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
  fetchOpenListings,
  SAME_TIER_SWAP_QTY,
} from '../utils/tradeMarket';

// Small "pick a combination of spares that sums to exactly N" control,
// reused for both the self-serve trade-up and the buy-a-listing offer. Each
// row is a stepper capped at that item's own spareCount; a disabled confirm
// button until the running total matches `target` exactly.
function SpareQtyPicker({ items, target, onConfirm, confirmLabel, busy }) {
  const [qtys, setQtys] = useState({});
  const total = Object.values(qtys).reduce((s, n) => s + n, 0);

  const setQty = (itemId, qty, max) => {
    setQtys((prev) => ({ ...prev, [itemId]: Math.max(0, Math.min(max, qty)) }));
  };

  return (
    <div className="space-y-2">
      {items.map((it) => (
        <div key={it.itemId} className="flex items-center gap-3 text-sm">
          {it.imageUrl && <img src={it.imageUrl} alt={it.label} className="w-8 h-8 object-contain shrink-0" />}
          <span className="flex-1 text-slate-300">{it.label}</span>
          <span className="text-xs text-slate-500">tienes {it.spareCount}</span>
          <input
            type="number"
            min={0}
            max={it.spareCount}
            value={qtys[it.itemId] || 0}
            onChange={(e) => setQty(it.itemId, parseInt(e.target.value, 10) || 0, it.spareCount)}
            className="w-16 bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-center"
          />
        </div>
      ))}
      <div className="flex items-center justify-between pt-1">
        <span className={`text-xs font-bold ${total === target ? 'text-emerald-400' : 'text-slate-500'}`}>
          {total} / {target}
        </span>
        <button
          type="button"
          disabled={total !== target || busy}
          onClick={() => onConfirm(Object.entries(qtys).filter(([, q]) => q > 0).map(([itemId, qty]) => ({ itemId, qty })))}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black uppercase text-xs tracking-widest px-4 py-2 rounded-xl transition-colors"
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}

// One "Tus Duplicados" block, reused for both the accessory breakdown and
// the pet breakdown — `sectionKind` namespaces `openPanel` keys (`convert:
// pet:common` vs `convert:accessory:common`) since both sections can have a
// row for the SAME tier id at once, and openPanel is one shared piece of
// page state.
function DuplicatesSection({ sectionKind, title, emptyText, breakdown, tiers, tierLabel, openPanel, setOpenPanel, busy, onConvert, onList }) {
  if (Object.keys(breakdown).length === 0) {
    return (
      <section className="bg-slate-800/60 border border-white/10 rounded-2xl p-5 mb-6">
        <h2 className="text-white! text-lg font-black uppercase tracking-tight mb-3">{title}</h2>
        <p className="text-sm text-slate-500 italic">{emptyText}</p>
      </section>
    );
  }
  return (
    <section className="bg-slate-800/60 border border-white/10 rounded-2xl p-5 mb-6">
      <h2 className="text-white! text-lg font-black uppercase tracking-tight mb-3">{title}</h2>
      <div className="space-y-4">
        {tiers.map((t) => {
          const items = breakdown[t.id];
          if (!items?.length) return null;
          const total = items.reduce((s, it) => s + it.spareCount, 0);
          // Both always return a real tier id now — the top tier's "up"
          // and the bottom tier's "down" are itself (same-tier edge case),
          // each at its own required quantity instead of the standard 5
          // (see convertQtyFor/listingQtyFor).
          const upTier = nextTierUp(tiers, t.id);
          const downTier = nextTierDown(tiers, t.id);
          const convertQty = convertQtyFor(tiers, t.id);
          const listQty = listingQtyFor(tiers, t.id);
          const panelKey = `convert:${sectionKind}:${t.id}`;
          return (
            <div key={t.id} className="border-t border-white/5 pt-3 first:border-0 first:pt-0">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-sm font-bold">
                  {tierLabel(t.id)} <span className="text-slate-500 font-normal">({total} duplicados)</span>
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={total < convertQty}
                    onClick={() => setOpenPanel(openPanel === panelKey ? null : panelKey)}
                    className="bg-amber-500 hover:bg-amber-400 disabled:opacity-30 disabled:cursor-not-allowed text-slate-900 font-black uppercase text-xs tracking-widest px-3 py-2 rounded-xl transition-colors"
                  >
                    Convertir {convertQty} → cofre {tierLabel(upTier)}
                  </button>
                  {items.map((it) => (
                    <button
                      key={it.itemId}
                      type="button"
                      disabled={busy}
                      onClick={() => onList(it.itemId)}
                      title={`Poner "${it.label}" en venta por ${listQty} de ${tierLabel(downTier)}`}
                      className="bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-bold text-xs px-3 py-2 rounded-xl transition-colors"
                    >
                      Vender {it.label}
                    </button>
                  ))}
                </div>
              </div>
              {openPanel === panelKey && (
                <div className="mt-3 bg-slate-900/60 rounded-xl p-3">
                  <SpareQtyPicker
                    items={items}
                    target={convertQty}
                    busy={busy}
                    confirmLabel={`Convertir en cofre ${tierLabel(upTier)}`}
                    onConfirm={(chosen) => onConvert(t.id, chosen)}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function TradeMarketPage() {
  const { currentUser, userData, refreshUserData } = useAuth();
  const { theme } = useActiveTheme() || {};
  const pageBgClass = theme?.styles?.pageBackground || 'bg-slate-900';
  const pageBgStyle = parseHeaderGradientStyle(pageBgClass);

  const [catalogItems, setCatalogItems] = useState([]);
  const [chestConfig, setChestConfig] = useState(DEFAULT_CHEST_CONFIG);
  const [listings, setListings] = useState([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [openPanel, setOpenPanel] = useState(null); // 'convert:<tier>' | 'buy:<listingId>' | null
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  // Doesn't flip loadingListings back to true on a reload after a buy/sell/
  // cancel action — only the initial mount needs the "Cargando..." state;
  // an action-triggered refresh just swaps the list in place.
  const reloadListings = () => {
    fetchOpenListings()
      .then(setListings)
      .catch((err) => console.error('Error loading trade listings:', err))
      .finally(() => setLoadingListings(false));
  };

  useEffect(() => {
    getCachedCollection('unlockables')
      .then((items) => setCatalogItems(items.filter((u) => u.type === 'avatar_accessory' || u.type === 'pet')))
      .catch((err) => console.error('Error loading catalog:', err));
    getChestConfig()
      .then(setChestConfig)
      .catch((err) => console.error('Error loading chest config:', err));
    reloadListings();
  }, []);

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

  const myListings = listings.filter((l) => l.sellerUid === currentUser?.uid);
  const marketListings = listings.filter((l) => l.sellerUid !== currentUser?.uid);

  const withBusy = async (fn) => {
    setBusy(true);
    setStatus('');
    try {
      await fn();
      await refreshUserData();
      reloadListings();
      setOpenPanel(null);
    } catch (err) {
      setStatus(`❌ ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleConvert = (tier, chosen) =>
    withBusy(async () => {
      const newTier = await convertSparesToChest(currentUser.uid, tier, chosen, tiers, catalogItems);
      setStatus(`✅ ¡Nuevo cofre ${tierLabel(newTier)}! Ábrelo en Mis Cofres.`);
    });

  const handleList = (itemId) =>
    withBusy(async () => {
      const studentName = userData?.firstName ? `${userData.firstName} ${userData.lastName || ''}`.trim() : 'Estudiante';
      await listItemForTrade(currentUser.uid, studentName, itemId, tiers, catalogItems);
      setStatus('✅ ¡Puesto en venta!');
    });

  const handleCancel = (listingId) =>
    withBusy(async () => {
      await cancelListing(currentUser.uid, listingId);
      setStatus('✅ Oferta cancelada.');
    });

  const handleBuy = (listing, offered) =>
    withBusy(async () => {
      const buyerName = userData?.firstName ? `${userData.firstName} ${userData.lastName || ''}`.trim() : 'Estudiante';
      await buyListing(currentUser.uid, buyerName, listing.id, offered, catalogItems);
      setStatus(`✅ ¡Conseguiste "${listing.itemLabel}"!`);
    });

  return (
    <div
      className={`min-h-screen text-white font-sans relative ${pageBgStyle ? '' : pageBgClass}`}
      style={pageBgStyle || undefined}
    >
      <div className="w-full max-w-3xl mx-auto px-4 py-8 relative z-10">
        <Link
          to="/"
          className="text-indigo-400 font-bold mb-8 inline-flex items-center gap-2 hover:text-indigo-300 transition-colors group"
        >
          <span className="text-xl leading-none group-hover:-translate-x-1 transition-transform">←</span>
          Volver al Dashboard
        </Link>

        <h1 className="text-white! text-3xl sm:text-4xl font-black uppercase tracking-tighter mt-6 mb-2">Mercado de Intercambios</h1>
        <p className="text-sm text-slate-400 mb-6">
          Cada artículo o mascota repetido que ganas en un cofre es un duplicado — puedes gastar 5 duplicados de un
          nivel para subir de nivel, venderlos por 5 duplicados del nivel inferior, o intercambiar 1 duplicado del
          MISMO nivel directamente por el artículo de un compañero. Las mascotas y los accesorios son duplicados
          separados — no se mezclan entre sí.
        </p>

        {status && <p className="text-sm font-bold mb-4">{status}</p>}

        {/* TUS DUPLICADOS — accesorios y mascotas son dos economías
            separadas que nunca se mezclan (ver el comentario de cabecera de
            tradeMarket.js), así que cada una tiene su propia sección. */}
        <DuplicatesSection
          sectionKind="accessory"
          title="Tus Duplicados — Accesorios"
          emptyText="Todavía no tienes ningún accesorio duplicado."
          breakdown={spareBreakdown}
          tiers={tiers}
          tierLabel={tierLabel}
          openPanel={openPanel}
          setOpenPanel={setOpenPanel}
          busy={busy}
          onConvert={handleConvert}
          onList={handleList}
        />
        <DuplicatesSection
          sectionKind="pet"
          title="Tus Duplicados — Mascotas"
          emptyText="Todavía no tienes ninguna mascota duplicada."
          breakdown={petSpareBreakdown}
          tiers={tiers}
          tierLabel={tierLabel}
          openPanel={openPanel}
          setOpenPanel={setOpenPanel}
          busy={busy}
          onConvert={handleConvert}
          onList={handleList}
        />

        {/* MIS OFERTAS */}
        {myListings.length > 0 && (
          <section className="bg-slate-800/60 border border-white/10 rounded-2xl p-5 mb-6">
            <h2 className="text-white! text-lg font-black uppercase tracking-tight mb-3">Mis Ofertas en Venta</h2>
            <div className="space-y-2">
              {myListings.map((l) => (
                <div key={l.id} className="flex items-center gap-3 text-sm">
                  {l.itemImageUrl && <img src={l.itemImageUrl} alt={l.itemLabel} className="w-10 h-10 object-contain" />}
                  <span className="flex-1">
                    {l.kind === 'pet' && '🐾 '}{l.itemLabel} <span className="text-slate-500">({tierLabel(l.tier)})</span>
                  </span>
                  <span className="text-xs text-slate-500">
                    pide {l.priceQty} de {tierLabel(l.priceTier)}
                    {l.tier !== l.priceTier && ` · o ${SAME_TIER_SWAP_QTY} de ${tierLabel(l.tier)}`}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCancel(l.id)}
                    className="bg-rose-600/80 hover:bg-rose-500 disabled:opacity-40 text-white font-bold text-xs px-3 py-1.5 rounded-lg transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* MERCADO */}
        <section className="bg-slate-800/60 border border-white/10 rounded-2xl p-5">
          <h2 className="text-white! text-lg font-black uppercase tracking-tight mb-3">Mercado</h2>
          {loadingListings ? (
            <p className="text-sm text-slate-500 italic">Cargando...</p>
          ) : marketListings.length === 0 ? (
            <p className="text-sm text-slate-500 italic">Nadie tiene ofertas en venta todavía.</p>
          ) : (
            <div className="space-y-4">
              {marketListings.map((l) => {
                // A listing's own `kind` (absent on one created before this
                // field existed — always 'accessory' then, see
                // tradeMarket.js) decides which of the two breakdowns the
                // buyer pays FROM — a pet listing can only be bought with
                // pet spares, never accessory ones.
                const listingBreakdown = breakdownForKind(l.kind);
                const myOffers = listingBreakdown[l.priceTier] || [];
                const panelKey = `buy:${l.id}`;
                const haveEnough = myOffers.reduce((s, it) => s + it.spareCount, 0) >= l.priceQty;
                // The same-tier swap only shows as a SEPARATE option when
                // it's actually different from the regular price — at the
                // bottom tier the two are already identical (priceTier ===
                // tier there), so a second button would just duplicate the
                // first one.
                const showSwap = l.tier !== l.priceTier;
                const mySwapOffers = listingBreakdown[l.tier] || [];
                const swapPanelKey = `swap:${l.id}`;
                const haveSwapItem = mySwapOffers.reduce((s, it) => s + it.spareCount, 0) >= SAME_TIER_SWAP_QTY;
                return (
                  <div key={l.id} className="border-t border-white/5 pt-3 first:border-0 first:pt-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      {l.itemImageUrl && <img src={l.itemImageUrl} alt={l.itemLabel} className="w-10 h-10 object-contain" />}
                      <div className="flex-1 min-w-[140px]">
                        <p className="text-sm font-bold">
                          {l.kind === 'pet' && '🐾 '}{l.itemLabel} <span className="text-slate-500 font-normal">({tierLabel(l.tier)})</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          de {l.sellerName} — pide {l.priceQty} de {tierLabel(l.priceTier)}
                          {showSwap && ` · o intercambia ${SAME_TIER_SWAP_QTY} de ${tierLabel(l.tier)}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!haveEnough}
                        onClick={() => setOpenPanel(openPanel === panelKey ? null : panelKey)}
                        className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 disabled:cursor-not-allowed text-white font-black uppercase text-xs tracking-widest px-3 py-2 rounded-xl transition-colors"
                      >
                        Comprar
                      </button>
                      {showSwap && (
                        <button
                          type="button"
                          disabled={!haveSwapItem}
                          onClick={() => setOpenPanel(openPanel === swapPanelKey ? null : swapPanelKey)}
                          title={`Intercambiar un duplicado de nivel ${tierLabel(l.tier)} por "${l.itemLabel}"`}
                          className="bg-violet-600 hover:bg-violet-500 disabled:opacity-30 disabled:cursor-not-allowed text-white font-black uppercase text-xs tracking-widest px-3 py-2 rounded-xl transition-colors"
                        >
                          Intercambiar
                        </button>
                      )}
                    </div>
                    {openPanel === panelKey && (
                      <div className="mt-3 bg-slate-900/60 rounded-xl p-3">
                        <SpareQtyPicker
                          items={myOffers}
                          target={l.priceQty}
                          busy={busy}
                          confirmLabel="Confirmar compra"
                          onConfirm={(chosen) => handleBuy(l, chosen)}
                        />
                      </div>
                    )}
                    {openPanel === swapPanelKey && (
                      <div className="mt-3 bg-slate-900/60 rounded-xl p-3">
                        <SpareQtyPicker
                          items={mySwapOffers}
                          target={SAME_TIER_SWAP_QTY}
                          busy={busy}
                          confirmLabel="Confirmar intercambio"
                          onConfirm={(chosen) => handleBuy(l, chosen)}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
