// SPDX-License-Identifier: AGPL-3.0-or-later
// Express Workz: the game engine. The whole game is one small "state" object that can be saved
// and loaded. view(state) returns a screen:
//   { title, text, choices: [{ label, go }], input: { label, go(text) }, sound, back, drive }
// go() changes the state and returns the next screen. A screen with drive: true is the cab of a
// train: the app calls driveTick(state, seconds) a few times a second and driveKey(state, key) for
// the driving keys. Both return { msgs: [{ text, urgent, sound }], finished, save, status }.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";

function makeRng(seed) {
  var s = seed >>> 0;
  return function () { s = (s + 0x6d2b79f5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(rng, a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function pick(rng, a) { return a[Math.floor(rng() * a.length)]; }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function listAnd(a) { return a.length < 2 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
function choice(label, go) { return { label: label, go: go }; }
function screen(title, text, choices, extra) { var s = { title: title, text: text, choices: choices || [] }; for (var k in extra || {}) s[k] = extra[k]; return s; }
function today() { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
function fill(text, st) { return text.replace(/\{name\}/g, st.name); }
function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
function plural(n, one, many) { return n + " " + (n === 1 ? one : (many || one + "s")); }
function routeById(id) { for (var i = 0; i < ROUTES.length; i++) if (ROUTES[i].id === id) return ROUTES[i]; return null; }
function jobById(id) { for (var i = 0; i < JOBS.length; i++) if (JOBS[i].id === id) return JOBS[i]; return null; }
function rankOf(xp) { var r = RANKS[0][1]; RANKS.forEach(function (x) { if (xp >= x[0]) r = x[1]; }); return r; }
function nextRank(xp) { for (var i = 0; i < RANKS.length; i++) if (RANKS[i][0] > xp) return RANKS[i]; return null; }
function badgeName(id) { for (var i = 0; i < BADGES.length; i++) if (BADGES[i][0] === id) return BADGES[i][1]; return id; }
function giveBadge(st, id) { if (st.badges.indexOf(id) >= 0) return ""; st.badges.push(id); return " You earned the badge: " + badgeName(id) + "!"; }
function payBonus(st) { return st.upgrades.length * UPGRADE_BONUS; }
function trainName(st, id) { var t = TRAINS[id], nm = st.engineNames[id]; return (st.paints[id] ? "your " + st.paints[id] + " " : "") + t.name.replace(/^the /, st.paints[id] ? "" : "the ") + (nm ? ", named " + nm : ""); }
function unlocked(st, r) { return st.xp >= r.xp; }
function courseById(id) { for (var i = 0; i < COURSES.length; i++) if (COURSES[i].id === id) return COURSES[i]; return null; }
function certified(st, id) { return st.certs.indexOf(id) >= 0; }
function jobRate(st, jobId) { var c = COURSES.filter(function (x) { return x.job === jobId; })[0]; return c && certified(st, c.id) ? 15 : 12; }

// ---- the state ------------------------------------------------------------------------------------
function newState(seed) {
  return { v: VERSION, seed: seed >>> 0, page: "name", name: "", editing: false, openingStep: 0, money: 0, earned: 0, xp: 0, badges: [], helper: true, fast: false,
    route: "", drive: null, job: null, course: null, certs: [], result: "", shopTrain: "", note: "", started: today(), log: [], paints: {}, engineNames: {}, upgrades: [],
    stats: { runs: 0, perfect: 0, miles: 0, routes: [], best: {}, shifts: {}, right: 0, asked: 0 } };
}
function fixState(st) {
  if (!st || typeof st !== "object") return null;
  var d = newState(st.seed || 1);
  for (var k in d) if (k !== "drive" && k !== "job" && k !== "course" && (!(k in st) || typeof st[k] !== typeof d[k] || Array.isArray(d[k]) !== Array.isArray(st[k]))) st[k] = d[k];
  for (var s in d.stats) if (!(s in st.stats) || typeof st.stats[s] !== typeof d.stats[s] || Array.isArray(d.stats[s]) !== Array.isArray(st.stats[s])) st.stats[s] = d.stats[s];
  if (!st.drive || typeof st.drive !== "object" || !routeById(st.drive.route)) st.drive = null;
  if (!st.job || typeof st.job !== "object" || !jobById(st.job.id) || !st.job.q) st.job = null;
  if (st.page === "drive" || st.page === "runmenu") { if (!st.drive) st.page = "hub"; else st.drive.paused = true; }
  if (st.page === "job" && !st.job) st.page = "hub";
  if (!st.course || typeof st.course !== "object" || !courseById(st.course.id) || !Array.isArray(st.course.queue)) st.course = null;
  if (st.page === "course" && !st.course) st.page = "academy";
  if (st.page === "brief" && !routeById(st.route)) st.page = "routes";
  return st;
}
function journal(st) {
  var lines = [st.name + ", " + rankOf(st.xp) + ". Started " + st.started + ".", "Experience: " + st.xp + " points. Money: " + money(st.money) + ". Earned in all: " + money(st.earned) + "."];
  var nr = nextRank(st.xp); lines.push(nr ? "Next rank: " + nr[1] + " at " + nr[0] + " experience." : "You have the highest rank!");
  lines.push("Train runs: " + st.stats.runs + ". Miles driven: " + st.stats.miles.toFixed(1) + ". Perfect stops: " + st.stats.perfect + ".");
  ROUTES.forEach(function (r) { var b = st.stats.best[r.id]; lines.push(cap(r.name) + ": " + (!unlocked(st, r) ? "locked until " + r.xp + " experience." : b === undefined ? "not driven yet." : "best score " + b + " of 100.")); });
  JOBS.forEach(function (j) { var n = st.stats.shifts[j.id] || 0; lines.push(j.name + ": " + plural(n, "shift") + " worked."); });
  lines.push("Academy certificates: " + (st.certs.length ? listAnd(st.certs.map(function (c) { return courseById(c).name.replace(" Training", ""); })) : "none yet") + ", " + st.certs.length + " of " + COURSES.length + ".");
  if (st.stats.asked) lines.push("Job questions answered right: " + st.stats.right + " of " + st.stats.asked + ".");
  var painted = Object.keys(st.paints); if (painted.length) lines.push("Painted trains: " + listAnd(painted.map(function (t) { return TRAINS[t].name.replace(/^the /, "") + " in " + st.paints[t]; })) + ".");
  var named = Object.keys(st.engineNames); if (named.length) lines.push("Named trains: " + listAnd(named.map(function (t) { return TRAINS[t].name.replace(/^the /, "") + " named " + st.engineNames[t]; })) + ".");
  lines.push("Station upgrades: " + (st.upgrades.length ? listAnd(st.upgrades.map(function (u) { for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i][0] === u) return UPGRADES[i][1].toLowerCase(); return u; })) + ". Pay bonus: " + payBonus(st) + " percent." : "none yet") + ".");
  lines.push("Badges: " + (st.badges.length ? listAnd(st.badges.map(badgeName)) : "none yet") + ".");
  if (st.log.length) lines.push("Recent work:\n" + st.log.slice(-8).join("\n"));
  return lines.join("\n");
}
function addLog(st, text) { st.log.push(today() + ": " + text); if (st.log.length > 30) st.log = st.log.slice(-30); }
function earn(st, pay, xp) {
  var before = rankOf(st.xp);
  st.money += pay; st.earned += pay; st.xp += xp;
  var t = "";
  if (rankOf(st.xp) !== before) {
    t += " Hooray! You are now a " + rankOf(st.xp) + "!";
    ROUTES.forEach(function (r) { if (r.xp > 0 && st.xp >= r.xp && st.xp - xp < r.xp) t += " New route open: " + r.name + "!"; });
  }
  if (st.earned >= 10000) t += giveBadge(st, "rich");
  if (st.xp >= RANKS[RANKS.length - 1][0]) t += giveBadge(st, "master");
  return t;
}

// ---- screens -----------------------------------------------------------------------------------------
function view(st) {
  var T = APP_NAME;
  if (st.page === "name") {
    return screen(T, st.editing ? "What name should Express Workz call you now? It is " + st.name + " now." : "Welcome to Express Workz, a train simulator! First, what is your name, engineer?", st.editing ? [choice("Keep the name " + st.name, function () { st.editing = false; st.page = "records"; return view(st); })] : [], {
      sound: "whistle", input: { label: "Type your name, then press Enter", go: function (t) {
        var n = String(t).replace(/\s+/g, " ").trim().slice(0, 30);
        if (!n) return view(st);
        st.name = n;
        if (st.editing) { st.editing = false; st.page = "records"; return view(st); }
        st.page = "opening"; st.openingStep = 0; return view(st);
      } } });
  }
  if (st.page === "opening") {
    var last = st.openingStep >= OPENING.length - 1;
    return screen(T + ": welcome", fill(OPENING[st.openingStep], st), [choice(last ? "Go into the station" : "Continue", function () {
      if (last) { st.page = "hub"; return hub(st, ""); }
      st.openingStep++; return view(st);
    })], { sound: st.openingStep === 0 ? "chime" : null });
  }
  if (st.page === "hub") return hub(st, "");
  if (st.page === "routes") return routes(st, "");
  if (st.page === "brief") return brief(st, "");
  if (st.page === "drive") return driveScreen(st);
  if (st.page === "runmenu") return runMenu(st);
  if (st.page === "result") return resultScreen(st);
  if (st.page === "job") return jobScreen(st);
  if (st.page === "academy") return academy(st, "");
  if (st.page === "course") return courseScreen(st);
  if (st.page === "shop") return shop(st, "");
  if (st.page === "painttrain") return paintTrain(st);
  if (st.page === "paintcolor") return paintColor(st);
  if (st.page === "nametrain") return nameTrain(st);
  if (st.page === "nameinput") return nameInput(st);
  if (st.page === "upgrades") return upgrades(st, "");
  if (st.page === "records") return records(st);
  st.page = "hub"; return hub(st, "");
}
function hub(st, note) {
  st.page = "hub";
  var nr = nextRank(st.xp);
  var text = note + "Express Workz Central Station. " + st.name + ", " + rankOf(st.xp) + ". Money: " + money(st.money) + ". Experience: " + st.xp + (nr ? ", " + (nr[0] - st.xp) + " more to " + nr[1] : "") + ". What would you like to do?";
  var go = function (fn) { return function () { return fn(); }; };
  var cs = [choice("Drive a train", go(function () { return routes(st, ""); }))];
  cs.push(choice("Training Academy: courses for conductors, engineers and every job, and Grandpa Gus's rail school", go(function () { return academy(st, ""); })));
  JOBS.forEach(function (j) { if (j.id !== "school") cs.push(choice(j.name + ": " + j.about, go(function () { return startJob(st, j.id); }))); });
  cs.push(choice("Shop and station upgrades", go(function () { return shop(st, ""); })));
  cs.push(choice("My records, and change my name", go(function () { st.page = "records"; return view(st); })));
  return screen(T_, text, cs, { sound: note ? null : "chime" });
}
function records(st) {
  st.page = "records";
  return screen(T_ + ": my records", journal(st), [choice("Back to the station", function () { return hub(st, ""); }), choice("Change my name", function () { st.editing = true; st.page = "name"; return view(st); })], { back: function () { return hub(st, ""); } });
}
var T_ = APP_NAME;

// ---- Choosing a route --------------------------------------------------------------------------------
function routes(st, note) {
  st.page = "routes";
  var cs = ROUTES.map(function (r) {
    var t = TRAINS[r.train], b = st.stats.best[r.id];
    if (!unlocked(st, r)) return choice("Locked: " + cap(r.name) + ". Opens at " + r.xp + " experience, " + rankOf(r.xp) + ".", function () { return routes(st, cap(r.name) + " opens when you have " + r.xp + " experience. You have " + st.xp + ". Work any job or drive the open routes to earn more. "); });
    return choice(cap(r.name) + ", with " + t.name + ", " + plural(r.stations.length - 1, "stop") + (r.night ? ", at night" : "") + (b === undefined ? ", new!" : ", best score " + b), function () { st.route = r.id; st.page = "brief"; return view(st); });
  });
  cs.push(choice("Back to the station", function () { return hub(st, ""); }));
  return screen(T_ + ": choose a route", note + "Which route will you drive? " + ROUTES.filter(function (r) { return unlocked(st, r); }).length + " of " + ROUTES.length + " routes are open.", cs, { back: function () { return hub(st, ""); } });
}
function brief(st, note) {
  st.page = "brief";
  var r = routeById(st.route), t = TRAINS[r.train], miles = 0;
  r.legs.forEach(function (l) { miles += l.miles; });
  var text = note + cap(r.name) + ". " + r.about + " You will drive " + trainName(st, r.train) + ": " + t.about + ". Top speed " + t.top + " miles an hour. Stations: " + listAnd(r.stations) + ", " + miles.toFixed(1) + " miles in all. Pay: up to " + money(r.pay * (1 + payBonus(st) / 100)) + "." +
    (r.night ? " This is a night run: turn on your headlights with L before you leave." : "") +
    " Driving helper: " + (st.helper ? "on" : "off") + ". Time speed: " + (st.fast ? "double" : "normal") + ". Keys: Up and Down arrows for power and brake, H horn, D doors, L lights, S speed, I what's ahead, P pause, Escape for the run menu. F1 has all the keys.";
  return screen(T_ + ": " + cap(r.name), text, [
    choice("Start the run", function () { startRun(st, r.id); return view(st); }),
    choice(st.helper ? "Turn the driving helper off" : "Turn the driving helper on", function () { st.helper = !st.helper; return brief(st, "The driving helper is " + (st.helper ? "on. It will tell you when to brake and slow down. " : "off. You're on your own! ")); }),
    choice(st.fast ? "Use normal time speed" : "Use double time speed (the trip goes twice as fast)", function () { st.fast = !st.fast; return brief(st, "Time speed is " + (st.fast ? "double. " : "normal. ")); }),
    choice("Choose another route", function () { return routes(st, ""); })
  ], { back: function () { return routes(st, ""); }, sound: t.kind === "steam" ? "whistle" : "horn" });
}

// ---- Driving --------------------------------------------------------------------------------------------
var FT = 5280;
function legOf(d) { return routeById(d.route).legs[d.leg]; }
function trainOf(d) { return TRAINS[routeById(d.route).train]; }
function stopDist(v, decel) { return v <= 0 ? 0 : v * v / (2 * decel * 3600); }
function slowDist(v, to, decel) { return v <= to ? 0 : (v * v - to * to) / (2 * decel * 3600); }
function comfyBrake(tr) { return tr.brake * 0.6; }
function limitAt(leg, pos) {
  var lim = leg.limit;
  leg.f.forEach(function (f) { if (f[1] === "limit" && f[0] <= pos) lim = f[2]; });
  leg.f.forEach(function (f) { if (f[1] === "signal" && f[2] === "yellow" && f[0] <= pos && pos < f[0] + 1) lim = Math.min(lim, 40); });
  return lim;
}
function gradeAt(leg, pos) { var g = 0; leg.f.forEach(function (f) { if (f[1] === "grade" && f[0] <= pos) g = f[2]; }); return g; }
function inTunnel(leg, pos) { return leg.f.some(function (f) { return f[1] === "tunnel" && pos >= f[0] && pos < f[0] + f[2]; }); }
function legSchedule(r, leg, tr) {
  var t = 0, pos = 0, lim = leg.limit, pts = leg.f.filter(function (f) { return f[1] === "limit"; }).concat([[leg.miles, "end"]]);
  pts.forEach(function (f) { t += (f[0] - pos) / (Math.min(lim, tr.top) * 0.72) * 3600; pos = f[0]; lim = f[2]; });
  if (leg.f.some(function (f) { return f[1] === "signal" && f[2] === "red"; })) t += 30;
  return Math.round(t + 45 + (tr.top / tr.acc) * 0.8);
}
var TENTHS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
function distWords(mi) {
  if (mi >= 0.95) { var r = Math.round(mi * 10) / 10; return r === 1 ? "1 mile" : r + " miles"; }
  if (mi >= 0.2) { var t = Math.round(mi * 10); return t === 5 ? "half a mile" : t >= 10 ? "1 mile" : TENTHS[t] + " tenths of a mile"; }
  var ft = mi * FT;
  return (ft >= 100 ? Math.round(ft / 50) * 50 : Math.max(0, Math.round(ft / 10) * 10)) + " feet";
}
function timeWords(sec) {
  sec = Math.round(Math.abs(sec)); var m = Math.floor(sec / 60), s = sec % 60;
  return (m ? plural(m, "minute") + (s ? " " : "") : "") + (s || !m ? plural(s, "second") : "");
}
function leverWords(d) { return d.emerg ? "emergency brake" : d.lever > 0 ? "power " + d.lever : d.lever < 0 ? "brake " + (-d.lever) : "coasting"; }
function startRun(st, id) {
  var r = routeById(id), tr = TRAINS[r.train];
  st.page = "drive"; st.route = id;
  st.drive = { route: id, leg: 0, pos: 0, v: 0, lever: 0, emerg: false, t: 0, legT: 0, state: "run", boardT: 0, lights: false, paused: false,
    said: {}, horned: {}, sig: {}, overT: 0, warnT: 0, stopT: 0, wasMoving: false, overran: false, callV: 0, clack: 0, clackT: 0, humT: 0, nightWarned: -1,
    sched: r.legs.map(function (l) { return legSchedule(r, l, tr); }), stops: [], late: 0, lateSec: 0, horns: 0, crossings: 0, missedHorns: 0, redPassed: 0,
    safety: 0, dark: 0, emergencies: 0, comfort: 100, miles: 0, overSec: 0, pen: 0, bonus: 0, comfortWarned: 0, intro: true };
  return st.drive;
}
function stationNames(d) { var r = routeById(d.route); return { here: r.stations[d.leg], next: r.stations[d.leg + 1], last: d.leg + 1 === r.stations.length - 1 }; }
function departText(st, d) {
  var leg = legOf(d), n = stationNames(d), tr = trainOf(d);
  return "Next stop: " + n.next + (n.last ? ", the end of the line" : "") + ", in " + distWords(leg.miles) + ". Speed limit " + leg.limit + ". Scheduled time: " + timeWords(d.sched[d.leg]) + "." +
    (routeById(d.route).night && !d.lights ? " It's dark out: turn on your headlights with L." : "") + (st.helper ? " Press the Up arrow to add power." : "");
}
function driveScreen(st) {
  var d = st.drive, r = routeById(d.route), tr = trainOf(d), text;
  if (d.intro) text = "You're in the cab of " + trainName(st, r.train) + " at " + r.stations[0] + ", on " + r.name + ". The doors are closed and the signal is green. " + departText(st, d) + (d.leg === 0 && r.id === "maple" && !st.stats.runs ? " Walt says: Up arrow for power, Down arrow to slow down and brake. I'll tell you when to brake. Let's roll!" : "");
  else text = (d.paused ? "The run is paused. Press P to go on. " : "") + statusText(st, true);
  return screen(cap(r.name), text, [], { drive: true, sound: d.intro ? (tr.kind === "steam" ? "whistle" : "horn") : null, back: function () { d.paused = true; st.page = "runmenu"; return view(st); } });
}
function statusText(st, all) {
  var d = st.drive, leg = legOf(d), n = stationNames(d), lim = limitAt(leg, d.pos);
  var t = "Speed " + Math.round(d.v) + ", limit " + lim + ". " + cap(leverWords(d)) + ".";
  if (d.state === "run") t += " " + n.next + " in " + distWords(Math.max(0, leg.miles - d.pos)) + (leg.miles - d.pos < 0 ? " behind you" : "") + ".";
  else if (d.state === "arrived") t += " Stopped at " + n.next + ". Press D to open the doors.";
  else if (d.state === "boarding") t += " Doors open at " + n.next + ".";
  else if (d.state === "ready") t += " Doors open at " + n.next + ". Press D to close them.";
  if (all) t += " " + aheadText(st) + " " + timeText(st) + " Headlights " + (d.lights ? "on" : "off") + ".";
  return t;
}
function upcoming(d) {
  var leg = legOf(d);
  return leg.f.map(function (f, i) { return { f: f, i: i }; }).filter(function (x) { return x.f[0] > d.pos && x.f[1] !== "grade" && x.f[1] !== "scenery" && !(x.f[1] === "limit" && x.f[2] >= limitAt(leg, x.f[0] - 0.001)); });
}
function featureWords(d, x) {
  var f = x.f;
  if (f[1] === "limit") return "speed limit " + f[2];
  if (f[1] === "crossing") return "a road crossing";
  if (f[1] === "signal") return f[2] === "red" ? (d.sig[x.i] && d.sig[x.i].green ? "a signal, now green" : "a red signal") : "a yellow signal, 40 for a mile";
  if (f[1] === "tunnel") return "a tunnel";
  if (f[1] === "bridge") return f[2];
  return f[1];
}
function aheadText(st) {
  var d = st.drive, leg = legOf(d), up = upcoming(d).slice(0, 2), n = stationNames(d);
  if (d.state !== "run") return "Ahead: " + (n.last && d.state !== "run" ? "this is the end of the line." : "the line to " + routeById(d.route).stations[d.leg + 2] + ".");
  var parts = up.map(function (x) { return featureWords(d, x) + " in " + distWords(x.f[0] - d.pos); });
  parts.push(n.next + " platform in " + distWords(Math.max(0, leg.miles - d.pos)));
  return "Ahead: " + parts.join(", then ") + ".";
}
function timeText(st) {
  var d = st.drive, s = d.sched[d.leg];
  if (d.state !== "run") return "Time on the run: " + timeWords(d.t) + ".";
  return "Time on this leg: " + timeWords(d.legT) + " of " + timeWords(s) + " scheduled" + (d.legT > s + 30 ? ": you're running late." : d.legT > s - 20 ? ": hurry a little." : ": you're on time.");
}
function msg(out, text, urgent, sound) { out.msgs.push({ text: text || "", urgent: !!urgent, sound: sound || "" }); }
function newOut(st) { return { msgs: [], finished: false, save: false, status: "" }; }
// The driving keys: up, down, coast, emergency, horn, doors, lights, status, ahead, time, all, pause.
function driveKey(st, key) {
  var d = st.drive, out = newOut(st);
  if (!d || st.page !== "drive") return out;
  var tr = trainOf(d), leg = legOf(d), n = stationNames(d);
  if (key === "pause") { d.paused = !d.paused; d.intro = false; msg(out, d.paused ? "Paused. Press P to go on." : "Going on.", true, "click"); out.status = statusText(st, false); return out; }
  if (d.paused && ["status", "ahead", "time", "all"].indexOf(key) < 0) { msg(out, "The run is paused. Press P to go on.", true); return out; }
  d.intro = false;
  if (key === "up" || key === "down" || key === "coast") {
    if (d.emerg) { msg(out, "The emergency brake stays on until the train stops.", true, "warn"); return out; }
    var was = d.lever;
    d.lever = key === "coast" ? 0 : Math.max(-5, Math.min(5, d.lever + (key === "up" ? 1 : -1)));
    if (d.lever === was) msg(out, d.lever === 5 ? "Full power already." : d.lever === -5 ? "Full brake already. For an emergency, press E." : "Coasting.", true);
    else msg(out, cap(leverWords(d)) + ".", true, d.lever > was ? (d.lever > 0 ? "notch" : "release") : "brake");
    if (d.lever > 0 && d.state === "arrived") msg(out, "Open the doors first with D, so people can get on and off.", false);
    if (d.lever > 0 && (d.state === "boarding" || d.state === "ready")) msg(out, "Close the doors with D before you go.", false);
  } else if (key === "emergency") {
    if (d.v < 0.5) msg(out, "The train is already stopped.", true);
    else if (!d.emerg) { d.emerg = true; d.emergencies++; d.comfort = Math.max(0, d.comfort - 15); msg(out, "Emergency brake!", true, "emergency"); }
  } else if (key === "horn") {
    msg(out, "", false, tr.kind === "steam" ? "whistle" : "horn");
    leg.f.forEach(function (f, i) { if (f[1] === "crossing" && d.pos >= f[0] - 0.3 && d.pos <= f[0] && !d.horned[d.leg + ":" + i]) { d.horned[d.leg + ":" + i] = true; msg(out, "Horn sounded for the crossing. Good!", false); } });
  } else if (key === "lights") {
    d.lights = !d.lights; msg(out, "Headlights " + (d.lights ? "on." : "off."), true, "switch");
  } else if (key === "doors") {
    if (d.state === "run") msg(out, d.v > 0.5 ? "Never open the doors while the train is moving!" : "There's no platform here. The doors open only at a station.", true, "wrong");
    else if (d.state === "arrived") {
      d.state = "boarding"; d.boardT = tr.cargo === "freight" ? 8 : 6;
      msg(out, tr.cargo === "freight" ? "The crew is uncoupling and loading cars at " + n.next + "." : "Doors open at " + n.next + ". Passengers are getting on and off.", true, "doors");
    } else if (d.state === "boarding") msg(out, tr.cargo === "freight" ? "The crew is still working. Wait a moment." : "People are still getting on. Wait a moment.", true);
    else if (d.state === "ready") {
      if (d.lever > 0) d.lever = 0;
      msg(out, "Doors closed.", true, "doorclose");
      d.leg++; d.pos = 0; d.legT = 0; d.state = "run"; d.overran = false; d.stopT = 0; d.wasMoving = false; d.nightWarned = -1;
      msg(out, "The signal is green. " + departText(st, d), false, "signal");
      out.save = true;
    }
  } else if (key === "status") msg(out, statusText(st, false), true);
  else if (key === "ahead") msg(out, aheadText(st), true);
  else if (key === "time") msg(out, timeText(st), true);
  else if (key === "all") msg(out, statusText(st, true), true);
  out.status = statusText(st, false);
  return out;
}
// Advance the run by real seconds. Small steps keep the train steady.
function driveTick(st, sec) {
  var d = st.drive, out = newOut(st);
  if (!d || st.page !== "drive" || d.paused || d.intro) { if (d) out.status = statusText(st, false); return out; }
  var total = Math.min(1, sec) * (st.fast ? 2 : 1);
  while (total > 1e-9 && !out.finished) { var dt = Math.min(0.1, total); total -= dt; step(st, d, dt, out); }
  if (!out.finished) out.status = statusText(st, false);
  return out;
}
function step(st, d, dt, out) {
  var r = routeById(d.route), tr = trainOf(d), leg = legOf(d), n = stationNames(d);
  d.t += dt;
  if (d.state !== "run") {
    if (d.state === "boarding") {
      d.boardT -= dt;
      if (d.boardT <= 0) {
        if (n.last) return finishRun(st, d, out);
        d.state = "ready"; msg(out, (tr.cargo === "freight" ? "All done! The cars are ready." : "All aboard!") + " Press D to close the doors.", false, tr.cargo === "freight" ? "clank" : "allaboard");
      }
    }
    d.v = 0; return;
  }
  d.legT += dt;
  // Speed.
  var a = d.emerg ? -tr.brake * 1.6 : d.lever > 0 ? tr.acc * d.lever / 5 : d.lever < 0 ? tr.brake * d.lever / 5 : 0;
  if (d.v > 0 || a > 0) a -= tr.acc * Math.pow(d.v / tr.top, 2) + 0.03;
  a -= gradeAt(leg, d.pos) * (tr.heavy ? 0.35 : 0.2);
  var oldPos = d.pos, oldV = d.v;
  d.v = Math.max(0, d.v + a * dt);
  if (oldV === 0 && d.v < 0.05 && a <= 0.05) d.v = 0;
  d.pos += (oldV + d.v) / 2 * dt / 3600;
  d.miles += (d.pos - oldPos);
  var moving = d.v > 0.05;
  // Comfort: hard braking at speed bothers passengers (or shakes the freight).
  if (d.lever <= -4 && d.v > 15 && !d.emerg) d.comfort = Math.max(0, d.comfort - dt * 1.2);
  if (d.comfort < 80 && d.comfortWarned < 1 || d.comfort < 60 && d.comfortWarned < 2) { d.comfortWarned = d.comfort < 60 ? 2 : 1; msg(out, tr.cargo === "freight" ? "The cars are banging together. Brake more gently." : "Passengers are sliding in their seats! Brake more gently.", true, "warn"); }
  // Wheel sounds: clacks at rail joints, or chuffs from a steam engine under power.
  d.clack += (d.pos - oldPos) * FT; d.clackT -= dt;
  var every = tr.kind === "steam" && d.lever > 0 ? 18 : 78;
  if (d.clack >= every) { d.clack = 0; if (d.clackT <= 0) { msg(out, "", false, tr.kind === "steam" && d.lever > 0 ? "chuff" : "clack"); d.clackT = 0.28; } }
  d.humT -= dt;
  if (d.lever > 0 && d.humT <= 0 && tr.kind !== "steam") { msg(out, "", false, tr.kind === "electric" ? "motor" : "diesel"); d.humT = 1.6; }
  // Speed callouts every 10 miles an hour.
  var bucket = Math.floor(d.v / 10) * 10;
  if (bucket !== d.callV && Math.abs(d.v - d.callV) >= 10 && d.v > 5) { d.callV = bucket; msg(out, String(bucket), false); }
  if (d.v < 5 && d.callV >= 10) d.callV = 0;
  // Things along the line.
  var warn = Math.max(0.25, stopDist(d.v, comfyBrake(tr)) * 1.5 + d.v * 10 / 3600), lim = limitAt(leg, d.pos);
  leg.f.forEach(function (f, i) {
    var key = d.leg + ":" + i, dist = f[0] - d.pos, passed = oldPos < f[0] && d.pos >= f[0];
    if (f[1] === "limit") {
      var before = limitAt(leg, f[0] - 0.001);
      if (f[2] < before) {
        if (dist > 0 && dist <= warn && !d.said[key]) { d.said[key] = 1; msg(out, "Speed limit " + f[2] + " ahead, in " + distWords(dist) + ".", false, "ding"); }
        if (st.helper && dist > 0 && d.v > f[2] + 2 && !d.said[key + "h"] && dist <= slowDist(d.v, f[2], comfyBrake(tr) * 0.85) * 1.25 + 0.03) { d.said[key + "h"] = 1; d.said[key + "t"] = 3; msg(out, "Slow down now to " + f[2] + ". Brake to step 3.", true); }
        else if (st.helper && d.said[key + "h"] && dist > 0 && d.v > f[2] + 2) {
          // Keep coaching until the train is slow enough for the new limit.
          d.said[key + "t"] -= dt;
          var dec = d.emerg ? tr.brake * 1.6 : d.lever < 0 ? tr.brake * -d.lever / 5 : 0;
          if (d.said[key + "t"] <= 0 && (dec <= 0 || slowDist(d.v, f[2], dec) > dist)) { d.said[key + "t"] = 2.5; msg(out, "More brake for the " + f[2] + " limit!", true); }
        }
      }
      if (passed) msg(out, "Speed limit " + f[2] + (f[2] > before ? ". You can speed up." : " now."), false, f[2] > before ? "ding" : "");
    } else if (f[1] === "crossing") {
      if (dist > 0 && dist <= Math.max(warn, 0.45) && !d.said[key]) { d.said[key] = 1; msg(out, "Road crossing ahead in " + distWords(dist) + ". Sound your horn before it.", false, "ding"); }
      if (st.helper && dist > 0 && dist <= 0.3 && !d.said[key + "h"] && !d.horned[key]) { d.said[key + "h"] = 1; msg(out, "Sound the horn now! Press H.", true); }
      if (dist > 0 && dist <= 0.12 && !d.said[key + "b"]) { d.said[key + "b"] = 1; msg(out, "", false, "crossbells"); }
      if (passed) {
        d.crossings++;
        if (d.horned[key]) d.horns++; else { d.missedHorns++; d.pen += 5; msg(out, "Oops, you passed the crossing without sounding the horn.", true, "wrong"); }
      }
    } else if (f[1] === "signal") {
      if (f[2] === "yellow") {
        if (dist > 0 && dist <= warn && !d.said[key]) { d.said[key] = 1; msg(out, "Yellow signal ahead in " + distWords(dist) + ". Slow to 40 for one mile.", false, "signal"); }
        if (st.helper && dist > 0 && d.v > 42 && !d.said[key + "h"] && dist <= slowDist(d.v, 40, comfyBrake(tr) * 0.85) * 1.25 + 0.03) { d.said[key + "h"] = 1; msg(out, "Slow down now to 40 for the yellow signal.", true); }
        if (passed) msg(out, "Yellow signal. Limit 40 for one mile.", false);
        if (oldPos < f[0] + 1 && d.pos >= f[0] + 1) msg(out, "End of the yellow signal zone. Speed limit " + limitAt(leg, d.pos) + ".", false, "ding");
      } else {
        var sg = d.sig[key];
        if (dist > 0 && dist <= Math.max(warn, 0.5) && !sg) { sg = d.sig[key] = { at: d.t, clear: 18 + ((d.seedish = (d.seedish || 7) * 31 % 97) % 17), green: false }; msg(out, "Red signal ahead in " + distWords(dist) + ". Be ready to stop before it.", true, "signal"); }
        if (sg && !sg.green && d.t - sg.at >= sg.clear && dist > 0) { sg.green = true; msg(out, "The signal ahead has turned green. You may go.", true, "signal"); }
        if (sg && !sg.green && st.helper && dist > 0.01 && !d.said[key + "h"] && dist - 0.02 <= stopDist(d.v, comfyBrake(tr) * 0.85) * 1.2 + 0.02) { d.said[key + "h"] = 1; msg(out, "Brake now, and stop before the red signal.", true); }
        if (passed && (!sg || !sg.green)) {
          d.redPassed++; d.pen += 15; d.emerg = true; d.safety++; if (sg) sg.green = true; else d.sig[key] = { at: d.t, clear: 0, green: true };
          msg(out, "You passed a red signal! The safety system put on the emergency brake.", true, "emergency");
        }
      }
    } else if (f[1] === "tunnel") {
      if (dist > 0 && dist <= Math.max(warn, 0.35) && !d.said[key]) { d.said[key] = 1; msg(out, "Tunnel ahead in " + distWords(dist) + "." + (d.lights ? "" : " Turn on your headlights with L."), false, "ding"); }
      if (passed) { msg(out, "Into the tunnel." + (d.lights ? "" : " It's dark in here! You should have turned on your headlights."), !d.lights, "tunnel"); if (!d.lights) { d.dark++; d.pen += 3; } }
      if (oldPos < f[0] + f[2] && d.pos >= f[0] + f[2]) msg(out, "Out of the tunnel.", false);
    } else if (f[1] === "bridge") {
      if (passed) msg(out, "Crossing " + f[2] + ".", false, "bridge");
    } else if (f[1] === "scenery") {
      if (passed) msg(out, f[2], false);
    } else if (f[1] === "grade") {
      if (passed) msg(out, f[2] > 0 ? "Going uphill. You'll need more power." : f[2] < 0 ? "Going downhill. The train will speed up by itself, so watch your speed." : "The track is level again.", false);
    }
  });
  // Night: headlights on.
  if (r.night && !d.lights && moving && d.nightWarned !== d.leg && d.legT > 8) { d.nightWarned = d.leg; d.dark++; d.pen += 3; msg(out, "It's night and your headlights are off! Press L.", true, "warn"); }
  // Speed limit.
  if (d.v > lim + 2 && !d.emerg) {
    d.overT += dt; d.overSec += dt; d.pen += dt * 0.5; d.warnT -= dt;
    if (d.warnT <= 0) { d.warnT = 4; msg(out, "Too fast! The limit is " + lim + ". You are going " + Math.round(d.v) + ".", true, "warn"); }
    if (d.v > lim + 15) { d.emerg = true; d.safety++; d.pen += 10; msg(out, "Much too fast! The safety system put on the emergency brake.", true, "emergency"); }
  } else { d.warnT = 0; d.overT = 0; }
  // Coming into the station.
  var left = leg.miles - d.pos, calls = [[1, "1m"], [0.5, "hm"], [1000 / FT, "1000"], [500 / FT, "500"], [250 / FT, "250"], [100 / FT, "100"], [50 / FT, "50"]];
  calls.forEach(function (c) {
    var key = d.leg + ":c" + c[1];
    if (left <= c[0] && left + (d.pos - oldPos) > c[0] && !d.said[key] && leg.miles > c[0] + 0.05) { d.said[key] = 1; msg(out, c[1] === "1m" ? "Next station, " + n.next + ", in 1 mile." : n.next + ": " + distWords(c[0]) + ".", false, c[1] === "1m" ? "chime" : ""); }
  });
  // The helper's braking coach: one call to start braking, then "more" or "ease off" until the train stops.
  if (st.helper && left > 0 && d.v > 3) {
    var decel = d.emerg ? tr.brake * 1.6 : d.lever < 0 ? tr.brake * -d.lever / 5 : 0, willStop = decel > 0 ? stopDist(d.v, decel) : 99;
    if (!d.said[d.leg + ":sb"]) {
      if (d.v > 8 && left <= stopDist(d.v, comfyBrake(tr)) * 1.06 + d.v * 1.2 / 3600 + 0.004) { d.said[d.leg + ":sb"] = 1; d.hintT = 3; msg(out, "Start braking now for " + n.next + ". Brake to step 3.", true); }
    } else {
      d.hintT = (d.hintT || 0) - dt;
      if (d.hintT <= 0) {
        if (willStop > left + 60 / FT) { d.hintT = 2.5; msg(out, decel > 0 ? "More brake!" : "Brake now!", true); }
        else if (decel > 0 && d.v < 35 && willStop < left - 120 / FT) { d.hintT = 3.5; msg(out, "Ease off the brake a little, or you'll stop short.", true); }
      }
    }
  }
  if (left * FT < -600 && !d.overran) { d.overran = true; msg(out, "You ran past the platform! Stop now. Passengers will have to walk back.", true, "warn"); }
  if (left < -0.5 && !d.emerg) { d.emerg = true; d.safety++; d.pen += 10; msg(out, "The safety system stopped the train. You went far past the station.", true, "emergency"); }
  if (d.emerg && d.v <= 0.05) { d.emerg = false; d.lever = -5; d.v = 0; msg(out, "The train has stopped. The brakes are at full. Use the Up arrow to let them off.", true, "release"); }
  // Stopped?
  if (moving) { d.wasMoving = true; d.stopT = 0; }
  else if (d.wasMoving) {
    d.stopT += dt;
    if (d.stopT >= 0) {
      d.wasMoving = false;
      var ft = left * FT;
      if (Math.abs(ft) <= 600 || d.overran) arrive(st, d, ft, out);
      else if (ft > 600) msg(out, "You stopped " + distWords(left) + " before the platform. Move up slowly.", true);
    }
  }
}
function arrive(st, d, ft, out) {
  var n = stationNames(d), tr = trainOf(d), off = Math.round(Math.abs(ft)), grade, words;
  if (d.overran || ft < -600) { grade = "overran"; d.pen += 8; words = "You overran the platform."; }
  else if (off <= 30) { grade = "perfect"; d.bonus += 5; st.stats.perfect++; words = "A perfect stop, only " + plural(off, "foot", "feet") + " from the mark!"; }
  else if (off <= 100) { grade = "great"; d.bonus += 3; words = "A great stop, " + off + " feet " + (ft > 0 ? "short of" : "past") + " the mark."; }
  else if (off <= 250) { grade = "good"; d.bonus += 1; words = "A good stop, " + off + " feet " + (ft > 0 ? "short of" : "past") + " the mark."; }
  else { grade = "okay"; words = "You stopped " + off + " feet " + (ft > 0 ? "short of" : "past") + " the mark. Next time, get closer."; }
  d.stops.push([n.next, grade]);
  var late = d.legT - d.sched[d.leg], lateText;
  if (late > 30) { var p = Math.min(10, Math.ceil((late - 30) / 30)); d.pen += p; d.late++; d.lateSec += late; lateText = " You're " + timeWords(late) + " late."; }
  else lateText = late < 0 ? " You're " + timeWords(late) + " early. Nice!" : " Right on time!";
  d.state = "arrived"; d.v = 0;
  var badge = grade === "perfect" ? giveBadge(st, "perfect") + (st.stats.perfect >= 10 ? giveBadge(st, "perfect10") : "") : "";
  msg(out, "Arrived at " + n.next + ". " + words + lateText + badge + " Press D to open the doors" + (tr.cargo === "freight" ? " and start the crew working." : "."), true, grade === "perfect" ? "perfect" : grade === "overran" ? "wrong" : "arrive");
  out.save = true;
}
function finishRun(st, d, out) {
  var r = routeById(d.route), tr = trainOf(d);
  var score = Math.round(Math.max(0, Math.min(100, 100 - d.pen + d.bonus - (100 - d.comfort) / 4)));
  var stars = score >= 90 ? 3 : score >= 70 ? 2 : score >= 40 ? 1 : 0;
  var firstTime = st.stats.best[r.id] === undefined;
  var pay = Math.round(r.pay * (0.4 + 0.2 * stars) * (1 + payBonus(st) / 100) * (certified(st, "engineer") ? 1.1 : 1));
  var xp = 25 + 15 * stars + (firstTime ? 20 : 0);
  st.stats.runs++; st.stats.miles += d.miles;
  if (firstTime) st.stats.routes.push(r.id);
  if (firstTime || score > st.stats.best[r.id]) st.stats.best[r.id] = score;
  var b = giveBadge(st, "firstrun");
  if (stars === 3) b += giveBadge(st, "threestar");
  if (d.crossings > 0 && d.missedHorns === 0) b += giveBadge(st, "horn");
  if (st.stats.miles >= 100) b += giveBadge(st, "miles100");
  if (ROUTES.every(function (x) { return st.stats.routes.indexOf(x.id) >= 0; })) b += giveBadge(st, "allroutes");
  var lines = ["End of the line! You finished " + r.name + ".", "Score: " + score + " of 100, " + plural(stars, "star") + "." + (firstTime ? "" : score >= st.stats.best[r.id] && score > 0 ? " That's your best!" : " Your best is " + st.stats.best[r.id] + ".")];
  lines.push("Stops: " + d.stops.map(function (s) { return s[1] + " at " + s[0]; }).join(", ") + ".");
  if (d.crossings) lines.push("Horn at crossings: " + d.horns + " of " + d.crossings + ".");
  lines.push(d.overSec >= 1 ? "Over the speed limit for " + timeWords(d.overSec) + "." : "You kept to every speed limit. Great driving!");
  if (d.late) lines.push("Late at " + plural(d.late, "station") + "."); else lines.push("On time at every station.");
  if (d.redPassed) lines.push("Red signals passed: " + d.redPassed + ". Always stop at red!");
  if (d.safety) lines.push("Safety system stops: " + d.safety + ".");
  if (d.dark) lines.push("Times without headlights when needed: " + d.dark + ".");
  if (d.emergencies) lines.push("Emergency brake used " + plural(d.emergencies, "time") + ".");
  lines.push((tr.cargo === "freight" ? "Cargo care: " : "Passenger comfort: ") + Math.round(d.comfort) + " of 100.");
  var more = earn(st, pay, xp);
  lines.push("Pay: " + money(pay) + (payBonus(st) ? ", with your " + payBonus(st) + " percent station bonus" : "") + (certified(st, "engineer") ? ", plus 10 percent for your Engineer Certificate" : "") + ". Experience: plus " + xp + "." + more + b);
  st.result = lines.join("\n");
  addLog(st, "Drove " + r.name + ", score " + score + ", " + money(pay) + ".");
  st.drive = null; st.page = "result";
  msg(out, "", false, "cheer");
  out.finished = true; out.save = true;
}
function runMenu(st) {
  var d = st.drive;
  return screen("Run menu", "The run is paused. " + statusText(st, true), [
    choice("Keep driving", function () { st.page = "drive"; d.paused = false; d.intro = false; return view(st); }),
    choice("Hear the driving keys", function () { return screen("Driving keys", HELP_TEXT.split("Driving a train:")[1].split("\n\n")[0].trim(), [choice("Back to the run menu", function () { return runMenu(st); })], { back: function () { return runMenu(st); } }); }),
    choice("End this run now (no pay)", function () { st.drive = null; return hub(st, "You left the train at the station. No pay this time, but you can try again anytime. "); })
  ], { back: function () { st.page = "drive"; d.paused = false; d.intro = false; return view(st); } });
}
function resultScreen(st) {
  var r = routeById(st.route);
  return screen(T_ + ": run finished", st.result, [
    choice("Drive " + r.name + " again", function () { st.page = "brief"; return view(st); }),
    choice("Choose another route", function () { return routes(st, ""); }),
    choice("Back to the station", function () { return hub(st, ""); })
  ], { back: function () { return hub(st, ""); } });
}
// A simple driver for tests: returns the lever it would use now (and presses doors, horn and lights).
function robotStep(st) {
  var d = st.drive; if (!d) return null;
  var tr = trainOf(d), leg = legOf(d), b = comfyBrake(tr) * 0.8, keys = [];
  if (routeById(d.route).night && !d.lights || !d.lights && leg.f.some(function (f) { return f[1] === "tunnel" && f[0] - d.pos < 0.5 && f[0] + f[2] > d.pos; })) keys.push("lights");
  if (d.state === "arrived" || d.state === "ready") { keys.push("doors"); return { keys: keys, lever: 0 }; }
  if (d.state !== "run") return { keys: keys, lever: 0 };
  leg.f.forEach(function (f, i) { if (f[1] === "crossing" && f[0] - d.pos < 0.2 && f[0] > d.pos && !d.horned[d.leg + ":" + i]) keys.push("horn"); });
  var target = limitAt(leg, d.pos) - 3;
  leg.f.forEach(function (f, i) {
    var dist = f[0] - d.pos; if (dist <= 0) return;
    if (f[1] === "limit" && f[2] < limitAt(leg, f[0] - 0.001)) target = Math.min(target, Math.sqrt((f[2] - 3) * (f[2] - 3) + 2 * b * dist * 3600));
    if (f[1] === "signal" && f[2] === "yellow") target = Math.min(target, Math.sqrt(37 * 37 + 2 * b * dist * 3600));
    if (f[1] === "signal" && f[2] === "red") { var sg = d.sig[d.leg + ":" + i]; if (!sg || !sg.green) target = Math.min(target, Math.sqrt(2 * b * Math.max(0, dist - 0.03) * 3600)); }
  });
  var left = leg.miles - d.pos;
  target = Math.min(target, Math.sqrt(2 * b * Math.max(0, left) * 3600) + (left > 0.004 ? 2.5 : 0));
  var lever = d.v < target - 2 ? 5 : d.v < target ? 1 : d.v > target + 1 ? -Math.min(5, Math.ceil((d.v - target) / 1.5) + 2) : 0;
  if (left < 0.003 && d.v < 4) lever = -5;
  return { keys: keys, lever: lever };
}

// ---- Jobs ---------------------------------------------------------------------------------------------------
function startJob(st, id) {
  var j = jobById(id), n = st.stats.shifts[id] || 0;
  st.job = { id: id, round: 0, rounds: j.rounds, right: 0, phase: "intro", fb: "", q: null, seed: (st.seed ^ (n + 1) * 2654435761) >>> 0, shift: n };
  st.job.q = makeQ(st, st.job);
  st.page = "job";
  return view(st);
}
var JOB_INTRO = {
  ticket: "Rosa Delgado smiles and hands you the cash drawer. \"The ticket office is the front door of a railroad, {name}. Be friendly, and count carefully!\"",
  yard: "Big Lou Martin waves his hard hat. \"Welcome to the yard, {name}! Every freight car has to go on the right track and in the right order. Let's sort some cars.\"",
  dispatch: "Ivy Chen points to the big track map full of lights. \"From this desk we can see every train on the railroad. Our job is to keep them safe and on time, {name}.\"",
  shed: "Dot Fixwell wipes her hands on a rag. \"Every engine needs care, {name}. Listen and look carefully, then pick the right fix.\"",
  dining: "Chef Amara Okafor ties on your apron. \"In my dining car, every passenger gets exactly what they ordered, {name}. Listen closely to each order!\"",
  conductor: "Henry Park hands you a ticket punch. \"A conductor keeps the train running smoothly, {name}. Check every ticket and call every station.\"",
  school: "Grandpa Gus leans back in his old rocking chair. \"I drove trains for forty years, {name}. Let me teach you what every railroader should know.\""
};
// One question: { show (optional text shown first), text, options: [3], right, why }.
function makeQ(st, job) {
  var rng = makeRng(job.seed + job.round * 7919), i = job.round, id = job.id;
  if (id === "dispatch" || id === "shed" || id === "school") {
    var list = id === "dispatch" ? DISPATCH : id === "shed" ? SHED : SCHOOL;
    var order = shuffle(makeRng(st.seed ^ id.length * 104729), list.map(function (_, k) { return k; }));
    var it = list[order[(job.shift * job.rounds + i) % list.length]];
    return mixed(rng, it[0], it[1], [it[2], it[3]], it[4]);
  }
  if (id === "ticket") return i % 2 === 0 ? fareQ(rng) : changeQ(rng);
  if (id === "yard") return i % 2 === 0 ? trackQ(rng) : orderQ(rng);
  if (id === "dining") return i % 2 === 0 ? trayQ(rng) : billQ(rng);
  if (id === "conductor") return i % 2 === 0 ? ticketCheckQ(rng) : announceQ(rng);
  return null;
}
function mixed(rng, text, right, wrongs, why, show) {
  var opts = shuffle(rng, [right].concat(wrongs));
  return { show: show || "", text: text, options: opts, right: opts.indexOf(right), why: why };
}
function numberOptions(rng, right, tries, fmt) {
  var set = [right];
  for (var k = 0; k < tries.length && set.length < 3; k++) if (tries[k] > 0 && set.indexOf(tries[k]) < 0) set.push(tries[k]);
  var x = 1; while (set.length < 3) { if (set.indexOf(right + x) < 0) set.push(right + x); x++; }
  return set.map(fmt);
}
function fareQ(rng) {
  var r = pick(rng, [routeById("maple"), routeById("lake")]), s = r.stations, a = Math.floor(rng() * s.length), b;
  do b = Math.floor(rng() * s.length); while (b === a);
  var stops = Math.abs(b - a), adults = 1 + Math.floor(rng() * 3), kids = Math.floor(rng() * 3), seniors = rng() < 0.3 ? 1 : 0, round = rng() < 0.5;
  var fare = (2 * adults + kids + seniors) * stops * (round ? 2 : 1);
  var who = [plural(adults, "adult")]; if (kids) who.push(plural(kids, "child", "children")); if (seniors) who.push("1 senior");
  var text = "Fares: $2 for each stop for adults. Children and seniors pay $1 for each stop. A round trip costs double.\n\n" + cap(pick(rng, PASSENGERS)) + " says: \"I'd like tickets for " + listAnd(who) + ", from " + s[a] + " to " + s[b] + ", " + (round ? "round trip" : "one way") + ", please.\" On " + r.name + ", " + s[a] + " to " + s[b] + " is " + plural(stops, "stop") + ". What is the fare?";
  var opts = numberOptions(rng, fare, [round ? fare / 2 : fare * 2, (2 * (adults + kids + seniors)) * stops * (round ? 2 : 1), fare + 2 * stops, fare - stops], function (n) { return "$" + n; });
  return mixed(rng, text, opts[0], opts.slice(1), "Adults: " + adults + " times $2 times " + stops + (kids + seniors ? ". Children and seniors: " + (kids + seniors) + " times $1 times " + stops : "") + (round ? ". Then double it for a round trip" : "") + ". That makes $" + fare + ".");
}
function changeQ(rng) {
  var price = 3 + Math.floor(rng() * 17), paid = price < 10 && rng() < 0.5 ? 10 : price < 20 ? 20 : 50;
  if (price === paid) paid = 20;
  var ch = paid - price;
  var opts = numberOptions(rng, ch, [ch + 1, ch - 1, ch + 5, ch - 5, ch + 10], function (n) { return "$" + n; });
  return mixed(rng, cap(pick(rng, PASSENGERS)) + "'s ticket costs $" + price + ". They pay with a $" + paid + " bill. How much change do you give back?", opts[0], opts.slice(1), "$" + paid + " take away $" + price + " is $" + ch + ". Count it back: start at $" + price + " and count up to $" + paid + ".");
}
function trackQ(rng) {
  var car = pick(rng, FREIGHT), tracks = YARD_TRACKS.map(function (t, k) { return "Track " + (k + 1) + " is for " + t[1]; }).join(". ") + ".";
  var right = 0; YARD_TRACKS.forEach(function (t, k) { if (t[0] === car[1]) right = k; });
  var others = shuffle(rng, [0, 1, 2, 3].filter(function (k) { return k !== right; })).slice(0, 2);
  return mixed(rng, tracks + "\n\nIn rolls " + car[0] + ". Which track does it go on?", "Track " + (right + 1), others.map(function (k) { return "Track " + (k + 1); }), cap(car[0].split(" of ")[0]) + "s go on Track " + (right + 1) + ", the track for " + YARD_TRACKS[right][1] + ".");
}
function orderQ(rng) {
  var stops = routeById("coal").stations.slice(1), cars = shuffle(rng, FREIGHT).slice(0, 3);
  var label = function (k) { return cars[k][0].replace(/^a /, "the ").split(" of ")[0] + " for " + stops[k]; };
  var right = "Behind the engine: " + label(2) + ", then " + label(1) + ", then " + label(0) + " at the back";
  var w1 = "Behind the engine: " + label(0) + ", then " + label(1) + ", then " + label(2) + " at the back";
  var w2 = "Behind the engine: " + label(1) + ", then " + label(0) + ", then " + label(2) + " at the back";
  return mixed(rng, "The train will stop at " + stops[0] + ", then " + stops[1] + ", then " + stops[2] + ". At each stop, the crew uncouples the car at the very back of the train. In what order do you put the cars?\nThe cars: " + listAnd([0, 1, 2].map(label)) + ".", right, [w1, w2], "The first stop's car must be at the back, so it comes off first. So the car for " + stops[0] + " goes last, and the car for " + stops[2] + " goes right behind the engine.");
}
function trayQ(rng) {
  var items = shuffle(rng, MENU).slice(0, 4), order = items.slice(0, 3).map(function (m) { return m[0]; }), table = 1 + Math.floor(rng() * 12);
  var swapped = function (k) { var o = order.slice(); o[k] = items[3][0]; return cap(listAnd(o)); };
  var k1 = Math.floor(rng() * 3), k2 = (k1 + 1 + Math.floor(rng() * 2)) % 3;
  return mixed(rng, "The food is ready in the kitchen. Which tray is for table " + table + "?", cap(listAnd(order)), [swapped(k1), swapped(k2)], "Table " + table + " ordered " + listAnd(order) + ".", "Table " + table + ": " + pick(rng, PASSENGERS) + " orders " + listAnd(order) + ". Remember it! The tray choices come next.");
}
function billQ(rng) {
  var items = shuffle(rng, MENU).slice(0, 2 + Math.floor(rng() * 2)), sum = 0;
  items.forEach(function (m) { sum += m[1]; });
  var opts = numberOptions(rng, sum, [sum + 1, sum - 1, sum + 2, sum - 2], function (n) { return "$" + n; });
  return mixed(rng, "Time to add up a bill. Table " + (1 + Math.floor(rng() * 12)) + " had " + listAnd(items.map(function (m) { return m[0] + " for $" + m[1]; })) + ". What is the total?", opts[0], opts.slice(1), items.map(function (m) { return "$" + m[1]; }).join(" plus ") + " is $" + sum + ".");
}
var TICKET_ANSWERS = ["The ticket is good. Thank you!", "Sorry, this ticket is for a different day", "Sorry, this train does not stop there"];
function ticketCheckQ(rng) {
  var line = routeById("maple"), other = routeById("lake"), day = Math.floor(rng() * 7), kind = Math.floor(rng() * 3);
  var dest = kind === 2 ? pick(rng, other.stations.slice(1)) : pick(rng, line.stations.slice(1));
  var tday = kind === 1 ? (day + 1 + Math.floor(rng() * 6)) % 7 : day;
  var text = "Today is " + DAYS[day] + ". You are the conductor on " + line.name + ", which stops at " + listAnd(line.stations.slice(1)) + ". " + cap(pick(rng, PASSENGERS)) + " shows you a ticket to " + dest + " for " + DAYS[tday] + ". What do you say?";
  var why = kind === 0 ? "The day and the station both match, so the ticket is good." : kind === 1 ? "The ticket is for " + DAYS[tday] + ", but today is " + DAYS[day] + ". Kindly help them at the next station." : dest + " is on " + other.name + ", not this line. Help them change trains at Express Workz Central.";
  return { show: "", text: text, options: TICKET_ANSWERS.slice(), right: kind, why: why };
}
function announceQ(rng) {
  var line = routeById("lake"), s = line.stations, k = 1 + Math.floor(rng() * (s.length - 3));
  return mixed(rng, cap(line.name) + " stops in this order: " + s.join(", then ") + ". The train has just left " + s[k] + ". What do you announce?", "Next stop, " + s[k + 1] + "!", ["Next stop, " + s[k - 1] + "!", "Next stop, " + s[k + 2] + "!"], "After " + s[k] + " comes " + s[k + 1] + ".");
}
function jobScreen(st) {
  var job = st.job, j = jobById(job.id), title = j.name, q = job.q, back = function () { st.job = null; return job.id === "school" ? academy(st, "") : hub(st, ""); };
  if (job.phase === "intro") return screen(title, fill(JOB_INTRO[job.id], st) + " This shift has " + job.rounds + " questions. You earn $" + jobRate(st, job.id) + " and 8 experience for each right answer." + (jobRate(st, job.id) === 12 && COURSES.some(function (c) { return c.job === job.id; }) ? " Earn the certificate at the Training Academy to get $15." : ""), [choice("Start the shift", function () { job.phase = q.show ? "show" : "q"; return view(st); }), choice("Back to the station", back)], { back: back, sound: job.id === "dining" ? "chime" : job.id === "shed" ? "clank" : job.id === "yard" ? "clank" : "click" });
  if (job.phase === "show") return screen(title + ": question " + (job.round + 1) + " of " + job.rounds, q.show, [choice("Go to the kitchen", function () { job.phase = "q"; return view(st); })], { back: back });
  if (job.phase === "q") {
    return screen(title + ": question " + (job.round + 1) + " of " + job.rounds, q.text, q.options.map(function (o, k) {
      return choice(o, function () {
        st.stats.asked++;
        if (k === q.right) { job.right++; st.stats.right++; job.fb = pick(makeRng(job.seed + job.round), ["That's right!", "Exactly right!", "Great job!", "You've got it!", "Perfect!"]) + " " + q.why; job.ok = true; }
        else { job.fb = "Not quite. The right answer is: " + q.options[q.right] + ". " + q.why; job.ok = false; }
        job.phase = "fb"; return view(st);
      });
    }).concat([choice("Stop this shift and go back to the station", back)]), { back: back });
  }
  if (job.phase === "fb") {
    var lastQ = job.round + 1 >= job.rounds;
    return screen(title + ": question " + (job.round + 1) + " of " + job.rounds, job.fb, [choice(lastQ ? "Finish the shift" : "Next question", function () {
      if (lastQ) return finishJob(st);
      job.round++; job.q = makeQ(st, job); job.phase = job.q.show ? "show" : "q"; return view(st);
    })], { back: back, sound: job.ok ? "right" : "wrong" });
  }
  if (job.phase === "end") return screen(title + ": shift over", job.fb, [choice("Work another shift here", function () { return startJob(st, job.id); }), choice(job.id === "school" ? "Back to the Training Academy" : "Back to the station", back)], { back: back, sound: "cheer" });
  return back();
}
function finishJob(st) {
  var job = st.job, j = jobById(job.id), pay = Math.round(job.right * jobRate(st, job.id) * (1 + payBonus(st) / 100)), xp = job.right * 8 + 10;
  st.stats.shifts[job.id] = (st.stats.shifts[job.id] || 0) + 1;
  var b = job.right === job.rounds ? giveBadge(st, job.id) : "";
  var more = earn(st, pay, xp);
  job.fb = "Shift over! You got " + job.right + " of " + job.rounds + " right. " + (job.right === job.rounds ? "Every one! " : job.right >= job.rounds - 1 ? "Very good work! " : "Every shift makes you better. ") + "Pay: " + money(pay) + ". Experience: plus " + xp + "." + more + b + (job.right === job.rounds || st.badges.indexOf(job.id) >= 0 ? "" : " Get them all right to earn the " + badgeName(job.id) + " badge.");
  job.phase = "end";
  addLog(st, j.name + ": " + job.right + " of " + job.rounds + " right, " + money(pay) + ".");
  return view(st);
}

// ---- Shop --------------------------------------------------------------------------------------------------
function openTrains(st) { return ROUTES.filter(function (r) { return unlocked(st, r); }).map(function (r) { return r.train; }); }
function shop(st, note) {
  st.page = "shop";
  return screen(T_ + ": shop", note + "The Express Workz shop. You have " + money(st.money) + ". Paint a train for " + money(PAINT_PRICE) + ", give a train a name for free, or build up the station. Every station upgrade adds " + UPGRADE_BONUS + " percent to all your pay.", [
    choice("Paint a train, " + money(PAINT_PRICE), function () { st.page = "painttrain"; return view(st); }),
    choice("Give a train a name", function () { st.page = "nametrain"; return view(st); }),
    choice("Station upgrades (" + st.upgrades.length + " of " + UPGRADES.length + " built)", function () { return upgrades(st, ""); }),
    choice("Back to the station", function () { return hub(st, ""); })
  ], { back: function () { return hub(st, ""); }, sound: "cash" });
}
function trainChoices(st, next) {
  return openTrains(st).map(function (id) { return choice(cap(TRAINS[id].name) + (st.paints[id] ? ", painted " + st.paints[id] : "") + (st.engineNames[id] ? ", named " + st.engineNames[id] : ""), function () { st.shopTrain = id; return next(); }); })
    .concat([choice("Back to the shop", function () { return shop(st, ""); })]);
}
function paintTrain(st) {
  if (st.money < PAINT_PRICE) return shop(st, "You need " + money(PAINT_PRICE) + " to paint a train. You have " + money(st.money) + ". ");
  return screen(T_ + ": paint shop", "Which train will you paint? You can paint the trains of every open route.", trainChoices(st, function () { st.page = "paintcolor"; return view(st); }), { back: function () { return shop(st, ""); } });
}
function paintColor(st) {
  var id = st.shopTrain;
  if (!TRAINS[id]) return shop(st, "");
  return screen(T_ + ": paint shop", "What color for " + TRAINS[id].name + "?", PAINTS.map(function (p) {
    return choice(cap(p), function () {
      if (st.money < PAINT_PRICE) return shop(st, "You don't have enough money. ");
      st.money -= PAINT_PRICE; st.paints[id] = p; addLog(st, "Painted " + TRAINS[id].name + " " + p + ".");
      return shop(st, "Dot sprays on the paint. " + cap(TRAINS[id].name) + " is now " + p + "! It looks wonderful." + giveBadge(st, "painter") + " ");
    });
  }), { back: function () { return shop(st, ""); } });
}
function nameTrain(st) { return screen(T_ + ": name a train", "Which train will you name?", trainChoices(st, function () { st.page = "nameinput"; return view(st); }), { back: function () { return shop(st, ""); } }); }
function nameInput(st) {
  var id = st.shopTrain;
  if (!TRAINS[id]) return shop(st, "");
  return screen(T_ + ": name a train", "What name will you give " + TRAINS[id].name + "?" + (st.engineNames[id] ? " Its name now is " + st.engineNames[id] + "." : ""), [choice("Back to the shop", function () { return shop(st, ""); })].concat(st.engineNames[id] ? [choice("Take the name off", function () { delete st.engineNames[id]; return shop(st, "The name is off. "); })] : []), {
    input: { label: "Type the train's name, then press Enter", go: function (t) { var n = String(t).replace(/\s+/g, " ").trim().slice(0, 30); if (!n) return view(st); st.engineNames[id] = n; return shop(st, "Dot paints the name " + n + " on the side of " + TRAINS[id].name + ". "); } },
    back: function () { return shop(st, ""); } });
}
function upgrades(st, note) {
  st.page = "upgrades";
  var cs = UPGRADES.map(function (u) {
    var have = st.upgrades.indexOf(u[0]) >= 0;
    return choice(u[1] + (have ? ": built" : ", " + money(u[2])), function () {
      if (have) return upgrades(st, "You already built that. ");
      if (st.money < u[2]) return upgrades(st, "That costs " + money(u[2]) + ". You have " + money(st.money) + ". ");
      st.money -= u[2]; st.upgrades.push(u[0]); addLog(st, "Built " + u[1].toLowerCase() + ".");
      return upgrades(st, "Built! " + u[1] + ". Your pay is now " + payBonus(st) + " percent higher." + giveBadge(st, "builder") + " ");
    });
  });
  cs.push(choice("Back to the shop", function () { return shop(st, ""); }));
  return screen(T_ + ": station upgrades", note + "You have " + money(st.money) + ". Which upgrade will you build?", cs, { back: function () { return shop(st, ""); }, sound: note.indexOf("Built!") === 0 ? "cash" : null });
}

// ---- Training Academy ---------------------------------------------------------------------------------------
function academy(st, note) {
  st.page = "academy";
  var cs = COURSES.map(function (c) {
    var t = st.course && st.course.id === c.id ? ", in progress" : certified(st, c.id) ? ", certificate earned" : "";
    return choice(c.name + ", with " + PEOPLE[c.who].split(",")[0] + t, function () { return startCourse(st, c.id); });
  });
  cs.push(choice("Rail School: quiz shifts with Grandpa Gus on safety, signals and history", function () { return startJob(st, "school"); }));
  cs.push(choice("Back to the station", function () { return hub(st, ""); }));
  return screen(T_ + ": Training Academy", note + "Welcome to the Express Workz Training Academy. Each course has short lessons and then a quiz. Pass the quiz to earn a certificate. A certificate raises your pay: $15 instead of $12 for each right answer in that job, or 10 percent more for driving with the Engineer Certificate. You have " + st.certs.length + " of " + COURSES.length + " certificates. Which course would you like?", cs, { back: function () { return hub(st, ""); }, sound: "chime" });
}
function startCourse(st, id) {
  var c = courseById(id);
  if (!st.course || st.course.id !== id) st.course = { id: id, phase: "intro", page: 0, queue: c.quiz.map(function (_, i) { return i; }), first: [], missed: [], fb: "", ok: false, review: certified(st, id) };
  st.page = "course";
  return view(st);
}
function courseScreen(st) {
  var cr = st.course, c = courseById(cr.id), title = c.name;
  var leave = function () { return academy(st, "Your place in " + c.name + " is saved. "); };
  var opts = { back: leave };
  if (cr.phase === "intro") {
    return screen(title, (cr.review ? "You already have this certificate. You can review the lessons and take the quiz again for practice. " : "") + c.name + " has " + c.lessons.length + " lessons and a quiz of " + c.quiz.length + " questions. If you miss a question, it comes back at the end until you get it right.", [
      choice("Start the lessons", function () { cr.phase = "lesson"; cr.page = 0; return view(st); }),
      choice("Skip to the quiz", function () { cr.phase = "quiz"; return view(st); }),
      choice("Back to the Academy", leave)], opts);
  }
  if (cr.phase === "lesson") {
    var lastPage = cr.page >= c.lessons.length - 1;
    return screen(title + ": page " + (cr.page + 1) + " of " + c.lessons.length, fill(c.lessons[cr.page], st), [
      choice(lastPage ? "Take the quiz" : "Next page", function () { if (lastPage) cr.phase = "quiz"; else cr.page++; return view(st); }),
      choice("Previous page", function () { cr.page = Math.max(0, cr.page - 1); return view(st); }),
      choice("Leave and come back later", leave)], { back: leave, sound: cr.page === 0 ? "page" : null });
  }
  if (cr.phase === "quiz") {
    var qi = cr.queue[0], it = c.quiz[qi], done = c.quiz.length - cr.queue.length;
    var order = shuffle(makeRng(st.seed ^ (COURSES.indexOf(c) + 1) * 7919 ^ qi * 104729), [1, 2, 3]);
    return screen(title + ": quiz", "Question " + (done + 1) + " of " + c.quiz.length + (cr.missed.indexOf(qi) >= 0 ? ", once more" : "") + ". " + it[0], order.map(function (k) {
      return choice(it[k], function () {
        cr.ok = k === 1;
        if (cr.ok) { if (cr.missed.indexOf(qi) < 0) cr.first.push(qi); cr.queue.shift(); cr.fb = pick(makeRng(qi + done), ["That's right!", "Correct!", "Well done!", "Exactly!"]) + " " + it[4]; }
        else { if (cr.missed.indexOf(qi) < 0) cr.missed.push(qi); cr.queue.push(cr.queue.shift()); cr.fb = "Not quite. The answer is: " + it[1] + ". " + it[4] + " This question will come back."; }
        cr.phase = "fb"; return view(st);
      });
    }).concat([choice("Read the lessons again", function () { cr.phase = "lesson"; cr.page = 0; return view(st); }), choice("Leave and come back later", leave)]), opts);
  }
  if (cr.phase === "fb") {
    var finished = cr.queue.length === 0;
    return screen(title + ": quiz", cr.fb, [choice(finished ? "Finish the course" : "Next question", function () { if (finished) return finishCourse(st); cr.phase = "quiz"; return view(st); })], { back: leave, sound: cr.ok ? "right" : "wrong" });
  }
  st.course = null; return academy(st, "");
}
function finishCourse(st) {
  var cr = st.course, c = courseById(cr.id), first = cr.first.length, total = c.quiz.length, text;
  if (cr.review) {
    var more = earn(st, 0, 10);
    text = "Practice finished! You got " + first + " of " + total + " right the first time. Experience: plus 10." + more;
  } else {
    st.certs.push(c.id);
    var b = giveBadge(st, "c_" + c.id);
    if (st.certs.length === COURSES.length) b += giveBadge(st, "graduate");
    var more2 = earn(st, 50, 40);
    text = "Congratulations, " + st.name + "! You passed " + c.name + ", with " + first + " of " + total + " right the first time. " + PEOPLE[c.who].split(",")[0] + " shakes your hand and gives you your certificate. " +
      (c.job ? "From now on, " + jobById(c.job).name + " pays you $15 for each right answer. " : "From now on, driving pays you 10 percent more. ") + "Pay: $50. Experience: plus 40." + more2 + b;
    addLog(st, "Earned the " + c.name.replace(" Training", "") + " certificate.");
  }
  st.course = null;
  st.page = "academy";
  return screen(T_ + ": certificate", text, [choice("Back to the Training Academy", function () { return academy(st, ""); }), choice("Back to the station", function () { return hub(st, ""); })], { back: function () { return academy(st, ""); }, sound: cr.review ? "cheer" : "perfect" });
}
