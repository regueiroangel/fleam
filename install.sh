#!/bin/sh
# Installs the latest fleam release for the current user. No root needed.
#   curl -fsSL https://raw.githubusercontent.com/regueiroangel/fleam/main/install.sh | sh
set -eu

# The whole script is one function, so a download cut in half runs nothing.
main() {
    base=https://github.com/regueiroangel/fleam/releases/latest/download
    case "$(uname -s) $(uname -m)" in
        "Linux x86_64") name=fleam-linux-x86_64 ;;
        "Darwin arm64") name=fleam-macos-arm64 ;;
        *) echo "There is no fleam build for $(uname -s) $(uname -m)." >&2; exit 1 ;;
    esac
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    echo "Downloading $name..."
    curl -fL --proto '=https' --progress-bar -o "$tmp/$name.tar.gz" "$base/$name.tar.gz"
    curl -fsSL --proto '=https' -o "$tmp/SHA256SUMS.txt" "$base/SHA256SUMS.txt"
    (
        cd "$tmp"
        grep "  $name.tar.gz\$" SHA256SUMS.txt >sum
        if command -v sha256sum >/dev/null; then sha256sum -c sum >/dev/null; else shasum -a 256 -c sum >/dev/null; fi
    )
    tar -C "$tmp" -xzf "$tmp/$name.tar.gz"
    bin=$HOME/.local/bin
    mkdir -p "$bin"
    install -m 755 "$tmp/$name/fleam" "$bin/fleam"
    echo "Installed fleam $("$bin/fleam" --version) in $bin/fleam. Try: fleam --help"
    case ":$PATH:" in
        *":$bin:"*) ;;
        *)
            case "${SHELL:-}" in */zsh) rc=$HOME/.zshrc ;; */bash) rc=$HOME/.bashrc ;; *) rc=$HOME/.profile ;; esac
            line='export PATH="$HOME/.local/bin:$PATH"'
            grep -qxF "$line" "$rc" 2>/dev/null || printf '\n%s\n' "$line" >>"$rc"
            echo "Open a new terminal before you run it." ;;
    esac
}
main
