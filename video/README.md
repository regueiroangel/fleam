# The film

[`fleam.mp4`](fleam.mp4) is the 30 s launch film, 1920×1080 at 60 fps. It is made with [Remotion](https://www.remotion.dev), [three.js](https://threejs.org) and a few shaders, with no footage. It follows the advice of [Cinetic](https://github.com/Leonxlnx/cinetic).

| Time | On screen | What it is |
| --- | --- | --- |
| 0–2 s | "SVGs carry dead weight" | The text of a whole SVG, 60,000 letters on a slab of stone. The ones that turn red are those that a diff with fleam's output says are gone. |
| 2–5 s | "fleam cuts it out" | One cut. The red letters are thrown out. |
| 5–9 s | "Same picture, 42% lighter" | The letters that stay rise and become the flower that the file draws. It lies flat, and is fleam's output. |
| 9–16 s | "1290 SVGs, in real time" | A spiral of slabs for each program and a slab for each file. They fall at the speed measured in [`bench/results.json`](../bench/results.json), one thread each. |
| 16–20 s | "fleam − SVGO" | The two outputs, one drawn over the other with the difference blend. |
| 20–24 s | "One 1.3 MB file, no Node.js" | The size of the Linux command. |
| 24–30 s | The name | The mark, a blade and a drop, over a sea of it. |

Every figure is read from the benchmark or from the files, so none is typed in by hand. The flower was drawn for the film by `flower.mjs`, with the style attributes and decimals that drawing programs write.

oxvg writes smaller files than fleam and SVGO: the film compares only time. See [the benchmarks](../docs/benchmarks.md).

To build it again you need Node.js, Python with numpy, ffmpeg, curl, `build/fleam` and the packages that `bench/setup.sh` installs:

```sh
video/make.sh
```

`npm run studio` opens it for editing. `src/timeline.json` holds the times: the pictures and the sound both follow it.

## Credits

The music is ['Vanguard'](https://www.scottbuckley.com.au/library/vanguard/) by Scott Buckley, released under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/). www.scottbuckley.com.au. It is shortened and mixed with effects. Anyone who shares the film has to keep this credit with it.

The effects in `sound/score.py` are CC0. Remotion has [its own license](https://www.remotion.dev/license), free for individuals and small companies.
