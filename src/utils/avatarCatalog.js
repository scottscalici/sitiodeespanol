// Student avatar generation — self-hosted DiceBear (no hosted-API calls, no
// network dependency). Every DiceBear built-in PART within a style (hair,
// eyes, colors, ...) is freely available to every student — only Scott's
// own uploaded overlay accessories (`unlockables`'s `avatar_accessory`
// type) and, now, alternate STYLES themselves (`unlockables`'s
// `avatar_style` type) are points-gated. Keeping the stock DiceBear art
// within a style ungated avoids needing to hand-curate "which of the 43
// hair variants count as free" one at a time in an admin screen.
import { createAvatar } from '@dicebear/core';
// Named exports only (meta/create/schema) — no default export, so these
// have to be namespace imports, not `import adventurerStyle from '...'`.
import * as adventurerStyle from '@dicebear/adventurer';
import * as botttsStyle from '@dicebear/bottts';
import * as bigEarsNeutralStyle from '@dicebear/big-ears-neutral';
import * as avataaarsStyle from '@dicebear/avataaars';
import * as bigSmileStyle from '@dicebear/big-smile';
import * as pixelArtStyle from '@dicebear/pixel-art';
import * as notionistsStyle from '@dicebear/notionists';

// The one style every student starts with and can always use for free —
// never gated, regardless of what `unlockables` says (see
// AvatarBuilderPage.jsx, which treats this id as always-unlocked).
export const DEFAULT_STYLE_ID = 'adventurer';

const adventurerSchema = adventurerStyle.schema.properties;
const botttsSchema = botttsStyle.schema.properties;
const bigEarsNeutralSchema = bigEarsNeutralStyle.schema.properties;
const avataaarsSchema = avataaarsStyle.schema.properties;
const bigSmileSchema = bigSmileStyle.schema.properties;
const pixelArtSchema = pixelArtStyle.schema.properties;
const notionistsSchema = notionistsStyle.schema.properties;

// `backgroundColor` is a DiceBear CORE option (@dicebear/core's own schema,
// not any one style's) — every style accepts it, but most styles' own
// schemas don't declare a `.default` swatch list for it the way hairColor/
// skinColor/baseColor do, so there's nothing to read a palette from. This
// is DiceBear's own commonly-published example palette (a soft pastel
// set), used as the swatch list for any style that doesn't define its own
// (a style that DOES — like Big Ears Neutral's skin-tone set below — uses
// its own `.default` instead, same as any other color feature).
// 'transparent' (a value the regex itself allows) is prepended as the
// "no background" option.
const DEFAULT_BACKGROUND_PALETTE = ['transparent', 'b6e3f4', 'c0aede', 'd1d4f9', 'ffd5dc', 'ffdfbf'];

