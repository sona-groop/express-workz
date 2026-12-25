// SPDX-License-Identifier: AGPL-3.0-or-later
// Express Workz: the world. Trains, routes, people and the questions for every job.
// Everything here is original: the railroad, the towns and the people are made up.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var APP_NAME = "Express Workz", VERSION = "1.1.0";

// ---- Trains ------------------------------------------------------------------------------------------
// acc: mph gained each second at full power. brake: mph lost each second at full brake.
// top: top speed in mph. kind: electric, diesel or steam (steam uses a whistle and chuffs).
var TRAINS = {
  sprinter: { name: "the Sprinter", kind: "electric", acc: 2.0, brake: 2.4, top: 80, cargo: "passengers", about: "a quick electric commuter train with four cars" },
  hauler: { name: "the Big Hauler", kind: "diesel", acc: 0.7, brake: 1.1, top: 60, cargo: "freight", heavy: true, about: "a heavy diesel freight train, forty cars long. It is slow to start and slow to stop" },
  bluebird: { name: "the Bluebird", kind: "diesel", acc: 1.4, brake: 1.9, top: 90, cargo: "passengers", about: "a shiny blue diesel passenger train with a cafe car" },
  number9: { name: "Old Number 9", kind: "steam", acc: 1.0, brake: 1.4, top: 50, cargo: "passengers", about: "a real working steam engine from long ago, with three wooden coaches" },
  moonliner: { name: "the Moonliner", kind: "diesel", acc: 1.3, brake: 1.8, top: 90, cargo: "passengers", about: "a night train with sleeping cars, where passengers sleep in little rooms" },
  swiftline: { name: "the Swiftline", kind: "electric", acc: 2.4, brake: 2.7, top: 160, cargo: "passengers", about: "a sleek high-speed electric train, the fastest on the railroad" }
};

// ---- Routes ------------------------------------------------------------------------------------------
// Each leg runs from one station to the next. miles: length of the leg. limit: the speed limit as
// the train leaves. Features: [mile from the start of the leg, kind, value].
//   limit: a new speed limit.  crossing: a road crossing (sound the horn first).  signal: "yellow"
//   (40 mph for a mile) or "red" (stop and wait until it turns green).  tunnel: its length in miles
//   (headlights on).  bridge and scenery: something to hear about.  grade: 1 uphill, -1 downhill, 0 level.
var ROUTES = [
  { id: "maple", scale: 0.5, name: "the Maple Valley Line", train: "sprinter", xp: 0, pay: 120, night: false,
    about: "A short, friendly commuter line through farms and small towns. Walt rides with you on your first trip.",
    stations: ["Express Workz Central", "Maple Junction", "Cedar Falls", "Willow Creek"],
    legs: [
      { miles: 1.6, limit: 40, f: [[0.3, "limit", 55], [0.6, "crossing"], [0.9, "scenery", "On your left, the Maple Valley farmers market is busy with pumpkins and apple cider."], [1.2, "limit", 35]] },
      { miles: 2.2, limit: 45, f: [[0.4, "limit", 65], [0.8, "bridge", "the Cedar River bridge"], [1.1, "signal", "yellow"], [1.5, "crossing"], [1.8, "limit", 35]] },
      { miles: 1.8, limit: 45, f: [[0.5, "limit", 60], [0.9, "signal", "red"], [1.2, "scenery", "Kids at the Willow Creek school wave from the playground."], [1.45, "limit", 30]] }
    ] },
  { id: "coal", scale: 0.45, name: "Coal Creek Freight", train: "hauler", xp: 150, pay: 200, night: false,
    about: "Pull a long, heavy freight train up and down the hills to the mine and the mill. Plan your stops early!",
    stations: ["Express Workz Yard", "Coal Creek Mine", "Granite Hill", "Riverside Mill"],
    legs: [
      { miles: 2.5, limit: 30, f: [[0.3, "limit", 45], [0.6, "grade", 1], [1.2, "crossing"], [1.4, "grade", 0], [1.6, "tunnel", 0.3], [2.1, "limit", 25]] },
      { miles: 3.0, limit: 30, f: [[0.3, "limit", 50], [0.5, "grade", -1], [1.2, "signal", "yellow"], [1.6, "grade", 0], [2.0, "crossing"], [2.6, "limit", 25]] },
      { miles: 2.4, limit: 35, f: [[0.4, "limit", 50], [0.8, "signal", "red"], [1.3, "bridge", "the old iron bridge over Coal Creek"], [1.7, "crossing"], [2.0, "limit", 25]] }
    ] },
  { id: "lake", scale: 0.45, name: "the Lakeshore Express", train: "bluebird", xp: 400, pay: 260, night: false,
    about: "Race along the shore of Lake Larkin, past beaches and a lighthouse, with four stops to make.",
    stations: ["Express Workz Central", "Harbor Point", "Sandy Beach", "Lighthouse Bay", "Northport"],
    legs: [
      { miles: 2.4, limit: 40, f: [[0.4, "limit", 70], [0.9, "crossing"], [1.3, "scenery", "Sailboats bob on the lake, and gulls call over the water."], [1.9, "limit", 40]] },
      { miles: 3.0, limit: 45, f: [[0.4, "limit", 80], [1.0, "signal", "yellow"], [1.8, "crossing"], [2.5, "limit", 40]] },
      { miles: 2.6, limit: 45, f: [[0.4, "limit", 75], [0.9, "bridge", "the long causeway over Pelican Bay"], [1.4, "signal", "red"], [2.1, "limit", 35]] },
      { miles: 3.4, limit: 45, f: [[0.5, "limit", 85], [1.2, "crossing"], [1.6, "scenery", "The Lighthouse Bay light flashes white on the point."], [2.2, "crossing"], [2.8, "limit", 40]] }
    ] },
  { id: "pine", scale: 0.5, name: "the Pine Ridge Heritage Railway", train: "number9", xp: 700, pay: 300, night: false,
    about: "Drive a real steam engine up into the mountains, through tunnels and around curves. Blow the whistle at every crossing!",
    stations: ["Pine Ridge Depot", "Bear Hollow", "Eagle Pass", "Summit Lodge"],
    legs: [
      { miles: 2.0, limit: 25, f: [[0.3, "limit", 40], [0.5, "crossing"], [0.8, "grade", 1], [1.0, "limit", 30], [1.2, "tunnel", 0.25], [1.6, "grade", 0], [1.7, "limit", 20]] },
      { miles: 2.4, limit: 25, f: [[0.3, "limit", 40], [0.6, "scenery", "A mother bear and her cub watch from the meadow. Don't worry, they are far away."], [0.9, "grade", 1], [1.1, "crossing"], [1.5, "tunnel", 0.4], [2.0, "grade", 0], [2.05, "limit", 20]] },
      { miles: 2.2, limit: 25, f: [[0.3, "limit", 35], [0.5, "bridge", "the tall wooden trestle over Eagle Canyon"], [0.9, "signal", "red"], [1.3, "grade", 1], [1.5, "crossing"], [1.8, "grade", 0], [1.85, "limit", 20]] }
    ] },
  { id: "desert", scale: 0.45, name: "the Desert Night Run", train: "moonliner", xp: 1100, pay: 380, night: true,
    about: "A night train across the desert under the stars. Keep your headlights on, and keep your sleeping passengers comfortable with gentle starts and stops.",
    stations: ["Sunset Junction", "Red Rock Mesa", "Coyote Springs", "Silver Sands"],
    legs: [
      { miles: 3.6, limit: 40, f: [[0.4, "limit", 79], [1.0, "crossing"], [1.6, "scenery", "Out in the dark, coyotes sing to the moon."], [2.2, "signal", "yellow"], [3.0, "limit", 40]] },
      { miles: 4.0, limit: 45, f: [[0.4, "limit", 85], [1.2, "tunnel", 0.5], [2.0, "crossing"], [2.6, "signal", "red"], [3.4, "limit", 40]] },
      { miles: 3.8, limit: 45, f: [[0.5, "limit", 85], [1.4, "bridge", "the dry wash bridge"], [2.0, "scenery", "The Milky Way stretches across the whole sky."], [2.6, "crossing"], [3.2, "limit", 35]] }
    ] },
  { id: "swift", scale: 0.5, name: "the Capital Swiftline", train: "swiftline", xp: 1600, pay: 480, night: false,
    about: "The fastest run on the railroad: high-speed track to the capital city. Brake early, because the Swiftline needs well over a mile to stop from top speed.",
    stations: ["Express Workz Central", "Riverton", "Lakeview City", "Capital Plaza"],
    legs: [
      { miles: 8.0, limit: 50, f: [[0.6, "limit", 110], [1.6, "limit", 150], [3.5, "bridge", "the great Riverton viaduct"], [4.5, "signal", "yellow"], [6.0, "limit", 110], [7.0, "limit", 50]] },
      { miles: 9.0, limit: 50, f: [[0.6, "limit", 120], [1.6, "limit", 155], [3.8, "tunnel", 1.0], [5.5, "signal", "red"], [6.8, "limit", 110], [8.0, "limit", 50]] },
      { miles: 8.5, limit: 50, f: [[0.6, "limit", 120], [1.6, "limit", 160], [4.0, "scenery", "The capital's golden dome shines on the horizon."], [6.5, "limit", 100], [7.5, "limit", 45]] }
    ] }
];

