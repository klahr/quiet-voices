# Quiet Voices: rules for Claude

[BRIEF.md](BRIEF.md) describes what this project is, for whom, and what is in and out of scope. Read it before you plan a change, and update it in the same change when a decision in it changes.

## Stack

- Plain HTML, CSS and JavaScript with no build step.
- Must work in iPhone Safari and Android Chrome.
- The page needs to stay open with the screen on while listening.
- Where the browser allows it, turn off automatic gain control and noise suppression on the microphone, so they don't distort the level.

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

## Conventions

- Keep each change small and focused, and leave the project working after it.
- Match the style of the code around you; prefer the simplest code that works.
- Add or update tests with the code they test.
- Don't build what BRIEF.md puts out of scope, and don't settle its open questions on your own: ask.
- Keep the README's setup steps true when you change how to run the project.

## Before you finish

Run the checks under "How to run and check" and fix what they report. Say in your summary which ones you ran.
