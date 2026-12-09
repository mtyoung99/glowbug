# Glowbug

A maze chase for the phone. You are Glowbug, a firefly eating glowing sparks in night-garden hedge mazes. Four critters hunt you, each in its own way:

- **Spider** follows you by the shortest way and spins sticky webs that slow you down.
- **Bat** flies to where you are heading and cuts you off.
- **Frog** hops about until it spots you down a straight path, then crouches and leaps.
- **Owl** guards its corner and swoops after you when you come close.

Eat a **moon drop** and Glowbug glows: the critters turn pale and run, and you can catch them for 200, 400, 800 and 1,600 points (all four on one moon drop: +2,000). Treats appear twice a level.

## Modes
- **Classic**: six garden mazes (Moon Garden, Lily Pond, Whisper Woods, Old Orchard, Glow Cavern, Starry Meadow), level after level, getting faster.
- **Wild Mazes**: a brand-new maze every level.
- **Daily Maze**: one maze a day, the same for everyone, always on Normal, with a day streak.
- **Blitz**: two minutes, as many points as you can. Getting caught costs 10 seconds; clearing a maze adds 15.
- **Lights Out**: you only see what Glowbug's light reaches.

Easy, Normal and Hard. Swipe anywhere to steer (or turn on an arrow pad). Learn-to-play lessons, a critter guide, high scores, trophies, results with Copy CSV and Import, four looks (Night garden, Neon, Daybreak, High contrast), four colours of light, sound effects and music, works offline.

Play: https://mtyoung99.github.io/glowbug/ (use "Add to Home Screen" or Samsung Internet's "Add page to > Apps screen" to install)

Android app: https://github.com/mtyoung99/glowbug/releases/latest (download Glowbug.apk on the phone and open it).

Everything here (name, characters, mazes, art, sounds and music) is original to this game.

## How it's organised
```
index.html          page and styles
js/maze.js          seeded maze generator, the six frozen Classic mazes, lesson mazes, checks
js/engine.js        the game: movement, the four critters' behaviours, scoring, levels (no DOM)
js/draw.js          canvas drawing: hedges (painted once per maze), sparks, Glowbug, critters, treats, effects
js/app.js           screens: home, setup, game loop and swipe controls, pause, end, lessons, results, style
js/coach.js         rules text, critter guide, lessons
js/settings.js      saved settings and small helpers
js/sound.js         sound effects and music (generated, no audio files)
sw.js               offline support (bump CACHE with every update)
android/            the Android app: shows the web app from inside the APK
test/               node test/engine.test.js (mazes + robot plays every mode); ui.js plays the app in a headless phone (needs Playwright, serve on :8780)
tools/icons.js      draws the icons; tools/freeze.js re-freezes the Classic mazes (changes them!)
```
