# Express Workz

A train simulator for blind and sighted players. Drive trains on six routes, and do the other jobs of a railroad: sell tickets, sort freight cars, run the dispatcher desk, fix engines, serve meals in the dining car, check tickets as a conductor, and learn at the rail school.

Everything is spoken. Every screen works with the keyboard, a screen reader, or a touch screen. The railroad, the towns and the people are all made up for this game.

Runs on Linux (GTK 3), Android, Windows and in any web browser (iPhone too).

## Driving a train

You sit in the cab. The train talks to you as you drive:

- It calls out your speed every 10 miles an hour.
- It warns you about what is ahead: speed limits, road crossings, yellow and red signals, tunnels and bridges.
- As you come into a station it calls the distance: 1 mile, half a mile, 1000 feet, 500, 250, 100 and 50 feet.
- The driving helper tells you when to start braking, then says "more brake" or "ease off" until you stop. You can turn it off for a challenge.

Keys in the cab:

- Up arrow or A: more power (or less brake). Down arrow or Z: less power, then more brake. There are 5 power steps and 5 brake steps.
- N: coast. E or Backspace: emergency brake.
- H: horn (a whistle on the steam engine). Sound it before every road crossing.
- D: open and close the doors at a station. L: headlights, for tunnels and night runs.
- S: speed and limit. I: what is ahead. T: time and schedule. C: everything.
- P: pause. Escape: the run menu.

Stop within 30 feet of the mark for a perfect stop. Keep to the speed limits, stop at red signals, sound the horn at crossings, brake gently and stay on time. Each run gets a score out of 100 and up to 3 stars.

The routes:

1. The Maple Valley Line: a quick electric commuter train through farm towns. Walt rides along on your first trip.
2. Coal Creek Freight: a heavy diesel freight train, up and down hills. Plan your stops early!
3. The Lakeshore Express: a fast diesel passenger train along the lake, with four stops.
4. The Pine Ridge Heritage Railway: a steam engine in the mountains, with tunnels and a tall trestle.
5. The Desert Night Run: a night train with sleeping cars. Keep the headlights on and the ride gentle.
6. The Capital Swiftline: high-speed track at up to 160 miles an hour. It needs well over a mile to stop.

New routes open as your rank grows. A run takes about 5 to 12 minutes; choose double time speed on the briefing page to make it quicker.

## The Training Academy

Choice 2 at the station. Learn a job before you work it, with a teacher for each course:

- Conductor Training, with Henry Park: tickets, doors and "All aboard!", station announcements, helping blind passengers and wheelchair users, and staying calm in an emergency.
- Engineer Training, with Walt Benson: the controls, signals, speed limits and braking, crossings and headlights, and perfect stops.
- Ticket Agent Training, with Rosa Delgado: fares, round trips and counting change.
- Yard Worker Training, with Big Lou Martin: the kinds of freight cars, the yard tracks, putting a train in order, and yard safety.
- Dispatcher Training, with Ivy Chen: single track and sidings, who goes first, danger and work crews, and radio talk.
- Mechanic Training, with Dot Fixwell: blue flag safety, the walk-around inspection, air and brakes, and keeping engines healthy.
- Dining Car Server Training, with Chef Amara Okafor: taking orders, allergies, food safety, serving on a moving train, and the bill.

Each course has short lessons and then a quiz with three choices per question. A missed question comes back at the end until you get it right. You can leave in the middle; your place is saved. Pass to earn a certificate and a badge, plus $50 and 40 experience. A certificate raises your pay in that job: $15 instead of $12 for each right answer, or 10 percent more for driving with the Engineer Certificate. Earn all seven for the Academy Graduate badge. You can take a finished course again for practice.

Grandpa Gus's Rail School quiz shifts on safety, signals and history are in the Academy too.

## The other jobs

Each shift has 5 or 6 questions with three choices each. You earn $12 and 8 experience points for each right answer, and a badge when you get every one right.

- Ticket Office, with Rosa Delgado: work out fares and make change.
- Rail Yard, with Big Lou Martin: send cars to the right tracks, and couple them in the right order.
- Dispatcher Desk, with Ivy Chen: decide which train goes first, which waits on the siding, and how to keep everyone safe.
- Engine Shed, with Dot Fixwell: find out what is wrong with an engine and pick the right fix.
- Dining Car, with Chef Amara Okafor: remember each order, bring the right tray, and add up the bill.
- Conductor Rounds, with Henry Park: check tickets and announce the next station.
- Rail School, with Grandpa Gus (in the Training Academy): railroad safety, signals and history.

## Ranks, pay and the shop

Experience raises your rank: Trainee, Yard Helper, Junior Engineer, Engineer, Senior Engineer, Chief Engineer, and Master of the Rails. Spend your pay at the shop: paint your trains, give them names, and build up the station. Each station upgrade adds 5 percent to all your pay. There are 26 badges to earn.

## Profiles and saving

Make a profile (a password is optional) and your game saves by itself after every choice, at every station, and every few seconds while you drive. A run you leave in the middle comes back paused. Everything stays on your own device; nothing is sent anywhere.

## Other keys

Number keys choose a numbered choice (0 is the tenth). R repeats the screen. Escape goes back. F1 is help. F2 turns the voice on or off. F3 turns sound effects on or off. F5 repeats the last thing said. Control+1 to 5 open the tabs: Station, Records, Sign In, Settings and About.

## Sounds

Every sound is made by the app itself at 48,000 Hz in stereo. On Linux they are saved as 24-bit WAV files: the horn, the steam whistle, wheels clacking faster as you go faster, steam chuffs, brake air, crossing bells, door chimes, the conductor's whistle, signal beeps and more.

## Install

Linux, with Nix (Sona, NixOS): `nix-build` in this folder, or run `bash scripts/build-linux.sh`. On other Linux systems the same script installs it for your user (it needs GJS, GTK 3 and GStreamer).

Windows: ExpressWorkz-Setup.exe on the release page. Android: ExpressWorkz.apk on the release page. Any browser: https://sona-groop.github.io/express-workz/

## For developers

- `www/world.js`: trains, routes, people, the job questions and the Training Academy courses.
- `www/workz.js`: the game engine. `view(state)` returns a screen; `driveTick` and `driveKey` run the cab.
- `www/sounds.js`: the sound synthesizer. `www/app.js`: the phone, Windows and web app. `linux/main.js`: the Linux app.
- `node tests/test_workz.js`: a robot takes every course, works every job and drives every route, saving and loading as it goes. Nix runs it in every build.
- `tests/web_smoke.js` (Electron) and `EXPRESS_WORKZ_SELFTEST=1` (Linux) test the real apps on a hidden screen.

## License

Express Workz
Copyright (C) 2026 Carol and Josh (jhdrummer3)

Free software under the GNU Affero General Public License, version 3 or later. See LICENSE.
