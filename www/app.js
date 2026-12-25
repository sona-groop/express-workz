// SPDX-License-Identifier: AGPL-3.0-or-later
// Express Workz for phones (Android), Windows and web browsers (iPhone too).
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The game and sounds are the same files the Linux app uses.
"use strict";
const NAME = APP_NAME;
const $ = id => document.getElementById(id);
const native = window.AppNative || null;
const KEY = "expressworkz";
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.users) return v; } catch (e) { /* none yet */ } return { last: null, users: {} }; }
const P = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(P)); return true; } catch (e) { say("Could not save. The storage for this app may be full.", true); return false; } }
const READER = !!(native && native.isScreenReaderOn && native.isScreenReaderOn());
const DEFAULTS = { speech: true, rate: 1, sounds: true, effectsVolume: 80, big: false, contrast: false };
function fillSettings(s) { s = s || {}; for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k]; for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k]; return s; }
let user = null, signedIn = false, S = fillSettings({}), guestGame = null;
const rng = makeRng((Date.now() ^ 0x5eed) >>> 0);
function storyOf() { const u = user ? P.users[user] : null; if (!u) return guestGame; u.game = fixState(u.game); return u.game; }
function setStory(st) { const u = user ? P.users[user] : null; if (u) { u.game = st; persist(); } else guestGame = st; }
async function hashPin(pin, salt) {
  const text = salt + ":" + pin;
  if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return "f" + h.toString(16);
}

// ---- Speech: the host's voice (the device's voice) reads every screen, unless turned off.
let lastText = "", alt = false;
function speak(text, urgent) {
  if (!S.speech || !text) return;
  if (native && native.speak) native.speak(text, S.rate, !!urgent);
  else if (window.speechSynthesis) { if (urgent) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = S.rate; u.lang = "en-US"; speechSynthesis.speak(u); }
}
function say(text, urgent, spoken) {
  if (!text) return;
  lastText = spoken || text; alt = !alt;
  $("status").textContent = text + (alt ? "" : " ");
  if (spoken) { const was = S.speech; S.speech = true; speak(spoken, urgent); S.speech = was; } else speak(text, urgent);
}
function hush() { if (native && native.stop) native.stop(); else if (window.speechSynthesis) speechSynthesis.cancel(); }

// ---- Sound: every effect is made by the app (48,000 Hz stereo).
let ac = null; const buffers = {};
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SK.SOUND_RATE }); } catch (e) { try { ac = new AudioContext(); } catch (e2) { ac = null; } } }
  if (ac && ac.state === "suspended") ac.resume();
  return ac;
}
function playSound(name, vol) {
  if (!S.sounds || !audio()) return;
  if (!buffers[name]) { const b = SK.makeSound(name), buf = ac.createBuffer(2, b.l.length, SK.SOUND_RATE); buf.copyToChannel(b.l, 0); buf.copyToChannel(b.r, 1); buffers[name] = buf; }
  const src = ac.createBufferSource(); src.buffer = buffers[name]; const g = ac.createGain(); g.gain.value = (vol === undefined ? 1 : vol) * S.effectsVolume / 100; src.connect(g).connect(ac.destination); src.start();
}
function applyLooks() { document.body.classList.toggle("contrast", !!S.contrast); document.body.classList.toggle("big", !!S.big); }

