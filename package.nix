# SPDX-License-Identifier: AGPL-3.0-or-later
# Express Workz. Copyright (C) 2026 Carol and Josh (jhdrummer3).
{ lib, stdenv, gjs, gtk3, gobject-introspection, wrapGAppsHook3, gst_all_1, at-spi2-core
, gsettings-desktop-schemas, python3, espeak-ng, procps, nodejs }:

stdenv.mkDerivation {
  pname = "express-workz";
  version = "1.0.0";
  src = lib.cleanSource ./.;
  nativeBuildInputs = [ wrapGAppsHook3 gobject-introspection nodejs ];
  buildInputs = [ gjs gtk3 at-spi2-core gsettings-desktop-schemas gst_all_1.gstreamer gst_all_1.gst-plugins-base gst_all_1.gst-plugins-good ];
  dontBuild = true;
  doCheck = true;
  checkPhase = ''
    runHook preCheck
    node tests/test_workz.js
    runHook postCheck
  '';
  installPhase = ''
    runHook preInstall
    d=$out/share/express-workz
    mkdir -p $d/www $d/linux $out/bin
    cp www/sounds.js www/world.js www/workz.js $d/www/
    cp linux/main.js linux/makesounds.js linux/speak_helper.py linux/app_voices.py $d/linux/
    cat > $out/bin/express-workz <<SH
    #!${stdenv.shell}
    exec ${gjs}/bin/gjs $d/linux/main.js "\$@"
    SH
    chmod +x $out/bin/express-workz
    install -Dm644 data/org.sona.ExpressWorkz.desktop $out/share/applications/org.sona.ExpressWorkz.desktop
    install -Dm644 data/org.sona.ExpressWorkz.svg $out/share/icons/hicolor/scalable/apps/org.sona.ExpressWorkz.svg
    runHook postInstall
  '';
  preFixup = ''
    gappsWrapperArgs+=(--prefix PATH : ${lib.makeBinPath [ python3 espeak-ng procps gjs ]})
  '';
  meta = {
    description = "Express Workz: a train simulator for blind and sighted players";
    license = lib.licenses.agpl3Plus;
    mainProgram = "express-workz";
    platforms = lib.platforms.linux;
  };
}
