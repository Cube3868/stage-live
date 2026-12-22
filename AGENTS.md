# Stage Live for coding agents

Stage Live is a browser-based Guitar Pro player. Users can run the single HTML file offline or build a personal copy from a folder of tabs.

## Set up a player

1. Use an existing checkout or clone https://github.com/Cube3868/stage-live into a new folder. Preserve local changes. Check Node.js (22 or 24) and npm.
2. From the repository root, run `npm ci`, `npm test` and `npm run build`.
3. Open `dist/Stage-Live.html` in a browser if requested. It includes Glass Circuit, Low Orbit, Copper Rain and Fault Lines. Play is user initiated.
4. If the user wants more songs, use the Guitar Pro files or folder they select. When no path was provided, ask for one. No credentials or hosting are needed.

## Build a personal library

- Run `node inspect.mjs "/path/to/tabs"` for JSON with titles, section markers, instrumentation, timings and conversion warnings. Without arguments it inspects the included scores.
- Run `npm run library -- "/path/to/tabs"` to produce `dist/My-Stage.html`. Multiple file and directory arguments are supported. Only immediate files in a selected folder are considered. Duplicate files are skipped by content.
- The personal file embeds chart data. Keep the user's files and personal build local. Never put personal charts, recordings or generated HTML in a source commit. Do not rewrite the input scores. Report a failed import and identify the failing file instead of presenting a stale build.
- Verify the new titles in the song selector, then play an imported part. Return the full local path to the user. If they only want to try a tab once, **Open tab** or drag and drop in the player is enough.
- Audio recordings can accompany a score. The player does not transcribe audio.

## Modify the code

- `src/score.mjs` converts alphaTab playback timing. `src/worker.mjs` handles browser imports. `catalog.mjs` selects the source files for builds.
- Each track contains a name, type, tuning from lowest to highest string and events. An event contains start and duration in milliseconds, string index or MIDI note, fret, velocity and optional articulation data. A negative velocity marks palm muting.
- `src/fingering.js` plans hand shapes. `src/performance.js` animates the models. `src/player.js`, `src/acoustics.js` and `src/techniques.js` handle playback.
- Browser scripts share a scope. Keep `src/order.json` synchronized when adding scripts. Edit source and rebuild. Avoid network dependencies in the generated player.
- After changes run `npm test`, `npm run build`, then `npm run test:browser` with Chrome installed. The browser test uses an offline context. For extra import checks run `node tests/browser.mjs "file.gp5"` with a permitted test file.
- Preserve MIT and third-party notices. Ship only `dist/Stage-Live.html` from a normal build as a public release.
