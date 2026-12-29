# Dark collage: cinematic PMV in one connected space

Style the user described in writing on 2026-12-30 (cinematic AMV/PMV + scrapbook photo collage + 2.5D parallax + kinetic typography). The text is the rule; a reference video only helps to understand it. The film built this way was judged "not quite pleasant", so use this guide only when the user asks for this look, and read [gaya.md](gaya.md) first. Worked example, if present on this PC: `proyek/sweet-but-psycho/` (square 1080, 60 fps, 34 s, 304 layers, 64 camera moves). `alat/susun.py` = the film, `alat/mesin.py` = layers, curves and camera path, `alat/bahan.py` = images, `kode/adegan/` = foto, huruf, hiasan, sinar.

## The user's guide, short

- Look: black and dark blue dominant, a few bright accents (yellow, light blue, pink). No white scenes. Grid and texture behind everything, film grain, glow, vignette, warm light leaks. Off-centre compositions.
- Camera: slow push, zoom, pan, rotation, parallax, whip, pull back. It explores one composition; scenes feel connected.
- Transitions: flash, zoom, rotation, directional blur, light leak, blur.
- Letters: handwritten + serif + sans + oversized, entering by fade, scale, position, rotation or mask, on the vocal.
- Layers: background, photos, then text and decorations in front, each with its own angle, size, depth and movement.
- Music: camera on the beat, slow in calm parts, fast in energetic parts, not every beat is a cut.

## How it is built

- Three big rooms, not many separate scenes: a wall with five photo piles (camera whips between them, then pulls back and shows all of them), a black corridor (camera flies forward through piles), a playing card with two sides (camera rolls 180 degrees). The last pull back shows all photos forming a heart.
- One pile = a grup with, from back to front: a huge dotted face at 25 percent, an outlined giant word, 4 to 7 overlapping photos (torn edge, polaroid, cut-out with a white torn border), a handwritten word, drawn marks (star, circle, cross, crown, arrow), sometimes one blurred photo close to the lens.
- Cut-outs of the person carry the style most. `bahan.py stiker` makes the white torn border and the shadow from a transparent cut-out.
- A pile may be placed rotated 90 or 180 degrees; the camera rolls to match while it whips.
- Each photo lands on a beat from its own direction, then keeps drifting 20 to 40 px. A drawn line runs from pile to pile.

## Traps

- **A whip must be its own Null** (`sapuan` in `Ruang`): one S-curve that ends exactly at the target, the small path of `alir()` runs on what is left. With the whip inside the smoothed path the camera overshot by 500 px and swung back.
- Camera far away (z below -1500): keep rx and ry under 4 degrees. The tilt turns around the lens, so at a distance the whole picture slides out of the frame.
- With the lens on, layers are painted in timeline order, not by depth. Sort siblings by z in the builder (`urut` in `susun.py`), and check frames with the lens on (`cek.mjs`); the quick sheets of `tes.sh` have no lens and look right even when the order is wrong.
- The preview cost is the number of layers alive at the same time, not the graphics card. End a pile when the camera has left it and show copies (same photo id) for the pull back. Inside a component, only the part that changes may read the frame (`memo`).
- A dark layer with a light hole that follows the camera: about 4000 px is enough; at 19000 px it halves the speed.
- Before calling a style done, compare it with the written guide line by line and say which lines are not met.
