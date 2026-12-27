# Portfolio

My portfolio as a small solar system you can fly through. Every world is a part of my work, and you can land on it.
The plain resume is one click away, and it is ordinary HTML, so search engines and link previews can read it.
Phones open the resume only, and never download the solar system. Tablets and computers get both.

## Run it

Needs Node 20.19 or newer.

```sh
npm install
npm run dev        # work on it
npm run build      # type check, then build into dist/
npm run preview    # look at the build
npm run lint
npm run format
```

`dist/` is a folder of static files, and any static host can serve it. Visitor stars also need a back end, and
Cloudflare runs both. Both are described below.

## How it is put together

| Path                                                                              | What it holds                                                                               |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `index.html`                                                                      | The page and the full resume                                                                |
| `src/content/`                                                                    | All the words: worlds, places, people (`worlds.ts`) and the voyage (`voyage.ts`)            |
| `src/engine/boot.ts`                                                              | Runs first. Handles the resume, and loads the 3D part separately                            |
| `src/engine/main.ts`                                                              | Scene, camera, travel, panels, controls and the frame loop                                  |
| `src/engine/physics.ts`                                                           | Gravity. Planets, comets and the ship all move by it                                        |
| `src/engine/worlds.ts`                                                            | Paints the globes on the graphics card                                                      |
| `src/engine/ground.ts`                                                            | The landscapes, with their people and animals in `life.ts`                                  |
| `src/engine/realm.ts`                                                             | What every landscape has in common                                                          |
| `src/engine/valley.ts`, `forest.ts`, `sea.ts`, `desert.ts`, `peaks.ts`, `cave.ts` | The six landscapes of the first system                                                      |
| `src/engine/isles.ts`, `falls.ts`, `sward.ts`, `shrine.ts`                        | The islands, waterfalls, long grass, gates and pagodas of Shigoto                           |
| `src/engine/song.ts`, `reef.ts`, `reel.ts`                                        | The three landscapes of the second system                                                   |
| `src/engine/chart.ts`                                                             | Charts painted on sails, which show how a piece of work fits together                       |
| `src/engine/ride.ts`                                                              | What a ride is. `worm.ts`, `sail.ts` and `flyer.ts` hold the rides themselves               |
| `src/engine/crowd.ts`                                                             | The villagers and how their day goes                                                        |
| `src/engine/walker.ts`                                                            | The visitor, on foot or riding, and the camera behind them                                  |
| `src/engine/figure.ts`                                                            | Sculpted people and animals, and how they walk, ride and sit                                |
| `src/engine/look.ts`, `looks/`                                                    | The new look: what a world can set, and one file for each world                             |
| `src/engine/grotto.ts`, `mirror.ts`, `skiff.ts`, `fern.ts`                        | Kōrero's light and stone, its reflections, its boat and its ferns                           |
| `src/engine/rug.ts`                                                               | A floor that is fine up close and keeps still as the camera moves                           |
| `src/engine/shadows.ts`, `prints.ts`, `detail.ts`                                 | Cast shadows, marks left in the sand, and fine surface patterns                             |
| `src/engine/quality.ts`                                                           | How much to draw on this device                                                             |
| `tools/sculpt/`                                                                   | Makes the models in `public/models/`                                                        |
| `src/engine/trailmap.ts`                                                          | The small round map in the corner                                                           |
| `src/engine/models.ts`                                                            | Shapes that people, animals and houses are built from                                       |
| `src/engine/powers.ts`                                                            | The visitor's powers, with `powerbar.ts` for the buttons and `spellsound.ts` for the sounds |
| `src/engine/magic.ts`                                                             | How powers look: blades, scars, fire, seals and the gate                                    |
| `src/engine/loose.ts`, `solid.ts`                                                 | Loose things on the ground, how they move, and how a shape is cut in two                    |
| `src/engine/ship.ts`                                                              | The ship and its autopilot                                                                  |
| `src/engine/dilation.ts`, `relativity.ts`                                         | Slowed time near the black hole, and the view near the speed of light                       |
| `src/engine/drift.ts`, `starlife.ts`                                              | The orbit challenge, and the life of a star                                                 |
| `src/engine/inside.ts`                                                            | What is inside the black hole: its story, strings and beings                                |
| `src/engine/deep.ts`                                                              | How the inside of the black hole looks                                                      |
| `src/engine/log.ts`                                                               | The discovery log and its stamps                                                            |
| `src/engine/sound.ts`                                                             | Music and effects                                                                           |
| `src/engine/timeline.ts`                                                          | The living timeline: the date, its slider and its words                                     |
| `src/engine/beyond.ts`                                                            | The look of the second system, through the black hole                                       |
| `src/engine/visitors.ts`                                                          | Visitor stars, and the form to leave one                                                    |
| `src/engine/rare.ts`                                                              | Rare events: a supernova, a whale and a lost signal                                         |
| `server/`                                                                         | Keeps visitor stars, and lets their owner approve them                                      |
| `src/engine/jobs.ts`                                                              | Spreads heavy work over many frames                                                         |
| `src/engine/tempo.ts`                                                             | Decides how often to draw: 60 times a second, less while reading, and not at all when away  |
| `src/engine/pace.ts`                                                              | Picks a drawing resolution the device can keep up with                                      |

