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
import * as botttsStyle from '@dicebear/bottts';
import * as bigEarsNeutralStyle from '@dicebear/big-ears-neutral';
import * as avataaarsStyle from '@dicebear/avataaars';
import * as bigSmileStyle from '@dicebear/big-smile';
import * as pixelArtStyle from '@dicebear/pixel-art';
import * as notionistsStyle from '@dicebear/notionists';
// Cats/Dogs/Marbles/Line Face/Fun Emoji run on a SECOND, newer generation of
// DiceBear entirely — v11 replaced per-style JS packages (what every style
// above still uses) with one shared JSON-schema-definition format + a
// class-based renderer (`Style`/`Avatar` instead of `createAvatar`). v11
// never shipped these 5 as standalone `@dicebear/<name>` packages the way
// v9 did — they only exist bundled inside `@dicebear/styles`. Upgrading the
// 7 styles above to v11 instead would mean re-deriving their option schemas
// against a different format and risking every student's already-saved
// `avatarConfig.options` (built against v9's key names) — not worth it for
// 5 new styles. Since `@dicebear/core` v9 and v11 are the same package name,
// v11's core is installed under the alias `dicebear-core-v11` (see
// package.json) so both majors coexist without conflict. `buildDicebearOptions`
// below is the only place that branches on `style.v11`; everything else
// (schema-derived `features`, the picker UI, saving/rendering) is identical
// for a v11 style to any v9 one.
import { Style as V11Style, Avatar as V11Avatar } from 'dicebear-core-v11';
import catsDef from '@dicebear/styles/cats.json';
import dogsDef from '@dicebear/styles/dogs.json';
import marblesDef from '@dicebear/styles/marbles.json';
import lineFaceDef from '@dicebear/styles/line-face.json';
import funEmojiDef from '@dicebear/styles/fun-emoji.json';
// Adventurer ALSO moved to v11 (unlike the 5 above, this one replaces a
// style that was already live on v9, see the CLAUDE.md landmine for why
// that's safe here specifically): v9 and v11's Adventurer share the exact
// same art (same creator, same Figma source) and, confirmed by direct
// enum comparison, the exact same variant names and hair/skin hex values
// for every part v9 already exposed — a side-by-side render of the same
// options under both engines is pixel-identical. That's what makes this
// migration safe for every student's already-saved config, unlike
// migrating a style with any real naming drift would be. The move is
// worth it because v11's schema exposes several part colors (ink, lips,
// eyes/iris, sclera, teeth, earrings, glasses, throat, tongue, uvula)
// that v9's package never made configurable at all — each one has only a
// single fixed value in Adventurer's own definition (unlike hair/skin,
// which ship real multi-value palettes), so offering one as a feature
// means hand-picking our own palette the same way DEFAULT_BACKGROUND_PALETTE
// already does, not reading a palette the style provides. Only 3 of the
// available 7 configurable-but-undiversified colors are exposed below
// (eyesColor/inkColor/lipsColor) — sclera/teeth/throat/tongue/uvula are
// each only visible on a couple of specific mouth/eye variants and judged
// not worth their own picker row (same "editorial call, not mechanical"
// principle as every other features list here); glasses/earrings colors
// were left out too since they'd only matter while that part's own
// toggle is on, and nobody's asked for that extra layer yet.
import adventurerDef from '@dicebear/styles/adventurer.json';

// The one style every student starts with and can always use for free —
// never gated, regardless of what `unlockables` says (see
// AvatarBuilderPage.jsx, which treats this id as always-unlocked).
export const DEFAULT_STYLE_ID = 'adventurer';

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

