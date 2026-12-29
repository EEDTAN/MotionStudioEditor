# Bugs that already happened, and how to keep them from coming back

Read this before building, installing or rendering a project, and go through the checklist at the end before you report. Every entry really happened on a film made with this editor. When a new bug is found and fixed, add it here: symptom, cause, prevention.

**First rule: a report names one place, the cause is usually shared.** Fold lines were reported behind one lyric and sat in seven paper images. Fix the shared file or component, then look at every scene that uses it.

## Picture

| Symptom | Cause | Prevention |
|---|---|---|
| Letters with holes, pale, or swapped (LL looks like EE) in the MP4 | Motion Blur draws each letter up to 16 times per frame and fills Chrome's glyph cache on the graphics card | The export now draws on the CPU by itself when Motion Blur is on, with 3 tabs at most. Do not go back to the GPU to save time. Stills and short clips do NOT show this bug: zoom in on letters in the finished MP4 |
| Straight lines in a paper background, so it looks like several sheets | Fold marks in the source photo. All the coloured papers came from that one image, so the lines sat in the same spots everywhere | Look at every texture alone and large before using it. Clean the source before making colour variants. To remove a fold: blur along the fold direction only, replace that low-frequency brightness across the fold by a smooth transition between both sides, keep the fine grain |
| A faint picture (map, engraving) shows a visible edge on the paper | The overlay ends in a hard rectangle | Give every faint overlay a soft mask (`feather` about 130 on a large sheet) |
| A dark speck or foreign text behind a lyric | Ink spots or printed words in the source image | Same look at the texture; paint them out or use a clean copy under lyrics |
| Tails of y and g, or the tops of script d and l, are cut off | The box is tighter than the glyphs of the font | Padding with an equal negative margin and a full mask (kolase.md, section 7) |
| An area looks empty, or crowded | Objects were removed or added without looking at the whole path of the camera | After adding or removing objects, view the scene at its start, middle and end; check top and bottom of the frame separately |
| A new photo loses its face at the frame edge | It was placed by coordinates only | Check the frames where it is largest and where it leaves, with the lens on. Copy the details of its neighbours (clothespin, border, shadow, sway) |
| Preview shows ghosts, missing letters or flat gradients while the render is fine | Browser limits in the paused preview | Table in kolase.md, section 7. Check with Motion Blur off before hunting in the scene |

## Export and test renders

| Symptom | Cause | Prevention |
|---|---|---|
| "timeout 33000ms" in the middle of an export | Too many tabs for heavy effects | Leave `bersamaan` empty (automatic). More tabs are slower, and 4 or more with Motion Blur fill 16 GB of RAM |
| "Page crashed!" | The render was stopped from outside | Not a scene bug. Check who stopped it first |
| Test stills fail with a WebGL2 context error | Several stills at once with Motion Blur on | Render fewer at a time, or turn Motion Blur off in a scratch copy, never in the real project |
| Test render times out while loading Google Fonts | Slow answer from the font server or a busy PC | Try again with fewer frames before changing code |
| Render fails while the panel list is being built | Both use the same port | One at a time |
| `npm run build` in `app/` stops with "Could not resolve" on a file in `kode/cadangan/` | `src/ui/kode.ts` also globs the backup copies, whose relative imports no longer fit | Known, not fixed yet (2026-12-28). The studio and the export do not use this build. Check app changes with `npm run typecheck`, `npm run cek` and the running studio |

## Saving and installing

| Symptom | Cause | Prevention |
|---|---|---|
| A terminal edit disappears after a few seconds | An open studio tab saved its old copy over it | Write code files first and `proyek.json` once, last. Read the file again after 10 seconds or more and compare it with what you wrote |
| The preview shows only a small triangle | A scene file rewritten with `cat >` was cached while it was empty | Write to a temporary file and move it into place, or `touch` the scene file BEFORE writing `proyek.json` |
| A setting jumps back to an old value | It is in `editan-manual.json` and gets reapplied | `--lupakan "<layer>\|<what>"` first, but only for what the user asked to change |
| Lyrics show up on the wrong line after pieces were removed | `isi` keys use the line number | Move the keys by matching text and time |
| A fix is gone after the next rebuild | It was made in `proyek.json` but not in the builder, or a material script made the images again | Put the same change into the builder in the same round, and note which cleaning step has to follow the material script |

## Sound

- "Too loud" and "too quiet" came back many times because levels were guessed. Bring all clips to the same loudness (LUFS), then measure each one against the song at the same seconds. Say so when a level is calculated and nobody has listened to it.
- Volumes the user has set stay. Change only the sound they name; the other sliders are not yours.
- On Windows, sound piped out of ffmpeg can look silent. Decode to a `.wav` file and read that.

- **Black flashes in the studio preview only** (2026-12-30, 0.1 to 0.4 s, at the start, middle or end of a full-screen layer): a root layer with `blend` (`screen`) under a fisheye Layer Efek. Fix: normal blend with lower opacity. Stills and renders do not show it; measure a full playback with `kilas.py` (example in `proyek/sweet-but-psycho/alat/`), and test the detector on frames that are known to be black.
- **Studio preview empty, render fine, console says a `kode/` file "does not provide an export"** (2026-12-30): the dev server read the file at the moment it was being written and kept an empty version. Fix: `touch` the helper file, wait 2 s, then `touch` the scenes that import it. Prevention: write to a temporary name and rename. Always play the preview in the studio after installing; stills use a fresh bundle and never show this.
- **Preview slow (19 images per second)** (2026-12-30): too many layers alive at once, most of them off screen, plus a 19000 px gradient layer. Fix: end layers when the camera has left them, keep big layers near 4000 px, and memo parts that do not change. Measure with `laju_putar.py` (no recorder running) and compare with a project the user already plays.
- **`kilas.py` reports dark frames at random places** (2026-12-30): false alarm. The film had faded out and restarted, and the frame number was guessed between the last and the first frame. The version in `proyek/sweet-but-psycho/alat/` skips the restart.

## Knowledge

- An old rule that the user has overturned is a bug too. When a decision changes, correct the line in the guide instead of adding a second line that says the opposite.

## Checklist before reporting

1. The reported spot is fixed, and every other scene that shares its cause has been looked at.
2. Frames every 0.5 s across the changed part, lens on: no straight lines, hard overlay edges, cut faces, cut letters or empty areas.
3. `proyek.json` compared with the version before: only the intended layers changed, none lost, `isi` the same, still so after 10 seconds.
4. The builder has the same change.
5. After a full export: letters zoomed in on frames of the MP4 itself.
6. The report says what was not checked (for example sound nobody has listened to).
