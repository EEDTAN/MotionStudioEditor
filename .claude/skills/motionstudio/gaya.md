# What "style" means: take the technique, never the objects

Read this whenever the user says "use the style of film X", "like project 2", "combine style 1 and style 2", or shows a reference video.

**Style = how the film moves and how its world is built. It is not the things that appear in it.** On 2026-12-30 a request to combine the editing of two finished films was answered with their maps, app cards, flowers and red thread, with the new song laid on top. The user's verdict: that is copying, and the film has no feeling of its own song.

## The two house styles, as the user defines them

**Style 1 (worked example `film-ios-adegan`): the movement.**
- The camera keeps going in, again and again, from one thing into the next.
- Many overlays and layers, each with its own animation, on top of and around the main subject.
- The phone screens, cards and map of that film are its subject. They are not part of the style.

**Style 2 (worked example `love-story`): the world.**
- One canvas decorated with elements that fit the song and the meaning of its lyrics.
- The song decides everything: material, objects, colours, letters. A song about a kingdom became classic paper. Another song gets another material.
- The paper, polaroids, roses, thread and castle belong to that one song. They are not part of the style.

**Both together:** the camera and layered animation of style 1, inside a world built from the new song the way style 2 does it.

## How to start a film in an existing style

1. Write down what the song is about in one or two sentences: who, what feeling, what happens, where, what time of day.
2. Choose the world from that: one place or material that could only belong to this song. Test: if the same world would fit another song just as well, choose again.
3. List the objects per lyric from its meaning. Every object must have a reason in this song.
4. Take only technique from the reference film: camera path and pace, how scenes join, how many layers move at once, how words arrive.
5. Compare the object list with the earlier films. Anything that also appears there goes out, unless this song asks for it by itself.
6. Do not copy component files with finished objects from an older project as a starting point. Camera, curve and layer helpers are fine to reuse.

## Check before reporting

- Cover the lyrics and mute the sound: can you still tell which song this world belongs to?
- Name three things on screen that come from this song only. If you cannot, it is a copy with new words.
- Would someone who knows the older film say "that is the same map / flower / card"? Then replace it.

## Technical lessons from the rejected attempt (still valid)

- The word must fit with the lens on: fisheye pushes the first and last letter out. Leave about 10 percent on each side.
- With the lens on, layers are painted in timeline order. A decoration that runs between scenes belongs under the scene contents, otherwise it crosses a word.
- Keep scene contents alive only while the camera is near. For a final pull back, show copies with the same item ids.
- A 720 px video blown up to full frame looks soft. Use a large photo for full-frame shots.