// v11 style JSONs don't expose a `schema.properties.<key>.items.enum`/
// `.default` shape like the v9 packages above do — a component's valid
// variant names and a color's default swatch list live under the raw
// definition's own `components`/`colors` keys instead (see the v11 import
// comment above). These two small readers pull the same two things out of
// that different shape so the STYLES entries below can read just as
// plainly as the v9 ones do.
function v11Variants(def, component) {
  return Object.keys(def.components[component].variants);
}
function v11Colors(def, colorName) {
  return def.colors[colorName].values.map((hex) => hex.replace('#', ''));
}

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
    v11: true,
    styleDef: adventurerDef,
    label: 'Aventurero',
    features: [
      { key: 'hair', label: 'Pelo', kind: 'variant', options: v11Variants(adventurerDef, 'hair') },
      { key: 'hairColor', label: 'Color de Pelo', kind: 'color', options: v11Colors(adventurerDef, 'hair') },
      { key: 'eyebrows', label: 'Cejas', kind: 'variant', options: v11Variants(adventurerDef, 'eyebrows') },
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: v11Variants(adventurerDef, 'eyes') },
      // New in v11 — fixed to a single black value in v9's own art, so this
      // palette is hand-picked (same convention as DEFAULT_BACKGROUND_PALETTE),
      // not read from the style's own definition. Black listed first so a
      // config saved before this option existed still renders exactly as
      // it always has.
      {
        key: 'eyesColor',
        label: 'Color de Ojos',
        kind: 'color',
        options: ['000000', '3b2219', '1d3557', '2d5a3d', '6b4423', '495057'],
      },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: v11Variants(adventurerDef, 'mouth') },
      {
        key: 'lipsColor',
        label: 'Color de Labios',
        kind: 'color',
        // Default first again — matches Adventurer's own single fixed value.
        options: [...v11Colors(adventurerDef, 'lips'), 'c2185b', 'e07a5f', '8d5524', '6a1b4d'],
      },
      { key: 'skinColor', label: 'Tono de Piel', kind: 'color', options: v11Colors(adventurerDef, 'skin') },
      {
        key: 'inkColor',
        label: 'Color de Contorno',
        kind: 'color',
        options: [...v11Colors(adventurerDef, 'ink'), '2b2b2b', '3d2b1f', '1e293b', '4a1942'],
      },
      { key: 'glasses', label: 'Lentes', kind: 'toggle', options: ['none', ...v11Variants(adventurerDef, 'glasses')] },
      { key: 'earrings', label: 'Aretes', kind: 'toggle', options: ['none', ...v11Variants(adventurerDef, 'earrings')] },
      // Our own `avatarConfig.options.features` key predates v11's rename of
      // this same component to `details` — kept as `features` here so every
      // already-saved student config keeps working unchanged; `dicebearBase`
      // is what tells `buildDicebearOptions` the real outgoing DiceBear
      // field is `detailsVariant`/`detailsProbability`, not `featuresVariant`.
      {
        key: 'features',
        dicebearBase: 'details',
        label: 'Detalles',
        kind: 'toggle',
        options: ['none', ...v11Variants(adventurerDef, 'details')],
      },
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
  cats: {
    v11: true,
    styleDef: catsDef,
    label: 'Gato',
    features: [
      { key: 'head', label: 'Forma de Cabeza', kind: 'variant', options: v11Variants(catsDef, 'head') },
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: v11Variants(catsDef, 'eyes') },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: v11Variants(catsDef, 'mouth') },
      { key: 'body', label: 'Postura', kind: 'variant', options: v11Variants(catsDef, 'body') },
      { key: 'tail', label: 'Cola', kind: 'variant', options: v11Variants(catsDef, 'tail') },
      { key: 'furColor', label: 'Color de Pelaje', kind: 'color', options: v11Colors(catsDef, 'fur') },
      { key: 'pattern', label: 'Patrón', kind: 'toggle', options: ['none', ...v11Variants(catsDef, 'pattern')] },
      { key: 'collar', label: 'Collar', kind: 'toggle', options: ['none', ...v11Variants(catsDef, 'collar')] },
      { key: 'collarColor', label: 'Color de Collar', kind: 'color', options: v11Colors(catsDef, 'collar') },
      { key: 'toy', label: 'Juguete', kind: 'toggle', options: ['none', ...v11Variants(catsDef, 'toy')] },
      { key: 'scene', label: 'Escena', kind: 'toggle', options: ['none', ...v11Variants(catsDef, 'scene')] },
      // Cats' own definition has no `colors.background` entry (unlike
      // Marbles/Line Face/Fun Emoji below) — same situation as most v9
      // styles, so this falls back to the same shared pastel palette.
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: DEFAULT_BACKGROUND_PALETTE },
    ],
  },
  dogs: {
    v11: true,
    styleDef: dogsDef,
    label: 'Perro',
    features: [
      { key: 'body', label: 'Postura', kind: 'variant', options: v11Variants(dogsDef, 'body') },
      { key: 'ears', label: 'Orejas', kind: 'variant', options: v11Variants(dogsDef, 'ears') },
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: v11Variants(dogsDef, 'eyes') },
      { key: 'muzzle', label: 'Hocico', kind: 'variant', options: v11Variants(dogsDef, 'muzzle') },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: v11Variants(dogsDef, 'mouth') },
      { key: 'tail', label: 'Cola', kind: 'variant', options: v11Variants(dogsDef, 'tail') },
      { key: 'furColor', label: 'Color de Pelaje', kind: 'color', options: v11Colors(dogsDef, 'fur') },
      { key: 'hair', label: 'Pelo', kind: 'toggle', options: ['none', ...v11Variants(dogsDef, 'hair')] },
      { key: 'pattern', label: 'Patrón', kind: 'toggle', options: ['none', ...v11Variants(dogsDef, 'pattern')] },
      { key: 'collar', label: 'Collar', kind: 'toggle', options: ['none', ...v11Variants(dogsDef, 'collar')] },
      { key: 'collarColor', label: 'Color de Collar', kind: 'color', options: v11Colors(dogsDef, 'collar') },
      { key: 'toy', label: 'Juguete', kind: 'toggle', options: ['none', ...v11Variants(dogsDef, 'toy')] },
      // Same no-own-background-palette situation as Cats above.
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: DEFAULT_BACKGROUND_PALETTE },
    ],
  },
  marbles: {
    v11: true,
    styleDef: marblesDef,
    label: 'Mármol',
    features: [
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: v11Variants(marblesDef, 'eyes') },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: v11Variants(marblesDef, 'mouth') },
      { key: 'blend', label: 'Patrón Interior', kind: 'variant', options: v11Variants(marblesDef, 'blend') },
      { key: 'sphereColor', label: 'Color de Esfera', kind: 'color', options: v11Colors(marblesDef, 'sphere') },
      { key: 'blendColor', label: 'Color de Mezcla', kind: 'color', options: v11Colors(marblesDef, 'blend') },
      { key: 'tintColor', label: 'Color de Tinte', kind: 'color', options: v11Colors(marblesDef, 'tint') },
      { key: 'inkColor', label: 'Color de Contorno', kind: 'color', options: v11Colors(marblesDef, 'ink') },
      { key: 'nose', label: 'Nariz', kind: 'toggle', options: ['none', ...v11Variants(marblesDef, 'nose')] },
      { key: 'top', label: 'Adorno', kind: 'toggle', options: ['none', ...v11Variants(marblesDef, 'top')] },
      // Marbles' own `colors.background` has exactly one fixed value (no
      // real choice to offer) — left out of the feature list entirely so
      // the style's own single default just applies, same as leaving any
      // other single-value field unconfigurable.
    ],
  },
  'line-face': {
    v11: true,
    styleDef: lineFaceDef,
    label: 'Línea',
    features: [
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: v11Variants(lineFaceDef, 'eyes') },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: v11Variants(lineFaceDef, 'mouth') },
      { key: 'nose', label: 'Nariz', kind: 'toggle', options: ['none', ...v11Variants(lineFaceDef, 'nose')] },
      { key: 'inkColor', label: 'Color de Línea', kind: 'color', options: v11Colors(lineFaceDef, 'ink') },
      // This style DOES define its own `colors.background` (a soft paper
      // palette, not the generic pastel set) — same convention as Big Ears
      // Neutral's skin-tone background above: use the style's own default
      // instead of DEFAULT_BACKGROUND_PALETTE.
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: v11Colors(lineFaceDef, 'background') },
    ],
  },
  'fun-emoji': {
    v11: true,
    styleDef: funEmojiDef,
    label: 'Emoji',
    features: [
      { key: 'eyes', label: 'Ojos', kind: 'variant', options: v11Variants(funEmojiDef, 'eyes') },
      { key: 'mouth', label: 'Boca', kind: 'variant', options: v11Variants(funEmojiDef, 'mouth') },
      { key: 'backgroundColor', label: 'Fondo', kind: 'color', options: v11Colors(funEmojiDef, 'background') },
    ],
  },
};

