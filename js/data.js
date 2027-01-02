/* SPDX-License-Identifier: GPL-3.0-only. Sisu Rally, Copyright (C) 2026 JP Hakoluoto.
   Based on Sisu Rally by JP Hakoluoto: https://github.com/jiidu/sisurally. License: LICENSE and ADDITIONAL-TERMS.txt. */
'use strict';
/* Game data: surfaces, tyres, tracks, classes, cars, parts, people. */
/* kept on one line exactly like this: older copies of the game look for it in this file to see that an update is out */
// prettier-ignore
const VERSION='0.4.56';
/* hints shown in the garage, two lines at most. KEY_HINTS are left out on a touch screen */
const HINTS = [
  'Resolution, draw distance, volumes and much more can be changed in SETTINGS on the bookshelf.',
  'Is the game running slowly? Try RESOLUTION on RETRO or a lower DETAIL in SETTINGS.',
  'RESOLUTION in SETTINGS: ULTRA is the sharpest, RETRO has the big pixels of the old days.',
  'Click the radio for the next song, but not too many times in a row.',
  'Sponsors pay less for a dirty car. Wash it with the bucket on the floor.',
  'The garage door takes you to the test area. It is a good place to try a new setup.',
  'A softer front or a stiffer rear anti-roll bar makes the car turn in more eagerly.',
  'ADD TO ALL on the tuning screen copies the setup to every stage.',
  'LAST RUN DATA on the wall shows what the car did, and what to change in the setup.',
  'The tax man takes his share every five races. The FINANCE BOOK shows what is coming.',
  'Deep snow, mud and grass slow the car down a lot. Stay on the road.',
  'You can watch the whole stage again: choose REPLAY after the finish.',
  'Not everything in this garage is easy to spot. Look on top of things too.'
];
const KEY_HINTS = [
  'Press C while driving to change the camera: helicopter, chase or cockpit.',
  'Stuck in the trees? Press R to get back on the road.',
  'Tap SPACE, the handbrake, to swing the tail round in a tight corner.',
  'Hold G in the garage to rev the engine. Let go at high revs and watch the exhaust.'
];
/* patch notes, newest first: shown from the bookshelf */
const PATCH = [
  {
    v: '0.4.56',
    date: '2027-01-02',
    d: [
      'A new stage, DAKAR: over the dunes, past camels and palm trees, to the finish by the pink lake. Watch out for sandstorms.',
      'DAKAR has a world leaderboard of its own. Like every stage, it must be won to move up a class.',
      'Driving is calculated exactly alike in every browser.'
    ]
  },
  {
    v: '0.4.55',
    date: '2027-01-02',
    d: ['The rivals and their cars in a race are now the same in every browser.']
  },
  {
    v: '0.4.54',
    date: '2026-12-27',
    d: [
      'Exhaust smoke in the garage when you start and rev the car, and flames and bangs when you let go at high revs.',
      'On the start line the exhaust smokes by the revs, and thicker in the cold.',
      'The flames from the exhaust are bigger, come at the same moment as the bangs, and are in the replay too. Every car has an exhaust pipe.',
      'A world record driven on a page opened before an update goes on the leaderboard too.'
    ]
  },
  {
    v: '0.4.53',
    date: '2026-12-27',
    d: ['The empty white plate is gone from the doors, so the rally number stands clear on its round.']
  },
  {
    v: '0.4.52',
    date: '2026-12-27',
    d: [
      'The picture is sharper: RESOLUTION is now SHARP to start with. RETRO, with the big pixels, is still in SETTINGS, and it is the one to choose if the game runs slowly.'
    ]
  },
  {
    v: '0.4.51',
    date: '2026-12-27',
    d: [
      'The hints in the garage come up less often: one every minute and a half, for a short while.',
      'HINTS IN THE GARAGE in SETTINGS, on the OTHER page, turns them off.'
    ]
  },
  {
    v: '0.4.50',
    date: '2026-12-27',
    d: [
      'RESOLUTION in SETTINGS, on the GRAPHICS page: RETRO as before, SHARP with twice or ULTRA with four times the pixels each way.',
      'Hints in the garage: how to drive, how to look after the car, and what can be changed in the settings.'
    ]
  },
  {
    v: '0.4.49',
    date: '2026-12-27',
    d: [
      'New music by JP Hakoluoto: Lyrebird-houserally-1 plays when you choose a stage, and Lyrebird-dnb-1 in the replays.',
      'Both songs are on PASIRADIO in the garage too.',
      'They are made with Lyrebird, a music generator by JP Hakoluoto. The credits have its address.'
    ]
  },
  {
    v: '0.4.48',
    date: '2026-12-21',
    d: ['A time that does not pass the checks now says YOUR TIME IS UNDER ADMIN REVIEW.']
  },
  {
    v: '0.4.47',
    date: '2026-12-21',
    d: [
      'World leaderboard times are no longer driven again on the server, which turned down some honest runs. A time still needs its recorded run, and the run has to fit the time.',
      'A time that does not pass the checks is not rejected: it goes to the admins, who check it and can still put it on the board. Times turned down earlier are being checked too.'
    ]
  },
  {
    v: '0.4.46',
    date: '2026-12-20',
    d: [
      'The source code is now written to be read: every script is laid out line by line, and the driving physics is split into small, named parts with notes on what each number does. The cars drive exactly as before.',
      'HOT STUFF magazine has counted the game again.'
    ]
  },
  {
    v: '0.4.45',
    date: '2026-12-20',
    d: [
      'The engines sound like real rally cars: higher, raspier and angrier, and the dearer the class, the wilder the scream.',
      'Revving on the start line sounds fierce: the engine bounces off the rev limiter, and the exhaust pops and bangs when you lift.',
      'Turbo cars whistle and hiss as the turbo spools up, and the blow-off is louder, with more flutter.',
      'Stones and gravel rattle in the wheel arches, the gearbox whines, and the faster cars clack through their gears.',
      'The start lights leave the screen sooner after the start.'
    ]
  },
  {
    v: '0.4.44',
    date: '2026-12-20',
    d: [
      "The car's grip, its tires and how well the setup suits the road now set how fast it corners, so a better car and a better setup are felt in every bend.",
      'The anti-roll bars do much more: they move more grip between the ends, and a softer front or a stiffer rear makes the car turn in more eagerly.',
      'The A class cars have more grip, and a spinning tire still pushes the car on, so a stronger engine is quicker on snow too. The A class is now the fastest class again.',
      'The old cars of the first class pitch more under the brakes and when you lift off, so the tail steps out and they slide like rally cars again.',
      'AUTO-TUNE in LAST RUN DATA: pay 1 000 MK once, and after every run it sets the car up for that stage from the run data.',
      'TUNE opens on the stage you drove last. If you have not driven since, it opens on the stage you picked last time.',
      'When a time cannot be verified, the reason is shown in brackets.',
      'The tax bear looks like a real, angry bear now.'
    ]
  },
  {
    v: '0.4.43',
    date: '2026-12-18',
    d: [
      'Sisu Rally is now free software under the GNU GPL version 3. The source code is open for anyone to read, learn from and build on, as long as the original Sisu Rally by JP Hakoluoto is credited. See the credits.'
    ]
  },
  {
    v: '0.4.41',
    date: '2026-12-18',
    d: [
      'Every time on the world leaderboard is now validated. Your run is recorded as you drive, and the server drives it again from your inputs before the time goes on the board. You see the checks as they go, with a bar under your time. A new world record is celebrated once it is confirmed.',
      'A time from an older version of the game cannot be sent any more: let the game update first.',
      'The rivals in a race are now drawn the same way in every browser.'
    ]
  },
  { v: '0.4.40', date: '2026-12-17', d: ['The cars fly about 20% shorter off the big jumps, and not as high.'] },
  {
    v: '0.4.39',
    date: '2026-12-17',
    d: [
      'Every car now has 40% DIFF LOCK as standard instead of an open diff. The LIMITED SLIP DIFF lets you set it anywhere from 0 to 100%.',
      'The ANTI-ROLL BARS work harder: a soft front bar and a stiff rear one now really cure understeer. They move grip from one end of the car to the other instead of adding grip.',
      'Diff lock fights the car less when you turn in.',
      'The setup notes no longer tell you to turn a setting that is already at its end. They suggest the diff, torque split or brake bias instead, or tell you how to drive it.'
    ]
  },
  {
    v: '0.4.38',
    date: '2026-12-16',
    d: [
      'The stock gearing goes longer as the engine gets stronger: every engine and turbo part now raises the top speed too.',
      'The A class has real Group B power: 420-450 kW, and top speeds near 180 km/h before any parts.',
      'The A class sounds like it: a deeper, louder engine, anti-lag bangs when you change up and crackles when you lift off.'
    ]
  },
  {
    v: '0.4.37',
    date: '2026-12-16',
    d: [
      'Four-wheel drive loses 12% of its power in the extra shafts and diffs.',
      'The driven wheels of a front- or rear-wheel-drive car grip better under power and spin less, so a light car with all the parts now beats a four-wheel-drive car without them, also on snow.'
    ]
  },
  {
    v: '0.4.36',
    date: '2026-12-16',
    d: [
      'Power and weight count from the start line: a small engine can no longer spin its tyres, so it pulls by its power, and a light car pulls harder than a heavy one.',
      'The air holds the cars back at speed, so a strong engine reaches a higher top speed than a weak one, not only a longer gearing.',
      'SISUTRONIC is gone: the A class cars put all their power down in the corners too, and it is up to you to keep them on the road.'
    ]
  },
  {
    v: '0.4.35',
    date: '2026-12-16',
    d: [
      'SETTINGS on the bookshelf has three pages: GRAPHICS, SOUND and OTHER.',
      'GRAPHICS: DRAW DISTANCE from SHORT to VERY FAR, DETAIL (AUTO, LOW, MEDIUM or HIGH), lighter SNOW AND RAIN for slow computers, and the REAR MIRROR on or off.',
      'SOUND: separate volumes for everything, the music and the engine and effects.',
      'OTHER: CAMERA SHAKE on or off, and SPEED in KM/H or MPH.',
      'RESET TO DEFAULTS puts every setting back as it is in a new game.',
      'The start screen of a stage has a BACK button next to START RACE and START SOLO: it takes you back to the stage list.',
      'A car swung sideways with the handbrake no longer stops dead in its slide: it keeps sliding and slows down on the tyres.'
    ]
  },
  {
    v: '0.4.34',
    date: '2026-12-16',
    d: [
      'Your name and ACCOUNT are on the WORLD LEADERBOARD only. The WORLD TOP 10 and the WORLD RANKING no longer have the button.',
      'In the WORLD TOP 10, WORLD RECORD no longer runs into a long car name.'
    ]
  },
  {
    v: '0.4.33',
    date: '2026-12-16',
    d: [
      "A man in a grey coat may come to the garage and offer to see to your rivals' cars. Pay him, and in your next race their engines start to smoke or catch fire, some right at the start, some out on the stage.",
      'The leaderboard button says ACCOUNT, with a gear: your name, your recovery code and I HAVE A CODE are all there.',
      'A recovery code brings your own best times back too: the YOU column and YOUR BEST show the times on the world leaderboard.',
      'On a phone, tapping a stage only picks it, so you can read about it and see the map first. DRIVE under the prizes goes to the start.'
    ]
  },
  {
    v: '0.4.32',
    date: '2026-12-16',
    d: [
      'The tax man now comes every five races and takes 30% of what you really earned: prizes, sponsors and class bonuses, less the repairs. Send him away and the bill grows by half.',
      'Leave the second bill unpaid and the TAX BEAR comes, with a briefcase, and drives off in the car worth closest to your debt. Your last car is safe, but then he takes cash and parts.',
      'A FINANCE BOOK on the bookshelf: what you have earned, what the repairs have cost, the tax you have paid and the tax that is coming.',
      'Sponsors want to be seen. Start a race in a dirty car and they pay 25% less and ring you about it, the second time 50% less, and the third time the sponsor leaves. The bucket in the garage fixes it.',
      'A car takes five sponsors at most. If you had more, the five that pay best stay.',
      'The A class cars have SISUTRONIC, a driving computer years ahead of its time: traction control, an active centre diff and torque vectoring keep all that power on the road in the corners.',
      'Deep snow, mud and grass beside the road slow the car down a lot, so short cuts no longer pay. A wheel over the edge still costs very little.',
      'No more choosing tire types: the right tires go on for every stage. The parts shop still sells better brands.',
      'ADD TO ALL on the tuning screen copies the setup to every stage and the test area.',
      'The classes are called D, C, B and A CLASS everywhere, each with its own series: RUST BUCKET CUP, CLUBMAN TROPHY, NATIONALS and LEGENDS. The car dealer shows the class and the series of every car.',
      'The credits thank Joona "Munankeitin" Hakoluoto for testing and ideas.'
    ]
  },
  {
    v: '0.4.29',
    date: '2026-12-14',
    d: [
      'The front page text is shorter and clearer: challenging, varied stages inspired by daring Finnish rally driving, no download, no sign-up, just fun.',
      'The title shown in search results is now just Sisu Rally – Free Browser Rally Game.'
    ]
  },
  {
    v: '0.4.28',
    date: '2026-12-12',
    d: [
      'sisurally.net opens on a new front page: photos from the stages, what the game is, the games that inspired it, and a big PLAY button that starts the game.',
      'On a phone, PLAY goes full screen and turns the game sideways where the phone allows it. The turn your phone screen now has the colours and logo of Sisu Rally.',
      'The touch buttons are smaller and carry icons instead of words: arrows for steering, two pedals, the (P) lamp for the handbrake, and reset, camera and a three-line menu button in the corner.'
    ]
  },
  {
    v: '0.4.24',
    date: '2026-12-09',
    d: [
      'The game draws a little faster: on 120 and 144 Hz screens the same picture is no longer drawn two or three times over, and night stages and snowstorms take less work per frame.'
    ]
  },
  {
    v: '0.4.23',
    date: '2026-12-08',
    d: [
      'The credits name the games that inspired Sisu Rally: RallySport, Death Rally and GeneRally, and the wild Mini rally films of Timo Mäkinen. The game is built on its own engine, SisuEngine.',
      'The tuning menu shows an arrow on both sides of the chosen value, not only on the left.',
      'The test area lap starts with a run-up: the car waits a little before the line and the clock starts when you cross it.',
      'Split times are compared with the world record too, and the world record is shown in the top corner on every stage and in the test area. A new record keeps its splits on the leaderboard.',
      'Every finished time now goes on the world leaderboard: a new world record faster than the old time limit is no longer thrown away.',
      'Rivals take the jumps at a speed they can land from: on AITTAJÄRVI and KAAMOS the fast cars no longer fly off the road into the trees after the jump.',
      'The people calling the garage phone speak, each caller with a voice of their own, and hanging up cuts them off.',
      'Music, fanfares and voices no longer play on top of each other: one fanfare at a time, the music waits until it is over, and the phone does not ring through it.',
      'The steady hiss is gone from the garage: the wind is heard only in the gusts, and the radio hisses only in the quiet between programmes.',
      'The garage radio plays more quietly, in the background.',
      'TOREADOR on PASIRADIO and as a ringtone follows the score: the right rhythm, the notes that were missing and the right chords.',
      'A car takes ten sponsors at most, and all ten fit in the list on the sponsors screen. With ten, nobody new calls until a deal ends.',
      'The calendar on the garage wall is bigger, rally green and says RACING 1996, the picture next to it a little smaller.',
      'The old photo of Timo flying through the air shows the MINI of the game, the JOHN KOOPA S.',
      'The patch notes have a COMING IN THE NEXT PATCH button: it opens a page about what is being worked on.'
    ]
  },
  {
    v: '0.4.18',
    date: '2026-12-06',
    d: [
      'The replay has sound: the engine, the gravel, the tires, the brakes and every bump and crash, quieter when a TV camera watches from down the road.',
      'The WORLD TOP 10 has a DRIVE THIS STAGE button (or D): it takes you straight to the start of that stage, with START SOLO ready for a run at the record.',
      'The William Tell Overture is no longer played on PASIRADIO.',
      'Search engines and shared links now tell what Sisu Rally is: a free browser rally game.',
      'The recovery code screen says it more simply: the code brings your name and records back on any computer or profile.',
      'SPRING on PASIRADIO keeps the right rhythm: both phrases are played twice, loud and then the echo, and the tune comes home to E.'
    ]
  },
  {
    v: '0.4.14',
    date: '2026-12-05',
    d: [
      'A new career starts in a rusty old BAAS 96 V4, with the chase camera. New paint gets rid of the rust.',
      'A new career asks your name for the world leaderboard right after the story. Esc leaves it for later. The radio keeps quiet while you think of a name, and the recovery code can wait: LATER.',
      'The other drivers are much quicker now and brave in the corners, most of all in the RUST BUCKET CUP and the CLUBMAN TROPHY: they carry far more speed through the corners, and they crash and retire far less often.',
      'HOT STUFF magazine has counted the game again.',
      'Coffee is cheap again, as it was in those days: still a lot cheaper than tires.',
      'In PAINT & BODY a click on the < arrow steps back through the choices, as it should.',
      'More things to say in the garage: washing the car, the coffee, the quiet phone, repairs and saying no to a sponsor each have a few different comments now.',
      'Some makers have new names: BAAS, SKEIDA, HENRY, VOLGA, MVB, BUSHIDO, LANCELOT, UIDIO, CITRON, ALFIE, SUPIKKA, YODA, NISSE, LE GOAT and JOHN.',
      'Every car has wings over the wheels and mud flaps front and rear.',
      'In the garage the bonnet is up and you can see the engine. Hold the mouse on the car to start it and rev it, and point at it to see its make and model.',
      'A hard hit to the nose can tear the bonnet off. It flies over the roof, and the engine is open for the rest of the stage.',
      'Every car now has all four tire types. The parts shop sells better tires instead: the stock DING DONG, KUMI-KUSTI SPORT and NICE YEAR RALLY.',
      'Turbo cars hiss when you lift off the gas. The parts shop sells a HYBRID TURBO and a GROUP B TURBO, and they fit any car.',
      'Dirt, mud and snow stay on the car after a stage, and keep building up, until you wash the car yourself with the bucket on the garage floor.',
      'MONACO has palm trees along the streets and the harbour front, and boats in the harbour: launches and sailing yachts by the quay, and big white yachts at anchor.',
      'More ice fishers out on SARRIOJÄRVI, sized to sit beside the other people in the world.',
      'The thickest fog and the worst blizzards leave more of the road in sight.',
      'In the garage the arrow keys move to the nearest thing in that direction, and the tips are short.',
      'After a time attack the arrow keys choose the button, Enter presses the chosen one (TRY AGAIN comes first), and a click always does what the button says.',
      'When a new version of the game is out, the garage phone rings. It comes in when the game starts again, or right away with RESTART NOW.',
      'The garage door at the test area stands open, with the lamp on inside.',
      'The theme on the start screen is louder, and START drives off the screen when you press it.',
      'A CREDITS & FEEDBACK book on the bookshelf, which also has a new order: settings, patch notes and credits stand a little apart.',
      "AVE MARIA on PASIRADIO: Gounod's tune over Bach's first prelude.",
      'THE ENTERTAINER and THE BLUE DANUBE on PASIRADIO keep the right rhythm now, and the ragtime left hand plays on every eighth. FUR ELISE is calmer, and its left hand breaks the chords as Beethoven wrote them. TURKISH MARCH starts on the right beat, MORNING MOOD and OH! SUSANNA have their right notes and rhythm.'
    ]
  },
  {
    v: '0.3.8',
    date: '2026-12-04',
    d: [
      'PASIRADIO 107.0 MHZ in the garage: 31 free tunes in their own styles, Pasi the host, ad breaks and quiet spells. Click the radio for the next song, but not too hard.',
      'Races are quiet by default. Race music can be turned on in the settings.',
      'World leaderboard: pick a name, drive time attack against the world record, collect world ranking points and trophies. A recovery code brings your name back on another computer.',
      'Three save slots with profiles named by driver, a new start screen, and START RACE or START SOLO straight from the stage list.',
      'Jumps send the car flying, potholes and bumps do not. The test area has a big jump into the crossing of the figure of eight.',
      'Test area: the car waits on the parking brake, the garage stands well past the finish with room to stop, and TUNE THE CAR has a setup for it.',
      'The weather builds up over the career: sunrises and sunsets, thunderstorms and thundersnow. The garage window and door show the weather of the day.',
      'A frozen lake with ice fishers, roads over the tunnels and longer straights.',
      'New cars: BMV 2002 TURBO and the French PEUGOAT 504, PEUGOAT 505 GTI and CITRONNE VISA 4X4. Every car comes in its own livery, with more flags and numbers in the paint shop.',
      'New sounds: crashes, tyre screech, gravel and snow from the wheels, and a different ringtone for every call.',
      'In the garage: birds at the window, a tyre clock, a race calendar with a chequered flag, snow from the tyres that melts away, and a secret computer magazine somewhere.',
      'A tidier results screen with the money as one sum and the total under it.',
      'Smoother racing with less detail far away. Close any screen with the cross, and click to skip the drive out and in.',
      'Win every gold trophy to become the Flying Finn.'
    ]
  }
];
const N = 240,
  M = N + 1,
  ROAD_POINTS = 960;