// Shorter runs: every route is drawn at full size above, then scaled so a trip takes a few minutes.
ROUTES.forEach(function (r) {
  var k = r.scale || 1, r2 = function (x) { return Math.round(x * k * 100) / 100; };
  r.legs.forEach(function (l) { l.miles = r2(l.miles); l.f.forEach(function (f) { f[0] = r2(f[0]); if (f[1] === "tunnel") f[2] = r2(f[2]); }); });
});

// ---- People ------------------------------------------------------------------------------------------
var PEOPLE = {
  rosa: "Rosa Delgado, the station manager", walt: "Walt Benson, the driving instructor", lou: "Big Lou Martin, the yard boss",
  dot: "Dot Fixwell, the mechanic", amara: "Chef Amara Okafor", henry: "Henry Park, the head conductor", ivy: "Ivy Chen, the dispatcher", gus: "Grandpa Gus, a retired engineer who teaches the rail school"
};
var OPENING = [
  "Welcome to Express Workz, the busiest little railroad in the Tri-Valley! I'm Rosa Delgado, the station manager. We're so glad you're here, {name}.",
  "Here at Express Workz you can drive trains, from a quick commuter train all the way up to the high-speed Swiftline. You can also sell tickets, build freight trains in the rail yard, run the dispatcher desk, fix engines, serve meals in the dining car, check tickets as a conductor, and learn at Grandpa Gus's rail school.",
  "Every job pays you, and every job earns experience points. Experience raises your rank, from Trainee to Master of the Rails, and opens new routes to drive. Spend your pay at the shop: paint your trains and build up the station.",
  "Your first trip is the Maple Valley Line, with Walt Benson riding along to help. Walt says: drive with the Up and Down arrow keys, listen for the callouts, and stop gently at each platform. Have fun, {name}!"
];
var RANKS = [[0, "Trainee"], [150, "Yard Helper"], [400, "Junior Engineer"], [700, "Engineer"], [1100, "Senior Engineer"], [1600, "Chief Engineer"], [2500, "Master of the Rails"]];

// ---- The jobs (besides driving) --------------------------------------------------------------------
var JOBS = [
  { id: "ticket", name: "Ticket Office", who: "rosa", about: "Sell tickets, work out fares and make change.", rounds: 5 },
  { id: "yard", name: "Rail Yard", who: "lou", about: "Sort freight cars onto the right tracks and build trains in the right order.", rounds: 5 },
  { id: "dispatch", name: "Dispatcher Desk", who: "ivy", about: "Keep trains safe and on time: decide who goes first and who waits.", rounds: 5 },
  { id: "shed", name: "Engine Shed", who: "dot", about: "Find out what is wrong with an engine and fix it.", rounds: 5 },
  { id: "dining", name: "Dining Car", who: "amara", about: "Remember what passengers order, bring the right tray, and add up the bill.", rounds: 5 },
  { id: "conductor", name: "Conductor Rounds", who: "henry", about: "Check tickets and announce the stations.", rounds: 5 },
  { id: "school", name: "Rail School", who: "gus", about: "Learn railroad safety, signals and history.", rounds: 6 }
];