// For the style picker UI and the admin's `targetId` dropdown — id plus
// display label, in a stable order (insertion order of STYLES above).
export const AVAILABLE_STYLES = Object.entries(STYLES).map(([id, s]) => ({ id, label: s.label }));

// The four independently-worn accessory slots layered on top of the avatar
// circle (Dec 2026) — distinct from the original 'corner' slot
// (accessoryId/accessoryImageUrl), which is untouched by this system
// entirely and keeps working exactly as it always has. `unlockables`'
// `accessorySlot` field already carried these four values as forward-looking
// prep (see ChestRewardsManager.jsx) before anything actually rendered them
// — this is what makes that field real. Z-order matters a little (hat can
// overlap the top of glasses/earrings on some styles) — SLOT_IDS' own order
// is also the render order StudentAvatar.jsx draws them in, back to front.
export const SLOT_IDS = ['facial_hair', 'earrings', 'glasses', 'hat'];
export const SLOT_LABELS = {
  hat: 'Sombrero',
  earrings: 'Aretes',
  glasses: 'Lentes',
  facial_hair: 'Vello Facial',
};
// Top-to-bottom reading order for any UI that LISTS the four slots (the
// builder's picker sections, the admin tool's tabs) — deliberately a
// different order from SLOT_IDS above, which is the render z-order
// (back-to-front) and would read oddly as a list.
export const SLOT_DISPLAY_ORDER = ['hat', 'glasses', 'earrings', 'facial_hair'];

