# The face builder: your own bot face

Sai's ask: "add customised also make own one". A person picks a shape, a colour, a
pair of eyes and a mouth, watches it update as they choose, and saves it as their
own face for a bot. The eight presets become starting points rather than the only
options, and a bot is never stuck with the face it shipped with.

## What is already there

`src/components/BotFace.tsx` holds the model: `BotFaceSpec` is a record of four
choices (shape, colour, eyes, mouth), `BOT_FACE_PRESETS` are the eight approved
characters expressed in it, and `BotFace` draws any spec at any size on either
surface. Nothing is a picture file, so a made-up face is as sharp at 24 pixels as at
256 and can be edited later without redrawing anything.

The rules the builder must enforce, because they are what stop a made-up face from
looking pasted in:

- one flat colour from the palette, plus ink for the features, and nothing else;
- the same 100-unit grid, head centred, features in the upper half;
- one silhouette feature per shape (leaves, an antenna, a hem, lobes) so it reads
  small;
- a face whose colour matches the surface swaps to the other surface's colour
  rather than vanishing, which `BotFace` already does.

## The builder

One panel, four rows of choices and a live preview at the top:

1. **Shape**: the eight, as tappable tiles.
2. **Colour**: the eight palette colours as swatches, with the current one ringed.
3. **Eyes**: dots, shut, square, wide.
4. **Mouth**: smile, bar, tiny, none.

The preview is the real component at three sizes side by side (96, 48, 24), because
the 24 is the one that matters: if it stops reading in the sidebar, the person sees
it before they save, not after.

Saving stores the spec on the bot as `face: { shape, colour, eyes, mouth }`. A bot
with no stored face uses a preset chosen from its id, so every existing bot gets a
face without a migration and without ever showing the old cat again.

Starting from a preset is one tap: "Start from Pip" fills the four choices in and
the person edits from there. There is no blank canvas, because four independent
choices is already the whole design space.

## What it does not do

No free drawing, no uploaded images, no per-part sizing. Each of those breaks the
rule that keeps a made-up face inside the family, and the eight presets only look
like a set because they are built from the same four choices.

## Order

After accounts, alongside the plugin suggestions shelf. The model and the eight
presets are already in the repo; the builder is the panel, the storage field and
the preview.