To change what the site says, edit `src/content/worlds.ts`, and the resume in `index.html`.

Dates for the timeline are in `src/content/timeline.ts`, the second system's words are in `src/content/beyond.ts` and the
hidden messages are in `src/content/events.ts`. A fact with an empty answer is
left out of the page.

## Exploring a world

Every world is one open landscape, on both sides of the black hole, and each has its own way to get about.

| World   | What it is                           | Ride                    |
| ------- | ------------------------------------ | ----------------------- |
| Shigoto | A valley like old Japan              | A paper crane           |
| Taito   | A forest with four seasons           | None, it is for walking |
| Srishti | A sea that pours into an abyss       | A sailing ship          |
| Afrek   | Dunes and pillars                    | A sand worm             |
| Yachay  | A terraced mountain above the clouds | A condor                |
| Kōrero  | A glow-worm cave                     | A rowing boat           |
| Wimbo   | A plain that plays notes             | A spinning record       |
| Taith   | A coral reef                         | A manta ray             |
| Eiga    | An open-air cinema on a silver moon  | A dragon                |

Steer with WASD or the arrow keys, hold Shift to hurry, and drag to look around. E gets on and off where that is possible. A
click on the ground goes there. On a tablet, drag on the left to move and on the right to look. The buttons for each place
still go straight to it.

## Stories

A landmark can carry a `story` in `src/content/worlds.ts` or `beyond.ts`. Nearly every
landmark has one. A story has a `tale`, which belongs to the
world, then the `work` it stands for, and four `steps` that show how it fits together. The people in a tale are invented.
Everything in `work` and `steps` is true, so check it against the code when either one changes.

The steps are also painted on a chart beside the landmark, and a light runs along them. `src/engine/chart.ts` paints any four
steps. A world says in `held` how its charts are held up: on posts, on a raft, or under balloons, lanterns or glass floats.
`hoist` in `realm.ts` then finds a clear spot for each one, to the right of where a visitor stops.

The locals who are named have no lines of their own. Each stands beside a landmark and keeps its story: talking to them opens it.

## Powers (switched off)

The powers are commented out, so nobody can use or see them. Everything needed to bring them back is still here:

1. Search `src` and `index.html` for `POWERS OFF` and uncomment what is there.
2. Take out what stands in for them: `loose` and `scatter` in `ground.ts`, the call to `scatter`, and the plain `return` for a
   right click in `main.ts`.

`powers.ts`, `powerbar.ts`, `spellsound.ts` and `magic.ts` are whole, but nothing loads them, so they are not in the built site.

When they are on, they work on every world, on foot and on a ride. The buttons are in the lower right corner.