// One entry per style a student can use. `module` is the DiceBear style
// package itself, passed straight to `createAvatar`. `label` names it in
// the style picker. Each `features` entry: `kind` is 'variant' (always
// shows one pick, no "off" state), 'color' (a hex swatch picker sourced
// from the schema's own `.default` palette), or 'toggle' (optional —
// 'none' turns it off, and gets DiceBear's own `<key>Probability` field
// forced to 0/100 to make that deterministic).
//
// Which parts are 'variant' vs 'toggle' is an editorial call, not
// something derived mechanically from the schema — e.g. Adventurer's own
// schema offers a `hairProbability` field (hair COULD be made
// optional/bald), but it's deliberately kept always-on below. Follow that
// same judgment when adding a new style rather than toggling everything
// the schema technically allows.
//
// To add another unlockable style later: install its `@dicebear/<id>`
// package, add an entry here with a hand-picked features list (same
// shape as the ones below), then add an `unlockables` doc with
// `type: 'avatar_style'` and `targetId` matching this entry's key (see
// `AVAILABLE_STYLES`/`UNLOCKABLE_STYLE_OPTIONS` in UnlockablesManager.jsx,
// which both pick this registry up automatically — no other file needs
// touching for a new style to show up everywhere). Adding a new OPTION to
// a style a student can already use (e.g. the `backgroundColor` row
// below) is even simpler: there's no second place to register it — just
// add one more entry to that style's own `features` array here, sourced
// from a real property in its DiceBear schema (`npm ls` the package, then
// `require('@dicebear/<id>').schema.properties` in a scratch script to see
// its real shape before guessing at field names).
const STYLES = {
  adventurer: {
    module: adventurerStyle,
    label: 'Aventurero',
    features: [
      { key: 'hair', label: 'Pelo', kind: 'variant', options: adventurerSchema.hair.items.enum },
      { key: 'hairColor', label: 'Color de Pelo', kind: 'color', options: adventurerSchema.hairColor.default },
      { key: 'eyebrows', label: 'Cejas', kind: 'variant', options: adventurerSchema.eyebrows.items.enum },
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: adventurerSchema.eyes.items.enum },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: adventurerSchema.mouth.items.enum },
      { key: 'skinColor', label: 'Tono de Piel', kind: 'color', options: adventurerSchema.skinColor.default },
      { key: 'glasses', label: 'Lentes', kind: 'toggle', options: ['none', ...adventurerSchema.glasses.items.enum] },
      { key: 'earrings', label: 'Aretes', kind: 'toggle', options: ['none', ...adventurerSchema.earrings.items.enum] },
      { key: 'features', label: 'Detalles', kind: 'toggle', options: ['none', ...adventurerSchema.features.items.enum] },
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: DEFAULT_BACKGROUND_PALETTE },
    ],
  },
  bottts: {
    module: botttsStyle,
    label: 'Robot',
    features: [
      { key: 'baseColor', label: 'Color', kind: 'color', options: botttsSchema.baseColor.default },
      { key: 'face', label: 'Cara', kind: 'variant', options: botttsSchema.face.items.enum },
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: botttsSchema.eyes.items.enum },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: botttsSchema.mouth.items.enum },
      { key: 'top', label: 'Antena', kind: 'toggle', options: ['none', ...botttsSchema.top.items.enum] },
      { key: 'sides', label: 'Laterales', kind: 'toggle', options: ['none', ...botttsSchema.sides.items.enum] },
      { key: 'texture', label: 'Textura', kind: 'toggle', options: ['none', ...botttsSchema.texture.items.enum] },
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: DEFAULT_BACKGROUND_PALETTE },
    ],
  },
  'big-ears-neutral': {
    module: bigEarsNeutralStyle,
    label: 'Orejas Grandes',
    features: [
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: bigEarsNeutralSchema.eyes.items.enum },
      { key: 'nose', label: 'Nariz', kind: 'variant', options: bigEarsNeutralSchema.nose.items.enum },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: bigEarsNeutralSchema.mouth.items.enum },
      { key: 'cheek', label: 'Mejillas', kind: 'toggle', options: ['none', ...bigEarsNeutralSchema.cheek.items.enum] },
      // No 'transparent' option prepended here on purpose, unlike the
      // other two styles — this style's own artwork has no separate
      // filled head/face shape at all (just ears/eyes/nose/mouth details
      // floating on whatever the background rect paints), so a
      // transparent background doesn't read as "no background," it reads
      // as a hollow, faceless head. Its own schema default (a set of
      // skin-tone-like hex values, not generic pastels) is exactly the
      // palette this style's own artist intended here.
      {
        key: 'backgroundColor',
        label: 'Fondo',
        kind: 'color',
        options: bigEarsNeutralSchema.backgroundColor.default,
      },
    ],
  },
  avataaars: {
    module: avataaarsStyle,
    label: 'Clásico',
    features: [
      { key: 'top', label: 'Pelo/Sombrero', kind: 'variant', options: avataaarsSchema.top.items.enum },
      { key: 'hairColor', label: 'Color de Pelo', kind: 'color', options: avataaarsSchema.hairColor.default },
      { key: 'eyebrows', label: 'Cejas', kind: 'variant', options: avataaarsSchema.eyebrows.items.enum },
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: avataaarsSchema.eyes.items.enum },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: avataaarsSchema.mouth.items.enum },
      { key: 'facialHair', label: 'Vello Facial', kind: 'toggle', options: ['none', ...avataaarsSchema.facialHair.items.enum] },
      { key: 'accessories', label: 'Accesorios', kind: 'toggle', options: ['none', ...avataaarsSchema.accessories.items.enum] },
      { key: 'clothing', label: 'Ropa', kind: 'variant', options: avataaarsSchema.clothing.items.enum },
      { key: 'clothesColor', label: 'Color de Ropa', kind: 'color', options: avataaarsSchema.clothesColor.default },
      { key: 'skinColor', label: 'Tono de Piel', kind: 'color', options: avataaarsSchema.skinColor.default },
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: DEFAULT_BACKGROUND_PALETTE },
    ],
  },
  'big-smile': {
    module: bigSmileStyle,
    label: 'Sonrisa',
    features: [
      { key: 'hair', label: 'Pelo', kind: 'variant', options: bigSmileSchema.hair.items.enum },
      { key: 'hairColor', label: 'Color de Pelo', kind: 'color', options: bigSmileSchema.hairColor.default },
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: bigSmileSchema.eyes.items.enum },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: bigSmileSchema.mouth.items.enum },
      { key: 'accessories', label: 'Accesorios', kind: 'toggle', options: ['none', ...bigSmileSchema.accessories.items.enum] },
      { key: 'skinColor', label: 'Tono de Piel', kind: 'color', options: bigSmileSchema.skinColor.default },
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: DEFAULT_BACKGROUND_PALETTE },
    ],
  },
  'pixel-art': {
    module: pixelArtStyle,
    label: 'Pixel',
    features: [
      { key: 'hair', label: 'Pelo', kind: 'variant', options: pixelArtSchema.hair.items.enum },
      { key: 'hairColor', label: 'Color de Pelo', kind: 'color', options: pixelArtSchema.hairColor.default },
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: pixelArtSchema.eyes.items.enum },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: pixelArtSchema.mouth.items.enum },
      { key: 'skinColor', label: 'Tono de Piel', kind: 'color', options: pixelArtSchema.skinColor.default },
      { key: 'clothing', label: 'Ropa', kind: 'variant', options: pixelArtSchema.clothing.items.enum },
      { key: 'clothingColor', label: 'Color de Ropa', kind: 'color', options: pixelArtSchema.clothingColor.default },
      { key: 'glasses', label: 'Lentes', kind: 'toggle', options: ['none', ...pixelArtSchema.glasses.items.enum] },
      { key: 'hat', label: 'Sombrero', kind: 'toggle', options: ['none', ...pixelArtSchema.hat.items.enum] },
      { key: 'beard', label: 'Barba', kind: 'toggle', options: ['none', ...pixelArtSchema.beard.items.enum] },
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: DEFAULT_BACKGROUND_PALETTE },
    ],
  },
  notionists: {
    module: notionistsStyle,
    label: 'Moderno',
    features: [
      { key: 'hair', label: 'Pelo', kind: 'variant', options: notionistsSchema.hair.items.enum },
      { key: 'body', label: 'Cuerpo/Ropa', kind: 'variant', options: notionistsSchema.body.items.enum },
      { key: 'brows', label: 'Cejas', kind: 'variant', options: notionistsSchema.brows.items.enum },
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: notionistsSchema.eyes.items.enum },
      { key: 'nose', label: 'Nariz', kind: 'variant', options: notionistsSchema.nose.items.enum },
      { key: 'lips', label: 'Labios', kind: 'variant', options: notionistsSchema.lips.items.enum },
      { key: 'beard', label: 'Barba', kind: 'toggle', options: ['none', ...notionistsSchema.beard.items.enum] },
      { key: 'glasses', label: 'Lentes', kind: 'toggle', options: ['none', ...notionistsSchema.glasses.items.enum] },
      { key: 'gesture', label: 'Gesto', kind: 'toggle', options: ['none', ...notionistsSchema.gesture.items.enum] },
      // Fixed black-and-white line art (confirmed by direct SVG inspection:
      // only #fff/#000/none fills, no skin-tone or body-color field in its
      // own schema) — unlike Big Ears Neutral, this style's body/face shape
      // is drawn independently of backgroundColor, so 'transparent' is a
      // safe, normal "no background" option here, same as Adventurer/Bottts.
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: DEFAULT_BACKGROUND_PALETTE },
    ],
  },
};