const SURF = {
  snow: { n: 'LOOSE SNOW', mu: 0.74, pOpt: 1.5 },
  packed: { n: 'PACKED SNOW', mu: 0.84, pOpt: 1.9 },
  ice: { n: 'SHEET ICE', mu: 0.64, pOpt: 2.25 },
  gravel: { n: 'GRAVEL', mu: 0.8, pOpt: 2.0 },
  tarmac: { n: 'TARMAC', mu: 0.97, pOpt: 2.3 }
};

const TYRES = [
  { id: 'gravel', n: 'GRAVEL', g: { snow: 0.72, packed: 0.82, ice: 0.32, gravel: 1, tarmac: 1.04 } },
  { id: 'winter', n: 'WINTER FRICTION', g: { snow: 0.98, packed: 0.95, ice: 0.58, gravel: 0.8, tarmac: 0.86 } },
  { id: 'studded', n: 'STUDDED', g: { snow: 0.86, packed: 0.94, ice: 0.96, gravel: 0.76, tarmac: 0.78 } },
  { id: 'spikes', n: 'RALLY SPIKES', g: { snow: 1.04, packed: 1.04, ice: 1.1, gravel: 0.72, tarmac: 0.66 } }
];
const tyreBy = id => TYRES.find(t => t.id == id) || TYRES[0];

/* rec = reference time from a bot in the fastest cars (the leaderboard's plausibility floor) */
const TRACKS = [];

/* ---- stage presets ---- */
const WINTER_C = {
  road: [192, 197, 209],
  road2: [183, 189, 202],
  edge: [236, 240, 247],
  off: [228, 233, 242],
  off2: [219, 225, 237],
  trackCol: [150, 158, 178]
};
const GRAVEL_C = {
  road: [156, 128, 94],
  road2: [146, 120, 88],
  edge: [112, 132, 74],
  off: [86, 128, 62],
  off2: [76, 116, 54],
  trackCol: [112, 90, 64],
  rock: [122, 120, 112],
  summer: 1
};
const L_SUNRISE = {
  amb: 1.02,
  tint: [1.06, 0.97, 0.92],
  fog: [214, 190, 186],
  fogD: [18, 46],
  head: 0,
  snow: 60,
  snowCol: [250, 244, 238],
  sky: ['#6a86c0', '#e8b49a', '#ffd9a0'],
  sun: [255, 214, 150]
};
const L_CLEAR = {
  amb: 1.12,
  tint: [1.02, 1, 0.98],
  fog: [206, 222, 240],
  fogD: [18, 48],
  head: 0,
  snow: 30,
  snowCol: [255, 255, 255],
  sky: ['#4f86d8', '#a8cdf0', '#e8f2fa'],
  sun: [255, 244, 220]
};
const L_SUMMER = {
  amb: 1.08,
  tint: [1.03, 1, 0.95],
  fog: [196, 212, 226],
  fogD: [20, 50],
  head: 0,
  snow: 0,
  snowCol: [255, 255, 255],
  sky: ['#4a88d8', '#9cc8ec', '#e4eef4'],
  sun: [255, 240, 210]
};
const L_DAWN = {
  amb: 0.9,
  tint: [0.92, 0.9, 1.04],
  fog: [170, 164, 196],
  fogD: [16, 44],
  head: 0.3,
  snow: 30,
  snowCol: [236, 232, 244],
  sky: ['#34467e', '#a882ac', '#f2ac8a'],
  sun: [255, 190, 140]
};
const L_SUNSET = {
  amb: 0.98,
  tint: [1.1, 0.93, 0.84],
  fog: [222, 168, 150],
  fogD: [18, 46],
  head: 0.2,
  snow: 60,
  snowCol: [252, 236, 226],
  sky: ['#3c3c78', '#c8708a', '#ffb070'],
  sun: [255, 160, 100]
};
const L_NIGHT = {
  amb: 0.2,
  tint: [0.8, 0.88, 1.15],
  fog: [8, 10, 22],
  fogD: [8, 30],
  head: 1,
  snow: 45,
  snowCol: [150, 160, 190],
  sky: ['#010208', '#060a1c', '#121a36'],
  sun: [190, 200, 230]
};
const L_RIVIERA = {
  amb: 1.16,
  tint: [1.07, 1.01, 0.92],
  fog: [214, 214, 222],
  fogD: [22, 54],
  head: 0,
  snow: 0,
  snowCol: [255, 255, 255],
  sky: ['#3c7ad6', '#8cc0ee', '#f2ecdc'],
  sun: [255, 236, 200]
};
const AIRFIELD_C = {
  road: [90, 92, 98],
  road2: [96, 98, 104],
  edge: [222, 222, 214],
  off: [104, 142, 70],
  off2: [94, 132, 62],
  trackCol: [58, 60, 66],
  summer: 1,
  city: 0,
  trees: 0.05
};
/* sand is driven like gravel; desert: dunes, palms and sandstorms in place of forest, log piles and rain */
const DESERT_C = {
  road: [206, 166, 108],
  road2: [198, 158, 102],
  edge: [184, 142, 88],
  off: [232, 196, 136],
  off2: [226, 188, 128],
  trackCol: [166, 126, 78],
  rock: null,
  desert: 1,
  trees: 0
};
const L_DESERT = {
  amb: 1.12,
  tint: [1.06, 1, 0.9],
  fog: [234, 210, 170],
  fogD: [22, 54],
  head: 0,
  snow: 0,
  snowCol: [236, 204, 150],
  sky: ['#3c84d4', '#a4cae8', '#f2dcb2'],
  sun: [255, 240, 200]
};
/* long dune ridges: a gentle climb on the windward side and a steep drop on the lee side */
const DUNE_HEIGHT = 3.2,
  DUNE_SPACING = 0.15;
