# The film

[`fleam.mp4`](fleam.mp4) is the 29 s launch film, 1920×1080 at 60 fps. It is made with [Arteria](https://github.com/regueiroangel/arteria), with no footage and no sound samples.

| Time | On screen | What it is |
| --- | --- | --- |
| 0–5.5 s | "SVGs carry dead weight." The blade falls and the red letters drop. | The text of [`data/flower.svg`](data/flower.svg). The red letters are the ones that a diff with fleam's output says are gone. |
| 5.5–10 s | "Same picture." | The flower in that file, petal by petal, with its size before and after. |
| 10–16 s | "1290 SVGs. Real time." | A sunflower for each program and a seed for each file. They grow at the speed measured in [`bench/results.json`](../bench/results.json), one thread each. |
| 16–20.5 s | "fleam − SVGO = 0 bytes" | One flower subtracted from the other. |
| 20.5–23.5 s | "1.3 MB." | The size of the Linux command. |
| 23.5–29 s | The name | |

`build_film.py` reads every figure from the benchmark or from the files, so none is typed in by hand. The flower was drawn for the film by `flower.py`, with the style attributes and decimals that drawing programs write.

oxvg writes smaller files than fleam and SVGO: the film compares only time. See [the benchmarks](../docs/benchmarks.md).

To build it again you need Arteria, Python with numpy, ffmpeg and `build/fleam`:

```sh
ARTERIA=/path/to/arteria video/make.sh
```

The score in `sound/score.py` is CC0.