// For the style picker UI and the admin's `targetId` dropdown — id plus
// display label, in a stable order (insertion order of STYLES above).
export const AVAILABLE_STYLES = Object.entries(STYLES).map(([id, s]) => ({ id, label: s.label }));

const styleOf = (styleId) => STYLES[styleId] || STYLES[DEFAULT_STYLE_ID];

export function getStyleFeatures(styleId) {
  return styleOf(styleId).features;
}

// A fixed, sensible starting look for a given style — index 0 of every
// variant/color list, every toggle off. Used for a brand-new student's
// draft, as the fallback whenever `avatarConfig.options` is missing a key
// (e.g. a feature added after some students already saved a shorter
// options object), and whenever a student switches to a style they
// haven't customized yet (that style's own options don't carry over).
export function getDefaultOptionsForStyle(styleId) {
  return Object.fromEntries(
    getStyleFeatures(styleId).map((f) => [f.key, f.kind === 'toggle' ? 'none' : f.options[0]])
  );
}

// Converts our flat `{hair: 'short01', glasses: 'none', ...}` shape into the
// array-wrapped options DiceBear expects. Wrapping a single value in a
// one-item array is DiceBear's own way of forcing an exact deterministic
// pick instead of letting it randomly sample from a pool — that's what
// makes "the same saved config always renders the same avatar" true.
function buildDicebearOptions(options, styleId) {
  const features = getStyleFeatures(styleId);
  const merged = { ...getDefaultOptionsForStyle(styleId), ...options };
  const out = {};
  for (const feature of features) {
    const value = merged[feature.key];
    if (feature.kind === 'toggle') {
      if (value && value !== 'none') {
        out[feature.key] = [value];
        out[`${feature.key}Probability`] = 100;
      } else {
        out[feature.key] = [];
        out[`${feature.key}Probability`] = 0;
      }
    } else {
      out[feature.key] = [value];
    }
  }
  return out;
}

