import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useActiveTheme } from '../../context/ThemeContext';
import { resolveCardTheme } from '../../utils/resolveCardTheme';
import { resolveOverrideMain } from '../../utils/resolveOverrideColor';
import { lastSeen } from '../../utils/lastSeen';
import { fetchMySales, fetchOpenListings } from '../../utils/tradeMarket';
import { CardCornerDecoration, CardOverlay } from '../CardDecorations';
import Awning from './Awning';

// The market from outside: how many stalls are open, or that yours sold.
export default function MarketCard() {
  const uid = useAuth().currentUser?.uid;
  const { theme } = useActiveTheme() || {};
  const { overlay, cornerDecoration } = resolveCardTheme(theme, 'mercado');
  const [market, setMarket] = useState(null);

  useEffect(() => {
    if (!uid) return;
    Promise.all([fetchOpenListings(), fetchMySales(uid)])
      .then(([open, sales]) => setMarket({ open: open.length, sold: sales.filter((l) => !(lastSeen('ventas') || []).includes(l.id)).length }))
      .catch((err) => console.error('Error loading the market:', err));
  }, [uid]);

  const { open, sold } = market || {};

  return (
    <Link to="/mercado" className="group relative block overflow-hidden rounded-2xl bg-[#fffaf0] text-stone-900 shadow-lg ring-1 ring-[#d9c7a3]">
      <CardOverlay overlay={overlay} />
      <CardCornerDecoration decoration={cornerDecoration} />
      <Awning color={resolveOverrideMain(theme?.styles?.cardOverrides?.mercado) || '#c2412d'} stripes={11} className="relative h-12" />
      <div className="relative px-5 pt-3 pb-5 text-left">
        <h3 className="text-2xl! font-black! tracking-tight! text-stone-900! m-0!">El mercado</h3>
        <p className="text-lg">
          {!market ? ' ' : open === 0 ? 'No hay puestos abiertos. Pon tú el primero.' : open === 1 ? '1 puesto abierto' : `${open} puestos abiertos`}
        </p>
        {sold > 0 && <p className="mt-2! rounded-lg bg-[#15803d] px-3 py-2 font-bold text-white">{sold === 1 ? '¡Tu artículo se vendió!' : `¡Vendiste ${sold} artículos!`}</p>}
        <span className="mt-2 inline-block font-bold text-[#1f6f5c] underline underline-offset-4">Entrar</span>
      </div>
    </Link>
  );
}
