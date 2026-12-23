#!/bin/bash
# lld-link wrapper for tools/build-windows.sh.
#
# Blood targets the DLL C runtime by default, so its Windows executables import
# VCRUNTIME140.dll, which Windows does not ship. Replace the DLL import libraries
# with their static counterparts so build/fleam.exe is a single file.
set -euo pipefail

real=${FLEAM_LLD_LINK:?FLEAM_LLD_LINK must name the real lld-link}
args=()
for arg in "$@"; do
  case "$arg" in
    /NODEFAULTLIB:libcmt | /NODEFAULTLIB:LIBCMT) ;;
    msvcrt.lib | MSVCRT.lib) args+=(libcmt.lib) ;;
    vcruntime.lib | VCRUNTIME.lib) args+=(libvcruntime.lib) ;;
    ucrt.lib | UCRT.lib) args+=(libucrt.lib) ;;
    *) args+=("$arg") ;;
  esac
done
exec "$real" "${args[@]}"
