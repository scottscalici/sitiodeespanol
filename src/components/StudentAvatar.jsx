import { useMemo } from 'react';
import { generateAvatarSvgMarkup } from '../utils/avatarCatalog';

// Shared everywhere a student's own avatar renders (Header, Leaderboard, the
// Avatar Builder's own live preview, ...). `avatarConfig` is the
// `users/{uid}.avatarConfig` field — `{ style, options, accessoryImageUrl,
// backgroundImageUrl, petImageUrl }` — or null/undefined for a student who
// hasn't customized anything yet, in
// which case a deterministic default avatar (in the default style) is
// generated from `uid` as the seed so nobody ever shows a broken/missing
// avatar. `style` is optional too — a config saved before alternate styles
// existed has no `style` field at all, and falls back to the default style.
export default function StudentAvatar({ avatarConfig, uid, size = 40, className = '' }) {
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