function duneHeight(x, z) {
  const ridge = (x * 0.85 + z * 0.4) * DUNE_SPACING + 1.1 * Math.sin(z * 0.035 + 0.6) + 0.5 * Math.sin(x * 0.05);
  return DUNE_HEIGHT * (0.5 + 0.5 * Math.sin(ridge + 0.45 * Math.sin(ridge))) + 0.9 * Math.sin(x * 0.03 - z * 0.04);
}
const CITY_C = {
  road: [78, 80, 86],
  road2: [84, 86, 92],
  edge: [214, 208, 196],
  off: [34, 88, 140],
  off2: [40, 98, 152],
  shore: [178, 172, 162],
  trackCol: [70, 72, 80],
  summer: 1,
  city: 1,
  trees: 0
};
const lin = (A, B, amp) => t => {
  const dx = B[0] - A[0],
    dz = B[1] - A[1],
    l = Math.hypot(dx, dz),
    nx = -dz / l,
    nz = dx / l,
    o = amp(t);
  return [A[0] + dx * t + nx * o, A[1] + dz * t + nz * o];
};
const wv = (a, f, p) => t => a * Math.sin(TAU * f * t + (p || 0)),
  wsum =
    (...fs) =>
    t =>
      fs.reduce((s, f) => s + f(t), 0);
function stage(o) {
  return Object.assign(
    { open: 1, bumpTxt: o.bump > 0.5 ? 'VERY BUMPY' : o.bump > 0.3 ? 'ROLLING' : 'SMOOTH', trees: 0.24 },
    o.surf == 'gravel' ? GRAVEL_C : o.surf == 'tarmac' ? CITY_C : WINTER_C,
    o.light,
    o
  );
}
const C0 = N / 2,
  linT = (A, B, amp) => t => {
    const dx = B[0] - A[0],
      dz = B[1] - A[1],
      l = Math.hypot(dx, dz),
      nx = -dz / l,
      nz = dx / l,
      o = amp(t) * Math.min(1, t * 5, (1 - t) * 5);
    return [A[0] + dx * t + nx * o, A[1] + dz * t + nz * o];
  };
/* Catmull-Rom spline through waypoints, re-parameterised by arc length, with an optional gentle wiggle */
function spline(P, wig) {
  const D = [],
    SG = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)],
      p1 = P[i],
      p2 = P[i + 1],
      p3 = P[Math.min(P.length - 1, i + 2)];
    for (let s = 0; s < 48; s++) {
      const t = s / 48,
        t2 = t * t,
        t3 = t2 * t,
        f = (a, b, c, e) =>
          0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (-a + 3 * b - 3 * c + e) * t3);
      D.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      SG.push(i);
    }
  }
  D.push(P[P.length - 1]);
  SG.push(P.length - 2);
  const sl = [];
  for (let i = 0; i < P.length - 1; i++) sl.push(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]));
  const lim = sl.slice().sort((x, y) => x - y)[Math.floor(sl.length * 0.6)] - 0.01;
  const Wr = SG.map(i => (sl[i] > lim ? 0 : 1)),
    Wt = Wr.map((_, j) => {
      let s = 0,
        n = 0;
      for (let q = j - 14; q <= j + 14; q++)
        if (q >= 0 && q < Wr.length) {
          s += Wr[q];
          n++;
        }
      return s / n;
    });
  const C = [0];
  for (let i = 1; i < D.length; i++) C.push(C[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]));
  const Lt = C[C.length - 1];
  return t => {
    const L = clamp(t, 0, 1) * Lt;
    let lo = 0,
      hi = C.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (C[m] < L) lo = m;
      else hi = m;
    }
    const f = (L - C[lo]) / (C[hi] - C[lo] || 1),
      x = D[lo][0] + (D[hi][0] - D[lo][0]) * f,
      z = D[lo][1] + (D[hi][1] - D[lo][1]) * f;
    if (!wig) return [x, z];
    const dx = D[hi][0] - D[lo][0],
      dz = D[hi][1] - D[lo][1],
      l = Math.hypot(dx, dz) || 1,
      w = wig * (Wt[lo] + (Wt[hi] - Wt[lo]) * f) * Math.sin(L * 0.09) * Math.min(1, L / 30, (Lt - L) / 30);
    return [x - (dz / l) * w, z + (dx / l) * w];
  };
}
TRACKS.push(
  stage({
    n: 'MUSTALAMPI',
    wx: 'blizzard',
    surf: 'snow',
    bump: 0.5,
    ch: 'A WINDING FOREST ROAD THAT NEVER GOES STRAIGHT FOR LONG.',
    w: 'SUNRISE, -21°C',
    seed: 31,
    light: L_SUNRISE,
    rec: 36.0,
    path: spline(
      [
        [28, 205],
        [62, 178],
        [48, 140],
        [86, 112],
        [128, 138],
        [160, 182],
        [204, 168],
        [196, 120],
        [152, 90],
        [168, 48],
        [214, 30]
      ],
      2.5
    ),
    h: (x, z) => 2.4 * Math.sin(x * 0.07 + 1) + 2 * Math.cos(z * 0.06) + 0.8 * Math.sin((x + z) * 0.11)
  }),
  stage({
    n: 'SARRIOJÄRVI',
    wx: 'clear',
    surf: 'ice',
    bump: 0.15,
    jumps: 0,
    fishers: 18,
    fishR: [0.3, 0.74],
    ch: 'ALL THE WAY ROUND THE LAKE SHORE ON SHEET ICE.',
    w: 'FIRST LIGHT, -26°C',
    seed: 51,
    light: L_DAWN,
    rec: 35.1,
    lake: [98, 92],
    shore: [226, 228, 238],
    road: [124, 152, 188],
    road2: [134, 162, 198],
    trees: 0.3,
    path: t => {
      const a = Math.PI * 0.6 + t * Math.PI * 1.75,
        r = 80 + 7 * Math.sin(5 * a) + 3 * Math.sin(11 * a);
      return [C0 + Math.cos(a) * r, C0 + Math.sin(a) * r * 0.94];
    },
    h: (x, z) => {
      const d = Math.hypot((x - C0) / 98, (z - C0) / 92);
      return d < 1 ? 0 : Math.min(10, (d - 1) * 40);
    }
  }),
  stage({
    n: 'OUNINPOHJA',
    wx: 'storm',
    surf: 'gravel',
    bump: 0.7,
    jumps: 4,
    asph: [[0.6, 0.74]],
    ads: 4,
    tunnel: 1,
    ch: 'THE LEGEND. LONG FLAT-OUT STRAIGHTS AND BIG JUMPS.',
    w: 'SUMMER MORNING, +13°C',
    seed: 91,
    light: L_SUMMER,
    rec: 49.0,
    path: spline(
      [
        [24, 58],
        [108, 50],
        [132, 72],
        [214, 64],
        [212, 112],
        [132, 118],
        [106, 140],
        [28, 134],
        [26, 188],
        [118, 204],
        [214, 192]
      ],
      3
    ),
    h: (x, z) =>
      1.6 * Math.sin(x * 0.045) + 1.2 * Math.cos(z * 0.05) + 0.3 * Math.pow(Math.max(0, Math.sin((x + z) * 0.25)), 6)
  }),
  stage({
    n: 'AITTAJÄRVI',
    wx: 'fog',
    surf: 'packed',
    bump: 0.3,
    tunnel: 1,
    lake: [56, 48],
    iceCol: [
      [200, 216, 234],
      [178, 200, 226]
    ],
    ch: 'A FAST SPIRAL ROUND THE ARCTIC FELL. KEEP IT FLAT.',
    w: 'CLEAR MORNING, -24°C',
    seed: 71,
    light: L_CLEAR,
    rec: 25.6,
    path: spline(
      [
        [28, 46],
        [92, 30],
        [164, 58],
        [206, 118],
        [176, 182],
        [104, 204],
        [54, 168],
        [72, 118]
      ],
      2
    ),
    h: (x, z) => {
      const b = 3 * Math.sin(x * 0.045 + 1) + 2.5 * Math.cos(z * 0.04) + 0.8 * Math.cos(x * 0.15 + z * 0.12),
        d = Math.hypot((x - C0) / 56, (z - C0) / 48);
      if (d >= 1.35) return b;
      if (d < 1) return -1.4;
      const w = (d - 1) / 0.35;
      return -1.4 + (b + 1.4) * w * w * (3 - 2 * w);
    }
  }),
  stage({
    n: 'HIMOS',
    wx: 'snow',
    surf: 'snow',
    bump: 0.55,
    jumps: 2,
    ads: 4,
    tunnel: 1,
    ch: 'SWITCHBACKS ACROSS THE SKI HILL. HAIRPIN AFTER HAIRPIN.',
    w: 'CLEAR MORNING, -17°C',
    seed: 101,
    light: L_CLEAR,
    rec: 62.2,
    path: spline(
      [
        [30, 36],
        [208, 48],
        [206, 76],
        [40, 84],
        [44, 110],
        [208, 120],
        [206, 146],
        [40, 154],
        [44, 182],
        [212, 198]
      ],
      1.5
    ),
    h: (x, z) => 4.5 * Math.sin(z * 0.03) + 2 * Math.cos(x * 0.04 + 1) + 0.8 * Math.sin((x + z) * 0.09)
  }),
  stage({
    n: 'MÖKKIPERÄ',
    wx: 'clear',
    surf: 'gravel',
    jumps: 2,
    bump: 0.45,
    asph: [[0.3, 0.56]],
    ads: 6,
    mill: 1,
    ch: 'VILLAGE ROADS, SQUARE JUNCTIONS AND FAST GRAVEL BETWEEN. TARMAC THROUGH THE VILLAGE, PAST THE OLD WINDMILL.',
    w: 'SUMMER MORNING, +16°C',
    seed: 61,
    light: L_SUMMER,
    rec: 30.5,
    path: spline(
      [
        [26, 28],
        [112, 30],
        [116, 92],
        [202, 98],
        [206, 170],
        [120, 176],
        [116, 214]
      ],
      2
    ),
    h: (x, z) => 2.2 * Math.sin(x * 0.06 + 2) + 2 * Math.cos(z * 0.05) + 0.9 * Math.sin((x - z) * 0.08)
  }),
  stage({
    n: 'MONACO',
    wx: 'clear',
    surf: 'tarmac',
    bump: 0.1,
    jumps: 0,
    ads: 10,
    lighthouse: 1,
    tunnel: 1,
    riviera: 1,
    ch: 'SUMMER ON THE FRENCH RIVIERA. CITY STREETS ROUND THE HARBOUR, BARRIERS AND A HAIRPIN.',
    w: 'SUNNY RIVIERA SUMMER, +27°C',
    seed: 121,
    light: L_RIVIERA,
    rec: 38.2,
    lake: [58, 48],
    path: spline([
      [34, 206],
      [62, 182],
      [118, 176],
      [168, 178],
      [196, 158],
      [206, 120],
      [208, 74],
      [204, 40],
      [184, 24],
      [168, 34],
      [172, 58],
      [146, 64],
      [112, 50],
      [78, 56],
      [52, 76],
      [40, 104],
      [34, 140],
      [30, 176],
      [44, 214]
    ]),
    h: (x, z) => {
      const d = Math.hypot((x - C0) / 58, (z - C0) / 48);
      return d < 1 ? -0.4 : Math.min(6, (d - 1) * 6) * (0.7 + 0.3 * Math.sin(x * 0.03));
    }
  }),
  stage({
    n: 'KAAMOS',
    wx: 'clear',
    surf: 'packed',
    bump: 0.4,
    ch: 'POLAR NIGHT IN THE FOREST. YOU SEE ONLY AS FAR AS YOUR LIGHTS REACH.',
    w: 'MIDNIGHT, -28°C',
    seed: 141,
    light: L_NIGHT,
    rec: 37.8,
    trees: 0.3,
    path: spline(
      [
        [30, 30],
        [90, 40],
        [120, 80],
        [90, 120],
        [50, 150],
        [80, 196],
        [140, 200],
        [170, 160],
        [150, 110],
        [190, 80],
        [214, 120],
        [210, 200]
      ],
      2.2
    ),
    h: (x, z) => 2.6 * Math.sin(x * 0.05 + 2) + 2.2 * Math.cos(z * 0.045) + 0.7 * Math.sin((x + z) * 0.1)
  }),
  stage(
    Object.assign({}, AIRFIELD_C, {
      n: 'VESIVEHMAA',
      wx: 'clear',
      surf: 'tarmac',
      bump: 0.05,
      flat: 1,
      ads: 10,
      ch: 'AN OLD AIR FORCE FIELD. DEAD FLAT TARMAC: A LONG RUNWAY, THEN TIGHT TAXIWAY CORNERS.',
      w: 'SUMMER EVENING, +19°C',
      seed: 161,
      light: L_SUMMER,
      rec: 38.6,
      path: spline([
        [30, 200],
        [30, 60],
        [50, 36],
        [90, 40],
        [100, 70],
        [80, 100],
        [96, 128],
        [140, 130],
        [200, 128],
        [214, 110],
        [204, 90],
        [150, 84],
        [140, 60],
        [160, 36],
        [214, 40]
      ]),
      h: () => 0
    })
  ),
  stage(
    Object.assign({}, GRAVEL_C, DESERT_C, {
      n: 'DAKAR',
      wx: 'clear',
      surf: 'gravel',
      bump: 0.6,
      jumps: 2,
      ch: 'A REAL SAFARI. OVER THE DUNES, PAST CAMELS AND PALMS, TO THE PINK LAKE.',
      w: 'AFRICAN MORNING, +38°C',
      seed: 181,
      light: L_DESERT,
      rec: 55.0,
      lake: [33, 26],
      iceCol: [
        [226, 142, 156],
        [216, 128, 146]
      ],
      path: spline(
        [
          [24, 34],
          [62, 30],
          [104, 32],
          [146, 36],
          [206, 30],
          [216, 92],
          [178, 122],
          [210, 168],
          [184, 210],
          [144, 204],
          [104, 204],
          [60, 210],
          [28, 168],
          [56, 122],
          [84, 84],
          [120, 82],
          [152, 98],
          [160, 124],
          [144, 148],
          [110, 154],
          [78, 142],
          /* past the end of the road (a stage uses the first 80% of its path): this puts the finish by the lake */
          [-12, 142]
        ],
        0.8
      ),
      h: (x, z) => {
        /* level at the lake and on its shore, so it shows from the finish; full dunes from twice its size outwards */
        const d = Math.hypot((x - C0) / 33, (z - C0) / 26),
          w = clamp((d - 1.25) / 0.75, 0, 1);
        return (duneHeight(x, z) + 0.6) * w * w * (3 - 2 * w);
      }
    })
  )
);
for (const tr of TRACKS) {
  const f = tr.path;
  tr.path = t => f(t * 0.8);
}
/* the figure-8 test area right outside the garage: a lopsided, slightly wobbly eight rather than a perfect one. Kept at index -1 so no stage list, trophy or record loop ever sees it. */
TRACKS[-1] = stage({
  n: 'TEST AREA',
  test: 1,
  open: 0,
  wx: 'clear',
  surf: 'packed',
  bump: 0.25,
  ch: 'A FIGURE OF EIGHT ON THE FIELD BEHIND THE GARAGE.',
  w: 'WINTER AFTERNOON, -12°C',
  seed: 7,
  light: L_SUNRISE,
  rec: 40.1,
  trees: 0.12,
  garageAt: 1,
  path: a => {
    const b = a + Math.PI / 2;
    return [
      C0 + 84 * Math.sin(b) + 2 * Math.sin(3 * b + 0.6),
      C0 + 50 * Math.sin(2 * b) + 8 * Math.sin(b + 0.9) + 3 * Math.cos(b)
    ];
  },
  h: (x, z) => 0.9 * Math.sin(x * 0.05) + 0.7 * Math.cos(z * 0.06)
});
/* The world leaderboard's board of a stage. The test area has had board 9 since there were nine stages, and its times stay there:
   the stages added later come after it. -1 is the test area. */