// Dispatcher desk: [situation, right answer, wrong 1, wrong 2, why].
var DISPATCH = [
  ["Freight train 401 and passenger train 12 are coming toward each other on the same single track. There is one siding, a side track, between them at Oak Siding. Passenger trains go first. What do you do?", "Send freight 401 into the siding to wait while passenger 12 passes", "Send both trains on and hope they see each other", "Stop passenger 12 and let freight 401 go first", "On a single track, one train must wait on a siding. Passenger trains carry people on a timetable, so freight trains usually wait."],
  ["The signal ahead of the Sprinter has turned red because a stalled truck is on the track at a crossing. What do you tell the engineer?", "Stop and wait at the red signal until the track is clear", "Go slowly past the red signal", "Blow the horn and keep going", "A red signal means stop. Nobody passes it until the dispatcher says the track is clear."],
  ["Two passenger trains are on the same line going the same way. The first one is a slow local that stops everywhere. The second is a fast express that is right behind it. There is a passing siding at Maple Junction. What do you do?", "Put the local train into the siding at Maple Junction so the express can pass", "Make the express slow down behind the local the whole way", "Send the express onto the wrong-way track", "A passing siding lets a fast train get by a slow one going the same way."],
  ["A thunderstorm has knocked a tree onto the track near Pine Ridge. What is the first thing you do?", "Set the signals to red and tell every train in that area to stop", "Send the next train to push the tree off", "Wait and see if the tree moves", "Safety first: stop trains before they reach the danger, then send a work crew."],
  ["The Lakeshore Express is running 10 minutes late. A connecting bus at Northport leaves 5 minutes after the train is due. What helps the most?", "Call Northport and ask the bus to wait a few minutes for the train", "Tell the engineer to go over the speed limit", "Skip the Sandy Beach stop without telling anyone", "Never break the speed limit to catch up. Good communication helps passengers make their connections."],
  ["A track worker crew needs to fix rails between Cedar Falls and Willow Creek for one hour. What do you do?", "Give the crew a safe work window and keep all trains out of that section until they report clear", "Let trains pass the crew at full speed", "Tell the crew to work fast and listen for trains", "Workers on the track must be protected. No train enters their section until they say they are clear."],
  ["Freight train 77 is very heavy and climbing a long hill. Behind it is passenger train 3. Freight 77 will be slow on the hill. The next siding is at the top. What do you do?", "Have freight 77 pull into the siding at the top of the hill so passenger 3 can pass", "Make passenger 3 push freight 77 up the hill", "Send passenger 3 around on the opposite track toward oncoming trains", "Use the siding to let the faster passenger train get by safely."],
  ["A passenger on the Moonliner is feeling very sick. The next station with a hospital nearby is Coyote Springs. What do you do?", "Tell the crew to call for help, and have an ambulance meet the train at Coyote Springs", "Tell the engineer to stop in the middle of the desert", "Wait until the end of the line", "The dispatcher can call ahead so help is waiting at the next good station."],
  ["The switch at the yard entrance is stuck and will not move. A freight train is waiting to come in. What do you do?", "Hold the train at the signal and send a maintenance worker to fix the switch", "Tell the train to go through slowly anyway", "Tell the train to back up to the last town", "Never send a train over a switch that is not set and locked."],
  ["It's foggy and the engineers can't see far. What do you remind them to do?", "Drive more slowly and watch every signal carefully", "Drive faster to get out of the fog", "Turn the headlights off so they don't glare", "In fog, slower speeds give more time to stop, and headlights help others see the train."],
  ["Two trains arrive at Central station at the same time, but there is only one free platform. Passenger train 8 is full of people. Freight train 90 has no people. What do you do?", "Give the platform to passenger train 8 and hold freight 90 outside", "Give the platform to freight 90", "Put both trains on the same platform", "People need the platform to get on and off. The freight train can wait or use the freight tracks."],
  ["A car has stalled on the tracks at a crossing. Its driver called the number on the blue emergency sign. What do you do?", "Stop all trains heading to that crossing right away", "Tell trains to sound their horns and keep going", "Do nothing, because the car will move", "The blue emergency sign at a crossing has a phone number and the crossing's number, so the railroad can stop trains fast."]
];