| Power | Key                        | What it does                                                          |
| ----- | -------------------------- | --------------------------------------------------------------------- |
| Slash | F, or a right click to aim | Cuts whatever is in the way. Four in a row end in a triple cut        |
| Pull  | Hold G                     | Draws things in to circle a small dark star. Let go to throw them     |
| Push  | R                          | Sends everything nearby flying                                        |
| Fire  | T                          | An arrow that bursts where it lands                                   |
| Gate  | X                          | Opens a gate, and everything loose inside its circle is cut to pieces |

What lies about on a world, and how hard things fall there, is in `SCENES` in `loose.ts`. Every piece is a real solid, so a cut
goes where the blade went. To let powers take apart something that belongs to a world, add it to `props` on its `Realm`, as
`desert.ts` does with its piles of stones. People only step back: no power touches them. Landmarks keep a burn for a moment.

To add a world, extend `Realm`, give it a layout and the shape of its ground in GLSL, and add it to the lists by world number in
`ground.ts` and `life.ts`.

## How the worlds should look

[docs/ART.md](docs/ART.md) holds the art direction for all nine. The worlds marked Done there follow it already.

Its people, camels and tents are shapes described in code in `tools/sculpt/figures.mjs`, and each world lists its own in `tools/sculpt/worlds/`. After changing one, run
`npm run sculpt -- explorer` to make that model again, or `npm run sculpt` for all of them, and commit what it writes.

## Visitor stars

`npm run dev` and `npm run preview` keep stars in `.data/stars.json`, which git ignores. Both print a link to the approval
page. Its key is new each time, unless you set your own in the `STARS_KEY` environment variable. Nothing a visitor writes is
shown to others until it is approved there.

`server/stars.ts` is the whole back end. It takes a web `Request` and returns a `Response`, and only its `Store` differs:
`file-store.ts` while working on it, `d1-store.ts` on Cloudflare. An address can leave five stars an hour. On a static host
with no back end, the visitor stars button stays hidden.

## Put it online

The site runs on a Cloudflare Worker called `solar-resume`, with the stars in a D1 database. Both have a free plan.
`wrangler.jsonc` holds the settings.

Once the Worker is connected to this repository, every push to `main` builds the site and puts it online. To connect it, open
the Worker in the Cloudflare dashboard, go to Settings, then Builds, choose Connect, and pick this repository with:

| Setting           | Value                 |
| ----------------- | --------------------- |
| Production branch | `main`                |
| Build command     | `npm run build`       |
| Deploy command    | `npx wrangler deploy` |
| Root directory    | leave as it is        |
| Preview builds    | off                   |

The first deploy starts with the next push to `main`. If a build fails, the version that is already online stays there.
The Worker's name must stay the same as `name` in `wrangler.jsonc`, and `.node-version` picks the Node version for the build.

The domain and the `STARS_KEY` secret live in the Worker's own settings, and deploys leave both alone. `STARS_KEY` is the key of
the approval page, at `<address>/approve.html#<key>`. To set it, make up a long one with no spaces and add it as a secret
under Settings, then Variables and Secrets.

`npm run deploy` still puts a version online by hand, after `npx wrangler login`. To run your own copy, take `database_id` out of
`wrangler.jsonc`, and the first deploy makes a new database.

To try the Cloudflare version on your own computer, put `STARS_KEY=anything` in `.dev.vars` and run
`npm run build && npx wrangler dev`.

## The black hole's pull

`pull()` in `src/engine/ship.ts` uses the Paczyński–Wiita formula, `GM / (r - rs)²`, with a sideways drag close in. At 80 units
from the middle it beats the engine, and at 44 it beats boost, so nothing gets out. Falling in leads to the second system, or
to the secret inside once the discovery log is full.

## Gravity and light in space

- **Moons** fall toward their world and the Sun at once, in `physics.ts`. Each world has a `hold` on its moons that is stronger than
  its pull on the planets, so that they can circle close by. Raise the Sun's gravity and it steals some of them.
- **Tides** pull a comet apart inside the Roche limit, 2.44 times a world's radius. The pieces then move by gravity alone.
- **Eclipses** are worked out from the real positions and sizes, with soft edges because the Sun is wide.
- **Stars** take their colour from their temperature by Planck's law. A heavier Sun burns hotter and whiter, and it lights the worlds
  in that colour. The change is larger than in nature, so that it can be seen.

