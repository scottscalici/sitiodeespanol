import { useEffect, useMemo, useState } from 'react';
import { generateAvatarSvgMarkup, getSlotPosition, SLOT_IDS } from '../utils/avatarCatalog';
import { getCachedDoc } from '../utils/firestoreCache';

// Shared everywhere a student's own avatar renders (Header, Leaderboard, the
// Avatar Builder's own live preview, ...). `avatarConfig` is the
// `users/{uid}.avatarConfig` field — `{ style, options, accessoryImageUrl,
// backgroundImageUrl, petImageUrl, slotAccessories }` — or null/undefined
// for a student who hasn't customized anything yet, in
// which case a deterministic default avatar (in the default style) is
// generated from `uid` as the seed so nobody ever shows a broken/missing
// avatar. `style` is optional too — a config saved before alternate styles
// existed has no `style` field at all, and falls back to the default style.
export default function StudentAvatarArt({ avatarConfig, uid, size = 40, className = '' }) {
  const optionsKey = JSON.stringify(avatarConfig?.options || {});
  // A reward background image needs the SVG's OWN backgroundColor swatch
  // forced transparent, or it just paints over the image for any style
  // whose current swatch isn't already 'transparent' (see
  // buildDicebearOptions' own comment — this is what made it look like
  // reward backgrounds only worked for Adventurer specifically, when really
  // it was whichever style happened to default to a transparent swatch).
  const svgMarkup = useMemo(
    () =>
      generateAvatarSvgMarkup(avatarConfig?.options, uid, avatarConfig?.style, {
        forceTransparentBackground: !!avatarConfig?.backgroundImageUrl,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [optionsKey, uid, avatarConfig?.style, avatarConfig?.backgroundImageUrl]
  );

  // A completed collection's flag background renders behind the DiceBear
  // SVG instead of the plain slate fill. `backgroundImageUrl` is a
  // denormalized snapshot taken at save time (AvatarBuilderPage.jsx's
  // "Fondo" picker), same convention as `accessoryImageUrl` just below —
  // not live-linked, so no extra fetch is needed here at all.
  const backgroundStyle = avatarConfig?.backgroundImageUrl
    ? { backgroundImage: `url(${avatarConfig.backgroundImageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : undefined;

  // The per-style/per-slot placement config (Dec 2026) — one shared cached
  // singleton doc, same convention as config/chests via getChestConfig().
  // Starts null (nothing renders positioned yet) and fills in once, right
  // after the first mount of ANY avatar on the page — cheap even though
  // this component renders many times (Header, Leaderboard rows, ...)
  // since getCachedDoc dedupes concurrent callers and caches the result.
  const [slotPositions, setSlotPositions] = useState(null);
  useEffect(() => {
    let cancelled = false;
    getCachedDoc('config', 'avatar_slot_positions').then((doc) => {
      if (!cancelled) setSlotPositions(doc || {});
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: size }}>
      <div
        className={`w-full h-full rounded-full overflow-hidden ${backgroundStyle ? '' : 'bg-slate-700'}`}
        style={backgroundStyle}
      >
        <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
        {avatarConfig?.accessoryImageUrl && (
          <img
            src={avatarConfig.accessoryImageUrl}
            alt=""
            aria-hidden="true"
            className="absolute pointer-events-none"
            style={{ width: size * 0.45, height: size * 0.45, bottom: 0, right: 0 }}
          />
        )}
        {/* Independently-worn slot accessories (hat/earrings/glasses/facial
            hair, Dec 2026) — layered on top of the SVG same as the corner
            accessory above, but positioned per the active style's own saved
            spot (or a safe centered fallback) instead of a fixed corner.
            avatarConfig.slotAccessories is `{ [slot]: {id, imageUrl} }`; a
            student can have any subset equipped alongside a corner
            accessory at the same time — these are two fully independent
            fields. SLOT_IDS' own order is deliberately the z-order (back to
            front), so e.g. a hat can sit visually over glasses/earrings. */}
        {SLOT_IDS.map((slot) => {
          const item = avatarConfig?.slotAccessories?.[slot];
          if (!item?.imageUrl) return null;
          const pos = getSlotPosition(slotPositions, avatarConfig?.style, slot);
          // `both`: on a face that shows both ears, the same earring hangs from the other one too.
          return (pos.both ? [pos.x, 100 - pos.x] : [pos.x]).map((x, i) => (
            <img
              key={`${slot}${i}`}
              src={item.imageUrl}
              alt=""
              aria-hidden="true"
              className="absolute pointer-events-none max-w-none"
              style={{
                width: size * (pos.scale / 100),
                height: size * (pos.scale / 100),
                left: `${x}%`,
                top: `${pos.y}%`,
                transform: `translate(-50%, -50%) rotate(${pos.rotate || 0}deg)`,
              }}
            />
          ));
        })}
      </div>
      {/* A pet is deliberately NOT layered inside the circle like
          accessoryImageUrl above — Scott's own distinction: a worn
          accessory sits ON the avatar, a pet/mascot is "a separate thing
          they get to show off that's not actually on their avatar." It's a
          sibling of the (overflow-hidden) circle above, docked just past
          its bottom-right edge, so it reads as its own companion rather
          than another corner badge. `petImageUrl` is a denormalized
          snapshot taken at save time in AvatarBuilderPage.jsx's "Mascota"
          picker, same convention as accessoryImageUrl/backgroundImageUrl. */}
      {avatarConfig?.petImageUrl && (
        <img
          src={avatarConfig.petImageUrl}
          alt=""
          aria-hidden="true"
          className="absolute pointer-events-none rounded-full bg-slate-800 ring-2 ring-slate-900 object-contain"
          style={{
            width: size * 0.42,
            height: size * 0.42,
            bottom: -size * 0.08,
            right: -size * 0.1,
          }}
        />
      )}
    </div>
  );
}