// ---- Building pages -----------------------------------------------------------------------
const TABS = [["story", "Station"], ["journal", "Records"], ["account", "Sign In"], ["settings", "Settings"], ["about", "About"]];
let backFn = null, pageId = "", keyFn = null, timers = [];
function clearTimers() { timers.forEach(t => clearTimeout(t)); timers = []; }
function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
function el(tag, props, kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) { if (k === "text") e.textContent = props[k]; else if (k === "cls") e.className = props[k]; else e.setAttribute(k, props[k]); }
  for (const kid of kids || []) if (kid) e.appendChild(kid);
  return e;
}
function btn(label, fn, desc, aria) {
  const b = el("button", { type: "button", text: label });
  if (aria || desc) b.setAttribute("aria-label", (aria || label) + (desc ? ". " + desc : ""));
  b.addEventListener("click", () => { audio(); playSound("click", 0.5); fn(); });
  return b;
}
const p_ = (text, cls) => el("p", { text: text, cls: cls || "" });
const reading = (text, label) => el("div", { cls: "reading", tabindex: "-1", role: "region", "aria-label": label || "Text", text: text });
function nav(current) {
  const n = el("nav", { "aria-label": "Tabs" });
  TABS.forEach(([id, label]) => { const b = btn(label, () => openTab(id)); if (id === current) { b.setAttribute("aria-current", "page"); b.className = "current"; } n.appendChild(b); });
  return n;
}
function page(id, title, kids, focus, back, tab) {
  clearTimers(); stopCab(); keyFn = null;
  pageId = id; backFn = back || null;
  const m = $("main"); m.innerHTML = "";
  if (tab !== null && signedIn) m.appendChild(nav(tab || ""));
  const h = el("h1", { text: title, tabindex: "-1" }); m.appendChild(h);
  for (const k of kids) if (k) m.appendChild(k);
  document.title = title + " - " + NAME; (focus || h).focus(); window.scrollTo(0, 0);
}
function openTab(id) { if (!signedIn) return; ({ story: () => storyPage(), journal: () => journalPage(), account: () => accountPage(), settings: () => settingsPage(), about: () => helpPage(() => storyPage()) })[id](); }

