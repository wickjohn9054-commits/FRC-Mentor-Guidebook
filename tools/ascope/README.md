# AdvantageScope walkthrough: how to rebuild it

`static/ascope/app/` holds AdvantageScope's own windows, manual and field models. They are built from its published source, so nothing there is edited by hand. `static/ascope/js/` holds our part: the lessons, the practice computer and the simulated robot. It needs no build step.

## Change a lesson

Edit the files in `static/ascope/js/lessons/`. Serve `static/` with any web server and open `/ascope/#swerve/2` to go to step 2 of the chapter `swerve`. A step looks like this:

| Key | Meaning |
|---|---|
| `title`, `say` | Heading and text (HTML) |
| `do` | What "Show me" does: a list of `click`, `drag`, `type`, `menu`, `keys` and so on from `driver.js` |
| `done` | True when the student has done it, however they did it |
| `after`, `why`, `code`, `quiz`, `controls` | Shown after, reason, robot code, question, extra buttons |

Then run `npm run check:ascope -- swerve`. It needs [Playwright](https://playwright.dev). Without chapter names it tests all of them, which takes some minutes. Before a merge, also run it with `--slow` (the speed a student sees) and with `--through` (one chapter after another in the same page): each finds faults that the others miss.

## Take a newer AdvantageScope

1. Change `VERSION` and `COMMIT` at the top of `build.mjs`, and the version in the credit line in `static/ascope/js/guide.js`.
2. Run `node tools/ascope/build.mjs /tmp/ascope`. It downloads the source and the release, applies the few edits listed in `PATCHES`, and fails if one of them no longer fits.
3. Run `npm run check:ascope`. Chapters whose buttons or menus changed will fail. Correct their text and clicks.
4. Compare `static/ascope/js/main.js` with AdvantageScope's `src/main/electron/main.ts`. That file does the menus and file windows in the real program, and `main.js` replaces it.

For a new season's field, also change the names in `ASSETS` in `build.mjs`.

## The team robot and the match video

- `robot.mjs` makes `Robot_9609` from the CAD models of the vision walkthrough.
- `video.mjs` films `static/ascope/media/match.mp4` from the walkthrough's own 3D view. Film it again after you change the robot's drive plan in `robot.js`.

## Licence

AdvantageScope is © 2021-2026 Littleton Robotics, BSD-3-Clause. Keep `static/ascope/app/LICENSE` and `ThirdPartyLicenses.txt`. Do not write that its authors approve of this walkthrough.

## A private copy

`node tools/ascope/preview.mjs <empty folder>` makes a copy that claude.ai can show as an artifact. It turns the 3D models into `.json`, because `.bin` files are not served there.
