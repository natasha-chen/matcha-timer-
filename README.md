# Matcha Timer 🍵

A tiny, cute study timer that floats on top of your other windows, about the size of an app icon.

One session is one hour, split into four 15-minute steps of making an iced matcha latte:

1. **Whisk** the matcha (the froth grows as you go)
2. **Pour milk** into the glass (it fills up)
3. **Pour matcha** over the milk (the green layer grows)
4. **Stir** (the layers blend into a latte)

When the hour is done you get a finished latte with a straw and a soft chime.
The green ring around the edge shows progress through the whole hour, and the four dots at the top show which step you're on.

## Using it

| Do this | To |
| --- | --- |
| Click | Start / pause |
| Drag | Move it anywhere on screen |
| Hover | See time left in the current step |
| Right-click | Skip step, reset, chime on/off, keep on top, size (Small / Medium / Large), quit |
| Space, R, N | Start/pause, reset, next step (when the timer is focused) |

Your progress is saved, so closing and reopening carries on where you left off.

## Installing

Download the file for your computer from the [Releases](../../releases) page:

- **Mac:** `Matcha.Timer_x.y.z_universal.dmg`. Open it and drag Matcha Timer into Applications.
  Because the app isn't signed with a paid Apple developer certificate, the first time you open it macOS will say it can't verify the developer. Right-click the app, choose **Open**, then **Open** again. (On newer macOS: System Settings → Privacy & Security → **Open Anyway**.)
- **Windows:** the `.msi` or `-setup.exe`. If SmartScreen warns you, click **More info → Run anyway**.
- **Linux:** the `.AppImage` (make it executable and run it) or the `.deb`.

## Building it yourself

You need [Node.js](https://nodejs.org) and [Rust](https://rustup.rs), plus the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

```sh
npm install
npm run dev      # run it with live reload
npm run build    # make an installer in src-tauri/target/release/bundle
```

To make installers for all three platforms at once, push this folder to GitHub and push a tag:

```sh
git tag v1.0.0 && git push --tags
```

The workflow in `.github/workflows/release.yml` builds Mac, Windows and Linux versions and attaches them to a draft release you can publish.

### Testing tip

Open `src/index.html` in a browser with `?speed=60` to make the hour last one minute, or `?demo=2.5` to jump halfway through step 3.

## How it's made

- [Tauri 2](https://v2.tauri.app) for a small native app (a few MB) on Mac, Windows and Linux.
- Plain HTML, CSS and JavaScript in `src/`. All the art is hand-drawn SVG in `index.html`, animated with CSS, and the chime is synthesised with Web Audio, so there are no image or sound files.