// ---- Sign in ------------------------------------------------------------------------------------
function signInPage(first) {
  user = null; signedIn = false;
  const names = Object.keys(P.users).sort((a, b) => (b === P.last) - (a === P.last) || a.localeCompare(b));
  const people = names.map(n => btn(n, () => signIn(n), (P.users[n].salt ? "Has a password. " : "") + (P.users[n].game && P.users[n].game.name ? "Engineer: " + P.users[n].game.name : "No game yet"), "Sign in as " + n));
  const fresh = btn("New profile", () => newProfilePage(), "Make a profile so your game is saved");
  page("signin", "Welcome to " + NAME, [p_(names.length ? "Who is playing today? Choose your name. Your game and settings are saved for you." : "Make a profile to save your game, or play as a guest."),
    ...people, fresh, btn("Play as a guest", () => useProfile(null), "Nothing is saved"), btn("Help", () => helpPage(() => signInPage()))], people[0] || fresh, null, null);
  playSound("hello");
  say((first ? "Welcome to " + NAME + "! " : "") + "Who is playing today? Choose your name, make a new profile, or play as a guest.", true);
}
function signIn(n) {
  const u = P.users[n]; if (!u.salt) { useProfile(n); return; }
  const inp = el("input", { type: "password", id: "pw", autocomplete: "current-password" });
  const go = async () => { if (await hashPin(inp.value, u.salt) === u.hash) useProfile(n); else { playSound("wrong"); say("That password is not right. Try again.", true); inp.value = ""; inp.focus(); } };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  page("password", "Password for " + n, [el("label", { for: "pw", text: "Password" }), inp, btn("Sign in", go), btn("Back", () => signInPage())], inp, () => signInPage(), null);
  say("Type the password for " + n + ", then press Sign in.", true);
}
function newProfilePage(keepGuest, made) {
  const name = el("input", { type: "text", id: "nm", maxlength: "30", autocomplete: "off" }), pw = el("input", { type: "password", id: "p1" }), pw2 = el("input", { type: "password", id: "p2" });
  const back = () => (made ? storyPage() : signedIn ? accountPage() : signInPage());
  const make = btn("Make my profile", async () => {
    const n = name.value.trim(); let err = "";
    if (!n) err = "Type your name first."; else if (Object.keys(P.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a profile called " + n + "."; else if (pw.value !== pw2.value) err = "The two passwords are not the same.";
    if (err) { playSound("wrong"); say(err, true); return; }
    const salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : "";
    P.users[n] = { salt: salt, hash: salt ? await hashPin(pw.value, salt) : "", settings: fillSettings({}), game: keepGuest && !user ? guestGame : null };
    if (made) { persist(); playSound("hello"); made(n); return; }
    user = n; persist(); useProfile(n, true);
  });
  page("newprofile", "New profile", [el("label", { for: "nm", text: "Your name" }), name, el("label", { for: "p1", text: "Password (you can leave it empty)" }), pw, el("label", { for: "p2", text: "Type the password again" }), pw2, make, btn("Back", back)], name, back, null);
  say("Make a new profile. Type your name. A password is only needed if you want one. Then press Make my profile.", true);
}
function useProfile(n, fresh) {
  user = n; signedIn = true;
  if (n) { const u = P.users[n]; u.settings = fillSettings(u.settings); u.game = fixState(u.game); S = u.settings; P.last = n; persist(); }
  else { S = fillSettings({}); guestGame = null; }
  applyLooks(); playSound("hello");
  storyPage(n ? (fresh ? "Welcome, " + n + "!" : "Welcome back, " + n + "!") : "Hi, guest! Your game will not be saved. Choose Sign In to make a profile.");
}

// ---- Game: continue, or start a new engineer -------------------------------------------------------
let st = null, shown = null;
function storyPage(greet) {
  const g = storyOf();
  if (!g || !g.name) {
    page("story", "Express Workz", [p_("Make a new engineer to begin.")], null, null, "story");
    return beginNew(greet);
  }
  const cont = btn("Continue as " + g.name, () => play(g), rankOf(g.xp) + ", $" + g.money + (g.drive ? ", in the middle of a run" : ""));
  const fresh = btn("Start over with a new engineer", () => confirmNew());
  page("story", "Express Workz", [p_(g.name + ". Rank: " + rankOf(g.xp) + ". Money: $" + g.money + ". Experience: " + g.xp + "." + (g.drive ? " You are in the middle of a run." : "")), cont, fresh, btn("Hear my records", () => journalPage())], cont, null, "story");
  keyFn = e => { if (e.key === "1") { cont.click(); return true; } if (e.key === "2") { fresh.click(); return true; } return false; };
  say((greet ? greet + " " : "") + "Station. Press 1 to continue as " + g.name + ", or 2 to start over.", true);
}
function beginNew(greet) {
  const g = newState((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0);
  setStory(g); play(g, greet);
}
function confirmNew() {
  const g = storyOf(), no = btn("No, keep " + g.name, () => storyPage());
  page("new", "Start over?", [p_("This replaces " + g.name + "'s game, with all the money, rank and badges. It cannot be undone."), no, btn("Yes, start over", () => beginNew())], no, () => storyPage(), "story");
  say("Start over? This replaces " + g.name + "'s game. Choose No or Yes.", true);
}
function play(g, greet) { st = g; showScreen(view(st), greet); }
// Every choice changes the game, and the game is saved right away.
function act(fn) {
  let next;
  try { next = fn(); } catch (e) { say("Something went wrong: " + e.message, true); return; }
  setStory(st); showScreen(next);
}
function showScreen(scr, greet) {
  shown = scr;
  if (scr.drive) return cabPage(scr, greet);
  const kids = [reading(scr.text, "Text")];
  let focus = null;
  if (scr.input) {
    const inp = el("input", { type: "text", id: "answer", maxlength: "40", autocomplete: "off" });
    const send = () => { if (!inp.value.trim()) { say("Type something first.", true); inp.focus(); return; } const v = inp.value; act(() => scr.input.go(v)); };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); send(); } });
    kids.push(el("label", { for: "answer", text: scr.input.label }), inp, btn("Enter", send));
    focus = inp;
  }
  const bs = scr.choices.map((c, i) => btn((i < 9 ? (i + 1) + ". " : (i === 9 ? "0. " : "")) + c.label, () => act(() => c.go())));
  kids.push(...bs);
  kids.push(btn("Hear it again", () => say(scr.text, true), "Key R"));
  kids.push(btn(user ? "Save and leave" : "Leave the game", () => { hush(); setStory(st); storyPage(user ? "Your game is saved." : ""); }, user ? "Your game saves after every choice" : "Guests' games are not saved"));
  page("game", scr.title, kids, focus || bs[0], scr.back ? () => act(scr.back) : () => storyPage(), "story");
  keyFn = e => {
    const n = e.key === "0" ? 10 : parseInt(e.key, 10);
    if (n >= 1 && n <= Math.min(10, scr.choices.length)) { play_("click"); act(() => scr.choices[n - 1].go()); return true; }
    if (e.key === "r" || e.key === "R") { say(scr.text, true); return true; }
    return false;
  };
  if (scr.sound) play_(scr.sound);
  if (/You earned the badge/.test(scr.text)) later(900, () => play_("badge"));
  say((greet ? greet + " " : "") + scr.text, true);
}
function play_(name, vol) { playSound(name, vol); }
// ---- The cab: drive the train. driveTick runs ten times a second.
const CAB_KEYS = [["up", "More power, or less brake", "Up arrow or A"], ["down", "Less power, or more brake", "Down arrow or Z"], ["coast", "Coast", "N"], ["emergency", "Emergency brake", "E"],
  ["horn", "Horn", "H"], ["doors", "Doors", "D"], ["lights", "Headlights", "L"], ["status", "Speed and limit", "S"], ["ahead", "What's ahead", "I"], ["time", "Time", "T"], ["all", "Everything", "C"], ["pause", "Pause or go on", "P"]];
