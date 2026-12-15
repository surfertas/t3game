# t3game

Turn a game idea into a playable browser game. Give it a premise, then get a local HTML file, the controls and a playtest report.

**Unofficial fork of [T3 Code](https://github.com/pingdotgg/t3code).** Independent of T3 Tools, Inc., which does not maintain, sponsor or endorse this project. The inherited clients are upstream source. This fork has no branded desktop or mobile releases.

## Make a game

Start with the [native workflow](../t3game/workflows/create-game.ts) for the T3 server. It uses your project's configured provider, permissions, threads and workflow history. Runs use your agent account. Choose a provider that can create files and test browser input.

1. Start a server with **Settings → Labs → Workflows** enabled. In Workflows → Definitions, add the contents of [create-game.ts](../t3game/workflows/create-game.ts). For a checkout running from source, use the development command below instead.
2. Add a dedicated, writable folder as a project for games. Use its absolute path on the server. Keep your games outside this checkout.
3. Start **create-game** from Workflows or use the CLI on the host. Replace the example path. Use a fresh lowercase slug for each game.

```sh
t3 workflow start create-game --input '{
  "project": "/absolute/path/to/games",
  "slug": "bell-grove",
  "idea": "Light a forest of lanterns with a baby dragon. Divide twelve crystals between spark width and volley count. Reveal the resulting rectangle as it lights up. Let the dragon evolve when 35 lanterns glow."
}' --key bell-grove-v1
```

Run `t3 workflow show <run-id>` to see the outcome. A completed run returns the file path, controls and playtest observations. Open `bell-grove/index.html` locally to play. Anyone can play the finished game without an agent account. Nothing is deployed.

## What counts as done

A builder creates one offline game in a new folder. A separate thread tries the controls, goal and restart in a browser. The workflow checks for a nonempty regular file and compares its SHA-256 digest before and after review. The browser observations come from the reviewer. The digest only establishes that the file stayed the same between checks.

A missing game or a reported defect goes back to the original builder for one repair. A fresh review follows a successful repair. A blocked playtest, a changed build or an unresolved defect stops the run. Reusing the same key retrieves the same run. To iterate on an existing game, continue its builder thread.

## Develop the fork

Follow the [upstream setup](../docs/operations/00_development.md) for Vite+ and dependencies. From the repository root on macOS or Linux, run the following to load the workflow from this checkout with a separate development profile.

```sh
T3CODE_WORKFLOWS="$PWD/t3game/workflows" vp run dev --home-dir "$PWD/.t3/game-dev"
```

Open the pairing URL printed by the runner. Enable Workflows for that profile. Use the web interface or set `T3CODE_HOME="$PWD/.t3/game-dev"` for CLI calls to that server.

## Inherit upstream changes

The game workflow lives under `t3game/`. The fork uses the upstream server, clients and provider adapters directly. The project README lives in `.github/` so merges can retain upstream's root documentation.

For a fresh clone, add the upstream remote once with `git remote add upstream https://github.com/pingdotgg/t3code.git`. To review an update from a clean main branch, run the following.

```sh
git fetch upstream main
git switch -c sync/upstream-$(git rev-parse --short upstream/main)
git merge upstream/main
vp i
vp run check:changed origin/main
vp test run evals/workflow-authoring/t3game.test.ts
```

After reviewing the changes and testing a game, fast-forward main to the sync branch and push it to your fork. Upgrades are deliberate merges. No scheduled process changes main.

[Source license](../LICENSE) · [Upstream branding policy](../TRADEMARK.md)
