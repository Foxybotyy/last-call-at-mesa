# Last Call at Mesa

**A 98-second first-person horror short. Every surface, prop, plant and explosion is made in code with Three.js.**

An off-duty deputy answers a silent 911 call from a desert gas station. The lights are on. The coffee is still hot. Nobody is there.

[![The tanker explodes, seen from the deputy's cracked body camera](docs/blast.jpg)](https://github.com/Foxybotyy/last-call-at-mesa/releases/latest)

**[Watch or download the film](https://github.com/Foxybotyy/last-call-at-mesa/releases/latest)** in 4K or 1080p, with sound.

> The film has loud impacts, bright flashes and flickering light.

![The surge, the fire and the blast](docs/preview.webp)

## Contents

- [What is in here](#what-is-in-here)
- [Run it](#run-it)
- [How it was built](#how-it-was-built)
- [Project layout](#project-layout)
- [Make the film yourself](#make-the-film-yourself)
- [Change things](#change-things)
- [Tests](#tests)
- [Known limits](#known-limits)
- [Credits](#credits)
- [License](#license)

## What is in here

| | |
| --- | --- |
| **The film** | 2,934 frames at 30 fps, rendered in Chrome and piped to FFmpeg |
| **The station** | The same place as a scene you can walk around in |
| **The studio** | An editor for moving props and changing the light, with saving and undo |

There are no 3D models, textures or photographs in the repo. The only recorded media are the sound effects and voices. `assets/` holds two files the code generates for itself: the simulated clothes and the traced light.

| | |
| --- | --- |
| ![The station at dusk](docs/opening.jpg) | ![Inside the abandoned pickup](docs/pickup.jpg) |
| ![The counter, with coffee still steaming](docs/counter.jpg) | ![Sparks from the bad light](docs/spark.jpg) |

## Run it

You need [Node.js](https://nodejs.org/) 22 or newer and a browser with WebGL 2. A desktop graphics card is recommended.

```sh
git clone https://github.com/Foxybotyy/last-call-at-mesa.git
cd last-call-at-mesa
npm install
npm run build
```

Then open one of these in your browser. Each is a single file that works offline.

| File | What it opens |
| --- | --- |
| `dist/index.html` | Walk around the station |
| `dist/studio.html` | The scene editor |

The first visit takes around 15 to 20 seconds while the surfaces are painted and the shaders compile.

| Control | Action |
| --- | --- |
| W A S D | Walk |
| Mouse | Look |
| H | Raise your hands |
| Esc | Leave the walk |
| Shift + drag | Move a prop, in the studio |
| Ctrl + S, Ctrl + Z | Save, undo, in the studio |

## How it was built

### 1. The station

Every object is built from curves, panels and lathes in `station/`. The pumps have dials, hoses and nozzles. The pickup has a stitched bench seat, a wired dash and rust in the bed. The shop has stocked shelves, and the food on the packaging was modeled in 3D and photographed by the scene itself at load.

### 2. The surfaces

`engine/surfaces.js` paints each material once on the GPU from noise and distance fields: concrete, asphalt, plaster, stove enamel, chrome, rust. Wear is added per object, so scuffs sit where bumpers hit, chips follow edges, and grime collects where hands go. The marks belong to the prop and move with it.

### 3. The light

There are no fill lights. Each tube is a lamp with its own soft shadow. Bounced light is traced ahead of time into two 3D grids, one for the yard (25 × 5 × 19 points) and one for the shop (13 × 4 × 7). It is stored separately for sky, canopy, shop, yard and signs, so each group can dim or fail on its own. That is what makes the blackout in the film work.

The shop windows, cooler doors, waxed floor and puddles are real mirror passes. In the walkable scene they take turns, so only one is redrawn each frame.

### 4. The desert

`engine/flora.js` grows 16 kinds of plants and places about 124,000 of them. Close ones are full geometry. Far ones are pictures of the same plants, taken at load with their surface directions, so both react to light the same way.

### 5. The deputy

His hands, shoes and clothes are sculpted in code. `body/drape.mjs` cuts a T-shirt and jeans from flat patterns, sews them, and runs a cloth simulation for standing, walking, running and raised hands. On top of that, about 350 points of cloth are sprung live, so the shirt trails when he sets off and swings when he stops.

Skin, denim, cotton and canvas are drawn thread by thread and pore by pore in shaders.

### 6. The disaster

- **Fuel:** a spill creeps from the dropped hose to the failing light, along a curve evaluated in the ground shader.
- **Fire and smoke:** ray-marched volumes from [Explosion Factory](https://github.com/Foxybotyy/explosion-factory), lighting the scene as they burn.
- **Damage:** the tank tears open with ragged, glowing edges, the windows shatter, debris flies, the paint chars, and ash falls for the rest of the film.

### 7. The camera

The whole film is a function of the clock. Given a time, the code returns the position of the camera, every light, flame and shard. Any frame can be rendered on its own, on any machine speed.

Each finished frame blends 8 to 48 separate renders:

- **Motion blur** comes from moving the world across a 1/72 s shutter.
- **Depth of field** in the last scene comes from moving the camera across a real lens opening, 44 times per frame.
- **The body camera look** adds barrel distortion, color fringing, sensor noise, exposure lag, signal tearing, and cracked glass that bends the picture behind it.

### 8. The sound

`tools/mix.py` builds the soundtrack from the same camera path the picture uses. Each sound has a position in the scene, gets quieter with distance, moves across as he turns, and is muffled by the shop walls. All 105 footsteps land on his real steps. After the blast his hearing goes dull and rings before it clears.

### The process

The project was directed by Foxybotyy and coded with Claude Code, one part at a time. Each part was rendered up close, compared with photos of the real thing, corrected, and rendered again. The station came first, then the light, the desert and the deputy. The story was planned as stills from the finished set, cut as a silent 720p draft, given its voices and sound, and then rendered once in 4K.

## Project layout

| Folder | What it holds |
| --- | --- |
| `app/` | The page, styles and start-up code for the walk and the studio |
| `assets/` | Generated data: the simulated clothes and the traced light |
| `body/` | The deputy: pose, skin, cloth, shoes and belt |
| `engine/` | Rendering: surfaces, light field, shadows, mirrors, plants, lens and editor |
| `film/` | The story: camera path, shots, fuel, blast, lens effects and captions |
| `film/effects/` | The volumetric fire, smoke and explosions |
| `film/sounds/` | Sound effects and voices |
| `licenses/` | The license for Three.js |
| `station/` | Everything standing at the gas station |
| `tools/` | Build, render, sound mix, light tracing and tests |

Good places to start reading:

| File | Why |
| --- | --- |
| `film/path.js` | The timeline and every step of the camera |
| `film/main.js` | How one moment of the film is put together |
| `film/camera.js` | Motion blur, depth of field and the body camera lens |
| `engine/surfaces.js` | How the materials are painted |
| `engine/field.js` | The light field |
| `station/index.js` | Where everything stands |

## Make the film yourself

You also need Google Chrome, [FFmpeg](https://ffmpeg.org/), and Python 3 with NumPy and SciPy.

```sh
pip install numpy scipy
npm run film
npm run film -- 3840x2160
```

The first film command makes a 1080p version and the second makes 4K. Both write to `dist/`. The 4K film took about 40 minutes on an RTX 5060 Ti.

To look at single moments, give their times in seconds:

```sh
npm run build
npm run still -- 11.5,47,75
```

To render one range of frames:

```sh
node tools/render.mjs 1280x720 dist/part.mp4 2200-2300
```

| Variable | What it does |
| --- | --- |
| `CHROME` | Path to Chrome, if it is not found |
| `PYTHON` | Python command, if it is not `python` |
| `WORDS=1` | Shows the captions in `film/words.js`. Works with `tools/render.mjs` |

## Change things

| To change | Do this |
| --- | --- |
| The timing of the story | Edit `TIME` and the path in `film/path.js` |
| What a prop looks like | Edit its file in `station/`, then run `npm run build` |
| Buildings, lamps or wall colors | Edit them, then run `npm run light` to trace the bounced light again |
| The fit of the clothes | Edit `body/drape.mjs`, then run `npm run body` |
| Voices or sound levels | Edit the calls near the end of `tools/mix.py` |

## Tests

```sh
npm run build
npm test
```

The tests open the real pages in Chrome and use real mouse, keyboard and touch input. They cover editing, saving, walking, light, reflections, clothes, plants and the phone layout. Run one part with `node tools/test.mjs light`. The parts are `mouse`, `edit`, `light`, `desert`, `camera`, `body`, `cloth`, `mirror`, `head`, `visit` and `phone`.

## Known limits

- The recorder has only been run on Windows. Chrome's path is also set for macOS and Linux, but those are untested.
- The walkable scene has been checked at phone size, not on a real phone.
- The film and the walkable scene are separate. The walk has no story and no explosions.

## Credits

- Built with [Three.js](https://threejs.org/). Its MIT license is in `licenses/three.js.txt` and covers Three.js only.
- Voices and sound effects were generated with ElevenLabs through [fal](https://fal.ai/). They are AI voices, not recordings of real people.
- Mesa Gasoline, Mesa County and everyone in the story are fictional.

## License

Last Call at Mesa is open source under the MIT License, except for the engine and the sound files.

| Part | You can |
| --- | --- |
| The station, props, deputy, story, explosions, tools and docs | Use, change and share them, also in paid work. Keep the copyright notice |
| The pictures and video of the film | The same |
| `engine/`, the Aether engine | Read it and run it with this project. All other rights are reserved |
| `film/sounds/` | Use it to build this film's soundtrack. ElevenLabs does not allow its sound effects to be shared as separate files |

Most scene files call the engine, so to use them in your own project you will need to swap in your own versions of those functions.

Details are in `LICENSE`, `engine/LICENSE` and `film/sounds/LICENSE`.
