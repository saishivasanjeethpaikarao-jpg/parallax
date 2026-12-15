# Ink faces: where this stands

The eight characters are generated, not hand-typed: `gen_faces.py` holds each silhouette as a ring of points with fixed
wobble harmonics, then emits two closed paths per character, the silhouette in ink and a second, independently wobbled
path in colour over it. `sheet.py` renders them to `eight.html`, the sheet (96, 48, 24 on paper, 48 and 24 on dark).
Nothing is random, so the same numbers give the same face on every render.

Run it: `python3 gen_faces.py && python3 sheet.py`, then screenshot `eight.html` in a browser.

Known gaps, in the order to fix them:

1. The flower is a star. It needs six to eight rounded lobes drawn as a smooth ring.
2. The ink band is still too even. The inner path needs a bigger independent wobble; scaling the outer one down further
   only makes a thinner uniform band.
3. The ghost hem reads as three drips rather than a soft wavy hem.
4. The characters sit high in the 100-unit box, so a row of them reads smaller than it should.
5. The off-register fill is in the numbers but invisible at 24; it needs a bigger shift.

After those: the logo set (1024, 48, 24, light and dark, plus the lockup with the serif wordmark), then wiring the
silhouettes into BotFace in place of the current eight presets.