const TEST_BOARD = 9;
const boardOf = ti => (ti < 0 ? TEST_BOARD : ti < TEST_BOARD ? ti : ti + 1);
const surfName = tr => (tr.desert ? 'SAND' : SURF[tr.surf].n) + (tr.asph ? ' + TARMAC' : '');
/* the team fits the right tires for every stage; the player only buys better brands. The stages keep the tires the records were
   driven on, the test area takes the spikes that could be chosen there */
const recTyre = tr =>
  tr.test
    ? 'spikes'
    : { snow: 'winter', packed: 'winter', ice: 'studded', gravel: 'gravel', tarmac: 'gravel' }[tr.surf];

const CLASSES = [
  {
    id: 'D',
    n: 'RUST BUCKET CUP',
    prize: [3000, 1500, 750, 0],
    dnf: 0.07,
    bonus: 6000,
    mult: 1,
    skill: 1,
    aiGrip: 1.5,
    aiMu: 1,
    liv: 'rust',
    aiParts: {},
    aiTyre: { tarmac: 'gravel', gravel: 'gravel', snow: 'winter', packed: 'winter', ice: 'studded' }
  },
  {
    id: 'C',
    n: 'CLUBMAN TROPHY',
    prize: [7000, 3500, 1750, 0],
    dnf: 0.05,
    bonus: 15000,
    mult: 2.5,
    skill: 1,
    aiGrip: 1.45,
    aiMu: 0.95,
    liv: 'club',
    aiParts: { eng1: 1, coil: 1 },
    aiTyre: { tarmac: 'gravel', gravel: 'gravel', snow: 'winter', packed: 'studded', ice: 'studded' }
  },
  {
    id: 'B',
    n: 'NATIONALS',
    prize: [16000, 8000, 4000, 0],
    dnf: 0.03,
    bonus: 40000,
    mult: 6,
    skill: 0.96,
    aiGrip: 1.35,
    aiMu: 0.88,
    liv: 'works',
    aiParts: { eng1: 1, eng2: 1, coil: 1, gear: 1, tq1: 1 },
    aiTyre: { tarmac: 'gravel', gravel: 'gravel', snow: 'winter', packed: 'studded', ice: 'studded' }
  },
  {
    id: 'A',
    n: 'LEGENDS',
    prize: [40000, 20000, 10000, 0],
    dnf: 0.02,
    bonus: 0,
    mult: 14,
    skill: 0.97,
    aiGrip: 1.25,
    aiMu: 0.82,
    liv: 'groupb',
    aiParts: { eng1: 1, eng2: 1, coil: 1, gear: 1, wt1: 1, tq1: 1, tq2: 1 },
    aiTyre: { tarmac: 'gravel', gravel: 'gravel', snow: 'spikes', packed: 'spikes', ice: 'spikes' }
  }
];

/* K = top speed (m/s) x final drive ratio. wf = share of weight on front axle. */
const CARS = [
  {
    id: 'sappo',
    n: 'BAAS 96 V4',
    cls: 0,
    drive: 'FWD',
    kw: 48,
    kg: 900,
    wf: 0.6,
    K: 118,
    grip: 0.9,
    price: 0,
    sc: 0.95,
    sh: { len: 0.86, wid: 0.38, cabF: 0.18, cabR: -0.3, roof: 0.72, hood: 0.42, deck: 0.42, fastback: 1 },
    body: 'fastback',
    col: [70, 110, 70],
    c2: [220, 220, 210],
    desc: 'Round fastback, free-wheeling gearbox, and a V4 that sounds like a sewing machine.'
  },
  {
    id: 'ladja',
    n: 'LE GOAT 504',
    cls: 0,
    drive: 'RWD',
    kw: 58,
    kg: 980,
    wf: 0.54,
    K: 120,
    grip: 0.9,
    price: 4500,
    sc: 1.0,
    sh: { len: 0.94, wid: 0.41, cabF: 0.28, cabR: -0.48, roof: 0.8, hood: 0.46, deck: 0.47 },
    body: 'sedan',
    col: [226, 220, 200],
    c2: [60, 74, 120],
    desc: 'The French family saloon that won in Africa. Soft springs, big doors and a stubborn heart.'
  },
  {
    id: 'skodja',
    n: 'SKEIDA RAPIT 130',
    cls: 0,
    drive: 'RWD',
    kw: 52,
    kg: 880,
    wf: 0.4,
    K: 116,
    grip: 0.9,
    price: 3500,
    sc: 0.92,
    sh: { len: 0.84, wid: 0.37, cabF: 0.18, cabR: -0.34, roof: 0.64, hood: 0.4, deck: 0.5, wedge: 1, fastback: 1 },
    body: 'coupe',
    col: [200, 170, 70],
    c2: [60, 60, 64],
    desc: 'Engine in the back, panic in the front.'
  },
  {
    id: 'moskvits',
    n: 'LE GOAT 505 GTI',
    cls: 0,
    drive: 'RWD',
    kw: 64,
    kg: 1080,
    wf: 0.55,
    K: 124,
    grip: 0.9,
    price: 5500,
    sc: 1.07,
    sh: { len: 0.98, wid: 0.43, cabF: 0.26, cabR: -0.5, roof: 0.82, hood: 0.48, deck: 0.49 },
    body: 'sedan',
    col: [40, 58, 104],
    c2: [200, 200, 196],
    desc: 'Rear-wheel drive, long-travel suspension and seats like a sofa. Slides beautifully.'
  },
  {
    id: 'nivva',
    n: 'CITRON VISA 4X4',
    cls: 0,
    drive: 'AWD',
    kw: 56,
    kg: 960,
    wf: 0.6,
    K: 116,
    grip: 0.9,
    price: 6500,
    sc: 0.9,
    sh: { len: 0.76, wid: 0.4, cabF: 0.22, roof: 0.8, hood: 0.46, hatch: 1 },
    body: 'hatch',
    col: [206, 44, 40],
    c2: [236, 232, 220],
    desc: 'A tiny French hatchback with four-wheel drive, built for a thousand gravel tracks. Odd, light and grippy.'
  },
  {
    id: 'minni',
    n: 'JOHN KOOPA S',
    cls: 1,
    drive: 'FWD',
    kw: 56,
    kg: 650,
    wf: 0.62,
    K: 128,
    grip: 1.02,
    price: 12000,
    sc: 1.1,
    sh: {
      len: 0.68,
      wid: 0.33,
      cabF: 0.3,
      cabR: -0.5,
      roof: 0.63,
      hood: 0.43,
      deck: 0.43,
      roofC2: 1,
      mini: 1,
      wr: 0.24
    },
    body: 'hatch',
    col: [160, 24, 26],
    c2: [236, 236, 230],
    desc: 'Tiny, red, white roof. The giant-killer of the sixties. The legend’s choice.'
  },
  {
    id: 'opal',
    n: 'OPAL KADETTI GT/E',
    cls: 1,
    drive: 'FWD',
    kw: 85,
    kg: 950,
    wf: 0.62,
    K: 132,
    grip: 0.98,
    price: 14000,
    sc: 0.95,
    sh: { len: 0.82, wid: 0.39, cabF: 0.26, roof: 0.72, hood: 0.44, hatch: 1 },
    body: 'hatch',
    col: [220, 198, 64],
    c2: [30, 30, 34],
    desc: 'Yellow, loud, front-wheel drive. Very German. Ish.'
  },
  {
    id: 'fjord',
    n: 'HENRY ESCORT RS',
    cls: 1,
    drive: 'RWD',
    kw: 95,
    kg: 960,
    wf: 0.53,
    K: 136,
    grip: 0.98,
    price: 18000,
    sc: 0.98,
    sh: { len: 0.88, wid: 0.4, cabF: 0.26, cabR: -0.42, roof: 0.7, hood: 0.44, deck: 0.44, flare: 1 },
    body: 'sedan',
    col: [230, 232, 236],
    c2: [40, 70, 150],
    desc: 'The forest road classic. Tail-happy and proud of it.'
  },
  {
    id: 'volva',
    turbo: 1,
    n: 'VOLGA 242 TURBO',
    cls: 1,
    drive: 'RWD',
    kw: 115,
    kg: 1250,
    wf: 0.56,
    K: 140,
    grip: 0.98,
    price: 22000,
    sc: 1.13,
    sh: { len: 1.08, wid: 0.46, cabF: 0.24, cabR: -0.6, roof: 0.84, hood: 0.5, deck: 0.5 },
    body: 'sedan',
    col: [150, 42, 40],
    c2: [30, 30, 30],
    desc: 'A brick with a turbo. Safe, until it is not.'
  },
  {
    id: 'alfa',
    n: 'ALFIE ROMULO GTV6',
    cls: 1,
    drive: 'RWD',
    kw: 118,
    kg: 1210,
    wf: 0.5,
    K: 142,
    grip: 0.98,
    price: 26000,
    sc: 1.02,
    sh: { len: 0.98, wid: 0.41, cabF: 0.14, cabR: -0.3, roof: 0.64, hood: 0.42, deck: 0.44, wedge: 1, fastback: 1 },
    body: 'fastback',
    col: [170, 30, 30],
    c2: [220, 220, 220],
    desc: 'Italian fastback. Gorgeous noise, emotional electrics.'
  },
  {
    id: 'bmv',
    turbo: 1,
    n: 'MVB 2002 TURBO',
    cls: 1,
    drive: 'RWD',
    kw: 125,
    kg: 1080,
    wf: 0.53,
    K: 142,
    grip: 0.98,
    price: 24000,
    sc: 0.98,
    sh: { len: 0.9, wid: 0.41, cabF: 0.24, cabR: -0.4, roof: 0.8, hood: 0.44, deck: 0.44, flare: 1 },
    body: 'sedan',
    col: [236, 236, 232],
    c2: [40, 70, 160],
    desc: 'Germany’s first turbo road car. Nothing, nothing, then everything at once - usually mid-corner.'
  },
  {
    id: 'subaroo',
    n: 'SUPIKKA LEONI 4WD',
    cls: 1,
    drive: 'AWD',
    kw: 70,
    kg: 980,
    wf: 0.6,
    K: 128,
    grip: 0.98,
    price: 16000,
    sc: 0.98,
    sh: { len: 0.9, wid: 0.4, cabF: 0.22, cabR: -0.42, roof: 0.72, hood: 0.44, deck: 0.46 },
    body: 'sedan',
    col: [90, 130, 190],
    c2: [230, 230, 230],
    desc: "A farmer's sedan with four driven wheels. Not fast, but it never lets go."
  },
  {
    id: 'saap',
    turbo: 1,
    n: 'BAAS 99 TURBO',
    cls: 2,
    drive: 'FWD',
    kw: 130,
    kg: 1120,
    wf: 0.63,
    K: 146,
    grip: 1.05,
    price: 38000,
    sc: 1.02,
    sh: { len: 0.94, wid: 0.41, cabF: 0.16, roof: 0.74, hood: 0.46, hatch: 1, wedge: 1, fastback: 1 },
    body: 'hatch',
    col: [170, 40, 40],
    c2: [230, 230, 230],
    desc: 'Built by aeroplane people. Ignition key in the floor.'
  },
  {
    id: 'toyoda',
    turbo: 1,
    n: 'YODA CELIBRICA GT-4',
    cls: 2,
    drive: 'AWD',
    kw: 150,
    kg: 1250,
    wf: 0.58,
    K: 150,
    grip: 1.05,
    price: 52000,
    sc: 1.0,
    sh: { len: 0.94, wid: 0.41, cabF: 0.14, cabR: -0.5, roof: 0.6, hood: 0.38, deck: 0.46, wedge: 1, popups: 1 },
    body: 'coupe',
    col: [222, 222, 226],
    c2: [196, 40, 40],
    desc: 'Four-wheel drive, pop-up headlights, zero chill.'
  },
  {
    id: 'mitsu',
    turbo: 1,
    n: 'BUSHIDO LASER EVO',
    cls: 2,
    drive: 'AWD',
    kw: 165,
    kg: 1240,
    wf: 0.6,
    K: 152,
    grip: 1.05,
    price: 64000,
    sc: 1.04,
    sh: { len: 0.96, wid: 0.42, cabF: 0.26, cabR: -0.48, roof: 0.76, hood: 0.46, deck: 0.48, flare: 1, scoop: 1 },
    body: 'sedan',
    col: [52, 62, 124],
    c2: [220, 182, 64],
    desc: 'A family saloon that went to the gym.'
  },
  {
    id: 'nissen',
    n: 'NISSE SILVANA 240RS',
    cls: 2,
    drive: 'RWD',
    kw: 176,
    kg: 1050,
    wf: 0.52,
    K: 150,
    grip: 1.05,
    price: 58000,
    sc: 1.03,
    sh: { len: 0.98, wid: 0.45, cabF: 0.12, cabR: -0.34, roof: 0.62, hood: 0.42, deck: 0.45, flare: 1, fastback: 1 },
    body: 'fastback',
    col: [236, 236, 232],
    c2: [30, 60, 140],
    desc: 'Long bonnet, wide hips, rear-wheel drive. A real handful.'
  },
  {
    id: 'audit',
    turbo: 1,
    n: 'UIDIO STAGIONI S1',
    cls: 3,
    drive: 'AWD',
    kw: 430,
    kg: 1100,
    wf: 0.6,
    K: 196,
    grip: 1.2,
    price: 110000,
    sc: 1.04,
    sh: { len: 0.95, wid: 0.45, cabF: 0.22, cabR: -0.46, roof: 0.7, hood: 0.46, deck: 0.48, flare: 2 },
    body: 'coupe',
    col: [236, 236, 232],
    c2: [200, 50, 40],
    sp: 1,
    desc: 'Five cylinders, one enormous wing.'
  },
  {
    id: 'peugoat',
    turbo: 1,
    n: 'LE GOAT 205 T16',
    cls: 3,
    drive: 'AWD',
    kw: 420,
    kg: 930,
    wf: 0.45,
    K: 192,
    grip: 1.2,
    price: 125000,
    sc: 0.92,
    sh: { len: 0.74, wid: 0.46, cabF: 0.2, roof: 0.7, hood: 0.44, hatch: 1, flare: 2, intake: 1 },
    body: 'hatch',
    col: [236, 236, 236],
    c2: [40, 60, 140],
    sp: 1,
    desc: 'A shopping hatchback with a race engine where the shopping goes.'
  },
  {
    id: 'lancha',
    turbo: 1,
    n: 'LANCELOT DELTA S5',
    cls: 3,
    drive: 'AWD',
    kw: 450,
    kg: 950,
    wf: 0.44,
    K: 198,
    grip: 1.2,
    price: 140000,
    sc: 0.96,
    sh: { len: 0.8, wid: 0.46, cabF: 0.24, roof: 0.72, hood: 0.45, hatch: 1, flare: 2, intake: 1 },
    body: 'hatch',
    col: [230, 232, 236],
    c2: [180, 40, 40],
    sp: 1,
    desc: 'Supercharged AND turbocharged. Mildly unhinged.'
  },
  {
    id: 'fort',
    turbo: 1,
    n: 'HENRY RS-200 EVO',
    cls: 3,
    drive: 'AWD',
    kw: 440,
    kg: 1050,
    wf: 0.42,
    K: 196,
    grip: 1.2,
    price: 132000,
    sc: 0.97,
    sp: 1,
    sh: { len: 0.84, wid: 0.47, cabF: 0.16, roof: 0.66, hood: 0.4, hatch: 1, fastback: 1, flare: 2, intake: 1 },
    body: 'fastback',
    col: [236, 236, 236],
    c2: [30, 40, 110],
    desc: 'Mid-engined, perfectly balanced, beautifully unfinished.'
  }
];
const carBy = id => CARS.find(c => c.id == id);

