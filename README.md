# Quiet Voices

A web page for a phone that listens through the microphone and plays a sound when voices get too loud, to remind children at home to speak more quietly. [BRIEF.md](BRIEF.md) describes the full plan.

The page is under construction. It listens, turns green or red, and plays a sound when it stays too loud: a built-in chime or a sound file from the phone, which never leaves it. It keeps the screen awake while listening. An experimental Auto switch tries to be more sensitive to voices that sound far away.

The parent can also tap **Put the bear to bed** to start a shared game: a bear sleeps while voices stay under the limit, and wakes up when they get too loud. Every 5 minutes it sleeps fills a honey jar, waking it takes one away, and five jars fill the shelf. **Kids' view** fills the screen with only the pictures and colors; the small icon in the corner goes back.

## Run

There is nothing to install or build. With Python 3:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly as a file doesn't work, because browsers block JavaScript modules there.

## Test

With Node.js:

```sh
node --test
```

## Publish with GitHub Pages

1. Push the project to a GitHub repository.
2. In the repository, open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then the `main` branch and the `/ (root)` folder, and save.
4. After a minute or so, the page is at `https://<user>.github.io/<repository>/`.

Use this HTTPS address on phones. Browsers only allow microphone access over HTTPS (or on `localhost`), so a computer's local network address, such as `http://192.168.1.10:8000`, won't work for listening.
