// SPDX-License-Identifier: AGPL-3.0-or-later
// Express Workz: a robot plays the whole game. It works every job, drives every route with a
// simple driver, buys from the shop, and saves and loads the game after every step.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const W = path.join(__dirname, "..", "www");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(["sounds.js", "world.js", "workz.js"].map(f => fs.readFileSync(path.join(W, f), "utf8")).join("\n;\n") +
  "\n;this.NS = { SK, ROUTES, JOBS, TRAINS, BADGES, COURSES, VERSION, newState, fixState, view, driveTick, driveKey, robotStep, journal, rankOf, startRun };", ctx);
const NS = ctx.NS;
let fails = 0, checks = 0;
function ok(c, m) { checks++; if (!c) { fails++; console.log("FAIL " + m); if (fails > 20) process.exit(1); } }
const SOUND_SET = new Set(NS.SK.SOUND_NAMES);
for (const n of NS.SK.SOUND_NAMES) { const b = NS.SK.makeSound(n); ok(b.l.length > 100 && b.l.every(x => Math.abs(x) <= 1 && !isNaN(x)), "sound " + n + " is clean"); const w = NS.SK.wavBytes(b); ok(w[34] === 24 && w[22] === 2 && new DataView(w.buffer).getUint32(24, true) === 48000, "sound " + n + " is 24-bit 48 kHz stereo"); }