/* Paint & body shop */
const PAINTS = [
  ['WHITE', [232, 232, 228]],
  ['CREAM', [226, 214, 176]],
  ['SILVER', [170, 174, 180]],
  ['BLACK', [34, 34, 38]],
  ['RED', [196, 40, 34]],
  ['DARK RED', [128, 30, 32]],
  ['ORANGE', [224, 120, 40]],
  ['YELLOW', [226, 196, 60]],
  ['LIME', [150, 190, 60]],
  ['GREEN', [52, 110, 64]],
  ['TEAL', [40, 130, 130]],
  ['BLUE', [44, 84, 170]],
  ['NAVY', [30, 40, 80]],
  ['BROWN', [110, 72, 44]],
  ['GRAPHITE', [70, 72, 78]],
  ['SKY BLUE', [110, 170, 220]],
  ['PURPLE', [100, 50, 140]],
  ['PINK', [228, 120, 160]],
  ['GOLD', [200, 160, 70]],
  ['MINT', [150, 210, 180]],
  ['OLIVE', [100, 110, 60]],
  ['SAND', [200, 180, 130]],
  ['MAGENTA', [200, 40, 130]],
  ['COPPER', [180, 100, 60]]
];
const KIT = {
  finish: { n: 'PAINT FINISH', o: ['GLOSS', 'MATTE', 'METALLIC', 'PEARL'], p: [0, 300, 500, 700] },
  stripes: {
    n: 'PATTERN',
    o: ['NONE', 'SIDE STRIPE', 'RACING', 'TWO-TONE', 'CHECKERS', 'FLAMES', 'SIDE BAND'],
    p: [0, 200, 250, 300, 350, 400, 300]
  },
  decal: {
    n: 'DECAL',
    o: ['NONE', 'HOT FLAMES', 'ACCENT FLAMES', 'LIGHTNING', 'TIGER', 'STARS', 'CHEQUER FADE'],
    p: [0, 500, 450, 400, 450, 350, 400]
  },
  livery: {
    n: 'LIVERY',
    o: ['NONE', 'SUNSET', 'RETRO BANDS', 'DIAGONAL', 'PIXEL FADE', 'SPLIT'],
    p: [0, 700, 600, 500, 600, 450]
  },
  flag: {
    n: 'FLAG',
    o: [
      'NONE',
      'FINLAND',
      'SWEDEN',
      'NORWAY',
      'DENMARK',
      'ICELAND',
      'ESTONIA',
      'JAPAN',
      'UNION JACK',
      'CHEQUERED',
      'SPAIN',
      'FRANCE',
      'GERMANY',
      'ITALY',
      'NETHERLANDS',
      'BELGIUM',
      'AUSTRIA',
      'POLAND',
      'CZECHIA',
      'HUNGARY',
      'IRELAND',
      'SWITZERLAND',
      'USA',
      'CANADA',
      'GREECE',
      'PORTUGAL',
      'LATVIA',
      'LITHUANIA',
      'UKRAINE',
      'MONACO',
      'BRAZIL'
    ],
    p: [
      0, 250, 250, 250, 250, 250, 250, 250, 300, 250, 250, 250, 250, 250, 250, 250, 250, 250, 250, 250, 250, 250, 300,
      250, 300, 250, 250, 250, 250, 250, 300
    ]
  },
  flagpos: { n: 'FLAG SIZE', o: ['DOORS', 'ROOF', 'BONNET', 'BOOT', 'ROOF + BONNET'], p: [0, 200, 250, 200, 400] },
  bonnet: { n: 'BONNET', o: ['BODY COLOUR', 'MATTE BLACK', 'ACCENT', 'CARBON'], p: [0, 200, 200, 400] },
  tint: { n: 'WINDOW TINT', o: ['CLEAR', 'DARK', 'BLUE', 'GOLD'], p: [0, 150, 150, 250] },
  bumper: { n: 'BUMPERS', o: ['STOCK', 'RALLY', 'BULL BAR'], p: [0, 400, 600] },
  spoiler: { n: 'REAR SPOILER', o: ['NONE', 'LIP', 'WING', 'BIG WING'], p: [0, 300, 600, 1000] },
  lights: { n: 'RALLY LIGHTS', o: ['NONE', '2 LAMPS', '4 LAMPS', 'ROOF POD'], p: [0, 300, 500, 800] },
  roof: { n: 'ROOF', o: ['PLAIN', 'SCOOP', 'RACK + SPARE'], p: [0, 300, 350] },
  flaps: {
    n: 'MUD FLAPS',
    o: [
      'NONE',
      'BLACK',
      'RED',
      'WHITE',
      'BLUE',
      'YELLOW',
      'GREEN',
      'ORANGE',
      'PINK',
      'SILVER',
      'BODY COLOUR',
      'ACCENT COLOUR'
    ],
    p: [0, 100, 100, 100, 100, 100, 100, 100, 100, 120, 150, 150]
  },
  rim: {
    n: 'WHEEL STYLE',
    o: [
      'STEEL',
      'HUBCAP',
      'CROSS SPOKE',
      'FIVE STAR',
      'MINILITE',
      'TURBOFAN',
      'MESH',
      'DEEP DISH',
      'SNOWFLAKE',
      'SIX HOLE'
    ],
    p: [0, 150, 400, 450, 500, 450, 550, 500, 450, 400]
  },
  wheels: {
    n: 'WHEEL COLOUR',
    o: [
      'STEEL',
      'WHITE',
      'GOLD',
      'BLACK',
      'CHROME',
      'RED',
      'BLUE',
      'BRONZE',
      'GUNMETAL',
      'GREEN',
      'YELLOW',
      'BODY COLOUR',
      'ACCENT COLOUR'
    ],
    p: [0, 250, 250, 250, 350, 250, 250, 300, 250, 250, 250, 300, 300]
  },
  number: {
    n: 'RALLY NUMBER',
    o: [
      'NONE',
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
      '12',
      '13',
      '14',
      '15',
      '17',
      '19',
      '21',
      '23',
      '27',
      '33',
      '37',
      '42',
      '44',
      '55',
      '66',
      '69',
      '77',
      '88',
      '99'
    ],
    p: [
      0, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100,
      100, 100, 100, 100, 100, 100, 100, 100
    ]
  },
  banner: { n: 'SCREEN BANNER', o: ['NONE', 'BLACK', 'WHITE', 'ACCENT'], p: [0, 150, 150, 150] },
  tyrewall: {
    n: 'TIRE SIDEWALL',
    o: ['PLAIN', 'WHITE LETTERS', 'WHITEWALL', 'RED LINE', 'BLUE LINE', 'YELLOW LINE'],
    p: [0, 200, 250, 150, 150, 150]
  }
};
const WXS = {
  clear: { k: 'clear', n: 'CLEAR', grip: 1 },
  snow: { k: 'snow', n: 'HEAVY SNOWFALL', grip: 0.93 },
  rain: { k: 'rain', n: 'RAIN, MUDDY', grip: 0.88 },
  blizzard: { k: 'snow', id: 'blizzard', n: 'BLIZZARD', grip: 0.86, hv: 1 },
  storm: { k: 'rain', id: 'storm', n: 'DOWNPOUR, DEEP MUD', grip: 0.8, hv: 1 },
  fog: { k: 'fog', n: 'THICK FOG', grip: 1 },
  wet: { k: 'rain', id: 'wet', n: 'RAIN, WET TARMAC', grip: 0.86 },
  thunder: { k: 'rain', id: 'thunder', n: 'THUNDERSTORM', grip: 0.82, hv: 1, th: 1 },
  thundersnow: { k: 'snow', id: 'thundersnow', n: 'THUNDERSNOW', grip: 0.9, th: 1 },
  sandstorm: { k: 'fog', id: 'sandstorm', n: 'SANDSTORM', grip: 0.95, sand: 1 }
};
function pickWeather(tr) {
  return tr.wx || 'clear';
}
/* the weather of a stage goes by its surface, in the desert by the desert */
const climate = tr => (tr.desert ? 'desert' : tr.surf);
/* a race may run in other weather or after dark */
/* the weather gets harder as the career goes on: the first stages are always a clear sunrise,
   then milder versions of each stage's own weather, and only later blizzards, downpours, night stages and thunder */
