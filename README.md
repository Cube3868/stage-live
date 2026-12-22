# Stage Live

Open a Guitar Pro tab and watch the band play it in 3D. Slow down a bend, follow both hands, or solo the drums from overhead.

**[Download Stage-Live.html](https://github.com/Cube3868/stage-live/releases/latest/download/Stage-Live.html)** · [Agent guide](AGENTS.md) · [47-song web player](https://cubesverse.com/stage/)

![Stage Live showing Glass Circuit with animated hands and synchronized tabs](docs/player.png)

## Play a song

1. Download **Stage-Live.html** above. Open the saved file in a modern desktop browser with WebGL 2. Chrome is the tested browser. No server, account or installation is needed.
2. Press **Play** on any starter song. Use **Open tab** or drop your own Guitar Pro file onto the player.
3. Choose an instrument in the menu over the stage. **Solo** isolates it. **Mixer** adjusts every part. The buttons below the stage mute or restore parts.
4. Try **0.5×** and **Loop bar**. Choose **Frets** for numbered fingers, **Pick** for the picking hand or **Band** for the whole arrangement.

## Give it to your agent

Copy this prompt into a coding agent with access to your computer. You can also open **Use with AI** in the player to copy it.

```text
Set up Stage Live from https://github.com/Cube3868/stage-live. Read AGENTS.md, run the tests, and open the offline player with all four starter songs. Ask me which Guitar Pro files to add. Keep my files and personalized build local.
```

## Four songs to start with

| Original song | Try this |
| --- | --- |
| [Glass Circuit](examples/Glass%20Circuit.gp5) | Follow the lead through hammer-ons, slides, bends and a pinch harmonic. |
| [Low Orbit](examples/Low%20Orbit.gp5) | Solo the seven-string guitar, then bring in the five-string bass. |
| [Copper Rain](examples/Copper%20Rain.gp5) | Hear the acoustic strings ring over one another in 6/8. Listen for the piano halfway through. |
| [Fault Lines](examples/Fault%20Lines.gp5) | Switch to the overhead kit and count the changing accents in 7/8. |

These are original arrangements by Cube3868. The [Cubesverse edition](https://cubesverse.com/stage/) has a separate 47-song library. Its third-party charts are excluded from this repository and the offline release.

![Overhead kit with individual drum lanes and stick indicators](docs/drums.png)

## Import and privacy

The picker accepts `.gp3`, `.gp4`, `.gp5`, `.gpx` and `.gp`. The offline player reads scores on your device. Opened files last until you reload. Browser storage remembers mix levels and note adjustments when available. The original files stay unchanged.

**Local recording** plays an audio file alongside a loaded chart. Adjust the offset if needed. An MP3 alone cannot produce fingering, tabs or instrument stems. Solo and track volumes apply to simulated playback.

Stage uses sampled and synthesized instruments. Fingering, harmonic overtones and drum sticking are estimates. It works best with six- or seven-string guitars, four- or five-string basses and standard drum mapping. Other instruments may use keyboard sounds or be skipped. Unusual tunings, ties, repeats and some effects can differ from the score. Import limits include 8 MiB per file, 32 playable parts and 150,000 note events.

## Build from source

Use Node.js 22 or 24 with npm in a clone of this repository.

```sh
npm ci
npm test
npm run build
```

Open `dist/Stage-Live.html`. To test in Chrome with networking disabled, run `npm run test:browser` after building.

To make a private edition that always opens with your own tabs alongside the four starter songs, supply one or more files or folders. The builder scans only the top level of each folder.

```sh
npm run inspect -- "/path/to/my tabs"
npm run library -- "/path/to/my tabs"
```

Open **dist/My-Stage.html**. The personal file contains the selected scores. Keep it private unless you have permission to share them. A normal build always uses the four bundled originals.

## Contributing

See [AGENTS.md](AGENTS.md) for the source layout and verification steps. For bug reports, include the browser, file format, part, bar number and what you expected to see or hear. Attach only scores you can share.

The original code and example scores are [MIT licensed](LICENSE). The samples and bundled libraries retain their [own licenses and credits](THIRD_PARTY.md).
