# Deathroll cosmetics: design brief

For the designer (Astra). Read this, then `ITEMS.md`, then look at `now-backgrounds.webp`, `now-emblems.webp` and `now-borders.webp`.

Deathroll is a tavern dice game three friends play on their phones. A player's card shows a **background**, an **emblem**, a **border** and a title. These are the rewards, so rare ones must look rare.

"Backgrounds" used to be called "calling cards". Use the new name everywhere. Keep the old ids.

## What is wrong today

- Free backgrounds are full paintings, and many expensive ones are plain gradients. There is no climb.
- About 32 of the 48 painted backgrounds are really 8 pictures recolored.
- Free emblems look as good as Legendary ones. Half the set is an icon on a colored disc.
- Nearly every border is the same outline with corner dots. From Rare up they share one shine sweep.

## The climb

A player should be able to rank two pieces without reading the rarity.

| Tier | Backgrounds | Emblems | Borders |
|---|---|---|---|
| Common | One material, close up. No scene. | Flat one-color silhouette on a dark plate. | One plain material, such as oak. |
| Uncommon | Material plus one carved, stitched or half-hidden motif. | Metal relief, two or three tones. | Better material with one detail. |
| Rare | First real scene. One clear subject. | Full painted item. | Sculpted, with its own shape. |
| Epic | Scene with **one** moving part. | Painted, with depth. May break past its plate. Still. | Breaks the straight edge. Own effect. |
| Legendary | Big scene, **two** moving parts, front and back. | **Animated.** | A creature or structure wrapped around the card. |
| Mythic | One of a kind. Could not be mistaken for anything else. | Animated, with its own outline shape. | The whole border is a set piece. |

Rules that hold the climb together:

- Common and Uncommon never move or glow.
- Emblems below Legendary never move.
- No two borders share an effect. The old shine sweep is gone.
- No recoloring one piece to make another.

## Style: World of Warcraft item art

Study real WoW item icons, armor and zone paintings before drawing. Look at how classic and modern icons handle the same object. What to take from them:

- **Bold shapes, real proportions.** Heroic and a bit oversized, but a weapon someone could swing in a raid. Never stubby, rounded or toy-like. Readable as a black silhouette.
- **Dark and serious.** Deep shadows, worn steel, old gold, muted color. Bright color only where there is magic or light.
- **Hand-painted.** Visible brush planes, painted edge highlights, color inside the shadows.
- **One strong light** from the top left, and a colored rim light on the other side.
- **Objects fill the frame**, usually on a diagonal. On weapons, the part that matters (head, blade) fills most of the icon, so keep handles short enough.
- **Well made.** Weapons, armor and crests are symmetrical and built correctly: handles meet the exact middle of a hammer head, matching ends are the same size, blades run straight, bands line up. They look like a master smith made them.
- **A little wear, on the surface only.** One or two small nicks. Wear never bends, tilts or lopsides the object.
- **Few colors.** One main hue, one accent.

Use WoW as reference, and draw everything new. Do not trace, extract, paint over or import Blizzard's files, icons or logos.

### How to make it

Paintings come from an image model, never from SVG or code. The approved look is in `art/cosmetics/style-test/`: hammer 1 in `hammer-options.png`, Dalaran 3 in `dalaran-options.png`, and the dragons in `docs/cosmetics/dragon-originals.webp`. Pass the closest of those in as a reference image every time, so the whole set looks like one artist made it. Match the style, not the subject or the colors. The old `style-sheet.png` was rejected, so never use it. Expect to throw most results away, and fix the keepers by hand: clean edges, remove noise, repaint anything that melts at card size. Code is for flat silhouettes, layers and motion.

### Signs it has gone wrong

The owner is quick to spot generic AI art and does not want it. Reject your own work if you see:

- glowing particles or fog hiding a weak drawing
- tiny filigree that turns to noise at card size
- a cartoon phone game look: stubby toy shapes, thick shiny bevels, candy colors
- crooked, lopsided or wrongly built objects
- a round medallion by default
- purple and orange glow on everything
- melted details: chains that do not link, hands, gears that do not mesh, fake runes that look like letters
- plastic smoothness, photo textures, lens flare
- a frame painted inside the picture (every current emblem has one)

No emojis. No readable text in any picture.

## Sizes

Cards are **short and wide**, and their size never changes. Design for the smallest one first.

| Where | Card size in CSS pixels |
|---|---|
| Table, small phone | 355 x 42 |
| Table, normal phone | 380 x 56 |
| Lobby, phone | 370 x 70 |
| Lobby, computer | 620 x 70 |

**Background.** Draw at 1280 x 256. The left 45% sits under the name, so keep it dark and calm. Put the subject around 60% across. The right edge sits under the perk icons. Small cards cut the top and bottom, so keep what matters in the middle half of the height.

**Emblem.** Draw at 256 x 256, transparent outside the art. Shown at 24 to 48 pixels. If it does not read at 24, simplify it.

**Border.** Draw at 3x. Along the edges it may cover 6 pixels at the top and bottom and 10 at the sides. Corner pieces may be up to 60 x 30 and may pass **behind** text. It must survive every size above, so long edges repeat or stretch while corners and creatures keep their shape.

**How far a border may hang outside the card** (CSS pixels). The game will leave room for this.

| Tier | Top | Bottom | Each side |
|---|---|---|---|
| Common to Rare | 2 | 2 | 4 |
| Epic | 8 | 4 | 6 |
| Legendary, Mythic | 18 | 8 | 10 |

Never squash, flatten or crop a creature to make it fit inside the card. Let it hang outside. Paint it at the card's real shape (380 x 56) from the start, so nothing has to be stretched later. To fit the other card sizes, change the length of the plain straight parts only.

Hand in borders on a real transparent background. The art itself is fully solid, even in its darkest shadows. Never cut it out by deleting black.

**What covers the card at the table.** The right 130 pixels hold the Rolling tag (top) and five perk icons (bottom). The left 165 hold the emblem, name and title. The clear window is between them, about 165 to 250 pixels from the left on a 380 pixel card, and a little wider along the top edge. Faces, heads and the main subject go there. Never put the best part of a piece in the right corners.

White text must stay readable over everything.

## Motion

- Slow and quiet. People stare at these while waiting for a roll.
- Loops of 4 to 12 seconds with no visible jump.
- Cut art into layers and move them with CSS `transform` and `opacity` only. No video or GIF, and no animated blur or shadow.
- At most 2 moving layers per background, 2 per emblem and 4 per border.
- Everything must look finished when motion is off (`prefers-reduced-motion`).

File limits: background 60 KB still and 140 KB with layers. Emblem 15 KB still, 40 KB animated. Border 60 KB. WebP or SVG.

## What to hand in

Work only inside `art/cosmetics/`, on the `cosmetics` branch. Do not touch the game's own files.

```
art/cosmetics/
  manifest.json          every finished piece
  effects.css            all motion, one block per piece
  backgrounds/<id>/      base.webp, plus layers
  emblems/<id>/          base.webp, plus layers
  borders/<id>/          edge.webp, plus corner pieces
```

Keep the full-size painting of every piece as `source.webp` in its folder, so it can be recropped later.

`manifest.json` already has working examples to copy. Open `art/cosmetics/fitting.html` through a local server to see pieces on real cards at every size. Judge your work there, not at full size.

Class names in `effects.css` are `fx-<kind>-<id>-<n>`. Keyframes use the same name.

## Order of work

Follow `BATCHES.md`, one batch at a time, top to bottom. Tick the batch when it is pushed, then stop.

Directions in `ITEMS.md` are a starting point. If you have a better idea for a piece, do it and say why in the commit message. The tier rules and sizes are fixed.

## Leave alone

`creator`, `playtester`, `ceilingfan` and `stone` belong to specific people.
