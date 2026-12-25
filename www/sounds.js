// SPDX-License-Identifier: AGPL-3.0-or-later
// Express Workz: every sound is made here, by a small
// synthesizer, at 48,000 samples a second in stereo. The Linux app saves them
// as 24-bit WAV files; the phone, Windows and web app plays them with Web Audio.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
function SonaSoundKit() {
var SOUND_RATE = 48000;
function sbuf(sec) { var n = Math.max(1, Math.ceil(sec * SOUND_RATE)); return { l: new Float32Array(n), r: new Float32Array(n) }; }
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
var WAVES = {
  square: function (x) { return x < 0.5 ? 0.55 : -0.55; },
  pulse: function (x) { return x < 0.25 ? 0.55 : -0.55; },
  tri: function (x) { return 4 * Math.abs(x - 0.5) - 1; },
  saw: function (x) { return 2 * x - 1; },
  sine: function (x) { return Math.sin(6.2832 * x); }
};
function tone(b, t0, dur, f0, f1, kind, vol, pan, env, vib) {
  var R = SOUND_RATE, s0 = Math.floor(t0 * R), n = Math.min(Math.floor(dur * R), b.l.length - s0);
  if (n <= 0) return;
  var w = WAVES[kind] || WAVES.sine, L = b.l, Rr = b.r;
  var gl = vol * Math.min(1, 1 - (pan || 0)), gr = vol * Math.min(1, 1 + (pan || 0));
  var full = Math.floor(dur * R);
  var att = env === "pad" ? Math.min(0.25, dur / 3) * R : 0.004 * R, rel = Math.min(0.06, dur / 4) * R;
  var decay = env === "pluck" ? Math.exp(-5 / full) : 1, df = (f1 - f0) / full / R;
  var ph = 0, e2 = 1, f = f0 / R, vm = 1;
  for (var i = 0; i < n; i++) {
    if (vib && (i & 31) === 0) vm = 1 + vib * Math.sin(2 * Math.PI * 5.5 * i / R);
    ph += f * vm; if (ph >= 1) ph -= 1;
    f += df;
    var e = e2; e2 *= decay;
    if (i < att) e *= i / att;
    if (i > full - rel) e *= (full - i) / rel;
    var v = w(ph) * e, k = s0 + i;
    L[k] += v * gl; Rr[k] += v * gr;
  }
}
function noise(b, t0, dur, vol, pan, bright, decay) {
  var R = SOUND_RATE, s0 = Math.floor(t0 * R), n = Math.floor(dur * R);
  var last = 0, seed = 12345 + s0;
  var gl = vol * Math.min(1, 1 - (pan || 0)), gr = vol * Math.min(1, 1 + (pan || 0));
  for (var i = 0; i < n; i++) {
    var k = s0 + i; if (k >= b.l.length) break;
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    var w = seed / 0x3fffffff - 1;
    var v = bright ? w - last * 0.9 : last * 0.9 + w * 0.1 * 3;
    last = w;
    var e = Math.exp(-(decay || 8) * i / R) * (i < 48 ? i / 48 : 1) * (i > n - 200 ? (n - i) / 200 : 1);
    b.l[k] += v * e * gl; b.r[k] += v * e * gr;
  }
}
function arp(b, t0, notes, step, kind, vol, pan, len) { notes.forEach(function (m, i) { tone(b, t0 + i * step, len || step * 1.6, mtof(m), mtof(m), kind, vol, pan, "pluck"); }); }

// ---- Sound effects (all made here) -----------------------------------------------------------------------
var SOUND_GUIDE = {
  click: "a soft tick when you press a button", hello: "a station chime when you sign in", chime: "the station chime", right: "a bright chime for a right answer",
  wrong: "a gentle low note for a wrong answer or a mistake", badge: "a pop and chimes for a new badge", cheer: "a crowd cheering at the end of a run or a shift",
  horn: "the train horn", whistle: "the steam whistle of Old Number 9", notch: "a click and a rising hum when you add power", release: "a puff of air when the brakes let off",
  brake: "a hiss of air when you brake more", emergency: "a big rush of air and an alarm for the emergency brake", clack: "the wheels clacking over rail joints, faster as you go faster",
  chuff: "a steam engine chuffing", motor: "the hum of the electric motors under power", diesel: "the rumble of the diesel engine under power",
  ding: "a soft ding for something ahead: a speed limit, a crossing or a tunnel", signal: "two beeps for a signal", warn: "a buzzer when you are too fast or something is wrong",
  crossbells: "crossing bells at a road crossing", tunnel: "a whoosh as you go into a tunnel", bridge: "a hollow rumble on a bridge", doors: "the door chime and the doors sliding open",
  doorclose: "the doors sliding shut", allaboard: "the conductor's whistle: all aboard!", arrive: "a two-note chime when you stop at a station", perfect: "a happy fanfare for a perfect stop",
  "switch": "a switch clicking for the headlights", clank: "a coupler clanking in the yard", cash: "a cash register", page: "a page turning when a Training Academy course begins"
};
var SOUNDS = {
  click: function (b) { tone(b, 0, 0.04, 1400, 1200, "sine", 0.25, 0, "pluck"); },
  hello: function (b) { arp(b, 0, [76, 72, 67, 72], 0.32, "sine", 0.3, 0, 0.6); },
  chime: function (b) { arp(b, 0, [72, 76, 79], 0.25, "sine", 0.28, 0, 0.7); tone(b, 0.5, 0.8, mtof(84), mtof(84), "sine", 0.1, 0.3, "pluck"); },
  right: function (b) { arp(b, 0, [72, 76, 79, 84], 0.07, "tri", 0.35, 0.2); tone(b, 0.28, 0.35, mtof(88), mtof(88), "sine", 0.18, -0.2, "pluck"); },
  wrong: function (b) { tone(b, 0, 0.35, 262, 247, "tri", 0.3, 0, "pluck"); tone(b, 0.18, 0.4, 220, 220, "tri", 0.25, 0, "pluck"); },
  badge: function (b) { tone(b, 0, 0.08, 300, 900, "sine", 0.4, 0, "pluck"); arp(b, 0.08, [84, 88, 91, 96], 0.06, "tri", 0.22, 0.3); },
  cheer: function (b) { for (var i = 0; i < 90; i++) { var t = (i * 0.019) % 1.5; noise(b, t, 0.09, 0.07, ((i * 53) % 20) / 10 - 1, true, 25); } for (var k = 0; k < 6; k++) tone(b, 0.1 + k * 0.17, 0.3, 500 + k * 60, 800 + k * 40, "sine", 0.05, k % 2 ? 0.6 : -0.6, "pluck"); },
  horn: function (b) { [311, 370, 494].forEach(function (f, i) { tone(b, 0, 1.1, f, f, "saw", 0.07, (i - 1) * 0.4, "pad", 0.003); tone(b, 0, 1.1, f * 2, f * 2, "square", 0.02, (i - 1) * 0.4, "pad"); }); },
  whistle: function (b) { [523, 659, 784].forEach(function (f, i) { tone(b, 0.05, 1.3, f * 0.97, f, "sine", 0.12, (i - 1) * 0.5, "pad", 0.006); }); noise(b, 0, 1.4, 0.06, 0, true, 1.5); },
  notch: function (b) { tone(b, 0, 0.03, 2000, 1800, "sine", 0.2, 0, "pluck"); tone(b, 0.03, 0.4, 180, 260, "saw", 0.08, 0, "pad"); },
  release: function (b) { noise(b, 0, 0.5, 0.18, 0.3, true, 7); },
  brake: function (b) { noise(b, 0, 0.6, 0.2, -0.3, true, 5); tone(b, 0, 0.03, 1600, 1500, "sine", 0.15, 0, "pluck"); },
  emergency: function (b) { noise(b, 0, 1.4, 0.35, 0, true, 2); for (var i = 0; i < 4; i++) tone(b, i * 0.3, 0.18, 880, 880, "square", 0.08, 0, ""); },
  clack: function (b) { noise(b, 0, 0.03, 0.4, -0.3, true, 90); tone(b, 0, 0.05, 140, 110, "sine", 0.3, -0.3, "pluck"); noise(b, 0.11, 0.03, 0.35, 0.3, true, 90); tone(b, 0.11, 0.05, 130, 100, "sine", 0.28, 0.3, "pluck"); },
  chuff: function (b) { noise(b, 0, 0.18, 0.4, 0, false, 18); noise(b, 0, 0.12, 0.12, 0, true, 30); },
  motor: function (b) { tone(b, 0, 1.6, 420, 520, "tri", 0.06, -0.2, "pad", 0.002); tone(b, 0, 1.6, 840, 1040, "sine", 0.03, 0.2, "pad"); },
  diesel: function (b) { for (var i = 0; i < 16; i++) tone(b, i * 0.1, 0.09, 55, 50, "saw", 0.14, (i % 2) * 0.2 - 0.1, "pluck"); },
  ding: function (b) { tone(b, 0, 0.6, mtof(84), mtof(84), "sine", 0.22, 0, "pluck"); },
  signal: function (b) { tone(b, 0, 0.12, 1047, 1047, "square", 0.1, 0, ""); tone(b, 0.2, 0.12, 1319, 1319, "square", 0.1, 0, ""); },
  warn: function (b) { for (var i = 0; i < 3; i++) tone(b, i * 0.18, 0.12, 440, 440, "square", 0.12, 0, ""); },
  crossbells: function (b) { for (var i = 0; i < 8; i++) { tone(b, i * 0.25, 0.4, 1175, 1175, "sine", 0.18, i % 2 ? 0.6 : -0.6, "pluck"); tone(b, i * 0.25, 0.3, 2350, 2350, "sine", 0.05, i % 2 ? 0.6 : -0.6, "pluck"); } },
  tunnel: function (b) { noise(b, 0, 1.2, 0.3, 0, false, 1.5); tone(b, 0, 1.2, 90, 70, "sine", 0.15, 0, "pad"); },
  bridge: function (b) { for (var i = 0; i < 10; i++) { tone(b, i * 0.15, 0.14, 70, 60, "tri", 0.25, (i % 2) * 0.4 - 0.2, "pluck"); noise(b, i * 0.15, 0.04, 0.15, 0, true, 50); } },
  doors: function (b) { tone(b, 0, 0.3, mtof(79), mtof(79), "sine", 0.22, 0, "pluck"); tone(b, 0.25, 0.4, mtof(76), mtof(76), "sine", 0.22, 0, "pluck"); noise(b, 0.6, 0.6, 0.12, -0.5, false, 3); noise(b, 0.6, 0.6, 0.12, 0.5, false, 3); },
  doorclose: function (b) { tone(b, 0, 0.12, 988, 988, "square", 0.06, 0, ""); tone(b, 0.18, 0.12, 988, 988, "square", 0.06, 0, ""); noise(b, 0.3, 0.5, 0.12, 0, false, 4); noise(b, 0.8, 0.06, 0.4, 0, true, 60); },
  allaboard: function (b) { tone(b, 0, 0.9, 2800, 2800, "sine", 0.15, 0, "pad", 0.04); noise(b, 0, 0.9, 0.03, 0, true, 2); },
  arrive: function (b) { tone(b, 0, 0.5, mtof(79), mtof(79), "sine", 0.25, -0.2, "pluck"); tone(b, 0.3, 0.8, mtof(72), mtof(72), "sine", 0.25, 0.2, "pluck"); },
  perfect: function (b) { arp(b, 0, [67, 72, 76, 79], 0.1, "tri", 0.28, 0); tone(b, 0.4, 0.7, mtof(84), mtof(84), "tri", 0.25, 0, "pluck"); tone(b, 0.4, 0.7, mtof(88), mtof(88), "sine", 0.12, 0.3, "pluck"); },
  "switch": function (b) { tone(b, 0, 0.03, 2500, 2200, "square", 0.15, 0, "pluck"); },
  clank: function (b) { noise(b, 0, 0.08, 0.5, 0, true, 40); tone(b, 0, 0.5, 320, 300, "square", 0.08, 0, "pluck"); tone(b, 0, 0.5, 517, 510, "sine", 0.1, 0.2, "pluck"); },
  page: function (b) { noise(b, 0, 0.25, 0.12, -0.6, false, 10); noise(b, 0.1, 0.2, 0.08, 0.6, true, 18); },
  cash: function (b) { tone(b, 0, 0.05, 2000, 2000, "square", 0.08, 0, "pluck"); noise(b, 0.05, 0.15, 0.2, 0, true, 30); tone(b, 0.2, 0.8, 2637, 2637, "sine", 0.18, 0, "pluck"); tone(b, 0.2, 0.8, 3520, 3520, "sine", 0.08, 0, "pluck"); }
};
var SOUND_LEN = { hello: 1.6, chime: 1.4, right: 0.7, wrong: 0.7, badge: 0.5, cheer: 1.7, horn: 1.2, whistle: 1.5, notch: 0.5, release: 0.6, brake: 0.7, emergency: 1.5, clack: 0.2, chuff: 0.22,
  motor: 1.7, diesel: 1.7, ding: 0.7, signal: 0.4, warn: 0.6, crossbells: 2.2, tunnel: 1.3, bridge: 1.6, doors: 1.3, doorclose: 0.9, allaboard: 1.0, arrive: 1.2, perfect: 1.2, "switch": 0.1, clank: 0.6, cash: 1.1, page: 0.4 };
var SOUND_NAMES = Object.keys(SOUNDS);
function finish(b) { for (var c = 0; c < 2; c++) { var ch = c ? b.r : b.l; for (var i = 0; i < ch.length; i++) ch[i] = Math.tanh(ch[i] * 1.1) * 0.92; } return b; }
function makeSound(name) { var b = sbuf(SOUND_LEN[name] || 0.6); if (SOUNDS[name]) SOUNDS[name](b); return finish(b); }

function kick(b, t, v) { tone(b, t, 0.18, 120, 40, "sine", v || 0.7, 0, "pluck"); }
function snare(b, t, v, p) { noise(b, t, 0.14, v || 0.25, p || 0, true, 22); tone(b, t, 0.08, 220, 180, "tri", (v || 0.25) * 0.6, 0, "pluck"); }

// 24-bit PCM WAV, 48,000 Hz, two channels.
function wavBytes(b) {
  var n = b.l.length, data = n * 6, out = new Uint8Array(44 + data), v = new DataView(out.buffer);
  var str = function (o, s) { for (var i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  str(0, "RIFF"); v.setUint32(4, 36 + data, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, SOUND_RATE, true); v.setUint32(28, SOUND_RATE * 6, true); v.setUint16(32, 6, true); v.setUint16(34, 24, true);
  str(36, "data"); v.setUint32(40, data, true);
  var o = 44;
  for (var i = 0; i < n; i++) for (var c = 0; c < 2; c++) {
    var ch = c ? b.r : b.l;
    var s = Math.round(Math.max(-1, Math.min(1, ch[i])) * 8388607); if (s < 0) s += 16777216;
    out[o++] = s & 255; out[o++] = (s >> 8) & 255; out[o++] = (s >> 16) & 255;
  }
  return out;
}
return { SOUND_RATE: SOUND_RATE, SOUND_GUIDE: SOUND_GUIDE, SOUND_NAMES: SOUND_NAMES, makeSound: makeSound, wavBytes: wavBytes };
}
var SK = SonaSoundKit();
