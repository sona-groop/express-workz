#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Express Workz Linux installer. Download it from the GitHub release page, then run:
#   bash ExpressWorkz-Linux-Installer.sh
# It downloads the newest ExpressWorkz-Linux.tar.gz and installs Express Workz for you,
# with a menu entry. It works on Arch, Debian, Ubuntu, Fedora and NixOS (Sona).
# It asks for your password with sudo only if something the app needs is missing.
set -euo pipefail
ASSET=ExpressWorkz-Linux.tar.gz
say() { printf '%s\n' "$*"; }
[ "$(uname -s)" = Linux ] || { say "This installer is for Linux. Windows has ExpressWorkz-Setup.exe on the release page."; exit 1; }
command -v curl >/dev/null || { say "curl is missing. Install curl, then run this again."; exit 1; }
WORK=$(mktemp -d "${TMPDIR:-/tmp}/express-workz-install.XXXXXX")
trap 'rm -rf "$WORK"' EXIT
say "Downloading the newest Express Workz for Linux."
got=""
for repo in sona-groop/express-workz carol-weeks/express-workz jhdrummer3/express-workz; do
  if curl -fsSL --retry 3 -o "$WORK/$ASSET" "https://github.com/$repo/releases/latest/download/$ASSET"; then got=$repo; break; fi
done
[ -n "$got" ] || { say "Could not download $ASSET from GitHub. Check the internet connection and try again."; exit 1; }
tar xzf "$WORK/$ASSET" -C "$WORK"
say "Installing."
bash "$WORK/ExpressWorkz/scripts/build-linux.sh"
