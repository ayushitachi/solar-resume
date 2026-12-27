# Art direction

One look for all nine worlds. Those marked Done below wear it now. The others still have their first look, and their entries
are the plan for them.

## The idea

**A small visitor in a very large, quiet place.** Think of the wide shots in _Dune_ and _Interstellar_: one low light, few
colours, a lot of air, and something enormous on the horizon. The worlds should feel real enough to stand in, and strange
enough to remember.

Three rules decide most questions:

1. **Scale first.** Every view has something close, something the size of a person, and something far too big.
2. **One light tells the story.** A single strong source per world, low or to the side, never behind the visitor's back.
3. **Fewer, better things.** Remove a prop before adding one. What stays gets a proper shape, material and shadow.

## What every world shares

| Part      | Rule                                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------- |
| Light     | Warm key against cool shade, or the other way round. Shade is never black and never grey: it takes the sky's colour |
| Shadow    | Everything that stands on the ground casts one. It is what fixes a figure to the place                              |
| Colour    | Two main hues and one accent. The accent is only for the visitor, and for what the visitor should walk to           |
| Air       | Distance fades into the sky's colour, brighter towards the light and cooler away from it                            |
| Materials | Each has a large pattern, a middle one and a fine one, and the fine one fades before it can shimmer                 |
| Figures   | Real proportions, cloth with folds, no floating parts. Made in `tools/sculpt`                                       |
| Movement  | Weight before speed. Feet stay where they land, big things start and stop slowly, cloth and dust follow late        |
| Camera    | A person carrying a camera: it lags, leads into the walk and leans a little into a turn. It never jumps             |
| Picture   | Light grain, soft corners, glow only from what is truly bright                                                      |
| Meaning   | The landmarks and the resume facts they stand for do not change. The look serves them                               |

## World by world

| World   | Light                                       | Colours, then accent                 | The enormous thing                      | What to rebuild first                                     |
| ------- | ------------------------------------------- | ------------------------------------ | --------------------------------------- | --------------------------------------------------------- |
| Afrek   | Low side Sun through dust                   | Pale gold, slate blue. Orange        | Wild worms, cliffs, a ringed giant      | Done                                                      |
| Shigoto | High morning Sun, big clouds, a pale moon   | Meadow green, blossom pink. Gate red | A white mountain, islands that float    | Done                                                      |
| Taito   | Sun shafts through one break in the canopy  | Moss, bark brown. Lantern yellow     | Trees as wide as houses                 | Done                                                      |
| Srishti | Sun on the horizon, storm on the other side | Steel grey, pearl. Copper            | The edge of the abyss, a wall of water  | Done                                                      |
| Yachay  | Clear high Sun, cloud light from below      | Stone, snow blue. Woven red          | Summits behind the summit               | Done                                                      |
| Kōrero  | Glow-worms, and three lighthouse beams      | Ink blue, teal. Lamp orange          | A roof as high as a sky                 | Rock columns, beams in mist, still water with reflections |
| Wimbo   | A pale rose Sun through fine dust           | Rose grey, plum. Brass               | Instruments the size of mountains       | Done                                                      |
| Taith   | Sun rays from the surface, dark below       | Deep blue, pale sand. Coral          | A whale passing at the edge of sight    | Done                                                      |
| Eiga    | Hard white Sun and a black sky              | Silver, black. The light of screens  | Earth, close and huge, over the craters | Done                                                      |

## Keeping it light

- **Level 2** is for computers: sharp shadows near and far, full models close by.
- **Level 1** is for phones and small computers: one shadow sample, smaller shadow pictures and the light models only.
- **Level 0** is for anything that still falls behind: no cast shadows and no footprints. The light and colours stay the same.
- A world may add about 2.5 MB on a computer and 1 MB on a phone. It loads only when someone lands there.
- Every shader ends by throwing away invalid pixels. `window.solar.broken()` counts them in a test, and it must say 0.

## Moving a world over

1. Take pictures of it as it is, near and far, still and moving.
2. Choose where the light stands, then get the ground and the sky right with nothing on them.
3. Rebuild the landmarks, then people, then the ride.
4. Add shadows, dust and tracks.
5. Compare with the first pictures. Check level 0, a phone screen and `broken()`.

## Where a world's look goes

Each world has files of its own, so several can be worked on at once.

- **`src/engine/looks/<key>.ts`** switches the new look on. It is `null` until then. `src/engine/look.ts` explains each part, and
  only `colours`, `ambient`, `models`, `visitor` and `film` are needed. That brings shadows, prints, the new camera and a sculpted
  visitor. `looks/afrek.ts` is the full example.
- **`tools/sculpt/worlds/<key>.mjs`** exports `models`, and `npm run sculpt -- <names>` makes them. Start each name with the
  world's key, because all models share one folder.
- **The visitor's outfit** is `explorer({ head: [...], cape: [...] })`. Name a part (legs, arms, torso, pack, head) to replace it,
  or use a new name to add to it. Keep the bones as they are, and every walk and pose still works. Put its name in `visitor.model`.
- **People** come from `models` in the world's `Crowd`, and anything else that is sculpted from `Figures`.
- **Shadows** from other meshes need `ground.shadows?.cast(mesh)`. Their shaders use `sunlit()`, `ambient()` and `clean()`.
- Once `haze` and `heaven` are set, the world's old branches of both in `ground.ts` are no longer used and can go.