function wxLevel() {
  const n = (save && save.raceN) || 0;
  return n < 3 ? 0 : n < 8 ? 1 : 2;
}
const WX_MILD = { blizzard: 'snow', storm: 'rain', thunder: 'rain', thundersnow: 'snow' };
function pickCond(tr) {
  const lv = wxLevel(),
    R = Math.random,
    pk = a => a[(R() * a.length) | 0],
    nice = () => ({ wx: 'clear', night: false, sky: R() < 0.9 ? (R() < 0.5 ? 'sunrise' : 'sunset') : null });
  if (lv == 0) return { wx: 'clear', night: false, sky: 'sunrise' };
  const base = pickWeather(tr),
    mild = pk((WX_MILD[base] || base) == 'clear' ? [] : [WX_MILD[base] || base].concat(WX_ALT[climate(tr)] || ['fog'])),
    alt = WX_ALT[climate(tr)] || ['fog'],
    r = R();
  if (lv == 1) return r < 0.8 ? nice() : { wx: mild || pk(alt), night: false };
  if (r < 0.7) return nice();
  if (r < 0.87) return { wx: mild || pk(alt), night: false };
  if (r < 0.93 && tr.light !== L_NIGHT) return { wx: 'clear', night: true };
  if (r < 0.98)
    return {
      wx:
        { snow: 'blizzard', packed: 'blizzard', ice: 'blizzard', gravel: 'storm', tarmac: 'wet', desert: 'sandstorm' }[
          climate(tr)
        ] || 'fog',
      night: false
    };
  if (tr.desert) return { wx: 'sandstorm', night: true };
  return { wx: tr.surf == 'gravel' || tr.surf == 'tarmac' ? 'thunder' : 'thundersnow', night: false };
}
const WX_ALT = {
  snow: ['snow', 'fog'],
  packed: ['snow', 'fog'],
  ice: ['fog', 'snow'],
  gravel: ['rain', 'fog'],
  tarmac: ['wet'],
  desert: ['sandstorm']
};
/* the day's weather outside the garage window; the test area behind the garage door has the same weather */
function rollDay() {
  const lv = wxLevel(),
    r = Math.random(),
    wx =
      lv == 0 || r < (lv == 1 ? 0.82 : 0.74)
        ? 'clear'
        : r < 0.92
          ? Math.random() < 0.6
            ? 'snow'
            : 'fog'
          : r < 0.97
            ? 'blizzard'
            : 'thundersnow';
  save.day = { wx, sky: lv == 0 ? 'sunrise' : Math.random() < 0.5 ? 'sunrise' : 'sunset' };
}
function dayWx() {
  if (!save.day || !WXS[save.day.wx]) rollDay();
  return save.day;
}
const WXTIP = {
  wet: 'Rain on the tarmac: the grip goes and the barriers come closer. Brake early.',
  clear: 'Good grip and a long view. No excuses.',
  snow: 'Heavy snowfall: short view and less grip. The wipers will be busy.',
  rain: 'Rain and mud: slippery gravel and mud on the windscreen.',
  fog: 'Thick fog: you see the next corner late. Know the stage.',
  blizzard:
    'Blizzard: the snow comes sideways and you can barely see the next marker. Grip is poor. Wipers on, brave pills in.',
  storm:
    'Downpour: water everywhere, the gravel turns to soup and the screen goes brown in seconds. Gentle on the throttle.',
  thunder: 'Thunderstorm: heavy rain, mud and lightning. The flashes light up the stage for a moment.',
  thundersnow: 'Thundersnow: snow, and thunder rolling over the forest. Rare, and a bit eerie.'
};
const PAINT_COST = 300,
  PAINT2_COST = 150,
  PAINT3_COST = 150,
  TEXT_COST = 200,
  TEXTC_COST = 100;
function fixLook(l) {
  if (l.pi3 == null) l.pi3 = l.pi2;
  if (l.txt == null) l.txt = '';
  if (l.pt == null) l.pt = 0;
  if (l.tint == null) l.tint = 0;
  if (l.bonnet == null) l.bonnet = 0;
  /* 0.3.9: mud flaps come with every car */ if (!l.flapsV) {
    l.flapsV = 1;
    if (!l.flaps) l.flaps = 1;
  }
  return l;
}
function nearPaint(c) {
  let b = 0,
    bd = 1e9;
  PAINTS.forEach(([, p], i) => {
    const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
    if (d < bd) {
      bd = d;
      b = i;
    }
  });
  return b;
}
/* each car leaves the factory in a look of its own, after the cars and the rally colours of the time
   (paint indices: 0 white 1 cream 2 silver 3 black 4 red 5 dark red 7 yellow 9 green 11 blue 12 navy 15 sky blue 18 gold) */
const CAR_LOOK = {
  ladja: { stripes: 1, pi2: 12, txt: 'SAFARI', pt: 12, roof: 2, lights: 1, flaps: 1, rim: 1 },
  skodja: { stripes: 6, pi2: 3, pi3: 9, txt: '130 RS', pt: 0, rim: 0, wheels: 0 },
  moskvits: { stripes: 1, pi2: 2, txt: 'GTI', pt: 0, rim: 3, wheels: 2 },
  sappo: { stripes: 3, pi2: 0, txt: 'V4', pt: 0, lights: 1, num: '14', rim: 0 },
  nivva: { stripes: 6, pi2: 0, pi3: 3, txt: '4X4', pt: 0, flaps: 1, lights: 1 },
  minni: { stripes: 0, num: '37', lights: 1, rim: 4, wheels: 4 },
  opal: { stripes: 1, pi2: 3, bonnet: 1, txt: 'GT/E', pt: 3, rim: 3, wheels: 3 },
  fjord: { stripes: 6, pi2: 12, pi3: 11, txt: 'RS', pt: 0, num: '7', lights: 2, rim: 4, wheels: 1, flaps: 1 },
  volva: { stripes: 1, pi2: 3, txt: 'TURBO', pt: 0, lights: 1, rim: 5, wheels: 2 },
  alfa: { stripes: 1, pi2: 0, txt: 'GTV6', pt: 0, rim: 5, wheels: 4, flag: 13, flagpos: 0 },
  bmv: { stripes: 6, pi2: 4, pi3: 12, txt: 'TURBO', pt: 0, rim: 5, wheels: 2 },
  subaroo: { stripes: 3, pi2: 0, txt: '4WD', pt: 0, roof: 2, lights: 1, flaps: 2 },
  saap: { stripes: 1, pi2: 3, txt: 'TURBO', pt: 0, lights: 2, rim: 5, wheels: 4, num: '2' },
  toyoda: { stripes: 6, pi2: 4, pi3: 9, txt: 'GT4', pt: 0, lights: 2, num: '4', spoiler: 1, rim: 6, wheels: 1 },
  mitsu: { stripes: 6, pi2: 18, pi3: 4, txt: 'EVO', pt: 18, spoiler: 2, num: '6', rim: 3, wheels: 1, flaps: 3 },
  nissen: { stripes: 2, pi2: 12, txt: '240RS', pt: 12, num: '9', lights: 1, rim: 4, wheels: 4 },
  audit: { stripes: 6, pi2: 4, pi3: 3, txt: 'S1', pt: 0, num: '1', lights: 2, rim: 2, wheels: 4 },
  peugoat: { stripes: 6, pi2: 7, pi3: 12, txt: 'T16', pt: 0, num: '5', lights: 3, rim: 6, wheels: 1 },
  lancha: { stripes: 6, pi2: 4, pi3: 12, txt: 'S5', pt: 0, num: '4', lights: 3, rim: 6, wheels: 0 },
  fort: { stripes: 2, pi2: 12, txt: 'RS200', pt: 12, num: '3', lights: 2, rim: 5, wheels: 1 }
};
function defLook(def) {
  const p2 = nearPaint(def.c2),
    L = {
      pi: nearPaint(def.col),
      pi2: p2,
      pi3: p2,
      txt: '',
      pt: 0,
      tint: 0,
      bonnet: 0,
      stripes: 1,
      bumper: 0,
      spoiler: def.sp ? 2 : 0,
      lights: 0,
      roof: 0,
      flaps: 1,
      wheels: 0
    };
  const c = CAR_LOOK[def.id];
  if (c) {
    Object.assign(L, c);
    if (c.pi3 == null) L.pi3 = L.pi2;
    if (c.num) {
      L.number = Math.max(0, KIT.number.o.indexOf(c.num));
      delete L.num;
    }
    if (def.sp && c.spoiler == null) L.spoiler = 2;
  }
  return L;
}
function aiLook(cls, R, seed) {
  const pk = n => Math.floor(R() * n),
    L = {
      pi: pk(PAINTS.length),
      pi2: pk(PAINTS.length),
      pi3: pk(PAINTS.length),
      txt: '',
      pt: 0,
      tint: pk(3) == 2 ? 1 + pk(3) : 0,
      bonnet: 0,
      seed
    };
  if (cls == 0)
    Object.assign(L, {
      rust: 1,
      stripes: 0,
      bumper: 0,
      spoiler: 0,
      lights: 0,
      roof: pk(3) == 2 ? 2 : 0,
      flaps: 1 + pk(2),
      wheels: 0,
      decal: pk(4) == 3 ? 1 + pk(6) : 0
    });
  else
    Object.assign(L, {
      decal: pk(2) ? 1 + pk(6) : 0,
      livery: pk(3) ? 1 + pk(5) : 0,
      flag: pk(6) == 5 ? 1 + pk(KIT.flag.o.length - 1) : 0,
      flagpos: pk(5),
      stripes: 1 + pk(6),
      bonnet: pk(4) == 3 ? 1 + pk(3) : 0,
      bumper: pk(3),
      spoiler: Math.min(3, cls - 1 + pk(2) + (cls == 3 ? 1 : 0)),
      lights: cls == 1 ? pk(3) : cls == 2 ? 1 + pk(3) : 3,
      roof: pk(3),
      flaps: 1 + pk(11),
      wheels: pk(11),
      rim: pk(10),
      tyrewall: pk(3) == 2 ? 1 + pk(5) : 0,
      number: 1 + pk(KIT.number.o.length - 1),
      banner: pk(4),
      finish: cls > 1 ? pk(4) : pk(3) == 2 ? 2 : 0
    });
  if (L.pi2 == L.pi) L.pi2 = (L.pi + 5) % PAINTS.length;
  if (cls > 0 || pk(2))
    /* shuffleR and not a random sort: that draws a different number of times in each browser, and the rivals' cars would change with it */
    L.spon = shuffleR(
      SPONSORS.filter(q => Math.abs(q.cls - cls) <= 1),
      R
    )
      .slice(0, 1 + pk(cls > 0 ? 4 : 2))
      .map(q => q.id);
  return L;
}

/* every car has all four tire types; the shop sells better brands of them. Stock tires are DING DONG. */
const TYRE_BRAND = pr => (pr && pr.tq2 ? 'NICE YEAR' : pr && pr.tq1 ? 'KUMI-KUSTI' : 'DING DONG');
const tyreQ = pr => (pr && pr.tq2 ? 1.1 : pr && pr.tq1 ? 1.05 : 1);
const powerMul = pr =>
  (1 + (pr.eng3 ? 0.4 : pr.eng2 ? 0.25 : pr.eng1 ? 0.12 : 0)) * (1 + (pr.tb2 ? 0.2 : pr.tb1 ? 0.1 : 0));
const hasTurbo = (def, pr) => !!(def && def.turbo) || !!(pr && (pr.tb1 || pr.tb2));
const PARTS = [
  {
    id: 'tq1',
    n: 'KUMI-KUSTI SPORT TIRES',
    base: 900,
    tq: 1,
    d: "Kusti's own sport compound, a step up from the stock DING DONGs. +5% grip on every surface."
  },
  {
    id: 'tq2',
    n: 'NICE YEAR RALLY TIRES',
    base: 2400,
    tq: 2,
    req: 'tq1',
    d: 'Real competition rubber from NICE YEAR. +10% grip on every surface.'
  },
  { id: 'bias', n: 'BRAKE BIAS VALVE', base: 400, d: 'Unlocks BRAKE BIAS tuning.' },
  { id: 'gear', n: 'ADJUSTABLE FINAL DRIVE', base: 1000, d: 'Unlocks FINAL DRIVE tuning.' },
  { id: 'coil', n: 'ADJUSTABLE COILOVERS', base: 1500, d: 'Unlocks SPRINGS and RIDE HEIGHT.' },
  { id: 'arb', n: 'ADJUSTABLE ANTI-ROLL BARS', base: 900, d: 'Unlocks FRONT and REAR ANTI-ROLL BAR.' },
  { id: 'lsd', n: 'LIMITED SLIP DIFF', base: 1500, d: 'Unlocks DIFF LOCK (and TORQUE SPLIT on 4WD).' },
  { id: 'wt1', n: 'WEIGHT REDUCTION 1', base: 1000, d: 'Out go the back seats and the spare wheel. -6% weight.' },
  { id: 'wt2', n: 'WEIGHT REDUCTION 2', base: 2500, req: 'wt1', d: 'Thin glass, bare shell, no carpets. -12% weight.' },
  { id: 'eng1', n: 'ENGINE STAGE 1', base: 1200, d: 'Free-flow exhaust and hotter plugs. +12% power.' },
  { id: 'eng2', n: 'ENGINE STAGE 2', base: 2800, req: 'eng1', d: 'Ported head and a sport camshaft. +25% power.' },
  { id: 'eng3', n: 'ENGINE STAGE 3', base: 5500, req: 'eng2', d: 'Forged internals and a wild tune. +40% power.' },
  {
    id: 'tb1',
    n: 'HYBRID TURBO',
    base: 2200,
    d: 'A bigger turbo with a hungrier compressor. +10% power, and a whoosh every time you lift.'
  },
  {
    id: 'tb2',
    n: 'COMPETITION TURBO',
    base: 4800,
    req: 'tb1',
    d: 'A turbo the size of a bucket. +20% power, and the whoosh is heard in the next village.'
  }
];
/* a class is always called by its letter first, and its series after it: A CLASS, A CLASS LEGENDS */
const clsN = i => CLASSES[i].id + ' CLASS',
  clsFull = i => clsN(i) + ' ' + CLASSES[i].n;