// A sane, centered starting point for any (style, slot) combination nobody's
// positioned yet via the admin drag tool (AvatarSlotPositionManager.jsx) —
// never undefined, never 0,0. Deliberately the SAME fallback for every
// style (the seed script writes these same values into
// config/avatar_slot_positions for all 12 styles as a starting point too) —
// the whole point of the admin tool is correcting these per style
// afterward; this is just what renders before that's been done, or if a
// 13th style is ever added and not immediately tuned.
const FALLBACK_SLOT_POSITIONS = {
  hat: { x: 50, y: 18, scale: 55 },
  glasses: { x: 50, y: 46, scale: 42 },
  earrings: { x: 50, y: 56, scale: 18 },
  facial_hair: { x: 50, y: 64, scale: 32 },
};

// `allPositions` is the whole config/avatar_slot_positions doc (or null/{}
// while it's still loading) — shaped `{ [styleId]: { [slot]: {x, y, scale, rotate?, both?} } }`:
// `rotate` in degrees, `both` to repeat an earring on the other ear (the same spot, mirrored).
// Falls back one level at a time: a style with no entry at all, or one
// that's missing just this particular slot, both land on the same generic
// fallback above rather than crashing or rendering at 0,0.
export function getSlotPosition(allPositions, styleId, slot) {
  return allPositions?.[styleId]?.[slot] || FALLBACK_SLOT_POSITIONS[slot];
}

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
//
// v11 styles (Cats/Dogs/Marbles/Line Face/Fun Emoji) need one extra step
// here: a v9 style's own option field IS the component's bare name (e.g.
// Adventurer's `hair`), but v11 renamed every component option to
// `<component>Variant` (e.g. `headVariant`) while keeping the matching
// on/off field as plain `<component>Probability` (not `...VariantProbability`)
// — colors went untouched (`furColor` either version). Our OWN saved
// `avatarConfig.options` keys stay the bare component name regardless of
// DiceBear version (so a style never has to migrate its own config shape
// if it's ever moved from one DiceBear generation to another) — only the
// OUTGOING DiceBear option field name differs, computed here.
function dicebearFieldName(feature, isV11) {
  if (feature.kind === 'color' || !isV11) return feature.key;
  return `${feature.dicebearBase || feature.key}Variant`;
}

