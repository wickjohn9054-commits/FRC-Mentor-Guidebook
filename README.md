# Zero to Mentor: FRC mentor training guidebook

A Docusaurus site for training FRC electronics and programming mentors: how to teach, how to mentor, the ten-block technical training path (updated for SystemCore 2027), and every resource from the team's resource sheet with videos that play on the page.

## Run it locally

```bash
npm install
npm start          # live-reloading dev server at http://localhost:3000/frc-mentor-guidebook/
npm run build      # production build into build/ (fails on any broken internal link)
```

Node 20 or newer.

## Publish on GitHub Pages

1. Push to `main` of a GitHub repository.
2. In the repository, open **Settings → Pages** and set **Source: GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` builds and deploys on every push to `main`. Pull requests get a build check only.

The site URL is `https://<owner>.github.io/<repo>/`. The workflow passes the owner and repo name in automatically. To build for a different place by hand, set `GH_ORG`, `GH_REPO` or `BASE_URL`.

GitHub Pages on a **private** repository needs a paid GitHub plan. On a free account, make the repository public first.

## Where things live

| What | Where |
|---|---|
| Pages | `docs/` (`.mdx`). The sidebars are in `sidebars.js` |
| Every resource link | `src/data/resources.js`: one line per resource, tagged with topics and training blocks. Add a line and it appears in the library and on every block page it's tagged for |
| LearnFRC video list | `LEARNFRC` in `src/data/resources.js` |
| Components | `src/components/`: `Video` (click-to-play YouTube, playlist or Vimeo), `Embed` (Drive, Slides, Docs), `Resources` and `ResourceLibrary`, `VideoLibrary`, `Gate` (checklist saved per browser), `Quiz`, `Ask` / `Analogy` / `TeachBack` boxes, `PidLab` (interactive flywheel tuner) |
| Wiring simulator | `src/pages/wiring-sim.js` and `src/sim/`: `parts.js` (parts and ports), `scenes.js` (lessons, burn labs, faults), `engine.js` (electrical model), `view.js` (3D scene and wires), `kit.js` (materials and modelling helpers), `real.js` / `ctre.js` / `vision.js` / `swerve.js` / `models.js` (parts, in inches), `plugs.js` (wire ends and plugs), `cables.js` / `samples.js` (the sample cables: text and 3D), `mechs.js` (mechanisms), `inspect.js` (close-up view), `links.js` (each part’s real product page, manual, CAD and video, and what its shape was matched to), `env.js` / `fx.js` (lighting and shading), `pad.js` (gamepad), `app.js` (controls). Run `npm run check:sim` after changing any of them |
| Elastic walkthrough | `src/pages/elastic-sim.js` and `src/elastic/`: `lessons.js` (chapters and steps: text, clicks, and how each is judged), `robot.js` (the practice robot and everything it publishes), `nt.js` (a NetworkTables 4 server in the page), `host.js` (network, cameras, files and window as Elastic sees them), `drive.js` (finds and clicks things in Elastic), `app.js` / `style.js` / `dom.js` (guide, moving cursor, Driver Station), `stage.js` and `scene/` (3D robot and field), `arena.js` (field sizes). The Elastic window is the real app (MIT licence, by Gold87 and contributors), built for the web with small changes. `tools/elastic/build.sh` rebuilds `static/elastic/`, and `tools/elastic/practice-copy.patch` lists every change. Run `npm run check:elastic` after changes |
| Styles | `src/css/custom.css` (TIS navy, cyan and yellow) |
| Home page | `src/pages/index.js` |

All components are available in every `.mdx` file without importing them:

```mdx
<Video yt="gr-3pSQuwyA" title="PID Feedback Control" by="LearnFRC" />
<Video pl="PL6fCSvDccI_44BS1LUrCOP-ABfNwMaei3" title="Swerve playlist" />
<Resources block="F" />
<Gate id="my-gate" items={['I can …', 'I can …']} />
<Quiz questions={[{q: '…', options: ['a', 'b'], answer: 1, why: '…'}]} />
```

## Keeping it current

- External links aren't checked by the build. Sweep the resource library each pre-season.
- SystemCore and WPILib 2027 were changing through 2026. Re-check the SystemCore pages against the official docs before each build season.
- Videos were verified on 10 December 2026.