/* ---------- car stats on a 0-100 scale (shown in the dealer and the parts shop) ---------- */
const STAT_N = ['SPEED', 'ACCELERATION', 'HANDLING', 'GRIP', 'BRAKING'];
function statRaw(def, pr) {
  pr = pr || {};
  const P = def.kw * powerMul(pr) * driveEff(def),
    m = def.kg * (1 - (pr.wt2 ? 0.12 : pr.wt1 ? 0.06 : 0)),
    aw = def.drive == 'AWD',
    fw = def.drive == 'FWD';
  return [
    def.K * (pr.gear ? 1.04 : 1) + Math.cbrt(P) * 7,
    Math.sqrt((P / m) * (aw ? 1.18 : fw ? 0.96 : 1)),
    def.grip *
      (1 - Math.abs(def.wf - 0.52) * 0.6) *
      (aw ? 1.08 : fw ? 1.02 : 1) *
      (1 + (pr.coil ? 0.06 : 0) + (pr.arb ? 0.05 : 0) + (pr.lsd ? 0.06 : 0)) *
      (1 + (1 - m / def.kg) * 0.7),
    def.grip * tyreQ(pr) * (aw ? 1.05 : 1),
    def.grip * Math.pow(1100 / m, 0.35) * (pr.bias ? 1.07 : 1) * (aw ? 1.03 : 1)
  ];
}
let STAT_LO = null,
  STAT_HI = null;
function statRange() {
  if (STAT_LO) return;
  const all = {};
  PARTS.forEach(p => {
    all[p.id] = 1;
  });
  STAT_LO = [1e9, 1e9, 1e9, 1e9, 1e9];
  STAT_HI = [0, 0, 0, 0, 0];
  for (const d of CARS) {
    const lo = statRaw(d, {}),
      hi = statRaw(d, all);
    for (let i = 0; i < 5; i++) {
      STAT_LO[i] = Math.min(STAT_LO[i], lo[i]);
      STAT_HI[i] = Math.max(STAT_HI[i], hi[i]);
    }
  }
}
function carStats(def, pr) {
  statRange();
  return statRaw(def, pr).map((v, i) =>
    Math.round(clamp(10 + (88 * (v - STAT_LO[i])) / (STAT_HI[i] - STAT_LO[i]), 1, 100))
  );
}
const partCost = (p, car) => Math.round((p.base * CLASSES[car.cls].mult) / 50) * 50;

const DEF_SETUP = {
  tyre: 'winter',
  p: 2.2,
  fd: 4.0,
  spring: 5,
  height: 5,
  arbF: 5,
  arbR: 5,
  diff: 40,
  split: 50,
  bias: 62
};

/* flag index (KIT.flag) per driver */
const DRIVER_FLAG = {
  'COLIN MCRAE': 8,
  'CARLOS SAINZ': 10,
  'DIDIER AURIOL': 11,
  'MICHÈLE MOUTON': 11,
  'STIG BLOMQVIST': 2,
  'WALTER RÖHRL': 12
};
const DRIVERS = [
  'ARI VATANEN',
  'HANNU MIKKOLA',
  'MARKKU ALÉN',
  'JUHA KANKKUNEN',
  'TOMMI MÄKINEN',
  'HENRI TOIVONEN',
  'COLIN MCRAE',
  'CARLOS SAINZ',
  'DIDIER AURIOL',
  'STIG BLOMQVIST',
  'WALTER RÖHRL',
  'MICHÈLE MOUTON'
];

const LOKI = [
  'Shh. Loki is sleeping.',
  'Loki is asleep. Better not wake him.',
  'Loki twitches his paw. Do not disturb.',
  'Loki is snoring softly. Let him sleep.',
  'Loki opens one eye, sighs, and goes back to sleep.'
];
const NOTEBOOK = [
  { t: 'TIRES & SURFACES', cls: 0 },
  { t: 'TIRE PRESSURE', cls: 0 },
  { t: 'UNDERSTEER & OVERSTEER', cls: 0 },
  { t: 'COFFEE', cls: 0 },
  { t: 'GEARING', cls: 1 },
  { t: 'SPRINGS & RIDE HEIGHT', cls: 1 },
  { t: 'DIFF, TORQUE & BRAKES', cls: 2 },
  { t: 'THE LEGEND OF TIMO MÄKINEN', cls: 3 }
];

const STORY =
  'FINLAND, JANUARY 1996. THE SUN IS FINALLY COMING BACK.\n\nYou were six the first time you stood in the snow by a forest road and heard them coming. First the engine, far away in the trees. Then the spray of snow, the headlights, and a car flying past sideways.\n\nYou never forgot that sound.\n\nOn your bedroom wall hung a faded poster of TIMO MÄKINEN flying through the air in his little MINI. Grandpa gave it to you. He had stood by those same roads in the sixties and never stopped talking about it.\n\nThe poster hangs in the garage now. In the village they still say nobody has ever driven these roads faster than Timo did.\n\nNow it is your turn.';
const ENDING =
  'YOU DID IT.\n\nEvery gold trophy in the cabinet is yours. In the village they have started calling you the Flying Finn, and the old men say even Timo would have tipped his cap.\n\nYour own photo goes up on the garage wall. Grandpa would have liked that. You pour a cup of coffee and just listen to the quiet for a while.\n\nThe sun is up. See you tomorrow morning.';

/* ---- sponsors: they phone the garage ---- */
const SPONSORS = [
  {
    id: 'makkara',
    cat: 'food',
    s: 'MAKKARA',
    logo: 'sausage',
    col: [190, 40, 30],
    tc: [255, 226, 110],
    n: 'MAKKARA-MATTI SAUSAGES',
    per: 400,
    win: 500,
    cls: 0,
    text: 'Hello? Is this the rally driver? Matti here, from the sausage factory. You put our sticker on your car and I pay 400 markka every race. And a sausage. Two sausages if you win. Deal?'
  },
  {
    id: 'toivola',
    cat: 'hardware',
    s: 'TOIVOLA',
    logo: 'hammer',
    col: [30, 60, 140],
    tc: [255, 255, 255],
    n: 'TOIVOLA HARDWARE',
    per: 300,
    win: 1000,
    cls: 0,
    text: 'Good morning, Toivola Hardware! We sell nails, hammers and very strong tape. Judging by your car you need all three. 300 every race, 1000 if you win.'
  },
  {
    id: 'sauna',
    cat: 'sauna',
    s: 'SAUNA',
    logo: 'flame',
    col: [60, 40, 30],
    tc: [255, 150, 50],
    n: 'SAUNA-SEPPO STOVES',
    per: 250,
    win: 1500,
    cls: 0,
    text: 'Seppo speaking. I make sauna stoves. My wife says I should sponsor something exciting. You are the most exciting thing in this village since the tractor fire. 250 a race, 1500 a win.'
  },
  {
    id: 'kylma',
    cat: 'sweet',
    s: 'KYLMA',
    logo: 'icecream',
    col: [240, 240, 250],
    tc: [40, 120, 200],
    n: 'KYLMÄSALMI ICE CREAM',
    per: 500,
    win: 300,
    cls: 0,
    text: 'Hi! Nobody buys ice cream in January. NOBODY. Maybe if a rally car drives past with our name on it... 500 markka every race. Please. We are desperate.'
  },
  {
    id: 'pulla',
    cat: 'sweet',
    s: 'PIRKKO',
    logo: 'bun',
    col: [250, 220, 170],
    tc: [150, 70, 30],
    n: "PIRKKO'S BAKERY",
    per: 350,
    win: 800,
    cls: 0,
    text: 'Pirkko from the bakery! My grandson says you are very fast. I pay 350 per race, and you eat a cinnamon bun before every start. That part is not optional.'
  },
  {
    id: 'turbo',
    cat: 'oil',
    s: 'TURBO',
    logo: 'drop',
    col: [20, 20, 24],
    tc: [240, 200, 40],
    n: 'NORDIC TURBO OIL',
    per: 1500,
    win: 3000,
    cls: 1,
    text: 'Nordic Turbo Oil, marketing department. We saw your results. Very loud. Very sideways. We like loud and sideways. 1500 per race, 3000 per win.'
  },
  {
    id: 'mokki',
    cat: 'travel',
    s: 'MOKKI',
    logo: 'house',
    col: [40, 110, 60],
    tc: [255, 255, 255],
    n: 'MÖKKI RENTALS',
    per: 1200,
    win: 2500,
    cls: 1,
    text: 'Hello, we rent summer cottages. In winter nobody rents summer cottages, so we have budget left over. 1200 a race. Ha ha. Please say yes.'
  },
  {
    id: 'radio',
    cat: 'media',
    s: 'KAAMOS',
    logo: 'radio',
    col: [230, 120, 30],
    tc: [20, 20, 30],
    n: 'RADIO KAAMOS 94.2 FM',
    per: 3000,
    win: 6000,
    cls: 2,
    text: 'Gooooood morning, this is Radio Kaamos! Schlager and rally results all day long! Wear our logo: 3000 per race, and when you win we play your favourite song.'
  },
  {
    id: 'poro',
    cat: 'food',
    s: 'PORO',
    logo: 'deer',
    col: [90, 50, 30],
    tc: [240, 220, 180],
    n: 'POROKUNINGAS JERKY',
    per: 5000,
    win: 10000,
    cls: 2,
    text: 'Porokuningas reindeer jerky. Strong taste, strong car. 5000 per race, 10000 per win. The reindeer was not available for comment.'
  },
  {
    id: 'mobile',
    cat: 'phone',
    s: 'MEGA',
    logo: 'phone',
    col: [30, 30, 120],
    tc: [120, 220, 255],
    n: 'MEGA MOBILE 1996',
    per: 8000,
    win: 15000,
    cls: 3,
    text: 'Hello from the future! Mobile phones! Ours fits in a big pocket and the battery lasts almost an hour. 8000 per race, 15000 per win. Call us. From anywhere!'
  },
  {
    id: 'kahvi',
    cat: 'drink',
    s: 'KAHVI',
    logo: 'cup',
    col: [70, 40, 25],
    tc: [240, 220, 180],
    n: 'KAFFE-KALLE COFFEE',
    per: 300,
    win: 900,
    cls: 0,
    text: 'Kalle here, I roast coffee. Rally drivers drink a lot of coffee, I have noticed. 300 a race, 900 a win, and a bag of coffee every week. Coffee is still cheaper than tires these days, but a bag every week adds up.'
  },
  {
    id: 'hauki',
    cat: 'outdoor',
    s: 'HAUKI',
    logo: 'fish',
    col: [40, 90, 120],
    tc: [230, 240, 250],
    n: 'HAUKI-HANNU FISHING',
    per: 280,
    win: 1200,
    cls: 0,
    text: 'Hannu, fishing supplies. In winter we fish through the ice. You drive on the ice. We are basically colleagues. 280 per race, 1200 per win.'
  },
  {
    id: 'raimo',
    cat: 'hardware',
    s: 'RAIMO',
    logo: 'bolt',
    col: [240, 200, 30],
    tc: [20, 20, 20],
    n: 'RAUTA-RAIMO TOOLS',
    per: 1100,
    win: 2200,
    cls: 1,
    text: 'Raimo from Rauta-Raimo. Better tools than Toivola, and cheaper, write that down. 1100 every race. Do not tell Toivola.'
  },
  {
    id: 'kumi',
    cat: 'tires',
    s: 'KUMI',
    logo: 'wheel',
    col: [20, 20, 20],
    tc: [240, 240, 240],
    n: 'KUMI-KUSTI TIRES',
    per: 1400,
    win: 2600,
    cls: 1,
    text: 'Kusti, tire shop. You wear out tires faster than anyone in the county. That makes you my best customer AND my best advert. 1400 per race.'
  },
  {
    id: 'raksa',
    cat: 'build',
    s: 'RAKSA',
    logo: 'star',
    col: [230, 110, 20],
    tc: [255, 255, 255],
    n: 'RALLY-RAKSA BUILDERS',
    per: 1000,
    win: 3000,
    cls: 1,
    text: 'Rally-Raksa, we build garages. Nice garage you have. Shame about the roof. 1000 a race, 3000 a win, and we will look at the roof.'
  },
  {
    id: 'arctic',
    cat: 'oil',
    s: 'ARCTIC',
    logo: 'drop',
    col: [220, 230, 240],
    tc: [30, 60, 140],
    n: 'ARCTIC GOLD OIL',
    per: 3500,
    win: 7000,
    cls: 2,
    text: 'Arctic Gold Oil. The oil that does not freeze at minus forty. Your engine deserves better than the cheap stuff. 3500 per race.'
  },
  {
    id: 'kanava',
    cat: 'media',
    s: 'KANAVA5',
    logo: 'star',
    col: [140, 30, 140],
    tc: [255, 255, 255],
    n: 'KANAVA 5 TELEVISION',
    per: 4000,
    win: 8000,
    cls: 2,
    text: 'Kanava 5 television! We want rally on TV, and rally on TV wants you. 4000 per race. Please crash photogenically.'
  },
  {
    id: 'tunturi',
    cat: 'travel',
    s: 'TUNTURI',
    logo: 'tree',
    col: [255, 255, 255],
    tc: [20, 90, 50],
    n: 'TUNTURI SKI RESORT',
    per: 3000,
    win: 5000,
    cls: 2,
    text: 'Tunturi ski resort. Our slopes are steep, our coffee is hot and our sauna is hotter. Wear our logo: 3000 a race.'
  },
  {
    id: 'tauno',
    cat: 'phone',
    s: 'TAUNO',
    logo: 'phone',
    col: [200, 200, 40],
    tc: [30, 30, 30],
    n: 'TELE-TAUNO PAGERS',
    per: 2500,
    win: 6000,
    cls: 2,
    text: 'Tele-Tauno pagers! Beep beep! Mobile phones are a fad. Pagers are forever. 2500 per race, 6000 per win. Beep.'
  },
  {
    id: 'salami',
    cat: 'food',
    s: 'SALAMI',
    logo: 'sausage',
    col: [160, 20, 40],
    tc: [255, 240, 200],
    n: 'SUOMI-SALAMI',
    per: 7000,
    win: 14000,
    cls: 3,
    text: 'Suomi-Salami, the national sausage of the A class. 7000 a race. You will smell slightly of salami. Everyone does.'
  },
  {
    id: 'pankki',
    cat: 'bank',
    s: 'PANKKI',
    logo: 'crown',
    col: [20, 50, 40],
    tc: [230, 200, 90],
    n: 'PERÄMETSÄ SAVINGS BANK',
    per: 9000,
    win: 16000,
    cls: 3,
    text: 'Good morning, Perämetsä Savings Bank. We do not normally sponsor dangerous things, but our manager saw you drive and fainted with joy. 9000 per race.'
  },
  {
    id: 'salama',
    cat: 'drink',
    s: 'SALAMA',
    logo: 'bolt',
    col: [20, 20, 20],
    tc: [120, 255, 60],
    n: 'SALAMA ENERGY DRINK',
    per: 10000,
    win: 12000,
    cls: 3,
    text: 'SALAMA ENERGY! Taurine! Sugar! More taurine! 10000 per race. Drink one before the start. Maybe half.'
  }
];
const LOGOS = {
  sausage: '0000001111111111111000000',
  hammer: '1111011110001000010000100',
  flame: '0010001100011101111101110',
  icecream: '0111011111111110111000100',
  bun: '0000001110110111111100000',
  drop: '0010001110111111111101110',
  house: '0010001110111111101111011',
  radio: '1000001000111111010111111',
  deer: '1010111111001000111001110',
  phone: '1111010010111101111011110',
  cup: '0101000000111101110111110',
  fish: '0000001101111110110100000',
  bolt: '0011001100111100011001100',
  wheel: '0111010001101011000101110',
  star: '0010011111011100101010001',
  tree: '0010001110001000111011111',
  crown: '1010111111111110000000000'
};
const QUIT_LOSE = [
  '{N} here. We saw the results. Our customers do not buy from people who finish behind other people. The deal is off.',
  '{N} calling. The board had a meeting. The board says: no more money for slow cars. Sorry. Not really sorry.',
  'It is {N}. My wife watched the race. She is very disappointed. Our sponsorship ends today.'
];
/* ---- visitors: people who drop by the garage after a race ---- */
/* t: gift (brings a free part), collect (comes to collect a debt), pay (pays back a debt), sabo (sells sabotage: the rivals' cars smoke or burn in the next race). amt is in class-1 markka, scaled by class.
   tax and bear never come at random: the tax man comes every few races for a share of the real income, the tax bear when he was not paid.
   Saves point into this list by place, so new visitors go to the end. */
