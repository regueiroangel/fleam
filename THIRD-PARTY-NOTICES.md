# Third-party notices

fleam is a port. These projects are where its behaviour, and in places its structure, come from. All of them use the MIT license, whose text is at the end.

| Project | What fleam takes from it |
| --- | --- |
| [SVGO](https://github.com/svg/svgo) | The plugins, the preset, the parser and serializer rules, the command-line options, the name tables in `core/names_gen.blood` and the plugin tests in `tests/fixtures` |
| [CSSO](https://github.com/css/csso) | The style sheet optimizer in `core/minify_css.blood` |
| [CSSTree](https://github.com/csstree/csstree) | The CSS tokenizer and tree in `core/css_token.blood` and `core/css_tree.blood` |

```
SVGO
Copyright (c) Kir Belevich

CSSO
Copyright (C) 2015-2021 by Roman Dvornov
Copyright (C) 2011-2015 by Sergey Kryzhanovsky

CSSTree
Copyright (C) 2016-2026 by Roman Dvornov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The corpus that the benchmarks download is not part of this repository. Its files keep their own licenses.
