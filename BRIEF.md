# Quiet Voices
A simple web page for a phone that listens through the microphone and plays a sound when the volume goes above a set limit, to remind children at home to lower their voices.

## Users & purpose
- A parent sets it up at home and leaves it running.
- The goal is to remind children to speak more quietly.
- The children are 5 to 7 years old. Many can't read yet, so what is meant for them must be understandable from pictures and colors alone, from across a room.
- It runs mainly on a phone.
- The children may move around the room while it listens.

## Core features
- A Start button that asks for microphone permission, begins listening and enables sound playback.
- Show a live volume meter with a slider next to it to set the limit. The level is relative, not calibrated dB, because browsers can't measure true sound pressure.
- Manual mode is the default and must work well.
- An Auto switch, off at first and marked "experimental". When on, it tries to be more sensitive to voices that sound far away, so that children farther from the phone don't get away with being loud.
  - This is a best-effort guess: a single microphone can't measure distance reliably.
  - The slider still adjusts sensitivity in Auto.
  - Cap the extra sensitivity, to limit false alerts from quiet voices nearby.
  - The first version ships even if Auto works poorly, as long as manual mode works well.
- Play a sound when the volume stays above the limit for about 1 second, so a single bang or cough is ignored.
- After an alert, wait 10 seconds before it can alert again, even if the noise continues.
- The alert sound itself must not trigger another alert.
- A built-in default sound, which can be replaced with a sound file from the phone (at most 10 MB, so that the phone doesn't run out of memory).
- A big color change the children can see: green when quiet, red when too loud.
- Keep the screen awake while listening, where the browser supports it.
- Show a clear message if the microphone is blocked or listening stops.
- A sleeping bear that must not be woken, as a game the children share:
  - The parent taps "Put the bear to bed" to begin a game, which goes on until the shelf is full. This also starts listening if needed. Alerts work without a game too.
  - Every 5 minutes of accumulated quiet time without waking the bear fills one honey jar. The happy bear shows its honey for a moment, and the next night begins by itself. Normal talking under the limit counts fully; silence is never worth more.
  - Progress is only shown in pictures: the night outside the den slowly turns into morning.
  - While it is too loud, the bear stirs. This costs nothing. Time pauses while it is too loud, while a sound plays and while the page isn't listening.
  - An alert wakes the bear, sleepy and grumpy, until it is quiet again. This takes one jar, never below zero, and the 5 minutes start over. One waking costs one jar, however long the noise goes on: only waking a sleeping bear costs another. Alerts without a game cost nothing.
  - The loud response stays dull and the quiet one delightful, so that children don't shout to trigger it. The bear is never scary, and waking it is never funny.
  - A lost jar fades calmly to its empty outline, without any other effect.
  - The fifth jar fills the shelf and ends the game. The page then shows a calm celebration, and later alerts take nothing. The parent can start over after confirming.
  - No scores per child, countdowns or streaks: one microphone can't tell who was loud.
- A kids' view, opened with a button on the normal page, that shows only pictures and colors:
  - The scene fills the screen, with the bear large in the middle and the shelf below it, or the celebration when the shelf is full. No text, meter, settings or Start/Stop.
  - When no game is running, a large yawning bear to tap does the same as "Put the bear to bed". One tap is enough for the whole shelf. Starting over is only possible on the normal page.
  - Opening it starts listening if needed, but not a game. Opening and closing it never interrupts listening or a game.
  - It uses the browser's fullscreen where that is allowed, and otherwise fills the page. Leaving fullscreen, Esc or a small icon in the corner closes it.
  - If listening can't start or stops, the normal page comes back with the message.
  - It isn't saved: a reload opens the normal page.

## Visual direction
- A calm storybook landscape with a polished control panel. The status and the bear are the heroes; Start/Stop is the only strong button, and Auto and the alert sound are in Settings below.
- The state colors the whole landscape: neutral dawn when idle, light green when quiet, dark red when loud. Quiet and loud also differ clearly in brightness, for color-blind people.
- Only the quiet scene has clouds, sun and gentle motion. The loud one is plain.
- The bear's poses differ in shape and face, not only in color: asleep under its blanket, stirring with its head up and a frown, sitting awake with heavy eyelids, and sitting happily with its honey.
- The charm is in the sleeping bear: slow breathing, gentle Zs and a night sky. The other poses don't move.
- Only the picture of the den goes from night to morning. It turns dull dark red when it is too loud, so that the state is equally clear at any time of the night.
- On a small phone, the status, meter, slider and Start/Stop fit without scrolling. During a game the shelf does too, so that the children see a jar come or go.
- Colors, spacing, corners, shadows and type sizes are CSS custom properties at the top of `style.css` and `bear.css`. No external fonts, images or libraries.

## Data & storage
- The limit and the custom sound are saved for next time, only on the phone.
- The custom sound is never uploaded.
- The number of honey jars is saved, only on the phone, each time one is earned or lost. The current night is lost when the page is reloaded, and the game needs a new tap.

## Platform & stack
- Plain HTML, CSS and JavaScript with no build step.
- Must work in iPhone Safari and Android Chrome.
- The page needs to stay open with the screen on while listening.
- Where the browser allows it, turn off automatic gain control and noise suppression on the microphone, so they don't distort the level.

## Auth & accounts
No accounts or login. Anyone who opens the page can use it.

## Deployment & hosting
GitHub Pages, which provides the HTTPS needed for microphone access. Use relative paths so the page works under a repository subpath.

## Out of scope
- Accounts and a backend server.
- Calibrated dB measurement.
- Measuring the actual distance to a speaker.
- Listening with the screen locked or the page in the background.
- Recording, storing or sending microphone audio.
- Native iPhone or Android apps.

## How to run and check
- Install: nothing to install for the page. Python 3 is used for the local server and Node.js for tests.
- Run: `python3 -m http.server 8000`, then open `http://localhost:8000`.
- Build: none.
- Test: `node --test`. Keep the alert timing logic (1-second trigger, 10-second wait) and the Auto level adjustment separate from the browser code so they can be tested.
- Before finishing a change:
  - Run the tests.
  - Open the page locally and check for console errors.
  - Check that the meter, slider, Auto switch, alert, colors and saved settings work.
- On real phones (using the GitHub Pages address): check iPhone Safari and Android Chrome, including microphone permission, sound playback (also with the iPhone's silent switch on), a custom sound file and the screen staying awake. Check manual and Auto mode with voices at different distances from the phone.

## Open questions
None blocking. How well Auto works needs to be judged by trying it at home.
