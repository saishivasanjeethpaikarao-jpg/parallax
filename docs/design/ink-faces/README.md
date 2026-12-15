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

## Now built to the reference's measurements

The contour is a 6.5 stroke laid on the silhouette with a second 7.5 pass along the bottom edge, the fill is offset
0.8 right and 0.4 up, eyes are 3.5 dots at (37,49) and (64,49), the mouth is a 44-to-56 arc at y 61 stroked 3.8, the
sprout is an outlined two-leaf shape at 5.5 and the antenna a 3.5 line with a small head.

Still to fix: the drawing sits too small in its frame (a 0.94 group scale plus the sheet's cell width), the ghost hem is
jagged where the reference is a soft wave, the flower reads slightly star rather than scallop, and the long edges wobble
less than the reference. `compare.py` builds the side-by-side against the reference image.

## Framing

Every character is fitted to its box with one fixed inset (4 units plus half the stroke) by `fit()` in `gen_faces.py`, so
a face fills its box instead of carrying a margin. The eyes stay at 3.5 units and the mouth at 3.8 whatever the fit does,
because the face is small in absolute terms even when the silhouette is large.

Still open: the sprout's leaves are too small, the ink offset runs the wrong way (it should be heaviest along the bottom
and left), the flower's lobes are shallower than the reference, and the comparison sheet does not yet render both rows at
identical character width.
