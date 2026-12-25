// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests the phone, Windows and web app on a hidden display: electron tests/web_smoke.js
// (EW_URL: test the page from a web address). Speech is a list; sound is muted.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
const { app, BrowserWindow } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path");
app.commandLine.appendSwitch("mute-audio");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "ew-")));
const HELPERS = `
  const tick = ms => new Promise(r => setTimeout(r, ms));
  const btns = () => [...document.querySelectorAll("#main button")];
  const go = t => { const b = btns().find(b => b.textContent === t) || btns().find(b => b.textContent.startsWith(t)); if (!b) throw new Error("no button " + t + " on " + document.title + ": " + btns().map(b => b.textContent).join(" | ")); b.click(); };
  const key = k => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
  const ok = (c, m) => { if (!c) throw new Error(m); };
  const said = []; window.speechSynthesis.speak = u => said.push(u.text); window.speechSynthesis.cancel = () => {};
  const saved = () => JSON.parse(localStorage.getItem("expressworkz"));
  // Drive with the keys; the test runs the clock itself, a tenth of a second at a time.
  const driveSome = (until) => {
    let n = 0;
    stopCab();
    while (st.page === "drive" && !until() && n++ < 20000) {
      const r = robotStep(st);
      r.keys.forEach(k => key({ horn: "h", doors: "d", lights: "l" }[k]));
      if (st.page !== "drive") break;
      let m = 0;
      while (st.drive.lever < r.lever && !st.drive.emerg && m++ < 10) key("ArrowUp");
      while (st.drive.lever > r.lever && !st.drive.emerg && m++ < 10) key("ArrowDown");
      cabOut(driveTick(st, 0.1));
    }
  };
`;
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 420, height: 860, show: false });
  const errors = [];
  win.webContents.on("console-message", (e, level, message) => { const m = e.message || message, l = e.level !== undefined ? e.level : level; if (l === "error" || l === 3 || l === "warning" || l === 2) errors.push(m); });
  let out;
  try {
    if (process.env.EW_URL) await win.loadURL(process.env.EW_URL); else await win.loadFile(path.join(__dirname, "..", "www", "index.html"));
    out = await win.webContents.executeJavaScript(`(async () => { ${HELPERS}
      go("New profile"); const ins = document.querySelectorAll("#main input"); ins[0].value = "Sam"; ins[1].value = ins[2].value = "pw1"; go("Make my profile"); await tick(300);
      ok(document.activeElement && document.activeElement.id === "answer", "the name box has focus");
      const nm = document.getElementById("answer"); nm.value = "Casey"; nm.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      ok(st.name === "Casey" && st.page === "opening", "the welcome comes after the name");
      let g = 0; while (st.page === "opening" && g++ < 10) key("1");
      ok(st.page === "hub" && shown.choices.length === 10, "the station hub");
      // The dining car, with number keys.
      key("7"); ok(st.page === "job" && st.job.id === "dining", "dining car"); key("1");
      g = 0; while (st.job && st.job.phase !== "end" && g++ < 30) { ok(document.querySelector(".reading").textContent === shown.text, "the screen shows the text"); key(st.job.phase === "q" ? String(st.job.q.right + 1) : "1"); }
      ok(/Every one/.test(shown.text), "every order right");
      key("2"); ok(st.page === "hub", "back at the station");
      // Dispatcher Training at the Academy.
      key("2"); ok(st.page === "academy", "the Training Academy"); key("5"); ok(st.page === "course" && st.course.id === "dispatch", "Dispatcher Training"); key("2");
      g = 0; while (st.page === "course" && g++ < 40) { if (st.course.phase === "quiz") { const it = COURSES[4].quiz[st.course.queue[0]]; key(String(shown.choices.findIndex(c => c.label === it[1]) + 1)); } else key("1"); }
      ok(st.certs.indexOf("dispatch") >= 0 && /Congratulations/.test(shown.text), "the dispatcher certificate");
      key("2"); ok(st.page === "hub", "back at the station again");
      // Drive: routes, briefing, cab.
      key("1"); key("1"); ok(st.page === "brief", "briefing"); key("1");
      ok(st.page === "drive" && document.getElementById("cab"), "the cab is open");
      ok(btns().some(b => /Horn \\(H\\)/.test(b.textContent)), "cab buttons");
      key("s"); ok(/Speed 0/.test(said[said.length - 1]), "S says the speed");
      driveSome(() => st.drive.leg === 1 && st.drive.pos > 0.2);
      ok(st.drive.leg === 1, "on the second leg");
      key("Escape"); ok(st.page === "runmenu", "Escape opens the run menu");
      go("Save and leave"); ok(saved().users.Sam.game.drive.leg === 1, "the run is saved");
      location.reload(); return "RELOAD";
    })()`);
    if (out === "RELOAD") {
      await new Promise(r => setTimeout(r, 1500));
      out = await win.webContents.executeJavaScript(`(async () => { ${HELPERS}
        go("Sam"); document.getElementById("pw").value = "pw1"; go("Sign in"); await tick(300);
        ok(/middle of a run/.test(document.querySelector("#main p").textContent), "the station page knows about the run");
        key("1"); ok(st.page === "runmenu" && st.drive.paused, "the run comes back paused, at the run menu");
        key("1"); ok(st.page === "drive" && !st.drive.paused, "keep driving");
        driveSome(() => false);
        ok(st.page === "result" && /End of the line/.test(shown.text), "the run finished: " + shown.text.slice(0, 120));
        ok(saved().users.Sam.game.stats.runs === 1 && saved().users.Sam.game.stats.best.maple >= 70, "the result is saved, score " + st.stats.best.maple);
        key("3"); key("9"); ok(st.page === "shop", "the shop");
        key("Escape"); ok(st.page === "hub", "Escape goes back to the station");
        key("0"); ok(st.page === "records" && /Train runs: 1/.test(shown.text), "records");
        for (const t of ["Records", "Sign In", "Settings", "About", "Station"]) go(t);
        key("Escape"); ok(document.title.startsWith("Express Workz"), "Escape goes back");
        return "OK web: dining car, Dispatcher Training passed, Maple Valley Line driven with the arrow keys, saved mid-run, reloaded, signed in with a password, finished with score " + st.stats.best.maple + ", " + said.length + " things said";
      })()`);
    }
  } catch (e) { out = "FAILED " + e.message; }
  console.log(out);
  if (errors.length) console.log("CONSOLE: " + errors.join(" | "));
  app.exit(/^OK/.test(out) && !errors.length ? 0 : 1);
});