function buildDicebearOptions(options, styleId, { forceTransparentBackground = false } = {}) {
  const style = styleOf(styleId);
  const features = style.features;
  const merged = { ...getDefaultOptionsForStyle(styleId), ...options };
  const out = {};
  for (const feature of features) {
    // A reward background image (avatarConfig.backgroundImageUrl) renders as
    // a plain CSS layer BEHIND the SVG (see StudentAvatar.jsx) — but the SVG
    // itself still paints its own opaque backgroundColor swatch on top of
    // that, hiding the reward image for any style whose current swatch isn't
    // already 'transparent'. Forcing it here, before the swatch is read,
    // means the reward image shows through regardless of what the student's
    // own saved backgroundColor choice is, for every style that has this
    // feature at all. The one style with no escape hatch: Marbles has no
    // backgroundColor feature in its own definition at all (a single fixed
    // background, nothing to pick) — nothing to force there, so a reward
    // background silently stays hidden behind Marbles specifically.
    const value = forceTransparentBackground && feature.key === 'backgroundColor' ? 'transparent' : merged[feature.key];
    const dicebearKey = dicebearFieldName(feature, style.v11);
    const probabilityBase = feature.dicebearBase || feature.key;
    if (feature.kind === 'toggle') {
      if (value && value !== 'none') {
        out[dicebearKey] = [value];
        out[`${probabilityBase}Probability`] = 100;
      } else {
        out[dicebearKey] = [];
        out[`${probabilityBase}Probability`] = 0;
      }
    } else if (feature.kind === 'color' && style.v11 && value === 'transparent') {
      // v9's `backgroundColor` option specially accepts the literal string
      // 'transparent' (see DEFAULT_BACKGROUND_PALETTE's comment) — v11's
      // schema validator does not, and rejects it so hard the whole
      // options object fails validation (an `anyOf` schema reports every
      // other field as invalid too once nothing matches, not just this
      // one). An EMPTY array is v11's own equivalent of "no background" —
      // confirmed by direct testing that it renders `fill="none"`, same
      // visual result as v9's 'transparent'.
      out[dicebearKey] = [];
    } else {
      out[dicebearKey] = [value];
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
// unrecognized id. `forceTransparentBackground` is set by StudentAvatar.jsx
// whenever a reward background image is active (see buildDicebearOptions'
// own comment for why) — never read from `options` itself, since the
// student's own saved backgroundColor choice is meant to keep applying the
// moment the reward background is removed again.
export function generateAvatarSvgMarkup(options, seed, styleId, { forceTransparentBackground = false } = {}) {
  const style = styleOf(styleId);
  const dicebearOptions = { seed: seed || 'estudiante', ...buildDicebearOptions(options, styleId, { forceTransparentBackground }) };
  const svg = style.v11
    ? new V11Avatar(new V11Style(style.styleDef), dicebearOptions).toString()
    : createAvatar(style.module, dicebearOptions).toString();
  return uniquifyIds(svg);
}

// "Miradas rápidas" (quick-look presets) — inspired by DiceBear's own named
// presets page (dicebear.com/styles/<id>/presets/), which isn't fetchable
// from this environment's network and isn't part of any style's own JSON/JS
// package either (confirmed: none of "sepia"/"duotone"/"bare" appear
// anywhere in the installed `@dicebear/styles` files) — so these are OUR
// OWN hand-picked recreations of that same spirit, built generically from
// whatever `kind: 'color'`/`'toggle'` features a style's own list already
// has, not per-style data. A preset only ever changes feature VALUES on
// top of whatever the student has already picked — it never swaps hair/
// eyes/mouth/etc. shape, matching how DiceBear's own "Sepia"/"Duotone"
// pages describe themselves as a color treatment, not a different avatar.
export const QUICK_LOOK_PRESETS = [
  { id: 'bare', label: 'Sencillo' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'greyscale', label: 'Blanco y Negro' },
  { id: 'duotone', label: 'Dos Tonos' },
  { id: 'sunrise', label: 'Amanecer' },
];

// Field-name-keyed fallbacks for the two presets that recolor more than
// just `backgroundColor` — a style-specific hex where one reads noticeably
// better (e.g. a lighter value for a normally-light field like `skinColor`)
// falls back to one flat shared tone for anything not explicitly listed,
// which is exactly how DiceBear's own "Sepia" ("one warm brown for skin,
// hair and paper") and "Duotone" ("two colors, nothing else") describe
// themselves — paper/background is the one field that gets its own
// distinct second tone in both.
const GREYSCALE_FIELD_COLORS = { backgroundColor: 'f2f2f2', skinColor: 'd9d9d9', inkColor: '000000', eyesColor: '1a1a1a' };
const SEPIA_FIELD_COLORS = { backgroundColor: 'ead9c0' };
const DUOTONE_FIELD_COLORS = { backgroundColor: 'cdeee6' };
const SEPIA_DEFAULT = '6b4a2f';
const GREYSCALE_DEFAULT = '808080';
const DUOTONE_DEFAULT = '116b63';
const SUNRISE_BACKGROUND = 'f4976c';

// Applies one preset to a style's CURRENT options, returning a new merged
// options object (never mutates `options`) — a feature the active style
// doesn't have (e.g. Marbles has no `backgroundColor` at all) is simply
// skipped rather than guessed at.
export function applyQuickLook(presetId, options, styleId) {
  const features = getStyleFeatures(styleId);
  const merged = { ...getDefaultOptionsForStyle(styleId), ...options };
  const out = { ...merged };
  for (const feature of features) {
    if (presetId === 'bare') {
      if (feature.kind === 'toggle') out[feature.key] = 'none';
      else if (feature.key === 'backgroundColor' && feature.options.includes('transparent')) {
        out[feature.key] = 'transparent';
      }
    } else if (presetId === 'sepia' && feature.kind === 'color') {
      out[feature.key] = SEPIA_FIELD_COLORS[feature.key] || SEPIA_DEFAULT;
    } else if (presetId === 'greyscale' && feature.kind === 'color') {
      out[feature.key] = GREYSCALE_FIELD_COLORS[feature.key] || GREYSCALE_DEFAULT;
    } else if (presetId === 'duotone' && feature.kind === 'color') {
      out[feature.key] = DUOTONE_FIELD_COLORS[feature.key] || DUOTONE_DEFAULT;
    } else if (presetId === 'sunrise' && feature.key === 'backgroundColor') {
      out[feature.key] = SUNRISE_BACKGROUND;
    }
  }
  return out;
}
