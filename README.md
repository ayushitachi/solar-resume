# Portfolio

My portfolio as a small solar system you can fly through. Every world is a part of my work, and you can land on it.
The plain resume is one click away, and it is ordinary HTML, so search engines and link previews can read it.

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

`dist/` is a folder of static files, and any static host can serve it.

## How it is put together

| Path                    | What it holds                                                                    |
| ----------------------- | -------------------------------------------------------------------------------- |
| `index.html`            | The page and the full resume                                                     |
| `src/content/`          | All the words: worlds, places, people (`worlds.ts`) and the voyage (`voyage.ts`) |
| `src/engine/boot.ts`    | Runs first. Handles the resume, and loads the 3D part separately                 |
| `src/engine/main.ts`    | Scene, camera, travel, panels, controls and the frame loop                       |
| `src/engine/physics.ts` | Gravity. Planets, comets and the ship all move by it                             |
| `src/engine/worlds.ts`  | Paints the globes on the graphics card                                           |
| `src/engine/ground.ts`  | The landscapes, with their people and animals in `life.ts`                       |
| `src/engine/ship.ts`    | The ship and its autopilot                                                       |
| `src/engine/inside.ts`  | What is inside the black hole                                                    |
| `src/engine/log.ts`     | The discovery log and its stamps                                                 |
| `src/engine/sound.ts`   | Music and effects                                                                |
| `src/engine/jobs.ts`    | Spreads heavy work over many frames                                              |
| `src/engine/pace.ts`    | Picks a drawing resolution the device can keep up with                           |

To change what the site says, edit `src/content/worlds.ts`, and the resume in `index.html`.

## Keeping it smooth

It uses Three.js directly, with no UI framework, because nearly all the time goes on drawing the scene.

- **Terrain is worked out once.** Height, slope and shadow go into a texture when you approach a place. Drawing reads that
  texture instead of repeating the sums for every pixel of every frame.
- **Heavy work is sliced.** Painting globes and preparing landscapes run a piece at a time through `Jobs`.
- **Shaders compile early**, in the background where the browser can, and each object is drawn once out of sight. The first
  frame of a landing then has nothing new to do.
- **Each scene has its own resolution.** `Pace` lowers it only where a device falls behind.

- **Broken pixels stay put.** One invalid number in a shader makes one bad pixel, and the glow pass can spread it into a black
  screen. The glow and the final grade both skip such pixels. New shaders should still clamp anything that goes into `pow()`.

Three.js stays at 0.160 because the globes use `WebGLMultipleRenderTargets`, which later versions replaced.

Opening the page with `#still` stops the frame loop and exposes `window.solar`, which is handy for stepping through scenes in
tests.

## Credits

See [CREDITS.md](CREDITS.md).