// DiceBear emits internal element ids (at minimum `id="viewboxMask"`, used by
// every style's own clipping mask; some styles/variants add more, e.g.
// Bottts' `faceRound01-a`) that are only unique WITHIN one avatar's own SVG
// string. Every call site inserts that raw string via dangerouslySetInnerHTML
// with no id-scoping of its own, so the moment two avatars render on the same
// page (the Leaderboard being the most common case), their `id="viewboxMask"`
// elements collide in the page's single, global id namespace — the browser
// resolves `url(#viewboxMask)` to whichever one comes FIRST in the DOM,
// regardless of which avatar's own mask it was meant to reference. A later
// avatar whose own canvas (viewBox) is BIGGER than that first one's mask rect
// then gets silently clipped down to the wrong, smaller size — this is what
// made a newly-added large-viewBox style (Notionists, 1744x1744) render as a
// near-blank sliver next to any earlier, smaller-viewBox avatar, and the same
// bug already existed (just visually subtler) between the original styles
// any time a small-viewBox one preceded a larger one. Fixed generically here,
// for every style and every call site, by suffixing every id (and its
// matching url(#id)/href="#id" references) with a counter unique to this
// one render call.
let avatarIdCounter = 0;
function uniquifyIds(svg) {
  const suffix = `-av${avatarIdCounter++}`;
  const ids = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  let out = svg;
  for (const id of ids) {
    out = out
      .replaceAll(`id="${id}"`, `id="${id}${suffix}"`)
      .replaceAll(`url(#${id})`, `url(#${id}${suffix})`)
      .replaceAll(`href="#${id}"`, `href="#${id}${suffix}"`);
  }
  return out;
}

// Returns a raw SVG markup string. `seed` keeps a stable look for a student
// who hasn't customized anything yet (and keeps the shapes/positions of
// shared parts consistent between re-renders of the same config). `styleId`
// falls back to the default style for any student whose saved config
// predates styles existing at all (no `style` field saved yet) or names an
// unrecognized id.
export function generateAvatarSvgMarkup(options, seed, styleId) {
  const avatar = createAvatar(styleOf(styleId).module, {
    seed: seed || 'estudiante',
    ...buildDicebearOptions(options, styleId),
  });
  return uniquifyIds(avatar.toString());
}
