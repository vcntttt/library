#!/usr/bin/env bash
# Abre en KOReader los enlaces `koreader-library://open?file=…` de Library.
# `koreader-link.sh install` lo registra para el usuario actual; repetirlo tras cambiar este archivo.
set -euo pipefail

scheme=koreader-library
books_dir=${KOREADER_BOOKS_DIR:-$HOME/KOReader/Books}

fail() {
	echo "$1" >&2
	command -v notify-send >/dev/null && notify-send "Library" "$1" || true
	exit 1
}

if [[ ${1:-} == install ]]; then
	bin="$HOME/.local/bin/koreader-library-open"
	apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
	install -Dm755 "$0" "$bin"
	mkdir -p "$apps"
	cat >"$apps/$scheme.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Library en KOReader
Exec=$bin %u
NoDisplay=true
Terminal=false
MimeType=x-scheme-handler/$scheme;
DESKTOP
	xdg-mime default "$scheme.desktop" "x-scheme-handler/$scheme"
	echo "Instalado: $bin"
	exit
fi

# Cualquier página puede invocar el esquema: solo se abren libros de la carpeta.
url=${1:-}
[[ $url == "$scheme://open?file="* && $url != *\\* ]] || fail "Enlace no válido."
encoded=${url#*\?file=}
printf -v relative '%b' "${encoded//%/\\x}"
root=$(realpath -e -- "$books_dir") || fail "No existe la carpeta de libros: $books_dir"
book=$(realpath -e -- "$root/$relative" 2>/dev/null) || fail "El libro no está en este equipo: $relative"
[[ $book == "$root"/* && -f $book && ${book,,} =~ \.(epub|pdf)$ ]] || fail "Ese archivo no es un libro de la biblioteca."

# Dos instancias a la vez pueden pisarse el avance guardado.
if pgrep -f '\./reader\.lua' >/dev/null; then
	fail "KOReader ya está abierto. Ciérralo y vuelve a intentarlo."
fi
exec koreader "$book"