function reload(st) { return NS.fixState(JSON.parse(JSON.stringify(st))); }
function checkScreen(s, where) {
  ok(s && typeof s.text === "string" && s.text.length > 0, "screen has text at " + where);
  ok(s.choices.length <= 10, "at most 10 choices at " + where + " (" + s.choices.length + ")");
  if (s.sound) ok(SOUND_SET.has(s.sound), "known sound " + s.sound);
  ok(!/undefined|NaN|\[object/.test(s.text + s.choices.map(c => c.label).join("|")), "no broken words at " + where + ": " + s.text.slice(0, 200));
}
// Robot driving: run one route with ticks of 0.1 second.
function drive(st, routeId, opts) {
  opts = opts || {};
  st.route = routeId; st.page = "brief"; let s = NS.view(st); checkScreen(s, "brief " + routeId);
  s = s.choices[0].go(); ok(s.drive && st.page === "drive", "the run starts");
  checkScreen(s, "cab");
  let t = 0, msgs = [], finished = false, guard = 0, lastLever = 0, saved = 0;
  const handle = out => { for (const m of out.msgs) { if (m.sound) ok(SOUND_SET.has(m.sound), "known sound " + m.sound); if (m.text) { msgs.push(m.text); ok(!/undefined|NaN/.test(m.text), "message ok: " + m.text); } } if (out.finished) finished = true; if (out.save) saved++; };
  handle(NS.driveKey(st, "status"));
  while (!finished && guard++ < 200000) {
    const r = NS.robotStep(st);
    if (!opts.noHorn || !r.keys.includes("horn")) r.keys.forEach(k => { if (k !== "horn" || !opts.noHorn) handle(NS.driveKey(st, k)); });
    if (st.page !== "drive") break;
    let lever = opts.wild ? (t % 60 < 40 ? 5 : -1) : r.lever;
    while (st.drive && st.drive.lever < lever && !st.drive.emerg) { handle(NS.driveKey(st, "up")); if (st.drive.lever === 5) break; }
    while (st.drive && st.drive.lever > lever && !st.drive.emerg) { handle(NS.driveKey(st, "down")); if (st.drive.lever === -5) break; }
    handle(NS.driveTick(st, 0.1)); t += 0.1;
    if (st.drive && guard % 997 === 0) {
      // Save and load in the middle of the run; it comes back paused.
      const back = reload(st); ok(back.drive && back.drive.paused, "a saved run comes back paused");
      for (const k of Object.keys(st)) delete st[k]; Object.assign(st, back);
      handle(NS.driveKey(st, "all"));
      handle(NS.driveKey(st, "pause")); ok(!st.drive.paused, "P goes on");
    }
  }
  ok(finished, "the run on " + routeId + " finished (" + Math.round(t) + " seconds)");
  return { msgs, t, saved, screen: NS.view(st) };
}
function answerJob(st, id, wrongEvery) {
  st.page = "hub"; let s = NS.view(st);
  if (id === "school") { s = s.choices.find(c => /^Training Academy/.test(c.label)).go(); ok(st.page === "academy", "the academy"); }
  const idx = s.choices.findIndex(c => c.label.startsWith(NS.JOBS.find(j => j.id === id).name));
  ok(idx >= 0, "job " + id + " on the " + (id === "school" ? "academy" : "hub"));
  s = s.choices[idx].go(); checkScreen(s, id + " intro");
  s = s.choices[0].go();
  let guard = 0;
  while (st.job && st.job.phase !== "end" && guard++ < 50) {
    checkScreen(s, id + " " + st.job.phase);
    if (st.job.phase === "show") { s = s.choices[0].go(); continue; }
    if (st.job.phase === "q") {
      const q = st.job.q;
      ok(q.options.length === 3 && new Set(q.options).size === 3 && q.right >= 0 && q.right < 3, id + ": three different choices " + JSON.stringify(q.options));
      const pickIt = wrongEvery && st.job.round % wrongEvery === 1 ? (q.right + 1) % 3 : q.right;
      s = s.choices[pickIt].go(); continue;
    }
    if (st.job.phase === "fb") { const back = reload(st); ok(back.job && back.job.phase === "fb", "job saves"); s = s.choices[0].go(); continue; }
  }
  ok(st.job && st.job.phase === "end", id + " shift ended");
  checkScreen(s, id + " end");
  return s;
}

// ---- 1. A new player.
let st = NS.newState(12345);
let s = NS.view(st); checkScreen(s, "name");
s = s.input.go("  Casey   Jones  "); ok(st.name === "Casey Jones", "name trimmed");
while (st.page === "opening") { checkScreen(s, "opening"); s = s.choices[0].go(); }
ok(st.page === "hub" && s.choices.length === 10, "hub with 10 choices");
// ---- 1b. The Training Academy: every course, with some mistakes that come back.
st.page = "hub"; s = NS.view(st);
ok(/^Training Academy/.test(s.choices[1].label) && !s.choices.some(c => /^Rail School/.test(c.label)), "the academy is choice 2 on the hub, Rail School moved inside");
s = NS.view(st); s = s.choices[3].go(); s = s.choices[0].go(); { let g = 0; while (st.job.phase !== "end" && g++ < 30) s = s.choices[st.job.phase === "q" ? st.job.q.right : 0].go(); }
ok(/Pay: \$60/.test(s.text), "ticket office pays $12 each before the certificate: " + s.text.slice(0, 120));
for (const c of NS.COURSES) {
  st.page = "hub"; s = NS.view(st); s = s.choices[1].go(); checkScreen(s, "academy");
  ok(s.choices.length === NS.COURSES.length + 2, "academy lists every course, the rail school and back");
  const ci = s.choices.findIndex(x => x.label.startsWith(c.name)); ok(ci >= 0, c.id + " listed");
  s = s.choices[ci].go(); checkScreen(s, c.id + " intro"); s = s.choices[0].go();
  let pages = 0, wentBack = false; while (st.course.phase === "lesson") { checkScreen(s, c.id + " lesson"); pages++; if (pages === 2 && !wentBack) { wentBack = true; s = s.choices[1].go(); pages--; ok(st.course.page === 0, "previous page"); continue; } s = s.choices[0].go(); }
  ok(pages === c.lessons.length + 1, c.id + ": every lesson page read, one twice (" + pages + ")");
  let g = 0, wrong = 0, asked = 0, left = false;
  while (st.page === "course" && g++ < 100) {
    checkScreen(s, c.id + " " + st.course.phase);
    if (st.course.phase === "quiz") {
      const it = c.quiz[st.course.queue[0]];
      ok(s.choices.length === 5 && new Set(s.choices.slice(0, 3).map(x => x.label)).size === 3, c.id + ": three different answers");
      const right = s.choices.findIndex(x => x.label === it[1]); ok(right >= 0 && right < 3, c.id + " right answer shown");
      const miss = asked % 3 === 1 && st.course.missed.indexOf(st.course.queue[0]) < 0;
      if (miss) wrong++;
      asked++;
      s = s.choices[miss ? (right + 1) % 3 : right].go();
      if (!left && asked === 3) {
        // Leave in the middle and come back: the place is kept, and it survives saving.
        left = true; const back = reload(st); ok(back.course && back.course.id === c.id, "the course saves");
        s = NS.view(st).back(); ok(st.page === "academy", "leave the course"); s = s.choices[NS.COURSES.indexOf(c)].go(); ok(st.page === "course", "come back to the course");
      }
      continue;
    }
    s = s.choices[0].go();
  }
  ok(st.certs.includes(c.id) && st.badges.includes("c_" + c.id), c.id + ": certificate and badge (" + wrong + " missed and retried)");
  ok(/Congratulations/.test(s.text) && st.course === null, c.id + ": certificate screen");
}
ok(st.badges.includes("graduate"), "Academy Graduate badge");
st.page = "hub"; s = NS.view(st); s = s.choices[1].go(); s = s.choices[0].go(); ok(/review/.test(s.text), "a finished course can be reviewed");
s = s.choices[1].go(); { let g = 0; while (st.page === "course" && g++ < 40) { if (st.course.phase === "quiz") { const it = NS.COURSES[0].quiz[st.course.queue[0]]; s = s.choices.find(x => x.label === it[1]).go(); } else s = s.choices[0].go(); } }
ok(/Practice finished/.test(s.text), "practice quiz");
st.page = "hub"; s = NS.view(st); s = s.choices[2].go(); s = s.choices[0].go(); { let g = 0; while (st.job.phase !== "end" && g++ < 30) s = s.choices[st.job.phase === "q" ? st.job.q.right : 0].go(); }
ok(/Pay: \$75/.test(s.text), "certified ticket office pays $15 each: " + s.text.slice(0, 120));
// ---- 2. Every job, once with all right, once with mistakes.
for (const j of NS.JOBS) {
  s = answerJob(st, j.id, 0); ok(/Every one/.test(s.text) && st.badges.includes(j.id), j.id + ": all right earns the badge");
  s = answerJob(st, j.id, 2); ok(/Shift over/.test(s.text), j.id + " second shift");
}
// Many shifts: all the questions come round and stay sensible.
for (let n = 0; n < 6; n++) for (const j of NS.JOBS) answerJob(st, j.id, 0);
console.log("Jobs: " + NS.JOBS.length + " jobs, " + st.stats.asked + " questions, xp " + st.xp + ", money $" + st.money + ", " + NS.rankOf(st.xp));
// ---- 3. Drive every route (unlocked by the work above or by more driving).
const results = {};
for (const r of NS.ROUTES) {
  let guard = 0;
  while (st.xp < r.xp && guard++ < 50) answerJob(st, "school", 0);
  const before = st.money, res = drive(st, r.id);
  ok(st.page === "result" && st.money > before, r.id + ": paid");
  const score = st.stats.best[r.id];
  results[r.id] = score + " in " + Math.round(res.t) + "s";
  ok(score >= 70, r.id + ": the robot drove well, score " + score + "\n" + st.result);
  ok(res.msgs.some(m => /Arrived at/.test(m)) && res.msgs.some(m => /in 1 mile|1000 feet|500 feet/.test(m)), r.id + ": station callouts");
  checkScreen(res.screen, "result " + r.id);
}
console.log("Robot scores: " + JSON.stringify(results));
ok(st.badges.includes("allroutes") && st.badges.includes("firstrun"), "every route badge");
// ---- 4. Mistakes are noticed: no horn, and full power everywhere.
let res = drive(st, "maple", { noHorn: true });
ok(res.msgs.some(m => /without sounding the horn/.test(m)), "missed horn noticed");
res = drive(st, "maple", { wild: true });
ok(res.msgs.some(m => /Too fast/.test(m)) && /Score: \d+/.test(st.result), "speeding noticed");
// ---- 5. Shop.
st.money += 10000;
st.page = "shop"; s = NS.view(st); checkScreen(s, "shop");
s = s.choices[0].go(); checkScreen(s, "paint train"); s = s.choices[0].go(); checkScreen(s, "paint color"); s = s.choices[7].go();
ok(st.paints.sprinter === "purple and gold" && st.badges.includes("painter"), "painted");
s = NS.view(st); s = s.choices[1].go(); s = s.choices[0].go(); ok(s.input, "name input"); s = s.input.go("Blue Thunder"); ok(st.engineNames.sprinter === "Blue Thunder", "named");
s = NS.view(st); s = s.choices[2].go(); for (let k = 0; k < 5; k++) s = s.choices[k].go();
ok(st.upgrades.length === 5 && st.badges.includes("builder"), "all upgrades");
st.route = "maple"; st.page = "brief"; s = NS.view(st); ok(/purple and gold Sprinter, named Blue Thunder/.test(s.text), "paint and name in the briefing: " + s.text.slice(0, 160));
// ---- 6. Run menu, end a run early, records.
st.page = "brief"; s = NS.view(st); s = s.choices[0].go(); s = s.back(); ok(st.page === "runmenu" && st.drive.paused, "Escape opens the run menu");
checkScreen(s, "run menu"); s = s.choices[1].go(); checkScreen(s, "driving keys"); ok(/Up arrow/.test(s.text), "driving keys text");
s = s.choices[0].go(); s = s.choices[2].go(); ok(st.page === "hub" && !st.drive, "end a run early");
st.page = "records"; s = NS.view(st); checkScreen(s, "records"); ok(/Miles driven/.test(s.text), "records text");
s = s.choices[1].go(); s = s.input.go("Casey J"); ok(st.name === "Casey J" && st.page === "records", "name changed");
// ---- 7. Broken saves are mended.
ok(NS.fixState(null) === null && NS.fixState({ page: "drive" }).page === "hub", "broken saves");
const fixed = NS.fixState({ seed: 3, page: "job", job: { id: "nope" } }); ok(fixed.page === "hub" && fixed.job === null, "a bad job is dropped");
console.log((fails ? "FAILED " + fails : "OK") + ": " + checks + " checks. Rank " + NS.rankOf(st.xp) + ", xp " + st.xp + ", badges " + st.badges.length + " of " + NS.BADGES.length + ".");
process.exit(fails ? 1 : 0);
