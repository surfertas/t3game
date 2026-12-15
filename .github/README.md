# t3game

Turn a game idea into a playable browser game. Give it a premise, then get a local HTML file, the controls and a playtest report.

**Unofficial fork of [T3 Code](https://github.com/pingdotgg/t3code).** Independent of T3 Tools, Inc., which does not maintain, sponsor or endorse this project. The inherited clients are upstream source. This fork has no branded desktop or mobile releases.

## Play the example

Download the **t3game** artifact from a successful [main build](https://github.com/surfertas/t3game/actions/workflows/t3game.yml?query=branch%3Amain). Verify the files with `shasum -a 256 -c SHA256SUMS` and open `bell-grove.html`. Move crystals with the arrow keys and press Space, or tap the controls. Split the supply to brew a tonic. Later, shape lantern fields around ice to keep your dragon warm. Switch between Pip, Fern and Nova with P or **Switch pet**.

Each win heals your companion and adds 2 maximum HP. Three wins unlock Frost Guard, which blocks the first miss on each trip. Six unlock the Sun Orb for stronger healing. After two first-try wins on current challenges, the next rule unlocks. Every fourth trip revisits familiar ground. Two misses reveal more of the quantities and ease the next regular challenge once you succeed.

Each companion loses 1 HP per 8 cumulative hours away, including when the tab is hidden or another pet is active. The game uses the device clock and settles elapsed time on return. At zero, brew a small tonic to wake the dragon with its upgrades intact. Saves live in browser storage. Keep the file at the same path and use one tab in the same browser profile. Storage restrictions or clearing browser data can prevent progress from carrying over.

## Build locally

From a checkout of this fork with [Vite+ installed](../docs/operations/00_development.md), run these commands in the repository root.

```sh
vp i --frozen-lockfile
node t3game/node_modules/playwright-core/cli.js install --only-shell chromium
node t3game/build.ts t3game/examples/bell-grove bell-grove.html
```

On Linux hosts that limit browser namespaces, install system Chrome and set `T3GAME_BROWSER=chrome` for the server and CLI. Both launch modes require browser sandboxing.

The [Effect CLI](../t3game/build.ts) accepts a source folder and a new output filename. It plays the game in two isolated, offline Chromium contexts before writing the file. The export includes Phaser and its MIT license. The player needs only a browser.

## Make a game with agents

The [create-game workflow](../t3game/workflows/phaser.ts) uses your T3 project's provider, permissions and agent threads. Runs use your agent account. Choose a provider that can edit files and independently play a game in a browser.

1. After installing dependencies and Chromium, start the development server as shown below. Enable **Settings → Labs → Workflows** in that profile. Keep the workflow and runtime folders together. The original v1 definition stays available for unfinished runs.
2. Add a dedicated, writable games folder as a project outside this checkout. Use its absolute path on the server.
3. Start **create-game** from Workflows or use the CLI on the host with that server’s profile. Replace the example path. Use a fresh lowercase slug and key for each new game.

```sh
t3 workflow start create-game --input '{
  "project": "/absolute/path/to/games",
  "slug": "bell-grove",
  "idea": "Light a forest of lanterns with a baby dragon. Divide twelve crystals between spark width and volley count. Reveal the resulting rectangle as it lights up. Let the dragon evolve when 35 lanterns glow."
}' --key bell-grove-v1
```

Run `t3 workflow show <run-id>` to see the outcome. A completed run returns the file path, controls and playtest observations. Open `bell-grove/index.html` locally to play. Anyone can play the finished game without an agent account. Nothing is deployed.

## How a game passes

A builder writes [game.js](../t3game/examples/bell-grove/game.js) and [game.json](../t3game/examples/bell-grove/game.json). Define a Phaser 4.3 `GameScene` for a 960 × 540 canvas with embedded assets. Set the registry key `phase` to `ready` at startup and reset, and `won` on success. Describe two independent winning sequences in the manifest using Playwright key names and canvas tap coordinates. Each sequence can use up to 64 discrete actions. Use R and the declared restart tap to reset. The first adapter targets games that do not need precise timing.

The server bundles the scene as text. Chromium runs that bundle with its sandbox enabled, networking disabled and a restrictive content security policy. Playwright checks for visible changes, a win and a restart on each route. Page errors or unexpected requests fail the test. The workflow allows one repair. A separate reviewer must play the game and report a concrete observation. The workflow checks the exported file hash after review. These checks cover the specified paths. Other solutions and the quality of the experience still need human playtesting.

## CI and delivery

The fork's [workflow](workflows/t3game.yml) runs on pushes, pull requests, weekly and on demand. It checks the frozen dependency graph for high and critical advisories, scans commits with Gitleaks, lints the workflow, runs CodeQL, checks types and formatting, looks for unused code, checks translations and exercises the workflow and browser tests. CodeQL reports repository findings and blocks high or critical findings in the game layer. Vendored references under `.repos` are outside the installed dependency graph.

The required checks protect main. Admins have no bypass. A green main push rebuilds and replays Bell Grove, compares the exact SHA-256 digest with the tested output and delivers a 14-day artifact with the game, source snapshot and checksums. This workflow does not deploy to external hosts or app stores.

## Develop the fork

Follow the [upstream setup](../docs/operations/00_development.md) for Vite+ and dependencies. From the repository root on macOS or Linux, run the following to load the workflow from this checkout with a separate development profile.

```sh
T3CODE_WORKFLOWS="$PWD/t3game/workflows" vp run dev --home-dir "$PWD/.t3/game-dev"
```

Open the pairing URL printed by the runner. Enable Workflows for that profile. Use the web interface or set `T3CODE_HOME="$PWD/.t3/game-dev"` for CLI calls to that server.

## Inherit upstream changes

The game workflow and runtime live under `t3game/`. The fork uses the upstream server, clients and provider adapters directly. The project README lives in `.github/` so merges can retain upstream's root documentation.

For a fresh clone, add the upstream remote once with `git remote add upstream https://github.com/pingdotgg/t3code.git`. To review an update from a clean main branch, run the following.

```sh
git fetch upstream main
git switch -c sync/upstream-$(git rev-parse --short upstream/main)
git merge upstream/main
vp i
vp run check:changed origin/main
node t3game/node_modules/playwright-core/cli.js install --only-shell chromium
vp test run evals/workflow-authoring/ apps/server/src/workflows/ t3game/runtime/
```

After reviewing the changes and testing a game, fast-forward main to the sync branch and push it to your fork. Upgrades are deliberate merges. No scheduled process changes main.

[Source license](../LICENSE) · [Upstream branding policy](../TRADEMARK.md)
