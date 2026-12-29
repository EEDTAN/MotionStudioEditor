---
name: motionstudio
description: Create and edit MotionStudioEditor video projects from the terminal by writing proyek.json (layers, keyframes, motion curves, camera Nulls, effects, masks, text fonts, audio) and code scenes (React/Remotion components in the project's kode/ folder), then export MP4. Use when the user asks to make or change a video in MotionStudioEditor, animate something in a "proyek", or export one.
---

# MotionStudioEditor: edit projects from the terminal

MotionStudioEditor is a layer-and-keyframe video editor (Alight Motion style) built on Remotion. Every project is one JSON file. You edit that file; the editor (http://localhost:3010), if it is open, reloads the project within about a second and shows the result. The user can undo your change there with Ctrl+Z.

**Designing or rebuilding a scene, a transition or a camera move? Read [gerak-hidup.md](gerak-hidup.md) first** (same folder as this file). It holds the motion recipes taken from the scenes the user accepted, the list of rejected ideas, and the "is it stiff?" checklist that must pass before you report. The rest of this file covers the file format, not how to make motion feel alive.

**Paper-collage film, lyric film with one continuous camera, or a project rebuilt by a script? Read [kolase.md](kolase.md) too.** It holds the lessons of a finished 36-second film: choosing objects, camera timing, lyrics as objects, preview-versus-render traps, and installing without losing the user's edits.

**The user names a style, an earlier film or a reference video ("style 1", "like project 2", "combine them")? Read [gaya.md](gaya.md) before designing anything.** Style means camera movement, layered animation and how the world grows out of the song. It never means reusing the objects of that film.

**Fast dark photo edit (PMV), scrapbook collage, kinetic typography, camera whips? Read [kolase-gelap.md](kolase-gelap.md) too.**

**Building, installing or rendering anything? Read [bug.md](bug.md) too.** It lists the bugs that already happened (symptom, cause, prevention) and the checklist to go through before you report. Add new ones there.

## Where things are

Paths are relative to the repo root (the folder that contains `app/`, `proyek/` and `ekspor/`).

| What | Path |
|---|---|
| Projects | `proyek/<slug>/proyek.json` |
| Media of a project | `proyek/<slug>/media/` |
| MP4 output | `ekspor/<slug>.mp4` |
| App source | `app/` (types: `app/src/model/project.ts`, curves: `app/src/model/ease.ts`) |

List projects: `ls proyek/`, or run `npm run ekspor` inside `app/` with no argument.

## Workflow

1. Read the whole `proyek.json` before changing it.
2. Change it and write it back as JSON with tab indentation.
3. New layer ids are `"L" + (uid + 1)`. Increase `uid` for each new layer. Never reuse an id.
4. The editor autosaves 0.3 s after every change made in it, and the last writer wins. If the user is editing the same project in the editor at that moment, ask them to pause first.
4b. **The user's manual edits must survive terminal edits.** The editor logs every edit made in it to `proyek/<slug>/editan-manual.json` (`app/server/manual.mjs`). Editing `proyek.json` in place keeps them (you start from the current file), but anything that regenerates the project (a builder script) must end with `node app/server/pasang-manual.mjs <slug> --dari <new-file.json>` (applies the edits, then writes `proyek.json` once; if the builder still changes the project after that, add `--ke <new-file.json>` so the result goes back into that file, then write `proyek.json` yourself ONCE at the very end: an open editor reloads on every write and can load a half-done version and save it back) or run `npm run pasang-manual -- <slug>` right after. Check with `npm run pasang-manual -- <slug> --cek`. When the user asks to change, from the terminal, a setting they edited by hand, first drop that entry: `npm run pasang-manual -- <slug> --lupakan "<layer name>|<apa>"` (e.g. `"Latar Home|base.x"`), or it will be put back. The editor shows a small notice after every outside change: layers changed, manual edits kept, and which were overwritten.
5. Export: `cd app && npm run ekspor -- <slug> ['<settings JSON>']`. Without settings the result is `ekspor/<slug>.mp4` (H.264). It is one Remotion `renderMedia` pass over the whole range, like Render in Remotion Studio. With Motion Blur the canvas is always drawn on the CPU (1–2 s per frame, at most 3 tabs), because the GPU path corrupts letters. Settings = the editor's Export window: `jenis` video|gambar|audio · `codec` h264|h265|vp9|prores|gif · `nama` · `dari`, `sampai` (frames, may pass the project's end) · `kualitas` crf|bitrate, `crf`, `bitrate` ("8M") · `skala` · `bisu` · `bitrateSuara` ("192k") · `proRes` · `tiapN`, `loop` (GIF, null = forever) · `frameDiam`, `formatDiam` png|jpeg · `formatAudio` mp3|wav|aac · `formatFrame` jpeg|png · `jpegKualitas` · `pixel` · `fps` (video other than GIF; empty = project fps; frames are still rendered at the project fps and ffmpeg `-r` drops/repeats them, so speed stays the same) · `bersamaan` (tabs: number, "50%", empty = automatic) · `batasTunggu` (seconds to wait for one frame, default 120) · `kecepatan` lambat|sedang|cepat · `gpu` (NVENC, only with `kualitas: "bitrate"`) · `halus` · `sampelMaks` (caps Motion Blur samples, for tests) · `kanvasCpu`. In the editor every render goes into a queue (`/api/ekspor`: POST adds, GET lists, `/batal`, `/ulang`, `/hapus` with `?id=`) and runs one at a time; the box at the top left shows frames, time left, cancel, render again and show in folder. The queue lives in memory and is empty after a server restart.
6. Check a frame of the result:
   `app/node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe -v error -y -ss 1.0 -i ekspor/<slug>.mp4 -frames:v 1 frame.png`, then look at it.
   To check audio, decode it to a `.wav` file and read that file. On Windows, piping ffmpeg's stdout can wrongly look silent.

A new project is a new folder `proyek/<slug>/` holding `proyek.json` and an empty `media/`. The slug uses lowercase letters, digits and `-`.

## File format

```jsonc
{
	"name": "Video baru",          // shown in the editor
	"width": 1080, "height": 1920, // px
	"fps": 30,
	"duration": 300,               // in frames (10 s at 30 fps)
	"uid": 3,                      // highest layer number used so far
	"layers": [ /* see below */ ]
}
```

Missing optional layer fields are filled with defaults when the project is loaded or rendered. A minimal layer needs only `id`, `type`, `name` and `parent`.

### Layer

| Field | Meaning |
|---|---|
| `id` | `"L1"`, `"L2"`, … |
| `type` | `"null"` camera move, `"bentuk"` shape, `"teks"` text, `"gambar"` image or video, `"audio"`, `"grup"` group, `"kode"` code scene (see below), `"efek"` Layer Efek: its effects apply to every layer below it while its bar runs (root level only, keep it at the top) |
| `name` | label in the timeline. Give every element its own clear name. |
| `parent` | id of a Null or grup, or `null`. A child follows all of its parent's transforms. |
| `start`, `end` | visible frame range, inclusive (default `0` to `duration-1`). A Null with `"batang": true` has its own bar (its ◆ may lie outside it and still move the camera; the bar never follows the ◆). A Null without `batang` (written from the terminal) shows its bar from its first to its last ◆; the editor turns that into `start`/`end` + `batang: true` when it loads. A Null's values always apply, inside or outside its bar. |
| `base` | static values per property, used when that property has no keyframes, e.g. `{"x": 0, "y": 330}` |
| `keys` | keyframes per property, see below |
| `w`, `h` | box size in px (shape, image). Text boxes always fit their text, so text needs no `w`/`h`. |
| `fill` | colour: shape fill, or text colour |
| `radius` | rounded corners in px (shape, image). A rounded shape clips its children unless `clip` is `false`. |
| `border` | `{"w": 0, "color": "#ffffff", "dalam": false}`; `dalam: true` draws it inside the box (CSS border with border-box) instead of outside |
| `grad` | shape only: list of gradients drawn over `fill`, first = on top: `{"type": "linear", "angle": 180, "stops": [{"c": "#123", "p": 0}, {"c": "rgba(0,0,0,0)", "p": 100}]}` or `{"type": "radial", "at": "circle at 50% 30%", "stops": [...]}` |
| `fit` | image only: `"cover"` fills the box (cropped); default is contain |
| `clip` | `true` = cut off children outside the box; `false` = never; missing = cut when `radius` > 0 |
| `datar` | grup only: children are drawn flat into the grup, which then tilts as one card (CSS transform-style flat) |
| `shadow` | `{"on": false, "blur": 30, "dist": 12}` |
| `effects` | list of `{"id": "f1", "type", "on", "set": {...}}`, run top to bottom. Number settings are NOT inside the effect: they live in the layer's `base` / `keys` under `"<id>.<setting>"` (e.g. `"f1.sudutY"`), so they take ◆ and curves like any property. `set` holds choices, colours and switches. See the effect table below. Old files with `{"type", "val"}` are converted when opened. |
| `blend` | `normal`, `multiply`, `screen`, `overlay`, `darken`, `lighten`, `color-dodge`, `plus-lighter` |
| `visible`, `locked` | booleans |
| `ruang3d` | grup only: its own 3D space. Use it for a group that holds its own camera Null chain, so its depth does not mix with layers outside the group and the layer order decides what is in front. |
| `bungkus` | code scene only: while its bar runs, every layer below it is drawn inside the component (`children`). For built-in full-screen effects use a Layer Efek instead. |

Drawing order: among siblings, an earlier entry in `layers` is drawn in front of a later one (also at the root, which is drawn flat in that order).

Timeline order the user wants: Layer Efek at the very top; below it, the layer that starts latest on top and the earliest at the bottom, inside every folder too. Two layers that are on screen at the same time keep their front/back order, because that order decides the picture. A camera Null chain reads from the top: last Gerak first, Gerak 1 directly above the content (Gerak Nulls only move x/y/z, so the nesting order does not change the picture).

### Properties (`base` and `keys`)

The origin is the centre of the canvas. Every layer is anchored at its own centre.

| Prop | Unit | Default |
|---|---|---|
| `x` | px, positive = right | 0 |
| `y` | px, positive = down | 0 |
| `z` | px, positive = toward the viewer (perspective 1200 px) | 0 |
| `scale` | % | 100 |
| `rot` | degrees, clockwise | 0 |
| `rx`, `ry` | 3D turn around X / Y, degrees (Putar 3D X / Y; card flips and tilts use these) | 0 |
| `skx`, `sky` | skew, degrees | 0 |
| `op` | opacity % | 100 |
| `mx`, `my` | mask centre offset from the layer centre, px | 0 |
| `mw`, `mh` | mask size, % of the layer size | 100 |
| `w`, `h` | box size px (shape, image); keyframes in `keys.w` / `keys.h`, the static value stays in the layer's own `w` / `h` field | layer `w` / `h` |

### Keyframes and curves

In the editor, changing a value never adds a ◆ by itself (`ops.ubahNilai`): with a ◆ of that property selected, only the selected ◆ change (one = becomes the typed value, and the panel field shows that ◆'s value via `ops.nilaiDi`; several = shifted by the difference), wherever the playhead is; with none selected, the ◆ at the playhead, or the base value when the property has no ◆; otherwise nothing changes and a message asks to pick a ◆. New ◆ only come from the ◆ buttons (K). The delete-◆ button / Shift+K removes only the selected ◆. Clicking a ◆ in the timeline only selects it (the playhead stays); double-click jumps to it.

```json
"keys": {
	"y": [
		{"f": 0,  "v": 400, "ease": {"type": "cubic", "i": 2, "p": [0, 0, 0.58, 1]}},
		{"f": 24, "v": 0,   "ease": {"type": "cubic", "i": 3, "p": [0.42, 0, 0.58, 1]}}
	]
}
```

- `f` is the frame and `v` the value. The `ease` of a key shapes the motion from that key to the next one, so the ease on the last key is unused.
- Before the first key the value holds at the first key. After the last key it holds at the last key.
- Each property has its own keys and curves: X and Y are separate. To share a curve, copy it.

Curve types. `i` is the preset index, or `-1` for custom values. `"rev": true` mirrors the curve.

| type | `p` | Presets (`i` = 0, 1, 2…) |
|---|---|---|
| `cubic` | `[x1, y1, x2, y2]` | 0 Linear `[0,0,1,1]`, 1 Ease In `[0.42,0,1,1]`, 2 Ease Out `[0,0,0.58,1]`, 3 Ease In-Out `[0.42,0,0.58,1]` (default), 4 Pelan-Cepat-Pelan `[0.62,-0.01,0.27,0.99]` |
| `bounce` | `{n: bounces, d: depth %, a: time to land %}` | `{2,30,45}`, `{4,70,35}`, `{7,90,25}` |
| `elastic` | `{n: swings, o: overshoot %}` | `{1.5,10}`, `{2.5,22}`, `{4,35}` |
| `cyclic` | `{m: back-and-forth count}` | `{3}`, `{5}`, `{7}` |
| `random` | `{A: strength %, f: density, s: seed}` | `{15,12,1}`, `{35,22,2}`, `{60,45,3}` |
| `steps` | `{n: steps}` | `{4}`, `{6}`, `{10}` |
| `esteps` | `{n: steps, o: springiness %}` | `{4,25}`, `{6,35}`, `{8,45}` |

Never write `ease.r`. The editor sets it only when a layer is cut.

### Camera: one Null per movement

- **Keyframes are chained on EVERY layer and setting** (not only 3D layers): one ◆ where the first movement starts, then one ◆ at the end of each further movement. Never a new start ◆ after a pause; the pause is shaped by the curve. A value that never changes = fixed value, no ◆. `alat/kunci.py` `rantai_layer(l)` turns any dense ◆ (e.g. from an old baked film) into chained ◆.
- Every camera movement is its own Null layer, chained in order: Gerak 1 → Gerak 2 → Gerak 3. The parent of each next Null is the previous Null.
- Content layers use the last Null of the chain as their parent.
- In the editor, "Jaga gerakan sesudahnya" (on by default, stored in the browser; turning it off by default was tried and rejected as worse) makes a hand edit to one Null's end value add the opposite change to the next Null IN TIME in the same chain (the one ending soonest after it, preferring one that already moves the same way; chain nesting order can be the reverse of time order, as in film-ios-adegan; the last move of a chain compensates nothing) (scale: divided by the ratio), so later moves stay put. The editor logs that compensation as a manual edit of the next Null too. Terminal edits are not compensated: when you change a Null's end value from the terminal, compensate the next Null yourself unless the user wants everything after it to shift.
- Name the Nulls `"Gerak N · <what it does>"`.
- Nulls only move: `x`, `y`, `z`, `scale`, `rot`. 3D turns, skew, effects, colour and opacity belong on the content layers.
- Tilting or flipping a layer = its own `rx` (Putar 3D X), `ry` (Putar 3D Y) and `rot` (Rotasi), applied in that order like CSS `rotateX rotateY rotateZ`, around the layer centre. There is **no Flip 3D effect** (removed: it did the same thing). A turning point away from the centre = extra `x`/`y`/`z` movement at the same frames.
- A camera that also turns its head (looks left/right/up/down) = a grup with `ruang3d: true` that holds the Null chain. On the grup: `rot`, `rx`, `ry` hold the turn; because the turning point must be at the camera's eye (1200 px toward the viewer) while layers turn around their centre, the grup also gets `x`/`y`/`z` movement that keeps the eye in place (offset = p − R·p, p = (0, 0, 1200)). Inside: one Null per movement, `x`, `y`, `z` = −camera position (Gerak 1 absolute with z + 1200, the rest as changes from where the previous one ended).
- To move the camera toward something, move the Null the opposite way (Null `x: -230` makes the scene slide left).

### Text (`type: "teks"`)

| Field | Meaning |
|---|---|
| `text` | `\n` starts a new line |
| `fontSize` | px |
| `fill` | text colour |
| `font` | family name of a font installed on the PC. The editor's list is at `GET http://localhost:3010/api/font`. Default `"Segoe UI"`. |
| `weight` | 100–900 (default 600) |
| `italic` | boolean |
| `align` | `left`, `center`, `right` |
| `spacing` | letter spacing, px |
| `lineHeight` | line height multiplier (default 1.2) |

### Image, video, audio

- Copy the file into `proyek/<slug>/media/` and use a path relative to the project folder: `"src": "media/photo.jpg"`.
- Image or video: `type: "gambar"` with `w`, `h`. For a video file add `"video": true`.
- Audio: `type: "audio"` with `src`, `start`, `end`.
- Audio and video can also have:
  - `volume`: % (100 = original; the preview cannot play louder than 100 in total, the export can)
  - `latar`: `true` = background sound (audio only). Its loudness is also multiplied by the project's `volumeLatar` (%, next to `duration`, default 100). The right panel shows a **Suara Latar** mixer for these layers when nothing is selected: one slider for all, one per sound. Write the files louder than needed and set `volumeLatar` to about 40, so the user has room to go up.
  - `fadeIn`, `fadeOut`: seconds
  - `offset`: frames of the file skipped at the start of the bar

### Mask

`"mask": {"on": true, "shape": "kotak" | "bulat", "radius": 0, "feather": 0, "invert": false}`. Position and size come from the `mx`, `my`, `mw` and `mh` properties, which can be keyframed. Example: a wipe that reveals a layer from the centre animates `mw` from 0 to 100.

### Code scenes (`type: "kode"`)

Use a code scene for anything the layer types cannot draw: phone-app UIs, typed chat, maps, charts, a whole Remotion film. The scene is one layer, so timing, cuts, Null camera, effects, mask and blend still work on it in the editor.

- Write the component in `proyek/<slug>/kode/<name>.tsx` with a **default export**. Only files directly inside `kode/` are scenes. Put helpers in subfolders and import them with relative paths.
- Layer: `{"type": "kode", "src": "kode/<name>.tsx", "w": <project width>, "h": <project height>, "base": {"x": 0, "y": 0, "z": 0}, "props": {...}}`. `props` is passed to the component.
- Time inside the component: `useCurrentFrame()` = frame − `start` + `offset`. When the editor cuts a code layer, the second part gets an `offset`, so the picture continues exactly.
- `useVideoConfig()` returns the project's size, fps and duration.
- `staticFile('x')` points to file `x` in the project folder. Put images and sounds there, e.g. `media/` or your own folders.
- Packages you can import: `react`, `remotion`, `zod`, and `@remotion/effects`, `google-fonts`, `layout-utils`, `media`, `motion-blur`, `noise`, `paths`, `shapes`. For another package, run `npm install <pkg>` inside `app/`.
- The editor preview reloads code changes by itself. `HtmlInCanvas` and `@remotion/motion-blur` need Chrome or Edge 149+ with `chrome://flags/#canvas-draw-element` (`edge://flags/...`) enabled for the preview. Export works without the flag.
- Check a frame quickly by exporting, or ask the user to look at the preview.

Bringing in an existing Remotion project (the editor never changes the original folder):
1. Copy its `src/` to `proyek/<slug>/kode/<name>/`, and the contents of its `public/` into `proyek/<slug>/`.
2. Write `kode/<entry>.tsx` that default-exports the main composition component with its default props, e.g. `export default (p) => <Film {...DEFAULTS} {...p} />`.
3. Give `proyek.json` the composition's width, height, fps and duration.
4. Add one code layer per scene. Each layer uses the same `src`, with `start`/`end` set to the scene's frames and `offset` equal to `start`. Name each layer after what the scene shows.

### A code film as one layer per scene, with the Isi Adegan panel (preferred)

One layer per element (below) gives hundreds of layers, which lag and crowd the timeline. Prefer this: each camera world becomes ONE code layer, the camera stays an editable Null chain, and texts and photos are edited in the right panel.
1. Give the film's `World` component a no-camera mode (a context holding the world name): it draws only that world, without camera or background, inside `<div style="position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d">`. The world origin is then the centre of the code layer. Elements keep their own 3D transforms, and the camera context still feeds distance fades.
2. Per world: a `ruang3d` grup (camera roll and head turns = Rotasi / Putar 3D X / Y on the grup, z = focal length) → Null chain "Gerak N" (x/y/z) → one code layer `{"src": "kode/adegan.tsx", "props": {"dunia": "<name>"}, "w": 1080, "h": 1080, "offset": start}`. Keep the layer at opacity 100, radius 0 and blend normal, or the browser flattens its 3D.
   - Camera keys: **one Gerak Null per movement, exactly 2 ◆ (start and end) per axis that moves**, with the curve between them fitted to the film (cubic-bezier x1 = 1/3, x2 = 2/3, y1/y2 by least squares). Keep the Gerak spans as the user sees them (one visible move = one Null); never cut a move into several Nulls to follow every bend in the code camera. The ends match the film exactly and the middle may drift; the user shapes it by editing that one curve.
   - 3D turns (head turns, tilt) always go on a layer as its own Putar settings with ◆, never inside the code. film-ios-adegan has no camera head turns.
   - **Every element the code tilts or turns in 3D (rx/ry/rz ≠ 0) becomes its own layer**, named `3D · <element> (<what it does>)`, so the user can edit it without code. It is a code layer `{"src": "kode/lapisan.tsx", "props": {"dunia", "nama", "w", "h"}}` that draws only that element (a "pick" context in the film's Layer component), under the same last Gerak Null, spanning the frames where the element shows. Its x/y/z, Skala and Opasitas are layer ◆, its tilt is the layer's own `rx`, `ry`, `rot` (the code turns in the same order X → Y → Z → scale, so the values copy straight over); a code transform-origin away from the centre p becomes extra x/y/z: p − R·(s·p) (`alat/putaran.py`). ◆ are **chained**: one ◆ where the first movement starts, then ONE ◆ at the end of each movement (the end of move 1 is the start of move 2; a new move begins after a pause or a change of direction). A pause between moves is shaped by the curve (free x1/x2, fitted to the film), never by extra ◆. A setting that never changes gets a fixed value, no ◆. Never add ◆ just to follow the film more closely. Record the values per frame from the code (a recorder context in Layer, `alat/rekam_elemen.mjs`), never guess them.
   - **Draw order:** fisheye and motion blur draw the scene into a canvas, which paints layers in timeline order, not by 3D depth. So siblings must sit in the code's draw order (the code writes far elements first; far = lower in the timeline). Split the world layer where 3D layers fall between its elements: each part is `kode/adegan.tsx` with `props.hanya` = the element names it draws, named by what they hold plus "(di belakang)" / "(di depan)", e.g. "Adegan 2a · Lirik (di depan)". Check with fisheye on.
   - Top level: all "Latar …" background layers at the bottom of the timeline, with the song (audio) as the very last layer.
3. Parts that are not one world stay separate code layers: transitions (a window showing another scene), a tilted map with its own camera, plus background Bentuk layers and the Layer Efek lens.
4. Editable content: the scene components wrap one provider that takes `cerita` (story texts by key), `lirik` (lines), and `ganti` (`{"photos/p1.jpg": "media/new.jpg"}`). Every image goes through one `gambar(path)` helper (staticFile with the replacement map).
5. `kode/isi.json` = `{"pakai": [code files that take these props], "folder": [{nama, a, b}], "lirikAsli": [...], "teks": [{kunci, nama, asli, tempat, elemen, di}], "lirik": [{baris, tempat, elemen, kata, potongan: [{a, b, di}], di}], "foto": [{file, di}], "elemen": [{tempat, nama, di}]}` with `di` = `{<folder nama>: {tampil: [[a, b], ...], letak: [{elemen, f}]}}`. Folders = the top-level Dunia grups in timeline order (plus any top-level scene that is not in a Dunia, named as in the timeline). The editor shows it as the **Isi Adegan** panel for code layers whose `src` is in `pakai`: one folder per Dunia, items sorted by first frame shown there; the folder under the playhead opens by itself and items whose `tampil` holds the playhead frame are highlighted and scrolled into view. Edits go to the props of ALL those layers (text edits into `teksDi`, see rule 7). Build `tampil`/`letak` by rendering the film once with an invisible marker on each text and logging the nearest element name per frame. For photos, inspect every visible local `<img>` via `currentSrc || src`; do not restrict detection to `photos/`. Normalize the preview URL to its project-relative path (remove the preview `/public/` prefix), accept supported local image files regardless of their asset folder, and ignore remote, `data:`, and `blob:` URLs. Aggregate repeated uses of the same normalized path into one `foto` entry with all visible locations, so replacing it updates every occurrence. Ensure all image components use the shared `gambar(path)` replacement helper; otherwise a listed photo may not respond to replacement. Do not guess visibility or locations.
6. **Split text = split columns (app rule, every project).** Whenever the film shows one lyric line in pieces, the Isi Adegan panel gives one input per piece. Each piece is its own numbered row ("Baris 4.1", "4.2", …) in the folders where it shows, with its own location chips (`potonganDi` in isi.json), and the pieces of one line stay in order. Never put pieces side by side as columns inside one row. A piece is any place where the words move to another place, another row, or another time. This includes text that only wraps onto the row below. The editor also shows the Isi Adegan panel when no layer is selected.
   - **Storage:** the user's pieces are joined with `" | "` in the `lirik` string. `" || "` marks where part b (the second place, `L.cut`) starts. `buildLines` appends an invisible mark (U+2060, `PISAH`) to the last word of each piece.
   - **Layouts:** the user's pieces are FORCED row breaks in every layout that has more than one row (`fitLines`, `twoRows`, `fitWords`, `bagianDari`). Each piece gets its own row, never a break inside a piece. When there are more pieces than the design's rows, the best piece breaks are chosen. A design that shows one lyric line in 2 rows means that line is split, so the video must show the pieces exactly as written in the panel, not only the panel. With no marks everything stays automatic. Width and length helpers ignore invisible marks (`tampak`). A new layout helper must follow the same rule (`celahBoleh` / `adaPotongan` / `ikutiPotongan`).
   - **Scan:** `alat/pindai_isi.mjs` renders the REAL project exactly as in the editor (Null cameras, manual edits, current `lirik` + `teksDi`; Layer Efek kept but its fisheye is computed in JS with the GPU formula, motion blur off) plus a logger layer on top; `alat/pindai-awal.js` (loaded first) makes STORY and buildLines add invisible markers. Something counts as shown only when it is VISIBLE in the preview frame: not hidden, opacity ≥ 0.08, inside the frame after the lens and after clipping by overflow containers, with at least half of a text's width and height (a fifth of a photo's area) inside. The panel's green highlight uses these ranges, so it only marks what the preview shows. Occlusion by things in front is NOT checked (elementsFromPoint gave unstable results). Each word's box is measured per place. Within one place, word j and the next shown word are a split when, in most frames (min 3), they are not side by side on the same row, or they are side by side in fewer than 3 frames and not more often than apart (a glimpse of both together, e.g. while a card folds back, does not merge two fields). Words never shown in between join the next piece; words never shown in that place are not part of its fields.
   - **isi.json:** one lyric item per (line, place) with `kata` (that place's words when scanned) and `potongan` (word ranges `[a, b)` + where/when each shows). Never write these by hand. Rescan (`node alat/pindai_isi.mjs` + `python alat/buat_isi.py`) after scene changes.
   - **Code files:** the code files that take panel content (`pakai`) are every `kode/*.tsx` that wraps its scene in `Film`. They are found automatically, so no layer shows stale text.
7. **Every place has its own text (app rule, every project).** When the same lyric or story text shows in several places (elements), each place is its own field in the Isi Adegan panel, and editing one never changes another. A place key is `"<dunia>/<elemen>"` (nearest World `nama` + nearest element `data-nama`).
   - **Storage:** props `teksDi: {<place>: {lirik: {<line index>: text}, cerita: {<STORY key>: text}, rentang: {<line index>: [[a, b], ...]}}}` on all `pakai` layers, next to the shared `lirik` / `cerita` (the starting text of every place). `rentang` = word ranges of that place's fields after a panel edit. A panel edit marks every field boundary of that place with " | " and always writes " || " for part b, so the place keeps its rows and its a/b split.
   - **Film:** `Film` (kode/bantu/film.tsx) renders the scene once normally, plus once per place that has its own text (`Tampak` context: in that copy only that place is visible, in the main copy that place is hidden). The copy's element is moved with a React portal (`TempatSalinan` context, core.tsx `useSalin`) into an empty `display: contents` spot right after the hidden original in the main copy, so its position, 3D and front/back order are exactly the original's: things in front of it still cover it. Never draw a copy as a layer on top of the whole scene; that made a card's lyrics show through the Pinterest feed in front of it. Lyrics come from `LyricsProvider` per copy; `STORY` is a Proxy that reads the copy's `CeritaDi` context with React `use` during render. Pass `elemen` (which place keys the layer can draw) so no extra copies are made. Layer/Layar read `DuniaIni` (set by World) to build their key.
   - Photos (`ganti`) stay shared.
   - **Added words always show (app rule, every project).** A scene is often built for a set number of words (e.g. 3 words animated in), but the user can type more in the panel, and every word must still show. The film keeps the sung timing and only squeezes a part (a / b) when its last word would come after its place is gone. `alat/batas.mts` (run by `buat_isi.py` after every scan) writes `kode/ios/data/batas.json`: per place, line and part, the latest onset for the last word = last frame the place is visible − the place's own delay (scan: when the last word first shows − its onset) − time to type / show that word, never earlier than the current onset, so texts that already fit keep exactly the same timing. Parts that show before they are sung (static text, e.g. a card) get no limit. `buildLines(texts, batas)` squeezes the part's onsets linearly into that limit; `Film` gives each place copy its own limits (`BATAS_TEMPAT[place]`), the main copy `BATAS_SEMUA`. A new scene needs nothing extra as long as it times words with `L.on` / `L.g`; layouts must also fit any word count (`fitWords` etc., never a fixed number of slots). Test: copy `proyek.json`, add words to every field, scan the copy with `PINDAI_PROYEK=<copy> PINDAI_HASIL=<out> node alat/pindai_isi.mjs`, and check that every word of each part shows in its place.
8. **Elemen tab: move / scale any element (app rule, every project).** The Isi Adegan panel has two tabs: **Teks & Foto** (rules 5-7) and **Elemen** (every named element the scan saw visible, `isi.elemen`, per Dunia folder). Opening an element shows a mover like Pindah & Transformasi: X, Y, Z (px) and Skala (%), typed fields + Jog + drag pad, plus "Kembalikan ke posisi asli". It writes props `aturDi: {"<dunia>/<elemen>": {x, y, z, s}}` on ALL `pakai` layers (default values 0 / 100 are not stored). The film adds it on top of the element's own position and animation for the whole film: core.tsx `AturDi` context (provided by `Film`), `Layer` adds x/y/z and multiplies s, `Layar` adds x/y and s (no z); inside a "3D · …" layer box (PilihLapisan) it is a CSS transform. Selecting a row in either tab (clicking it; again outside its fields = release) gives it a thick green box (`.isirow.pilih`, different from the thin "shown now" box) and outlines the thing in the preview (`TandaPreview`, editor only, not exported): an element = its whole box, a text / lyric field = only that text in that place, a photo = every visible `img` with that file. Boxes are measured every animation frame from the DOM and mapped through the Layer Efek fisheye (same formula as the scan). Clicking in the preview still selects / drags layers as before (a click-in-preview-to-find-the-field version was tried and rejected as hard to use). The scan records elements as visible with a fifth of their area, or a fifth of the frame for big backgrounds. A new scene must give its elements `data-nama` / `data-dunia` (Layer/Layar do) and read `AturDi`.

Worked example: `proyek/film-ios-adegan/`. `alat/jadikan_adegan.py` builds `proyek.json` from `alat/dasar.json`. `alat/pindai_isi.mjs` + `alat/buat_isi.py` build `kode/isi.json`. 85 layers (world parts + 21 `3D ·` element layers + camera Nulls) instead of 814, and the preview plays at about 58 fps.

### Making a code film editable, one layer per element

A whole film as one code layer is not editable. Split it so every element (panel, photo, bubble, lyric line, icon) is its own layer:
1. Each element = a code layer that draws only that element, centred in its box. Its position, rotation, scale and opacity are keyframes in the editor, so the user can change them.
2. The camera becomes the Null chain above, inside a `ruang3d` grup per camera world (roll and head turns on the grup as Rotasi + Putar 3D X / Y). Element tilts become the element layer's own `rx`, `ry`, `rot`.
3. Full-screen effects (lens, fisheye, motion blur, vignette) become one Layer Efek (`type: "efek"`) at the top, not a code layer.
4. Get the numbers from the code instead of guessing: record every element's values per frame and turn them into keyframes. Each segment between two keys is a cubic curve `{"type": "cubic", "i": -1, "p": [0.3333, y1, 0.6667, y2]}` (x1 = 1/3 and x2 = 2/3 make time linear, so y1/y2 set the start and end speed exactly). Add keys only where the error passes a small tolerance.
5. Check by rendering the same frames from the original and from the editor project, and comparing them.

6. Then break each element's code layer into real layers. The user wants Bentuk / Teks / Gambar layers, not code. Keep a code layer only for what plain layers truly cannot draw (a route line on a map, a window that shows another scene).
   - Scan the element's DOM every frame (Remotion `renderFrames`, concurrency 1, jpeg + `onFrameBuffer` so images load; wait for `document.fonts.ready`). Per node record the visual rect, accumulated scale, background, gradient, border, radius, box-shadow, opacity, overflow, mask-image, text lines with font settings, image src, and svg markup. Turn off any sharpness wrapper (zoom + scale) so the DOM stays the same across frames.
   - Build: the element layer becomes a `datar` grup; boxes → Bentuk (children inside when they have visual children, `clip` when overflow is hidden, `clip: false` for rounded boxes that are not hidden); wrappers without a look pass their opacity down; text → Teks (merged pieces; growing text → Ketik effect; colour change → a second "(nyala)" layer that fades in, the first one hidden once the second is full); text-shadow glow → Glow; box-shadow → Bayangan; `img` → Gambar; static svg → Gambar from a written `.svg` file (keep CSS mirror transforms); moving svg → grup of parts with keys; a radial-gradient mask → `bulat` mask with feather.
   - Camera keys: put ◆ at the code's own key frames (`camPath` keys) and compute each segment's curve from the same monotone cubic, so there are few keys and the motion is identical; add keys only where the code is not exactly that curve.
7. Compare frames of the original and the rebuilt project (mean pixel difference and a side-by-side image) and fix the builder, not the output.

Worked example: `proyek/film-ios-edit/` (the iOS film). `alat/rekam.mjs` records, `alat/susun.py` builds the layers, `kode/adegan1.tsx` draws one element. `kode/bongkar.tsx` + `alat/bongkar.mjs` scan an element's DOM, `alat/bangun.py` turns a scan into real layers, `alat/kunci.py` holds the keyframe baking, and `alat/jadikan_asli.py` runs it all from `alat/dasar.json` (lens → Layer Efek, scanned elements → folders, camera ◆ at the code's points, timeline order).

## Effects

Number settings go in `base` / `keys` as `"<id>.<k>"`; the others go in `set`.

| type | name | settings (k: kind, default) |
|---|---|---|
| `blur` | Gaussian Blur | `kuat` px, 6 · `arah`: `semua` / `h` / `v` |
| `glow` | Glow | `ukuran` px, 18 · `kuat` %, 75 (up to 200) · `warna` colour, `#ffffff` |
| `bright` | Kecerahan & Kontras | `terang` %, 120 · `kontras` %, 100 |
| `sat` | Saturasi | `sat` %, 150 · `abu` (black-and-white) %, 0 · `sepia` %, 0 |
| `hue` | Geser Warna | `sudut` °, 40 · `balik` (negative) %, 0 |
| `bayang` | Bayangan (box-shadow) | `x` px, 0 · `y` px, 12 · `blur` px, 30 · `sebar` px, 0 · `kuat` %, 60 · `warna` colour, `#000000` · `dalam`: switch, false (inset). One effect per shadow. |
| `ketik` | Ketik (text only) | `huruf`: number of letters shown · `tahan`: switch, true (hidden letters keep their space, for left-aligned text; false for centred text so it grows from the middle) |
| `ombang` | Ombang-ambing (Layer Efek only) | `kuat` 1 · `cepat` 1 |
| `fisheye` | Fisheye (Layer Efek only) | `kuat` 1 · `diputar`: switch, true (also while playing in the preview) |
| `mblur` | Motion Blur (Layer Efek only) | `sudut` 180 · `sampel` 8 · `diputar`: switch, true (off = never drawn in the editor preview, playing or paused; export always has the blur). On busy scenes the paused preview can pile up leftovers of the blur copies (browser glitch, never in the export): turn the switch off |
| `vignette` | Vignette (Layer Efek only) | `kuat` %, 60 · `ukuran` %, 55 · `warna` colour |

Example: a card that flips left-right from 0 to 180° over one second (layer setting, no effect):
```json
"keys": {"ry": [{"f": 0, "v": 0, "ease": {"type": "cubic", "i": 3, "p": [0.42, 0, 0.58, 1]}}, {"f": 60, "v": 180}]}
```

## Recipes

Text that fades and slides up (frames 0–18):

```json
{"id": "L4", "type": "teks", "name": "Judul", "parent": "L3", "text": "Halo", "fontSize": 96, "fill": "#ffffff",
 "base": {"x": 0}, "keys": {
	"op": [{"f": 0, "v": 0, "ease": {"type": "cubic", "i": 2, "p": [0, 0, 0.58, 1]}}, {"f": 18, "v": 100, "ease": {"type": "cubic", "i": 3, "p": [0.42, 0, 0.58, 1]}}],
	"y":  [{"f": 0, "v": 80, "ease": {"type": "cubic", "i": 2, "p": [0, 0, 0.58, 1]}}, {"f": 18, "v": 0, "ease": {"type": "cubic", "i": 3, "p": [0.42, 0, 0.58, 1]}}]
}}
```

Camera zoom-in on its own Null (frames 30–60). Insert it after the current last Null, then make the content layers its children:

```json
{"id": "L5", "type": "null", "name": "Gerak 2 · Zoom ke judul", "parent": "L3",
 "keys": {"z": [{"f": 30, "v": 0, "ease": {"type": "cubic", "i": 4, "p": [0.62, -0.01, 0.27, 0.99]}}, {"f": 60, "v": 300, "ease": {"type": "cubic", "i": 3, "p": [0.42, 0, 0.58, 1]}}]}}
```

Bounce landing: give the falling key `{"type": "bounce", "i": 1, "p": {"n": 4, "d": 70, "a": 35}}`.

## Rules

- Keep each element as its own named layer. Never put several elements into one layer.
- Every number stays a typed value. Do not invent fields that are not listed here.
- After a change, tell the user what changed in plain words, and export only when they ask.

## Struktur proyek baru, ekspor halus, dan elemen (2026-12-17)

- **Folder proyek baru** (dibuat editor): `proyek.json`, `editan-manual.json`, `media/`, `kode/adegan/` (satu file aktif per adegan), `kode/cadangan/` (otomatis), `pratinjau/` (HTML pratinjau), `alat/` (skrip bantu), `arsip/` (versi lama, tidak dimuat; `arsip/proyek-json/` = cadangan proyek.json otomatis), `dokumentasi/`. Letakkan file baru di folder yang sesuai, jangan di akar proyek. Folder aset yang dimuat kode lewat `staticFile` (misalnya `photos/`, `snaps/`) boleh tetap di akar karena path-nya tertulis di kode.
- **Cadangan kode**: tiap file di `kode/adegan/` yang berubah dicadangkan ke `kode/cadangan/<adegan>/<adegan>-v012-<tanggal>-<jam>.tsx`. Simpan beruntun dalam 10 detik = satu versi; maksimal 30 versi. Pulihkan lewat `POST /api/kode/pulihkan?slug=<proyek>` dengan `{"backup":"kode/cadangan/..."}`.
- **Ekspor lambat atau gagal "timeout"** (diukur 2026-12-28, RTX 2050 4 GB, film 1080x1080 dengan Fisheye + Motion Blur 8 sampel):
  - Motion Blur menggambar tiap frame sebanyak jumlah sampelnya. Cek dulu apakah ia menyala di Layer Efek; sering terlupa karena `diputar` mati di preview.
  - 3 tab paling cepat (±1,6–1,9 frame/detik), 5 tab sudah lebih lambat. Mode otomatis memakai paling banyak 3 kalau Fisheye / Motion Blur menyala.
  - `kanvasCpu` (flag `disable-accelerated-2d-canvas`) dulu selalu menyala dan membuat satu frame 5–9 detik. Sekarang mati. Huruf rusak (berlubang, pucat, tertukar seperti LL jadi EE) muncul lagi di Love Story: Motion Blur menggambar tiap huruf 16 kali per frame dan simpanan huruf Chrome di kartu grafis penuh. Karena itu kanvas CPU sekarang otomatis kalau ada Motion Blur, dengan paling banyak 3 tab (4 tab ke atas menghabiskan RAM 16 GB). Yang sudah dicoba dan gagal: browser baru tiap 120 frame, Skia Graphite, miring perspektif di adegan atau di hurufnya. Potongan pendek dan render diam (`npm run frame`) TIDAK memperlihatkan bug ini: periksa huruf dari MP4 jadinya, diperbesar.
  - Kalau proses render dihentikan dari luar, pesannya "Page crashed!". Itu akibat dihentikan, bukan sebabnya.
- **`halus`** (bawaan mati, h264/h265): tahap tambahan sesudah render, perantara ProRes dari frame PNG lalu `gradfun`, supaya fade dan gradasi gelap tidak bergaris. Butuh ffmpeg penuh (`MOTION_FFMPEG`, PATH, atau WinGet); kalau tidak ada, jalur biasa dipakai.
- **Putar per elemen** (`aturDi`): selain `x, y, z, s`, ada `r` (putar Z), `rx`, `ry` (derajat). Dipakai oleh `Layer`/`Layar` di `kode/ios/v3/core.tsx`.
- **Geser satu item** (teks / lirik / foto): kunci `aturDi` diawali `~` (`~<kunci baris>`), isinya `x,y,z,s,r` + `j` (jenis), `c` (teks atau path foto yang dicari) dan `e` (elemen pemilik `<dunia>/<nama>`). `kode/bantu/penggeser.tsx` (dipasang di `Film`) mencari node-nya di DOM dalam kotak elemen itu dan menggesernya lewat CSS `translate/rotate/scale`. Kunci tanpa `~` menggeser seluruh elemen beserta isinya.
- **Panel kanan**: tiap bagian (Pindah, Isi Adegan, Warna, Border, Efek, Blending, Mask, Suara) berdiri sendiri: bisa dilipat dan urutannya digeser lewat pegangan ⠿ (disimpan di browser).

## Pustaka adegan app: Teks, Gambar, Elemen, Lirik (2026-12-17, branch mekanisme-app)

Adegan kode memakai `import {Elemen, Teks, Gambar, TeksBerwaktu} from '@motionstudio/adegan'` (jalan di editor dan di render). Komponen ini mendaftar ke panel kanan (Isi Adegan) otomatis; tidak ada skrip pindai dan tidak ada `isi.json`.
- `<Teks id label>teks</Teks>`, `<Gambar id label src="media/x.png"/>`, `<Elemen id label>...</Elemen>`: `id` unik di satu proyek (mis. "adegan1/judul"). Panel mengubah teks, mengganti foto, dan menggeser/memutar/menskalakan tiap item sendiri-sendiri.
- Hasil edit disimpan SEKALI di `proyek.json` → `isi` (kunci = id item), bukan di props layer. Jangan salin ke props layer.
- Teks yang tidak bisa dibungkus komponen (teks SVG, ukuran huruf dihitung dari teks): `useTeks(id, asli)`, `useGambar(id, asli)`.
- Kerangka sendiri (mesin 3D film): `useEditItem` (item + geseran), atau `useKumpul()` + `<KumpulProvider>` di elemen dan `bacaItem(...)` saat render di bawahnya.
- Panel kanan menampilkan isi SELURUH video: folder per folder timeline (nama dari bagian pertama id, mis. `Spotify/...` → "Dunia Spotify") → kelompok per Elemen → teks/lirik/foto di dalamnya. Daftarnya dibuat server (`POST /api/daftar-isi`, render kecil seluruh video, ±3 menit untuk film 40 dtk) ke `pratinjau/daftar-isi.json`; tombol Perbarui sesudah kode adegan berubah. Kelompok = `Elemen` yang membungkus; kerangka sendiri memakai `<IndukProvider id="dunia/elemen">`. Item yang hanya bisa ditemukan saat pendataan: cek `useCatatIsi()`.
- Lirik berwaktu: `proyek.json` → `lirik: [{teks, waktu: [frame mulai tiap bagian], akhir}]`; adegan memakai `<TeksBerwaktu baris={i} mode="naik|ketik"/>` atau `useLirik()`; teksnya diedit di panel (bagian Lirik, `isi["lirik/<i>"]`).
- Lirik yang digambar sendiri (lewat `useLirik()`): bungkus gambarnya dengan `<ElemenLirik baris={i}>` supaya barisnya bisa digeser / diputar / diskalakan dari panel (Lirik lagu → Geser / skala). `TeksBerwaktu` sudah begitu sendiri.
- `pasang-manual --dari` membawa `isi` (teks, foto, dan letak dari panel) dari proyek.json yang sekarang, jadi pembangun ulang tidak menghapus ketikan pengguna.
- Film iOS memakai semuanya: elemen id "Dunia/Nama", teks cerita id "Dunia/Elemen/kunci", foto id "foto/<path>", lirik per tempat "lirik/Dunia/Elemen/<baris>". Aset film ada di `media/` (foto, peta, a5, cuplikan, tiktok). Skrip `alat/` lama (jadikan_adegan dll) JANGAN dijalankan ulang: akan menimpa Null yang sudah disetel tangan.
- Skrip stills dan alat di proyek harus punya alias webpack '@motionstudio/adegan' → app/src/adegan/index.tsx (lihat alat/diam.mjs).

## Alat app: pratinjau frame, rekam gerak, props berskema (2026-12-17)

- **Pratinjau frame:** `npm run frame -- <proyek> 0,120,300 [skala]` (di folder app) → JPG di `proyek/<nama>/pratinjau/frame/fNNNNN.jpg`. Pakai ini untuk mengecek hasil tanpa ekspor video.
- **Rekam gerak:** `npm run rekam -- <proyek> <id-item> <id-layer-tujuan> [dari] [sampai] [tiap]` mencatat letak satu item pustaka adegan (id `Teks`/`Gambar`/`Elemen`) pada tiap frame, lalu menulis keyframe X, Y, Skala, Rotasi (kurva Linear, sudah disederhanakan) ke layer tujuan di `proyek.json`: layer itu jadi mengikuti item. Letak item diukur relatif ke panggung, rotasi hanya dari transform item itu sendiri (bukan induknya). Layer tujuan harus DI ATAS adegan kode di daftar layer, kalau tidak tertutup latar adegan.
- **Props berskema:** file adegan boleh menulis `export const skema = {nama: {jenis: 'angka'|'teks'|'centang'|'warna'|'pilih', nilai: <bawaan>, label?, min?, max?, pilihan?}}`. Panel kanan (bagian Warna & Isi pada layer kode) membuat kolom isian dari skema itu; nilai sama dengan bawaan tidak disimpan di props. Komponennya membaca props seperti biasa dan memberi bawaan sendiri.
