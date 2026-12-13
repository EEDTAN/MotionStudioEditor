# Living motion: read before designing or rebuilding any scene

New scenes kept coming out stiff ("kaku"). On 2026-12-13 the user rejected seven X3 versions of film-ios-adegan in a row, all built from scratch: Health/ECG, Home widgets, coloured tile stage, Camera app, Notes ×2, widget hole. They shared the same faults: a flat layout on one depth, a camera that moves, stops, then moves again, everything appearing at once or strictly one after another, and nothing alive between the actions.

The scenes the user accepted share the traits below. They come from film-ios-adegan `kode/ios/v3/`: X1 Weather → Home → Spotify, X2 Spotify player → Pinterest, Maps, X3 DM, X4 Control Center. Before writing a new scene, open the accepted scene closest to it and reuse its helpers and numbers instead of inventing a new flat layout. The helpers are `lib/motion.ts` (`spr`, `prog`, `E`, `SPRING`, `path`), `Bob`, `rise()`, and pop staggers.

## 1. The camera never parks

- **One continuous path.** Start the next move before the previous one ends, overlapping by at least a third of the shorter move. In x1/home.tsx the pan toward L1 b starts before the zoom-in has finished ("so the camera never stalls").
- **Axes don't stop together.** In x4/shot.tsx, y and z never stop on the same frame, so the eye always drifts. Reversals in x or z fall on keys where y is still moving.
- **Holding on a lyric = a slow drift, never a dead hold.** Use a dolly of a few percent of the distance, or a pan that follows the typing (DM: start close on the first word, then a separate Null pans right as the letters grow). The camera follows the lyric tempo: it drifts slowly while a line is sung and makes its real moves in the gaps.
- **Curves.**
  - Line change: slow → fast → short brake. Use `E.inBrake`, or bezier (0.62, -0.01, 0.27, 0.99).
  - Rise onto a lyric: bezier (0.57, 0.03, 0.22, 1).
  - Zooms: ease in log-distance (x1 `U(t)` uses `Math.log(z - plane)`), so the zoom speed feels even close and far.
- **Arcs, not straight lines.** Pull back fast → slow while the look point swings, then curve on to the next target (x1 `LK` keys, x4 look-at targets). A straight dolly between two points looks mechanical; the diagonal swoop in DM v16 was rejected as stiff.
- **Framing.**
  - Wide shots show the whole UI around the subject.
  - Close shots: the subject fills at most about 70 % of the frame width ("terlalu zoom" was a complaint).
  - Never show black outside a phone-sized layer by accident.
- **Tilts and rolls go on layers or the world grup** (Putar 3D / Rotasi ◆), never inside the Gerak Nulls. X4's subtle roll is `1.2 * sin(f / 70)`°.

## 2. Depth: layers on many planes

- Spread the scene over several z planes, and parallax comes free whenever the camera moves. In X1:
  - Weather app far behind, z -1250
  - Home backdrop at -150
  - dock at -110
  - widgets between -40 and 0
- Put foreground items in front that cross the frame: Aayra's avatar ring at z 430 over the DM, and floating photos around the X4 memory panel.
- A single flat card at z 0 with the camera sliding over it reads like a screen recording. That is not this film.

## 3. Staggered entrances with a little overshoot

- **Details enter one by one, overlapping.**
  - Weather widget: city at t0, temperature roll at +6, condition at +18, high/low at +26 (each `prog` 24–36 frames, `E.out`).
  - Control Center tiles: one every 4 frames, `SPRING.snappy`.
  - Floating photos: one every 6 frames, `SPRING.soft`.
- **Entry recipes.**
  - `rise(k)` = opacity `clamp(k * 1.5)` + `translateY((1 - k) * 24px)`.
  - Words dropping in: `translateY(-(1 - k) * 0.3em) scale(0.92 + 0.08k)`.
  - Icons and glyphs pop with `SPRING.bouncy` (about 1.1, then 1).
- **Never** let everything appear on the same frame, and never let one thing finish before the next starts.

## 4. Always-on ambient life

Keep it small, slow and everywhere, and give every element its own phase:

- **Floating elements.**
  - Icon/widget bob: `7 * sin(f / 46 + i * 1.7)` px.
  - Panel sway: `ry = -3 + 2 * sin(f / 90)`.
  - Photo drift: `rz + 2 * sin(f / 80 + i)`, `y + 16 * sin(f / 58 + i * 2.3)`.
- **Music and buttons.**
  - Equalizer bars: height `8 + 22 * |sin(f / (5 + i) + p)|`.
  - Play button pulse: `1 + 0.035 * max(0, sin(f / 7.5))`.
  - Heart pulse: `1 + 0.06 * max(0, sin(f / 9.4))`.
  - Song bar: runs faster than real time so it visibly moves.
- **Weather.**
  - Sun rays: `rotate(f * 1.6)` plus a pulse of `0.12 * sin(f / 6)`.
  - Clouds: drift `3 * sin(f / 22)`.
  - Stars: twinkle `0.3 + 0.3 * sin(f / 20 + i)`.
  - Wind needle: sways `6 * sin(f / 40)`.
- **Photos:** Ken Burns from scale 1.08 → 1.02 over about 200 frames.

Each shot should show at least two of these at the same time.

## 5. Transitions turn one thing into the next

- **A card grows into the next view while the others make room.**
  - In x1/spot.tsx the violet Lirik preview grows into the lyrics view; the other cards slide away with `prog(EXPAND - 4, 56)`.
  - The player chrome springs in at +30 and the lines spring in at +44 + d (`SPRING.bouncy`).
  - The L3 text block travels as one piece to its new place.
- **Physical metaphors.**
  - The Spotify icon opens like a door: rotateY up to 105°, cosine ease, the face darkens `0.3 * sin`, and the camera flies through.
  - The Pinterest feed scrolls like one finger flick (fast start, long slow-down) while the camera follows.
- **A hole in the next scene.** The camera pulls back through a hole in the next scene's layer, and the hole stays fixed on screen: x/y = −A·z/1200, on the same curve as z. Afterwards the hole fills with a native widget:
  - background fades in at `clamp(fill * 1.4)`
  - details fade in at `clamp((fill - 0.6) * 2.5)`
  - details rise in staggered
- **An app closing into its widget** (iOS Weather → widget): the app window shrinks with a spring into the widget rect while its content scales with it, then the widget face fades in on top. Combine it with a wide camera pull-back that tracks the window, so the window never leaves the frame.
- Plain cuts and plain crossfades only happen where the picture is already identical across the cut.

## 6. Timing follows the song

- Big changes land on a beat or snare. In X1 the snare at 107 drives the zoom-out, the app fade and the hole fill.
- Typed text runs from the sung onset to just before the next fragment, at an even letter rhythm.
- Timings must not depend on word counts. Each place can hold a different text (teksDi), so use fixed frames.

## 7. Rejected — don't repeat

- **The same motion with a different app** ("gerakan sama, cuma aplikasinya beda"). A new idea must change the motion itself.
- **A static or barely moving camera with elements only fading or typing:** Notes v7, Health, Camera app.
- **Too many camera moves inside one short lyric window** ("terburu-buru"). Use fewer moves with overlap, and one calm framing per part.
- **Shots that are too close** ("terlalu zoom").
- **Flashy abstract stages** (coloured tile stage), grain, glow, depth blur, ice themes.
- **3D tilts per lyric that are barely visible** and push the text offside.
- **Transitions the user didn't describe.** When the user names a reference ("like the Weather app into its widget"), copy that reference's motion.

## 8. "Is it stiff?" checklist: run it before every report

Render the scene, look at frames every 0.5 s, and answer each item:

1. Is something moving besides typing at every moment (camera drift or ambient loops)?
2. Is there any run of 12 or more frames where the camera speed is 0, other than a deliberate final hold? Print speeds per frame from the camera keys.
3. Do consecutive camera moves overlap?
4. Are at least three depth planes visible, with visible parallax during moves?
5. Do entrances stagger (no unrelated elements starting on the same frame)?
6. Does every shot show at least two ambient loops?
7. Does the transition turn one element into the next (grow, hole, door, shrink into widget), not just cut or fade?
8. Is the motion idea different from the previous scene's?
9. Framing: is the closest shot at most about 70 % of the frame width, and the widest shot free of accidental black edges?

If any answer is wrong, fix it before showing the user.
