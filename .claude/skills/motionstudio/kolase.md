# Paper-collage films set to a song: what one 36-second film taught us

Read this before a collage film (letters, maps, photos, flowers, cut-out paper), a lyric film that flows through one continuous world, or any project built by a script. It comes from about 40 review rounds on one film (1080x1080, 60 fps, 2157 frames). The rules are general; the numbers are the ones the user accepted. For motion inside a scene, [gerak-hidup.md](gerak-hidup.md) still applies.

If `proyek/love-story/` exists on this PC, it is the worked example: `alat/susun.py` builds the project, the scenes are in `kode/adegan/`. Projects are not in Git, so do not count on it elsewhere.

## 1. Choosing what is on screen

- **A reference gives the style, never the contents.** Take materials, light and pace from it. The objects must fit this song.
- **Every object matches the meaning of the line sung at that second.** List line → meaning → object before drawing anything. "Lively" means dense paper detail, not party props.
- **One object requested = one object changed.** Adding a road because a carriage was moved got rejected. Things the user has approved stay as they are.
- **A family tree is a chart** (portraits in ovals, names, descent lines), not a plant. Check such words before building.
- Never write real song lyrics yourself. Use placeholder lines; the user types the real ones in the panel.

## 2. Camera

- **One path through the whole film.** It never stops and never bounces. Moves overlap, still with one Null per move and 2 ◆ per axis. Fit the path as a smooth least-squares curve through the waypoints, then split it into Nulls.
- **Arrive when the word is sung,** not earlier (waiting looks dead) and not later. If a scene needs more time, take it from the next scene.
- **No regular zoom in / zoom out rhythm.** Mix long pulls, slides and dives of uneven length and distance. A zoom has to be large enough to feel (z about -560 to +470 on a 1200 px perspective).
- Speed limit that still felt calm across a map: 17 px per frame. 35 felt rushed.
- "3D camera" meant a change of perspective, not a turntable and not flipping cards.
- **Aim at the centre of the subject.** Fisheye and vignette make an off-centre subject look cropped. Check framing with the lens on.
- End on a flat pull-back without tilt, then fade (about 55 frames picture, a little longer for sound). Opening fade: about 58 frames; 26 was too fast.

## 3. Nothing pops in or out

- Objects are there before the camera arrives, come from outside the frame, or come out from behind something. Change a scene only while it is fully covered (a solid light, a paper edge passing).
- A burst of light grows from its source, is solid for about 5 frames, and the switch happens inside those frames.
- Exception that was asked for: a crown that pops up on a head. Scale 0 → 100 from its bottom edge, 22 frames, no overshoot.
- Birds and petals must not cross a word while it is sung.

## 4. Depth in a flat collage

- Depth = things that pass between the camera and the wall (birds, butterflies, a leaf, a cloud), some with a shadow on the wall. Torn frames around the picture were rejected.
- Photos on the wall stay still.
- **Parts of one object share the same z.** A lid at z 70 and a box at z 0 slide apart as soon as the camera moves.
- Vehicles ride exactly on their line: compute position, tilt, wheels and the drawn trail from the same path. Keep them large enough to matter, and let trees cover them.

## 5. Lyrics as objects

- Split lines into pieces of 1 to 3 words along the camera path. Each piece is a different object already in the scene (sign, ribbon, embroidery, foil, handwriting) that lights up or fills when sung.
- A word is fully inside the frame while it is sung and finishes writing with the voice.
- **Never red on red.** Text on paper of the same colour needs its own carrier, such as an ivory ribbon.
- Handwriting that changes colour: about 60 frames per word with a soft edge. Faster felt hurried.
- Typography: pair fonts and sizes on purpose. A very bold serif was too heavy and a hairline script too thin; a script with a thin stroke worked.
- No lyrics on busy pictures such as a map.
- Read the user's own `isi` (text, x, y, s) before redesigning a lyric. Those values stay, so divide your own size by their scale.

- Cut-out letters must be readable from the first moment they are in frame (small offsets only). Letters scattered across the paper before the word is sung were reported as a text bug. Keep an apostrophe on the same scrap as the letter after it, and use capital I and L (small ones read as 1).
- Name plates: leave room for the tails of y and g above the second line.

## 6. Paper and props

- **Simulate paper, don't fake it with formulas.** Folds from sine waves were rejected three times. A small mass-point simulation (glue letting go from one corner, natural curl, wind) baked to JSON and drawn with WebGL was accepted. Paper starts to float only after the last corner is free.
- An animal carrying something: the load swings like a pendulum and lags behind.
- An opening box: the lid starts closed and covers the base, keeps its rounded corners through the whole turn, and covers whatever is above it when open. The object inside rises together with the lid, on one curve.
- A route or maze behind a lyric should be short and simple. A 7x7 maze worked where 11x11 felt rushed.

## 7. Editor preview and render can differ

The user judges by the preview, so check both.

| Symptom in the preview | Fix |
|---|---|
| Parts of letters missing | Give the text a full mask (`linear-gradient(#000,#000)`) plus padding with an equal negative margin, so y and g keep their tails |
| Hundreds of small letters flicker or vanish | Draw them once to an offscreen canvas and show the result as an `<img>` |
| SVG gradient shows one flat colour | CSS gradient with `clip-path: path()` |
| A nested `<canvas>` is shifted | Show it as an image, or make its CSS size equal its pixel size and scale with a transform |
| The back of a two-sided card shows through | Switch sides by angle in code; `backface-visibility` does not work inside the lens canvas |
| Paused picture has faint ghost shapes, or a photo shines through black | Motion Blur in the paused preview only. Playing and rendering are clean; check with Motion Blur off before hunting for a scene bug |
| Playback stutters | Use `Foto` instead of `Img` for many small images |

A code change that is not visible yet needs a changed scene file or a reload, not another redesign.

## 8. Installing without losing the user's work

1. Merge from the **current** `proyek.json`. The user edits `isi`, the lens and layer positions between your rounds, and their values win over the builder's.
2. Write the code files first, then `proyek.json` once: to a temporary file, then replace. An open editor can save its old copy over yours, so compare again after 5 to 10 seconds.
3. When only one thing changes, edit that layer instead of rebuilding the project, then copy the change into the builder.
4. If lyric pieces are removed, move the `isi` keys along by matching text and time.
5. Keep the previous builder in `arsip/`. Users do ask for an older layout back.
6. Refresh the panel list afterwards: `POST /api/daftar-isi?slug=<project>`. Do not render at the same moment.

## 8b. Background sound under a song

- Few places only, where the object on screen really makes that sound (paper, night, waves, rain). Sound everywhere was refused as too busy.
- Level it against the song at the same seconds: about 15 to 17 dB lower, crickets 21 dB lower. Bake fades and level into the file, one audio layer per sound, volume 100, so the user can turn each one up or down.

## 9. Checks before every report

- Frames every 0.5 s, looked at by eye, with the lens on.
- Camera speed per frame: never 0, no spikes.
- Layers that appear or disappear inside the frame: the list should be empty or contain only intended ones.
- Each lyric inside the frame during its sung time.
- `isi`, lens and manual edits unchanged.
- The changed spots seen in the studio preview as well as in a render.
- Report in plain words and don't export the film until the user asks.
