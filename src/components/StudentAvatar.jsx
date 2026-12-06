import { useMemo } from 'react';
import { generateAvatarSvgMarkup } from '../utils/avatarCatalog';

// Shared everywhere a student's own avatar renders (Header, Leaderboard, the
// Avatar Builder's own live preview, ...). `avatarConfig` is the
// `users/{uid}.avatarConfig` field — `{ style, options, accessoryImageUrl }`
// — or null/undefined for a student who hasn't customized anything yet, in
// which case a deterministic default avatar (in the default style) is
// generated from `uid` as the seed so nobody ever shows a broken/missing
// avatar. `style` is optional too — a config saved before alternate styles
// existed has no `style` field at all, and falls back to the default style.
export default function StudentAvatar({ avatarConfig, uid, size = 40, className = '' }) {
  const optionsKey = JSON.stringify(avatarConfig?.options || {});
  const svgMarkup = useMemo(
    () => generateAvatarSvgMarkup(avatarConfig?.options, uid, avatarConfig?.style),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [optionsKey, uid, avatarConfig?.style]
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
    <div
      className={`relative shrink-0 rounded-full overflow-hidden ${backgroundStyle ? '' : 'bg-slate-700'} ${className}`}
      style={{ width: size, height: size, ...backgroundStyle }}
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
  );
}
