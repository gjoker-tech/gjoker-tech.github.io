# Mario Gjoka portfolio

Source for https://gjoker-tech.github.io

Plain HTML, CSS and JavaScript with no build step. The 3D scenes use [three.js](https://threejs.org), loaded from a CDN.

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | Page content and layout |
| `scene.js` | Opening steel frame and crane |
| `scenes.js` | Race, submarine and aircraft |
| `checker.js` | Site report checker demo (key phrase version) |
| `simulator.js` | Lap time model behind the wing slider |
| `main.js` | Controls, speed chart, handheld console and Gantt chart |
| `gba-core.js` | WebAssembly build of [the emulator](https://github.com/gjoker-tech/gba-emulator-build-emerald) and a small crane game |
| `game/` | Source of the crane game |

To run it, open `index.html` in a browser.