// Engine shed: [problem, right fix, wrong 1, wrong 2, why].
var SHED = [
  ["The Sprinter's horn only makes a weak squeak when the engineer presses the button.", "Check the air line to the horn for a leak", "Paint the horn a brighter color", "Make the train go faster", "Train horns are blown by air. A leak means not enough air reaches the horn."],
  ["One of the Bluebird's headlights is dark.", "Replace the headlight bulb", "Wash the windows", "Fill up the fuel tank", "A dark headlight usually means the bulb has burned out. Trains must have working headlights."],
  ["The Big Hauler's diesel engine is getting too hot.", "Check the coolant and the radiator fans", "Add more freight cars", "Turn up the cab heater", "Like a car, a diesel engine uses coolant and a radiator with fans to stay cool."],
  ["You hear a grinding, scraping sound from a wheel when the brakes are on.", "Replace the worn brake shoes", "Turn up the radio", "Oil the seats", "Brake shoes press on the wheels. When they wear thin, metal grinds on metal."],
  ["Old Number 9, the steam engine, is not making enough steam.", "Clean the ashes out of the firebox so the fire burns hot", "Fill the tender with sand", "Open all the windows", "A steam engine needs a hot fire to boil water. Too many ashes choke the fire."],
  ["The Swiftline's pantograph, the arm on the roof that touches the overhead wire, is bent.", "Replace the pantograph so it touches the wire evenly", "Tie it down with a rope", "Drive anyway and see what happens", "An electric train gets its power from the overhead wire through the pantograph."],
  ["The doors on one coach of the Sprinter won't close all the way.", "Clean the door track and check the door sensor", "Lock the passengers in another car", "Let the train run with the doors open", "Something blocking the track or a dirty sensor keeps doors from closing. Trains never run with doors open."],
  ["A wheel on a freight car has a flat spot and goes thump, thump, thump.", "Send the car to have the wheel turned smooth or replaced", "Push the car faster so the thump goes away", "Put a pillow on the wheel", "A flat spot happens when a wheel slides on the rail. It must be fixed so it doesn't damage the track."],
  ["The Moonliner's sleeping car is cold inside.", "Fix the heating system in that car", "Give everyone ice cream", "Open the windows", "Each passenger car has its own heating and air system."],
  ["The sand box on the Big Hauler is empty. The wheels slip on wet, hilly track.", "Fill the sand boxes with dry sand", "Fill them with water", "Take the wheels off", "Trains drop a little sand on the rails in front of the wheels to grip better on slippery track."],
  ["The engineer's alerter keeps beeping in the cab.", "Remind the engineer to press the alerter button to show they are awake and alert", "Unplug the alerter", "Turn up the music", "The alerter checks that the engineer is alert. If nobody answers it, the brakes go on by themselves."],
  ["Old Number 9's whistle is stuck on and won't stop blowing.", "Close the whistle valve and fix the stuck lever", "Cover the whistle with a hat", "Let it blow until the steam runs out", "A steam whistle is opened by a valve. A stuck lever holds the valve open."],
  ["A coupler between two cars came loose in the yard.", "Check the knuckle and the pin, then couple the cars again and test them", "Tie the cars together with string", "Leave the cars apart", "Couplers hold the cars together. The knuckle locks with a pin."],
  ["The fuel gauge on the Bluebird reads almost empty before a long trip.", "Fill the fuel tank at the fuel rack", "Drive slower to save fuel the whole way", "Fill the tank with water", "Diesel trains need fuel. Always fill up before a long trip."],
  ["Water is dripping from under the cafe car.", "Check the water tank and pipes for a leak", "Ignore it", "Put a bucket on the tracks", "Cafe cars and restrooms have water tanks. A drip means a leaky pipe or tank."],
  ["The windshield wipers on the Swiftline don't move.", "Check the wiper motor and its fuse", "Wipe the glass by hand at every station", "Drive only on sunny days", "Wipers are run by a motor. A blown fuse or a broken motor stops them."]
];

// Rail school: [question, right answer, wrong 1, wrong 2, fact].
var SCHOOL = [
  ["What does a green railroad signal mean?", "Go: the track ahead is clear", "Stop", "Slow down and get ready to stop", "Green means clear. Yellow means get ready to stop at the next signal. Red means stop."],
  ["What does a yellow railroad signal usually mean?", "Slow down and be ready to stop at the next signal", "Go as fast as you can", "Turn around", "Yellow is a warning. The next signal may be red."],
  ["In the United States, what horn pattern do trains blow before a road crossing?", "Long, long, short, long", "Short, short, short", "One long blast only", "Two long, one short, one long. Train crews blow it as they come up to a road crossing."],
  ["Where is the only safe place to cross railroad tracks?", "At a marked crossing, when no train is coming", "Anywhere, if you look first", "Under a parked train", "Only cross at marked crossings. Trains are quieter and faster than they seem."],
  ["About how far can a long freight train need to stop going 55 miles an hour?", "About a mile or more", "About ten feet", "About one car length", "Trains are very heavy. Even with full brakes, a long freight train can need a mile or more to stop."],
  ["What is the X-shaped sign at a railroad crossing called?", "A crossbuck", "A stop light", "A turnstile", "The white X-shaped sign is called a crossbuck. It means a railroad crossing is here."],
  ["If your car ever stalls on the tracks, what should everyone do first?", "Get out right away and move away from the tracks", "Stay in the car and wait", "Try to push the car while a train comes", "Get out and move away, toward the direction the train is coming from and away from the tracks, then call the number on the blue emergency sign."],
  ["In what year was the first transcontinental railroad in the United States finished?", "1869", "1776", "1920", "On May 10, 1869, a golden spike was driven at Promontory Summit, Utah, joining the tracks from east and west."],
  ["Where was the golden spike for the first transcontinental railroad driven?", "Promontory Summit, Utah", "New York City", "Miami, Florida", "The Central Pacific and Union Pacific railroads met at Promontory Summit, Utah."],
  ["How does a steam engine make the train move?", "It boils water into steam, and the steam pushes pistons that turn the wheels", "It burns the wheels", "Horses pull it from the inside", "Fire boils water in the boiler. The steam pushes pistons back and forth, and rods turn the wheels."],
  ["How does a diesel-electric train work?", "A diesel engine runs a generator, and the electricity powers motors on the wheels", "The diesel engine pedals the wheels", "It runs on batteries only", "Most diesel trains are really diesel-electric. The engine makes electricity for the traction motors."],
  ["What is the distance between the rails on standard gauge track?", "4 feet 8 and a half inches", "10 feet", "1 foot", "Standard gauge is 4 feet 8 and a half inches. Most railroads in North America and Europe use it."],
  ["What keeps a train's wheels from sliding off the rails?", "A lip on the inside of each wheel, called a flange, and the cone shape of the wheels", "Glue", "Magnets in every wheel", "Each wheel has a flange on the inside, and the wheels are shaped like cones so they center themselves on the track."],
  ["What was the caboose?", "A car at the end of a freight train where some of the crew rode", "The engine", "A dining car", "Cabooses carried crew who watched the train. Today a small end-of-train device does that job."],
  ["Who first set up standard time zones in the United States?", "The railroads, in 1883", "The post office, in 1950", "The airlines, in 1990", "Before 1883, every town kept its own time. The railroads set up time zones so timetables made sense."],
  ["What does a pantograph do?", "It reaches up to the overhead wire to bring electricity to an electric train", "It cleans the rails", "It blows the horn", "Electric trains collect power from overhead wires with a pantograph, or from a third rail beside the track."],
  ["What is a railroad switch, also called a turnout?", "Movable rails that guide a train from one track to another", "A light switch in the cab", "A new driver", "A switch moves short pieces of rail so the train's wheels follow a different track."],
  ["In what year did Japan open its famous high-speed bullet train line?", "1964", "1864", "2014", "The first Shinkansen, the bullet train, opened in 1964 between Tokyo and Osaka."],
  ["What was the Underground Railroad?", "A secret network of people who helped enslaved people escape to freedom", "The first subway", "A railroad in a cave", "It was not a real railroad. Brave people like Harriet Tubman led others to freedom, using railroad words like conductor and station as a code."],
  ["Which tunnel under the sea connects England and France by train?", "The Channel Tunnel", "The Panama Canal", "The Hoover Dam", "The Channel Tunnel opened in 1994. Trains travel under the English Channel."],
  ["What does maglev stand for?", "Magnetic levitation: the train floats above the track on magnets", "Major levers", "Magic level", "Maglev trains float on magnets, so there are no wheels touching a rail."],
  ["On a train in North America, what does the engineer do?", "Drives the train", "Cooks the meals", "Sells the snacks", "The engineer drives. The conductor is in charge of the train and its crew."],
  ["What does a railroad worker mean by swinging a lantern side to side across the track?", "Stop", "Go faster", "Happy birthday", "A light swung side to side across the tracks is the old hand signal for stop."],
  ["What does the front of an old steam engine called the cowcatcher do?", "It pushes things off the track in front of the train", "It catches cows to keep as pets", "It holds the coal", "The cowcatcher, also called a pilot, pushes things off the track so the wheels don't hit them."]
];