const KEYMAP = { ArrowUp: "up", a: "up", A: "up", ArrowDown: "down", z: "down", Z: "down", n: "coast", N: "coast", e: "emergency", E: "emergency", Backspace: "emergency",
  h: "horn", H: "horn", d: "doors", D: "doors", l: "lights", L: "lights", s: "status", S: "status", i: "ahead", I: "ahead", t: "time", T: "time", c: "all", C: "all", p: "pause", P: "pause" };
let cabTimer = null, cabLast = 0, cabSave = 0, cabStatus = null;
function stopCab() { if (cabTimer) { clearInterval(cabTimer); cabTimer = null; } }
function cabOut(out) {
  for (const m of out.msgs) { if (m.sound) play_(m.sound, m.sound === "clack" || m.sound === "chuff" ? 0.55 : m.sound === "motor" || m.sound === "diesel" ? 0.4 : 1); if (m.text) say(m.text, m.urgent); }
  if (out.status && cabStatus) cabStatus.textContent = out.status;
  if (out.save) setStory(st);
  if (out.finished) { stopCab(); setStory(st); showScreen(view(st)); }
}
function cabDo(k) { audio(); cabOut(driveKey(st, k)); }
function cabPage(scr, greet) {
  const intro = reading(scr.text, "Cab");
  cabStatus = el("p", { cls: "reading", id: "cab", text: "" });
  const bs = CAB_KEYS.map(([k, label, key]) => { const b = el("button", { type: "button", text: label + " (" + key + ")" }); b.addEventListener("click", () => cabDo(k)); return b; });
  const menu = btn("Run menu (Escape)", () => act(scr.back));
  page("game", scr.title, [intro, el("h2", { text: "Train status" }), cabStatus, ...bs, menu], bs[0], () => act(scr.back), "story");
  keyFn = e => { if (e.key === "r" || e.key === "R") { say(scr.text, true); return true; } const k = KEYMAP[e.key]; if (k) { cabDo(k); return true; } return false; };
  if (scr.sound) play_(scr.sound);
  say((greet ? greet + " " : "") + scr.text, true);
  cabLast = Date.now(); cabSave = 0;
  cabTimer = setInterval(() => {
    const now = Date.now(), dt = Math.min(0.5, (now - cabLast) / 1000); cabLast = now;
    cabSave += dt; if (cabSave > 5) { cabSave = 0; setStory(st); }
    cabOut(driveTick(st, dt));
  }, 100);
}
// ---- Records ----------------------------------------------------------------------------------------
function journalPage() {
  const g = storyOf();
  const text = g && g.name ? journal(g) : "No engineer yet. Start the game to make one.";
  const body = reading(text, "Records");
  page("journal", "Records", [body, btn("Back to the game", () => storyPage())], body, () => storyPage(), "journal");
  say("Records. " + (g && g.name ? g.name + ", " + rankOf(g.xp) + ". " : "") + "The records have focus.", true);
}
// ---- Sign in tab, settings, help ----------------------------------------------------------------------
function accountPage() {
  const items = [];
  let text;
  if (user) {
    const g = storyOf();
    text = "You are signed in as " + user + ". Your game saves by itself after every choice." + (g && g.name ? " Your engineer is " + g.name + "." : "");
    items.push(p_(text), btn("Save my game now", () => { const okSaved = persist(); playSound(okSaved ? "badge" : "wrong"); if (okSaved) say("Saved! Your game is safe.", true); }), btn("Change my password", () => passwordPage()), btn("Switch profile", () => signInPage()), btn("Make a new profile", () => newProfilePage()));
  } else {
    text = "You are a guest, so your game is not saved yet. Make a profile to keep it.";
    items.push(p_(text), btn("Make a profile and keep my game", () => newProfilePage(true)), btn("Sign in as someone else", () => signInPage()));
  }
  items.push(p_("Your game is kept on this device only, in this app's own storage. Nothing is sent anywhere."));
  page("account", "Sign In", items, items[1], () => storyPage(), "account");
  say("Sign In. " + text, true);
}
function passwordPage() {
  const u = P.users[user], old = el("input", { type: "password", id: "op" }), pw = el("input", { type: "password", id: "np" }), pw2 = el("input", { type: "password", id: "np2" });
  const ok = btn("Change password", async () => {
    if (u.salt && await hashPin(old.value, u.salt) !== u.hash) { playSound("wrong"); say("The old password is not right.", true); return; }
    if (pw.value !== pw2.value) { playSound("wrong"); say("The two new passwords are not the same.", true); return; }
    u.salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : ""; u.hash = u.salt ? await hashPin(pw.value, u.salt) : "";
    persist(); accountPage(); say(u.salt ? "Your new password is saved." : "Your password is removed.", true);
  });
  page("password2", "Change my password", (u.salt ? [el("label", { for: "op", text: "Old password" }), old] : []).concat([el("label", { for: "np", text: "New password (empty for none)" }), pw, el("label", { for: "np2", text: "Type the new password again" }), pw2, ok, btn("Back", () => accountPage())]), u.salt ? old : pw, () => accountPage(), "account");
  say("Change your password.", true);
}
function settingsPage() {
  const check = (key, label, after) => { const c = el("input", { type: "checkbox", id: "s_" + key }); c.checked = !!S[key]; c.addEventListener("change", () => { S[key] = c.checked; persist(); if (after) after(); playSound("click"); }); return el("label", {}, [c, document.createTextNode(" " + label)]); };
  const range = (key, label, lo, hi, step) => { const r = el("input", { type: "range", id: "s_" + key, min: lo, max: hi, step: step }); r.value = S[key]; r.addEventListener("change", () => { S[key] = parseFloat(r.value); persist(); }); return el("label", {}, [document.createTextNode(label + " "), r]); };
  const first = check("speech", "Voice (reads every screen and the driving callouts)");
  page("settings", "Settings", [first, range("rate", "Voice speed", 0.5, 2.5, 0.1), check("sounds", "Sound effects"), range("effectsVolume", "Effects volume", 0, 100, 5),
    check("big", "Large text", applyLooks), check("contrast", "High contrast", applyLooks), p_(user ? "Settings are saved for " + user + "." : "You are a guest: settings are not saved."), btn("Help", () => helpPage(() => settingsPage()))], first.querySelector("input"), () => storyPage(), "settings");
  say("Settings. Voice, sounds and looks.", true);
}
function helpPage(back) {
  const body = reading(HELP_TEXT + "\n\nSound effects:\n" + Object.keys(SK.SOUND_GUIDE).map(k => SK.SOUND_GUIDE[k]).join(".\n") + ".", "Help");
  page("help", "About and Help", [body, btn("Back", back)], body, back, signedIn ? "about" : null);
  say("About and Help. The help text has focus.", true);
}
// ---- Keys, Back button ------------------------------------------------------------------------------
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { hush(); e.preventDefault(); if (backFn) backFn(); return; }
  if (e.key === "F1") { e.preventDefault(); if (pageId !== "help") helpPage(signedIn ? () => storyPage() : () => signInPage()); return; }
  if (e.key === "F2") { e.preventDefault(); S.speech = !S.speech; persist(); if (!S.speech) hush(); else say("Voice on.", true); return; }
  if (e.key === "F3") { e.preventDefault(); S.sounds = !S.sounds; persist(); say(S.sounds ? "Sound effects on." : "Sound effects off.", true); return; }
  if (e.key === "F5" && lastText) { e.preventDefault(); say(lastText, true); return; }
  const typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (keyFn && !typing && !e.ctrlKey && !e.altKey && !e.metaKey && keyFn(e)) { e.preventDefault(); return; }
  if (native && e.ctrlKey && /^[1-5]$/.test(e.key) && signedIn) { e.preventDefault(); openTab(TABS[parseInt(e.key, 10) - 1][0]); }
});
window.appBack = () => { if (backFn) { backFn(); return true; } return false; };
window.appPause = () => { hush(); if (st && st.drive && st.page === "drive") { st.drive.paused = true; setStory(st); } };
signInPage(true);
