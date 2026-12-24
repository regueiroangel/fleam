# The film

[`fleam.mp4`](fleam.mp4) is the 29.5 s launch film, 1920×1080 at 60 fps. It is made with [Remotion](https://www.remotion.dev), [three.js](https://threejs.org) and a few shaders, with no footage and no sound samples.

| Time | On screen | What it is |
| --- | --- | --- |
| 0–5 s | "SVGs carry dead weight. fleam cuts it out." | A canvas slashed the way Lucio Fontana did it, printed with the code of an SVG. The letters that fall are the ones that a diff with fleam's output says are gone. |
| 5–10 s | "Same picture." | The flower in that file blooms in space, lies flat and becomes fleam's output, with its size before and after. |
| 10–16 s | "1290 SVGs. Real time." | A sunflower for each program and a seed for each file. They fill at the speed measured in [`bench/results.json`](../bench/results.json), one thread each. |
| 16–20.5 s | "fleam − SVGO" | The two outputs, one drawn over the other with the difference blend. |
| 20.5–24 s | "1.3 MB." | The size of the Linux command. |
| 24–29.5 s | The name | The canvas heals. |

Every figure is read from the benchmark or from the files, so none is typed in by hand. The flower was drawn for the film by `flower.mjs`, with the style attributes and decimals that drawing programs write.

oxvg writes smaller files than fleam and SVGO: the film compares only time. See [the benchmarks](../docs/benchmarks.md).

To build it again you need Node.js, Python with numpy, ffmpeg, `build/fleam` and the packages that `bench/setup.sh` installs:

```sh
video/make.sh
```

`npm run studio` opens it for editing. `src/timeline.json` holds the times: the pictures and the score both follow it.

The score in `sound/score.py` is CC0. Remotion has [its own license](https://www.remotion.dev/license), free for individuals and small companies.