// Dining car menu: [item, price in dollars].
var MENU = [["pancakes", 6], ["a grilled cheese sandwich", 5], ["tomato soup", 4], ["a garden salad", 5], ["a cheeseburger", 8], ["spaghetti", 7], ["fruit cup", 3],
  ["apple pie", 4], ["chocolate cake", 4], ["hot cocoa", 2], ["orange juice", 2], ["milk", 1], ["lemonade", 2], ["a turkey wrap", 6], ["chicken soup", 4], ["a cinnamon roll", 3]];
var FREIGHT = [["a tank car of cooking oil", "oil"], ["a boxcar of toys", "boxcars"], ["a hopper car of grain", "grain"], ["a flatcar of lumber", "lumber"], ["a tank car of milk", "oil"],
  ["a boxcar of furniture", "boxcars"], ["a hopper car of corn", "grain"], ["a flatcar of steel pipes", "lumber"], ["a boxcar of books", "boxcars"], ["a hopper car of coal", "grain"]];
var YARD_TRACKS = [["oil", "tank cars"], ["boxcars", "boxcars"], ["grain", "hopper cars"], ["lumber", "flatcars"]];
var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
var PASSENGERS = ["Mrs. Lopez", "a man in a cowboy hat", "a grandma with knitting", "a college student", "Mr. Okoro", "a girl with a puppy carrier", "a man with a guitar", "a nurse going to work", "twin boys", "a lady with a big hat", "a businessman", "a family of four"];

// Shop
var PAINTS = ["cherry red", "royal blue", "forest green", "sunshine yellow", "midnight black", "silver", "orange and cream", "purple and gold", "pink", "red, white and blue"];
var PAINT_PRICE = 150;
var UPGRADES = [
  ["garden", "Flower gardens on every platform", 400], ["cafe", "A cozy cafe in the station", 800], ["clock", "A big station clock with a chime", 1200],
  ["museum", "A little train museum", 2000], ["roof", "A new glass roof over the platforms", 3000]
];
var UPGRADE_BONUS = 5; // percent more pay for each upgrade

// Badges: [id, name].
var BADGES = [
  ["firstrun", "First Run"], ["perfect", "Perfect Stop"], ["perfect10", "Ten Perfect Stops"], ["threestar", "Three-Star Run"], ["allroutes", "Every Route Driven"],
  ["horn", "Crossing Champ: every horn on a run"], ["miles100", "100 Miles"], ["ticket", "Ticket Master"], ["yard", "Yard Boss"], ["dispatch", "Ace Dispatcher"],
  ["shed", "Master Mechanic"], ["dining", "Five-Star Server"], ["conductor", "Sharp-Eyed Conductor"], ["school", "Rail Scholar"], ["painter", "Fresh Paint"],
  ["builder", "Station Builder"], ["rich", "Ten Thousand Dollars Earned"], ["master", "Master of the Rails"]
];

var HELP_TEXT = [
  APP_NAME + " " + VERSION + ". A train simulator for blind and sighted players. Drive trains and do the other jobs of a railroad.",
  "Copyright (C) 2026 Carol and Josh (jhdrummer3). Free software under the GNU Affero General Public License, version 3 or later.",
  "",
  "The Training Academy, choice 2 at the station, has courses for conductors, engineers, ticket agents, yard workers, dispatchers, mechanics and dining car servers. Each has lessons and a quiz; a missed question comes back until you get it. A certificate raises your pay in that job. Grandpa Gus's Rail School quiz shifts are in the Academy too.",
  "",
  "Everywhere: press a number key to choose a numbered choice (0 is the tenth). R hears the screen again. Escape goes back. F1 opens this help. F2 turns the voice on or off. F3 turns sound effects on or off. F5 repeats the last thing said. Control+1 to 5 open the tabs.",
  "",
  "Driving a train:",
  "Up arrow, or the A key: more power. If the brakes are on, it lets them off one step first.",
  "Down arrow, or the Z key: less power, then more brake, one step at a time. There are 5 power steps and 5 brake steps.",
  "N: coast, with no power and no brake.",
  "E or Backspace: emergency brake. Use it only in an emergency. It stops fast but is hard on passengers.",
  "H: horn (or whistle on a steam engine). Sound it before every road crossing.",
  "D: open or close the doors at a station.",
  "L: headlights on or off. Turn them on for tunnels and night runs.",
  "S: your speed and the speed limit. I: what is ahead. T: the time and whether you are on time. C: everything at once.",
  "P: pause or continue. Escape: pause and see the run menu, where you can end the run.",
  "The train calls out every 10 miles an hour as you speed up or slow down, and the distance to the platform as you come in: 1 mile, half a mile, 1000 feet, 500, 250, 100 and 50 feet. Stop within 30 feet of the stopping mark for a perfect stop.",
  "The driving helper tells you when to brake and when to slow down. Turn it off on the run briefing page for a challenge. You can also choose double time speed there.",
  "Wheels clack faster as you go faster, and a steam engine chuffs faster.",
  "",
  "Your game saves by itself after every choice and at every station."
].join("\n");