const VISITORS = [
  {
    t: 'gift',
    who: 'UNCLE PERTTI',
    look: {
      coat: [96, 70, 50],
      hat: 1,
      hatC: [60, 60, 66],
      beard: 1,
      hair: [200, 200, 200],
      skin: [236, 196, 168],
      h: 1
    },
    text: "Found this in the barn behind the old tractor. It was your grandfather's. He would want it on a rally car, not under a pile of hay."
  },
  {
    t: 'gift',
    who: 'SCRAPYARD SIRKKA',
    look: {
      coat: [60, 90, 140],
      hat: 2,
      hatC: [220, 70, 50],
      hair: [150, 80, 40],
      skin: [240, 204, 176],
      h: 0.95,
      item: 1
    },
    text: 'This came off a wreck that came off a cliff. The part is fine. The driver is also fine. The cliff is not fine. Take it, I have three.'
  },
  {
    t: 'gift',
    who: 'OLD MECHANIC ONNI',
    look: {
      coat: [52, 64, 52],
      hat: 1,
      hatC: [40, 40, 44],
      beard: 2,
      hair: [230, 230, 230],
      skin: [226, 186, 160],
      h: 0.92,
      item: 1
    },
    text: 'I built rally cars in the seventies. My doctor says I must stop lifting heavy things. So here, you lift it. No charge.'
  },
  {
    t: 'gift',
    who: 'THE FAN CLUB KID',
    look: {
      coat: [220, 180, 40],
      hat: 2,
      hatC: [40, 90, 180],
      hair: [120, 80, 40],
      skin: [246, 210, 184],
      h: 0.72,
      item: 1
    },
    text: 'We collected bottles all autumn and bought you this! Well, my dad bought it. But I carried it. It was very heavy. Please win.'
  },
  {
    t: 'gift',
    who: "TOIVOLA'S DELIVERY BOY",
    look: {
      coat: [30, 60, 140],
      hat: 1,
      hatC: [30, 60, 140],
      hair: [230, 200, 120],
      skin: [244, 206, 180],
      h: 0.9,
      item: 1
    },
    text: 'Delivery from the hardware store. The boss says it fell off a shelf and nobody can sell it now. Sign here. Actually do not sign, just take it.'
  },
  {
    t: 'collect',
    who: 'TOW TRUCK TAPIO',
    amt: 900,
    look: {
      coat: [230, 120, 30],
      hat: 3,
      hatC: [90, 70, 50],
      beard: 1,
      hair: [90, 60, 40],
      skin: [220, 170, 140],
      h: 1.08
    },
    text: 'Remember the ditch at Himos? I pulled you out of it. At two in the morning. In a blizzard. That costs money, friend.'
  },
  {
    t: 'tax',
    who: 'THE TAX MAN',
    look: {
      coat: [44, 44, 52],
      hat: 4,
      hatC: [30, 30, 34],
      hair: [60, 50, 40],
      skin: [230, 200, 180],
      h: 1.02,
      item: 2
    },
    text: 'Good morning. Prize money is income. Income is taxed. I have a form. I have a pen. I have all day.'
  },
  {
    t: 'collect',
    who: 'COUSIN REIJO',
    amt: 600,
    look: { coat: [120, 40, 40], hat: 0, hair: [200, 150, 60], beard: 1, skin: [240, 196, 170], h: 0.98 },
    text: 'Hey cousin! Remember the money I lent you for tyres? I need it back. I bought a goat. It is a long story.'
  },
  {
    t: 'collect',
    who: 'PIRKKO FROM THE BAKERY',
    amt: 300,
    look: {
      coat: [200, 120, 140],
      hat: 2,
      hatC: [240, 240, 240],
      hair: [230, 230, 230],
      skin: [240, 206, 184],
      h: 0.86,
      item: 1
    },
    text: 'Forty-one cinnamon buns. On credit. Since October. I am not angry. I am disappointed. And I want my money.'
  },
  {
    t: 'pay',
    who: 'NEIGHBOUR ARVO',
    amt: 500,
    look: {
      coat: [70, 100, 60],
      hat: 3,
      hatC: [60, 50, 40],
      beard: 2,
      hair: [150, 150, 150],
      skin: [226, 180, 150],
      h: 1
    },
    text: 'The cows are calm again, so here. I owe you for the tractor tow in the summer. And that car of yours, what a machine! I heard it from three villages away. Beautiful.'
  },
  {
    t: 'pay',
    who: 'KALLE THE RIVAL',
    amt: 800,
    look: { coat: [20, 20, 24], hat: 0, hair: [30, 30, 30], skin: [236, 200, 176], h: 1.04 },
    text: 'I bet you would never finish a stage. You finished a stage. Here is your money. This changes nothing between us.'
  },
  {
    t: 'pay',
    who: 'THE VILLAGE SHOP',
    amt: 350,
    look: { coat: [240, 240, 236], hat: 1, hatC: [200, 40, 40], hair: [100, 70, 50], skin: [242, 208, 184], h: 0.94 },
    text: 'We charged you twice for the windscreen fluid. My mistake, the till is from 1962. Here is your refund, with an apology biscuit.'
  },
  {
    t: 'pay',
    who: 'LOCAL RADIO REPORTER',
    amt: 700,
    look: {
      coat: [150, 60, 160],
      hat: 2,
      hatC: [30, 30, 30],
      hair: [20, 20, 20],
      skin: [214, 170, 140],
      h: 0.97,
      item: 2
    },
    text: 'Radio Kaamos owes you for using your engine noise in our jingle. Very popular with the listeners. Here is the fee.'
  },
  {
    t: 'bear',
    who: 'THE TAX BEAR',
    look: { bear: 1, coat: [104, 68, 40], skin: [104, 68, 40], hair: [104, 68, 40], h: 1.3 },
    text: 'Grrr. The tax office sent two letters. Then they sent me. I do not write letters. I have a briefcase, and I will take the car keys now.'
  },
  {
    t: 'sabo',
    who: 'A MAN IN A GREY COAT',
    amt: 1500,
    look: {
      coat: [66, 68, 74],
      hat: 4,
      hatC: [34, 34, 38],
      beard: 1,
      hair: [40, 36, 32],
      skin: [214, 186, 166],
      h: 1.02
    },
    text: 'Psst. Nice car. Shame if the others had a little engine trouble next time, no? A loose fuel line here, a rag in the wrong place there. Smoke, maybe fire. Nobody saw me. Nobody ever does.'
  }
];
const TAX = { rate: 0.3, every: 5, late: 1.5 };
/* a dirty car hides the stickers: the sponsor rings twice before leaving */
const DIRT_CALL = [
  '{N} here. Was that our sticker under all that mud? Nobody could read it. We pay less for a dirty car. Wash it before the next start.',
  '{N} again. Still dirty! My mother asked why we sponsor a potato field. This is the last warning: wash the car or we are out.'
];
const QUIT_DIRT =
  '{N}. We called. We called again. The car is still filthy, and nobody has seen our name in weeks. Take the sticker off, if you can find it.';
const QUIT_RIVAL = '{N} here. You put {R} on the car? Our biggest rival? We are done. Peel our sticker off. Today.';
const MISC = [
  {
    who: 'MOM',
    text: 'Are you eating properly? Your father says rally is just driving fast in the woods. Wear a hat. And call your grandmother.'
  },
  {
    who: 'WRONG NUMBER',
    text: 'Pizzeria Napoli? One large kebab pizza, extra pineapple, extra... hello? This is not Napoli? Then why do you sound so Italian?'
  },
  { who: 'NEIGHBOUR ARVO', text: 'Your car woke up my cows again at six. The cows want an apology. In writing.' },
  {
    who: 'PERÄMETSÄN SANOMAT',
    text: 'Local newspaper here! Can we write a story about the rally driver of the village? We pay 300 markka for one photo. Smile!',
    mk: 300
  },
  { who: 'TAX OFFICE', text: 'Routine check of your prize money. Please keep every receipt. Even the sausage ones.' },
  {
    who: 'RADIO QUIZ',
    text: 'You are caller number nine! Question: what colour is snow? ... CORRECT! You win 500 markka and a Radio Kaamos mug!',
    mk: 500
  },
  {
    who: 'COUSIN REIJO',
    text: 'Reijo here, from the next village. Want to buy a slightly used snowmobile? No? A lawnmower? A goat? Think about it.'
  },
  {
    who: 'THE FAN CLUB',
    text: 'The fan club! There are three of us now. We made a banner for the next stage. It is spelled wrong but it is very big.'
  },
  {
    who: 'KALLE THE RIVAL',
    text: 'This is Kalle. Enjoy your little results while they last. Next time you will only see my mud flaps.'
  },
  {
    who: 'THE LIBRARY',
    text: 'Your book RALLY DRIVING FOR BEGINNERS is four months late. The fine is 12 markka. We know where your garage is.',
    mk: -12
  },
  { who: 'THE DENTIST', text: 'Reminder: your check-up is on Tuesday. Please do not arrive sideways this time.' },
  {
    who: 'ICE FISHING CLUB',
    text: 'Somebody drove across our lake at 140 km/h last week. Was it you? It was very impressive. Please never do it again.'
  }
];