## Physics to play with

- **Slowed time.** Near the black hole the ship's clock runs slow, so the planets race. `dilation.ts` uses the real law,
  `1 / sqrt(1 - rs / r)`, raised to the power `EXAGGERATE`, because the true effect where a ship can hover is only a few percent.
  A year is one real trip of Afrek round the Sun, and the planets do go round that often meanwhile. The years show on their globes
  as spreading lights and growing ice. Reset orbits clears them.
- **Near light speed.** `relativity.ts` bends the sky and shifts its colours with the exact formulas of special relativity. Only
  the speed of light is made up: 162 units a second, just above full boost. Worlds change colour but stay where they are, so that
  they can be steered by. Hold C to look back.
- **Orbit challenge.** `drift.ts` works out the whole way ahead with the law that moves the planets, and the ship then follows it.
  Levels are in `src/content/physics.ts`. Each starts from fixed places, so its `best` push always works. If you change an orbit, a
  mass or `GM_SUN`, check them again: "Show me one that works" must say that it is on course.
- **Life of a star.** `starlife.ts` has a scene of its own, and the solar system rests while it is open. Its words and figures, for
  a star of 15 Suns, are in `src/content/physics.ts`.

## Inside the black hole

Each string wakes a being that lives there. When all six are awake they sing the worlds in the order the visitor found them, and
playing that back opens the sky. The words are in `src/content/inside.ts`. Add `?secret` to the address to go straight in after
the opening screen, without collecting any stamps.

## Rare events

One comes along after about a minute of looking at the whole system, then every few minutes. Add `?event=whale`,
`?event=supernova` or `?event=signal` to the address to bring one on at once.

## Traffic, lost places and the scanner

- **Traffic** (`traffic.ts`): cargo ships and explorers fly between the worlds and land. Click one to follow it down. A convoy
  passes now and then, and jumps away from anyone who comes close. Each kind of ship is one draw call, and so are all the trails.
- **Lost places** (`lost.ts`): a wreck in the asteroid belt, an abandoned station and a comet you can fly inside. They are on
  real orbits. Their stories are in `src/content/lost.ts`, and every claim in them comes from the resume. The formulas that
  stop the ship at a wall follow the shapes on screen, and the comet is made from its formula (`nets.ts`).
- **The scanner** (`scanner.ts`): F, or a button, sends out a pulse. What answers is marked on the screen. For a pilot, the
  nearest one not found yet keeps calling, and its call gets clearer on the way in.

## Keeping it smooth

It uses Three.js directly, with no UI framework, because nearly all the time goes on drawing the scene.

- **It draws no more than it needs.** `Metronome` in `tempo.ts` holds drawing to about 60 pictures a second, and 30 while someone
  reads a panel. It stops when the window has been without focus for five seconds, until the pointer or the focus comes back.
  Without this, a 120 Hz screen keeps the graphics card working flat out.
- **Terrain is worked out once.** Height, slope and shadow go into a texture when you approach a place. Drawing reads that
  texture instead of repeating the sums for every pixel of every frame.
- **Heavy work is sliced.** Painting globes and preparing landscapes run a piece at a time through `Jobs`.
- **Shaders compile early**, in the background where the browser can, and each object is drawn once out of sight. The first
  frame of a landing then has nothing new to do.
- **Each scene has its own resolution.** `Pace` lowers it only where a device falls behind.
- **Less is drawn on slower devices.** `Quality` picks a level for the device, and the Detail button beside the timeline
  overrides it. If the lowest resolution is still too slow, distant figures lose detail first, then the next landing drops a level.
- **Broken pixels stay put.** One invalid number in a shader makes one bad pixel, and the glow pass can spread it into a black
  screen. The glow and the final grade both skip such pixels. New shaders should still clamp anything that goes into `pow()`.

Three.js stays at 0.160 because the globes use `WebGLMultipleRenderTargets`, which later versions replaced.

Opening the page with `#still` stops the frame loop and exposes `window.solar`, which is handy for stepping through scenes in
tests.

## Credits

See [CREDITS.md](CREDITS.md).
