[![Support me](https://img.shields.io/badge/%E2%99%A5%20Support%20me-ff5e5b?style=for-the-badge)](https://sociabuzz.com/ewrofficial/tribe)

<p align="center">
  <img src="docs/banner.png" alt="MotionStudioEditor: layers, keyframes and motion curves on your PC, built on Remotion" width="100%">
</p>

<p align="center">
  <b>English</b> · <a href="README.id.md">Bahasa Indonesia</a>
</p>

<p align="center">
  <a href="https://www.remotion.dev"><img alt="Built on Remotion" src="https://img.shields.io/badge/built%20on-Remotion%204-0b84f3?style=for-the-badge"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-3ee0a1?style=for-the-badge">
  <img alt="Node.js 20+" src="https://img.shields.io/badge/Node.js-20%2B-a9adc6?style=for-the-badge">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-eef0f7?style=for-the-badge">
</p>

MotionStudioEditor is a video editor with layers, keyframes and motion curves, in the spirit of Alight Motion, made for the PC. It runs in your browser, keeps every project on your own computer, and exports MP4, GIF, ProRes, stills or audio. The interface is in Indonesian; the labels in bold below are the ones you will see on screen.

> [!NOTE]
> **Built on [Remotion](https://www.remotion.dev).** Every frame in the preview is a Remotion composition played by the Remotion Player, and every export goes through the Remotion renderer. Because of that you can drop a React/Remotion component into a project as its own layer and keep editing its timing, camera and effects in the editor. Thank you to Jonny Burger and the Remotion contributors.

## Highlights

### A full studio in the browser

Preview on top, layers and keyframes in the timeline below, settings on the right. Projects save themselves as you work.

<p align="center"><img src="docs/screenshots/studio.png" alt="The studio: preview, timeline with layers and keyframes, settings panel" width="88%"></p>

### Turn layers in 3D

Every layer has **Rotasi**, **Putar 3D X** and **Putar 3D Y**. Give them keyframes and a card flips, tilts and settles flat. Type a value, drag the "Seret di sini" pad, or use the ruler slider under each number.

<p align="center"><img src="docs/screenshots/putar-3d.png" alt="Rotation, 3D Turn X and 3D Turn Y with keyframes" width="88%"></p>

### Seven kinds of motion curve

Cubic Bezier, Bounce, Elastic, Cyclic, Random, Steps and Elastic Steps. Drag the handles, pick a preset, or mirror the curve with **Balik**. X and Y each have their own curve.

<p align="center"><img src="docs/screenshots/kurva.png" alt="Curve editor with a cubic Bezier ease" width="88%"></p>

### Camera moves with Nulls

One Null per camera move, chained one after another. Move a Null and the whole scene follows. Cutting a Null in two keeps the motion exactly the same. With **Jaga gerakan sesudahnya** on (the default), changing a value on one Null no longer drags every later move with it: the next Null that moves the same way gets the opposite change, so everything after it stays where it was. One Ctrl+Z undoes both.

A Null's bar has its own start and end, like any other layer. Its ◆ can sit or be dragged outside the bar and still drive the camera; they just show dimmed. Dragging a bar edge only makes the bar longer or shorter. Hold **Alt** while dragging an edge to stretch or squeeze the whole move instead.

<p align="center"><img src="docs/screenshots/kamera-null.png" alt="Two camera Nulls chained in the timeline" width="88%"></p>

### Keyframe tools in one place

The buttons under the preview sit in three groups: **Potong** (cut), **Keyframe** and layer tools. Add a keyframe (K), delete the keyframes at the playhead (Shift+K), copy all of a layer's keyframes and paste them onto another layer. Right-click a single ◆ in the timeline to delete just that one. Right-click a layer (its name or its bar) for **Salin keyframe** and **Tempel keyframe**: copy all of its ◆ with their curves, then paste them onto another layer from the playhead. Hover a button to see its full name.

Click a ◆ in the timeline to select it. The playhead jumps there. The right panel keeps its usual menu (Pindah & Transformasi, Warna & Isi, ...; for a Null: Gerakan Kamera), but menus that don't hold that setting turn grey. Inside the menu only the selected setting can be changed, and its value box edits that ◆. Every keyframed setting has a small curve icon next to its ◆ that opens the motion curve. With several ◆ selected the curve goes to all of them. Shift+click adds more ◆, clicking a row name such as "◆ Y" selects that whole row, and **Pilih semua ◆** (Ctrl+A) selects every ◆ of the layer. Drag any selected ◆ to move them all, and press Delete to remove them. Each ◆ has a click area a bit larger than it looks, and a click that misses (an empty spot in a ◆ row or the timeline) only clears the ◆ selection: the layer stays selected and its ◆ rows stay open. Esc clears the ◆ selection; a second Esc deselects the layer and closes its rows.

<p align="center"><img src="docs/screenshots/keyframe.png" alt="Cut, Keyframe and Layer button groups above the timeline" width="88%"></p>

### Export like Remotion Studio

Pick a still image, a video or audio only. Then choose the format (MP4 H.264/H.265, WebM VP9, MOV ProRes, GIF, PNG/JPEG, MP3/WAV/AAC), the frame range, quality, scale and more in tabs, much like Render in Remotion Studio. The whole range is rendered in one Remotion pass. You can start several renders: they wait in a queue that shows the frame count and the time left, and each one can be cancelled or rendered again. The last settings are remembered per project.

<p align="center"><img src="docs/screenshots/ekspor.png" alt="Export window with format, file name and frame range" width="88%"></p>

### Every edit is saved and survives terminal edits

A small **✓ Tersimpan** note in the corner tells you what just changed. Everything you change by hand is also logged, so when a project is rebuilt or edited from the terminal, your hand edits are put back and a notice tells you which ones were overwritten.

<p align="center"><img src="docs/screenshots/tersimpan.png" alt="Small saved notice in the corner of the preview" width="50%"></p>

### Eight layer types

Null (camera move), Shape, Text, Image & Video, Audio, Group, Code Scene and Effect Layer (effects for the whole video).

<p align="center"><img src="docs/screenshots/tambah-layer.png" alt="Add Layer menu with the eight layer types" width="88%"></p>

---

## Tutorial: a camera move in four steps

### 1. Add a Null

Press **+** in the corner of the timeline and choose **Null · Gerakan Kamera**. The new Null joins the end of the camera chain.

<p align="center"><img src="docs/screenshots/tutorial/kamera-1.png" alt="Step 1: Add Layer menu with Null highlighted" width="88%"></p>

### 2. Set the start keyframe

Move the playhead to where the move begins (2), open **Gerakan Kamera** in the right panel and press ◆ under X (1).

<p align="center"><img src="docs/screenshots/tutorial/kamera-2.png" alt="Step 2: keyframe button under X and the playhead at frame 0" width="88%"></p>

### 3. Set the end value

Move the playhead to where the move ends (2) and type the new value (1). A second ◆ appears by itself and the scene slides.

<p align="center"><img src="docs/screenshots/tutorial/kamera-3.png" alt="Step 3: X typed as -300 at frame 60" width="88%"></p>

### 4. Shape the motion

Click the line between the two ◆ in the timeline (1). The curve editor opens on the right (2). Pick a preset or drag the handles.

<p align="center"><img src="docs/screenshots/tutorial/kamera-4.png" alt="Step 4: the line between two keyframes and the curve editor" width="88%"></p>

## Tutorial: export a video

### 1. Open the export window

Press **Ekspor…** at the top right.

<p align="center"><img src="docs/screenshots/tutorial/ekspor-1.png" alt="The Export button at the top right" width="88%"></p>

### 2. Choose and start

Pick the kind of output (1) and the frame range (2), then press **Render video** (3).

<p align="center"><img src="docs/screenshots/tutorial/ekspor-2.png" alt="Export window: output type, end frame, start button" width="88%"></p>

### 3. Done

The queue at the top left shows the progress. When the render is done, **Tampilkan di folder** opens the file in File Explorer and **Render ulang** runs it again with the same settings.

<p align="center"><img src="docs/screenshots/tutorial/ekspor-3.png" alt="Render queue with a finished render and Show in folder" width="88%"></p>

---

## Install

You need [Node.js](https://nodejs.org) 20 or newer and [Git](https://git-scm.com).

```bash
git clone https://github.com/EEDTAN/MotionStudioEditor.git
cd MotionStudioEditor/app
npm install
npm run dev
```

Then open **http://localhost:3010**. On Windows you can double-click `Buka MotionStudioEditor.bat` instead. It runs `npm install` on each launch to keep dependencies in sync, including newly added packages, then opens the editor.

On the first export Remotion downloads a browser for rendering (about 100 MB) into the `app` folder. Later exports start right away.

**Already use Remotion?** That is fine. Remotion is installed per project in `node_modules`, so this editor uses its own copy (4.0.548) and leaves your other Remotion projects alone. The port is different too: Remotion Studio usually runs on 3000, this editor on 3010.

## Keyboard

| Key | Action |
|---|---|
| Space | Play / pause |
| ← → | One frame back / forward |
| Home / End | Go to start / end |
| S | Cut in two at the playhead |
| [ / ] | Cut left / cut right |
| K | Add keyframe at the playhead |
| Shift+K | Delete the layer's keyframes at the playhead |
| Right-click ◆ | Delete that one keyframe |
| Click ◆ / Shift+click ◆ | Select a keyframe / add it to the selection |
| Ctrl+A | Select all keyframes of the layer |
| Delete (with ◆ selected) | Delete the selected keyframes |
| Esc | Clear the keyframe selection; press again to deselect the layer |
| Ctrl+D | Duplicate layer |
| Delete | Delete layer |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| - / = | Zoom the timeline out / in |
| Shift + wheel | Step frames |
| Ctrl + wheel | Zoom the timeline |

## More features

- **Fling the timeline**: drag it fast and let go, and it keeps gliding and slows to a stop, like scrolling on a phone. Click to stop it. Hold still before letting go to stop on an exact frame.
- **Masks**: box or circle, soft edge, invert. Position and size take keyframes.
- **Colour**: solid, linear or radial gradients with many stops. Images can fill their box.
- **Border & shadow**, **blending & opacity**, and groups that tilt as one flat card.
- **Effects**: Gaussian Blur, Glow, Shadow, Typewriter, Brightness & Contrast, Saturation, Hue Shift. Every number setting takes keyframes and curves.
- **Effect Layer** for everything below it: camera shake, fisheye, motion blur and vignette, plus colour and blur.
- **Fonts** from every font installed on your PC, plus Inter. Weight, italic, alignment, letter and line spacing.
- **Audio and video**: volume and fade in/out. Audio marked as background sound gets its own mixer (**Suara Latar**): one slider for all, one per sound.
- **Code scenes**: write a React/Remotion component in `proyek/<name>/kode/` and it becomes a layer. Its timing, cuts, camera Nulls, effects and masks stay editable in the editor. A project can also have a **Scene Content** panel, where text and photos inside a code scene are swapped from the right panel, grouped per world and following the playhead.

## Edit from the terminal

Each project is one file, `proyek/<name>/proyek.json`, holding layers, keyframes, curves and effects. You can change it outside the editor. If the editor is open, the change shows up in the preview in about a second and can be undone with Ctrl+Z.

This repo ships a skill for [Claude Code](https://claude.com/claude-code) in `.claude/skills/motionstudio/SKILL.md` with the file format, the camera rules and recipes, plus three guides from finished films: `gerak-hidup.md` (motion that does not feel stiff), `kolase.md` (paper-collage and lyric films) and `bug.md` (bugs that already happened and how to prevent them).

```bash
cd app
npm run ekspor -- <project-folder>
# with settings, the same as the Export window:
npm run ekspor -- <project-folder> '{"codec":"gif","dari":0,"sampai":120,"tiapN":2,"skala":0.5}'
# put your hand edits back after a rebuild:
npm run pasang-manual -- <project-folder>
```

## Folders

| Folder | Contents |
|---|---|
| `app/` | The editor (Vite + React + TypeScript) and the project server (`app/server/proyek.mjs`) |
| `proyek/` | Your projects (not in Git) |
| `ekspor/` | Exported files (not in Git) |
| `docs/mockup/` | The first design sketch in one HTML file |
| `docs/` | Banner and screenshots for this README |

## Notes

- The font list and the "Tampilkan di folder" button are Windows only for now. Everything else runs wherever Node.js runs.
- All project files stay on your computer. The editor sends nothing to the internet.

## Credits and license

- **[Remotion](https://www.remotion.dev)** by Jonny Burger and contributors is the base of this editor: scene composition, the Player for the preview and the renderer for export. It is used as a normal npm package and its code is not changed.
- Remotion has its own license. It is free for individuals and small companies; larger companies need a company license. Read [remotion.dev/license](https://www.remotion.dev/license) before using this editor for company work.
- MotionStudioEditor's own code: [MIT](LICENSE) © EEDTAN