// ---- The Training Academy -------------------------------------------------------------------------
// Each course: lessons (read in order), then a quiz. Quiz items: [question, right, wrong 1, wrong 2, why].
// A certificate pays more in that job: $15 instead of $12 for each right answer, or 10 percent more for driving.
var COURSES = [
  { id: "conductor", name: "Conductor Training", who: "henry", job: "conductor",
    lessons: [
      "Welcome to conductor training! I'm Henry Park, the head conductor. On a North American railroad, the conductor is in charge of the train and its crew. The engineer drives, and the conductor looks after everything else: the passengers, the tickets, the doors, the schedule and safety.",
      "Lesson 1: tickets. Every ticket shows where the passenger is going and the day it is good for. Check both. The station must be one this train stops at, and the day must be today. When a ticket is good, punch it or scan it and thank the passenger. When there is a problem, stay kind and help: a wrong day or a wrong train is an honest mistake.",
      "Lesson 2: doors and departing. At each station, open the doors only when the train has stopped at the platform. Watch people get on and off. Call \"All aboard!\" so everyone knows the train is leaving soon. Close the doors only when the doorways are clear, then tell the engineer the train is ready. In old railroad talk, giving the engineer the signal to go is called giving the highball.",
      "Lesson 3: announcements. Before every station, announce its name clearly, and say which side the doors will open on. Speak slowly. Announcements are how blind passengers, and anyone who is reading or sleepy, know where they are. Say \"Mind the gap\" when there is a space between the train and the platform.",
      "Lesson 4: helping passengers. Ask first: \"Would you like some help?\" For a blind passenger, offer your elbow to hold and walk half a step ahead. Tell them about steps and gaps before they reach them, and tell them where their seat is. Never grab someone's cane, and never pet a guide dog that is working. For a wheelchair user, put out the ramp or bridge plate at the door.",
      "Lesson 5: safety and emergencies. Every passenger car has an emergency brake handle. It is only for real emergencies, because stopping suddenly can hurt people. If there is an emergency, stay calm, tell the engineer by radio, and give people clear, simple directions. On the radio, repeat important messages back so everyone is sure they heard them right.",
      "Lesson 6: if a child is lost, stay with the child, tell the crew by radio, and make a calm announcement for the family. If someone is sick, ask the crew to call ahead so help meets the train at the next good station. That's the whole course! Next comes the quiz."
    ],
    quiz: [
      ["Who is in charge of a train and its crew in North America?", "The conductor", "The youngest passenger", "The ticket printer", "The conductor is in charge. The engineer drives the train."],
      ["A ticket is to Cedar Falls for Tuesday. This train stops at Cedar Falls, and today is Tuesday. What do you do?", "Punch the ticket and thank the passenger", "Ask them to get off", "Charge them again", "The station and the day both match, so the ticket is good."],
      ["When may you open the doors?", "Only when the train has stopped at the platform", "Whenever someone asks", "While the train is slowing down", "Doors open only when the train is fully stopped at a platform."],
      ["What does \"All aboard!\" tell people?", "The train is leaving soon, so get on now", "The train is broken", "Lunch is ready", "It warns everyone that the doors will close soon."],
      ["Why are station announcements so important?", "Blind passengers and others rely on them to know where they are", "They make the train go faster", "They are only for the engineer", "Clear announcements help everyone, and blind passengers most of all."],
      ["How do you help a blind passenger who would like help to their seat?", "Offer your elbow, walk half a step ahead, and tell them about steps and gaps", "Push them gently from behind", "Take their cane and lead them by it", "Ask first, offer your elbow, and describe what is coming. Never grab a cane."],
      ["A guide dog is working beside its owner. What should you do?", "Let it work and don't pet or distract it", "Give it a treat", "Pet it to say hello", "A working guide dog must not be distracted."],
      ["When should anyone use the emergency brake handle?", "Only in a real emergency", "To get off between stations", "When the train is a little late", "Stopping suddenly can hurt people, so it is only for real emergencies."]
    ] },
  { id: "engineer", name: "Engineer Training", who: "walt", job: "",
    lessons: [
      "Welcome to engineer training! I'm Walt Benson. An engineer drives the train. Trains are very heavy, so they speed up slowly and need a long way to stop. The secret of good driving is to think ahead.",
      "Lesson 1: the controls. In Express Workz, the Up arrow adds power, and the Down arrow takes power off and then puts on the brake. There are 5 power steps and 5 brake steps. N lets the train coast. The emergency brake, E, stops fastest, but it is hard on passengers, so use it only in an emergency.",
      "Lesson 2: signals. Green means the track ahead is clear. Yellow means slow down and be ready to stop at the next signal. Red means stop, and never pass it. Wait until it turns green.",
      "Lesson 3: speed limits and braking. Slow down before a lower speed limit begins, not after. The faster you go, the earlier you must brake: a heavy freight train or a high-speed train can need a mile or more to stop. A gentle brake, about step 3, keeps passengers comfortable.",
      "Lesson 4: crossings, tunnels and night. Before every road crossing, sound the horn: long, long, short, long. Turn on your headlights for tunnels and at night. Real trains keep the headlight on all the time.",
      "Lesson 5: stopping at the platform. Listen to the distance callouts: 1000 feet, 500, 250, 100, 50. Brake early and gently, then ease off a little as you get close. Stop within 30 feet of the mark for a perfect stop. That's the course! Now the quiz."
    ],
    quiz: [
      ["Why must a train brake so early?", "Trains are very heavy and need a long way to stop", "The brakes are made of paper", "Trains can't stop at all", "Heavy trains need a long distance to stop, so brake early."],
      ["What does a yellow signal mean?", "Slow down and be ready to stop at the next signal", "Go faster", "Stop right now and stay", "Yellow is a warning that the next signal may be red."],
      ["You see a red signal ahead. What do you do?", "Stop before it and wait until it turns green", "Pass it slowly", "Sound the horn and keep going", "Never pass a red signal."],
      ["A lower speed limit starts half a mile ahead. When do you slow down?", "Before the lower limit begins", "After you pass it", "Only if someone tells you", "The train must already be at the new speed when the limit begins."],
      ["What horn pattern do you sound before a road crossing?", "Long, long, short, long", "One very short beep", "No horn at all", "Two long, one short, one long."],
      ["Which brake step keeps passengers comfortable for a normal stop?", "A gentle brake, about step 3", "The emergency brake every time", "No brake, just coast to the station", "Gentle braking keeps passengers in their seats."],
      ["When do you turn on the headlights in the game?", "For tunnels and at night", "Never", "Only at stations", "Headlights help you see and help others see the train."]
    ] },
  { id: "ticket", name: "Ticket Agent Training", who: "rosa", job: "ticket",
    lessons: [
      "Welcome to ticket agent training! I'm Rosa Delgado. The ticket office is the front door of the railroad. A friendly hello makes every trip start well.",
      "Lesson 1: fares. On Express Workz, adults pay $2 for each stop. Children and seniors pay $1 for each stop. A round trip, there and back again, costs double. Count the stops between the two stations: from one station to the very next is 1 stop.",
      "Lesson 2: working out a fare. First add up the people: each adult is $2 and each child or senior is $1. Multiply by the number of stops. If it's a round trip, double it. For example, 2 adults and 1 child going 3 stops one way: 2 plus 2 plus 1 is $5, times 3 stops is $15.",
      "Lesson 3: making change. Count up from the price to the money you were given. If a ticket costs $7 and you get $10, count: 8, 9, 10. That is $3 back. Say the amounts out loud, and hand bills one at a time, naming each one. That helps every customer, and a blind customer most of all.",
      "Lesson 4: helping people. Tell customers which platform their train leaves from and when. Offer to read the timetable aloud. If someone needs help getting to the train, call a conductor. That's the course! Now the quiz."
    ],
    quiz: [
      ["How much does an adult pay for each stop?", "$2", "$1", "$10", "Adults pay $2 for each stop."],
      ["How much does a child pay for each stop?", "$1", "$2", "Nothing", "Children and seniors pay $1 for each stop."],
      ["What does a round trip cost?", "Double the one-way fare", "Half the fare", "The same as one way", "A round trip is there and back again, so it costs double."],
      ["One adult goes 4 stops, one way. What is the fare?", "$8", "$4", "$6", "$2 times 4 stops is $8."],
      ["A ticket costs $7 and the customer pays with $10. How much change?", "$3", "$17", "$7", "Count up from 7: 8, 9, 10. That's $3."],
      ["What is a kind way to give change to a blind customer?", "Say the amounts and hand bills one at a time, naming each one", "Drop it all on the counter", "Keep the change", "Naming each bill lets everyone know exactly what they got."]
    ] },
  { id: "yard", name: "Yard Worker Training", who: "lou", job: "yard",
    lessons: [
      "Welcome to yard training! I'm Big Lou Martin. The rail yard is where freight cars are sorted and freight trains are put together.",
      "Lesson 1: the kinds of cars. A tank car is a long round tank for liquids, like oil or milk. A boxcar is a big box with sliding doors, for things like toys, furniture and books. A hopper car carries loose things like grain, corn and coal, and empties out of the bottom. A flatcar is flat, with no sides or roof, for lumber and pipes.",
      "Lesson 2: the yard tracks. Each kind of car has its own track. In our yard, Track 1 is for tank cars, Track 2 for boxcars, Track 3 for hopper cars and Track 4 for flatcars.",
      "Lesson 3: putting a train in order. On our railroad, the crew takes off the car at the very back of the train at each stop. So the car for the first stop goes at the back, and the car for the last stop goes right behind the engine.",
      "Lesson 4: safety. Never step between cars that might move. Wear your hard hat and safety vest. On a car's ladder, always keep three points of contact: two hands and a foot, or two feet and a hand. The old lantern signals: swung side to side across the track means stop. Raised and lowered up and down means go ahead. That's the course! Now the quiz."
    ],
    quiz: [
      ["Which car carries liquids like oil or milk?", "A tank car", "A flatcar", "A hopper car", "Tank cars carry liquids."],
      ["Which car carries lumber and pipes?", "A flatcar", "A tank car", "A boxcar", "Flatcars have no sides or roof, so long loads fit."],
      ["Which car carries loose grain and coal, and empties out of the bottom?", "A hopper car", "A boxcar", "A flatcar", "Hopper cars empty out of the bottom."],
      ["Which yard track is for boxcars?", "Track 2", "Track 1", "Track 4", "Track 1 tank cars, Track 2 boxcars, Track 3 hoppers, Track 4 flatcars."],
      ["Where does the car for the first stop go?", "At the very back of the train", "Right behind the engine", "In the middle", "The back car comes off first, so the first stop's car goes at the back."],
      ["What does a lantern swung side to side across the track mean?", "Stop", "Go faster", "Lunch time", "Swung side to side across the track means stop."],
      ["How many points of contact do you keep on a ladder?", "Three", "One", "None", "Two hands and a foot, or two feet and a hand."]
    ] },
  { id: "dispatch", name: "Dispatcher Training", who: "ivy", job: "dispatch",
    lessons: [
      "Welcome to dispatcher training! I'm Ivy Chen. The dispatcher watches every train on the railroad from a big track map, and tells each train where to go. Safety first, then on time.",
      "Lesson 1: single track and sidings. Many lines have only one track. Two trains can't pass on it. A siding is a short side track where one train waits while the other goes by. A passing siding also lets a fast train get by a slow one going the same way.",
      "Lesson 2: who goes first. Passenger trains carry people on a timetable, so they usually go first, and freight trains usually wait. When a slow train is ahead of a fast one, put the slow train in the siding.",
      "Lesson 3: danger. If something is on the track, like a fallen tree or a stalled car, set the signals to red and stop every train that could reach it. Then send help. Workers on the track get a safe work window: no train enters their section until they report clear.",
      "Lesson 4: talking to people. Speak clearly on the radio and have crews repeat important orders back. Call ahead for help when a passenger is sick, or to ask a bus to wait for a late train. Never tell a train to speed to catch up. That's the course! Now the quiz."
    ],
    quiz: [
      ["What is a siding?", "A short side track where a train waits so another can pass", "The side of a passenger car", "A train's horn", "A siding lets trains pass each other on a single-track line."],
      ["A freight train and a passenger train meet on a single track. Who usually waits on the siding?", "The freight train", "The passenger train", "Neither, they both keep going", "Passenger trains usually go first."],
      ["A slow train is just ahead of a fast train, going the same way. What helps?", "Put the slow train in a passing siding so the fast one can go by", "Make the fast train push the slow one", "Send the fast train the wrong way", "A passing siding lets the fast train get by."],
      ["A tree falls on the track. What do you do first?", "Set the signals to red and stop every train that could reach it", "Wait and see", "Send a train to push it off", "Stop the trains first, then send a crew."],
      ["When may a train enter a section where workers are fixing the track?", "Only after the workers report that they are clear", "Any time, if it goes slowly", "When the train is late", "Workers on the track must be protected."],
      ["Why do crews repeat orders back on the radio?", "So everyone is sure the message was heard right", "Because the radio is too loud", "To fill time", "Repeating back catches mistakes before they cause trouble."]
    ] },
  { id: "shed", name: "Mechanic Training", who: "dot", job: "shed",
    lessons: [
      "Welcome to mechanic training! I'm Dot Fixwell. Mechanics keep every engine safe and ready. A careful mechanic listens and looks before reaching for a tool.",
      "Lesson 1: safety first. Before anyone works on, under or between cars, a blue flag or a blue light goes on the train. A blue signal means people are working there, and nobody may move that train until the person who put it there takes it away.",
      "Lesson 2: the walk-around. Before a trip, walk all the way around the engine. Check the lights, the horn, the brakes, the couplers, the wheels, the fuel and the sand. Many problems can be found before they cause trouble.",
      "Lesson 3: air and brakes. Train brakes and horns work with air. A weak horn often means an air leak. Brake shoes press on the wheels; when they wear thin, you hear grinding, and they must be replaced.",
      "Lesson 4: keeping an engine healthy. A diesel engine uses coolant and radiator fans to stay cool. Sand dropped on the rails helps wheels grip on wet hills. An electric train's pantograph must touch the overhead wire evenly. A steam engine needs a clean, hot fire to boil water. That's the course! Now the quiz."
    ],
    quiz: [
      ["What does a blue flag or blue light on a train mean?", "People are working there, so nobody may move the train", "The train is ready to go", "The train is painted blue", "Blue signals protect the people working on a train."],
      ["When do you do a walk-around inspection?", "Before a trip", "Only after a breakdown", "Once a year", "Walk around before a trip to find problems early."],
      ["A horn only squeaks. What do you check first?", "The air line for a leak", "The paint", "The seats", "Horns are blown by air, so a leak makes them weak."],
      ["The brakes grind when they are on. What do you fix?", "Replace the worn brake shoes", "Turn up the radio", "Add more cars", "Worn brake shoes grind metal on metal."],
      ["Why do trains drop sand on the rails?", "To help the wheels grip on slippery track", "To make it pretty", "To slow down passengers", "Sand helps wheels grip on wet or hilly track."],
      ["What does a pantograph do?", "It touches the overhead wire to bring power to an electric train", "It cooks lunch", "It holds the coal", "Electric trains get power through the pantograph."]
    ] },
  { id: "dining", name: "Dining Car Server Training", who: "amara", job: "dining",
    lessons: [
      "Welcome to server training! I'm Chef Amara Okafor. In my dining car, every passenger gets exactly what they ordered, served safely, with a smile.",
      "Lesson 1: taking an order. Listen to the whole order, then repeat it back: \"That's pancakes, orange juice and a cinnamon roll?\" Repeating back catches mistakes. Always ask, \"Do you have any food allergies?\" Some allergies are very dangerous, so tell the chef right away.",
      "Lesson 2: clean and safe. Wash your hands before you handle food, and after you clear dishes. Keep hot food hot and cold food cold.",
      "Lesson 3: serving on a moving train. Carry trays with two hands and keep your knees a little bent, so you sway with the train. Put lids on hot drinks. When a passenger is blind, tell them what you are setting down and where: \"Your cocoa is at the top right of your plate.\"",
      "Lesson 4: the bill. Add up the prices of everything the table had. Say the total clearly. If they pay in cash, count the change back. That's the course! Now the quiz."
    ],
    quiz: [
      ["Why do you repeat an order back to the passenger?", "To catch mistakes before the food is made", "To make them wait longer", "Because it's funny", "Repeating back makes sure you heard it right."],
      ["What should you always ask when taking an order?", "Do you have any food allergies?", "How old are you?", "Where do you live?", "Some allergies are dangerous, so always ask."],
      ["When do you wash your hands?", "Before handling food and after clearing dishes", "Only at the end of the day", "Never on a train", "Clean hands keep food safe."],
      ["How do you carry a tray on a moving train?", "With two hands and your knees a little bent", "With one finger", "Over your head while running", "Two hands and soft knees help you sway with the train."],
      ["How do you help a blind passenger with their meal?", "Tell them what you set down and where it is", "Say nothing and walk away", "Feed them without asking", "Saying what and where makes the meal easy to find."],
      ["The table had soup for $4 and pie for $4. What is the bill?", "$8", "$4", "$16", "$4 plus $4 is $8."]
    ] }
];
BADGES.push(["c_conductor", "Conductor Certificate"], ["c_engineer", "Engineer Certificate"], ["c_ticket", "Ticket Agent Certificate"], ["c_yard", "Yard Worker Certificate"],
  ["c_dispatch", "Dispatcher Certificate"], ["c_shed", "Mechanic Certificate"], ["c_dining", "Dining Car Server Certificate"], ["graduate", "Academy Graduate"]);
