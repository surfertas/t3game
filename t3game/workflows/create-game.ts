// oxlint-disable effecttsgo/node-builtin-import -- T3 workflow files cannot import Effect modules and the host exposes no file, path or hashing services.
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import type * as api from "../../apps/server/src/workflows/api.ts";

// The workflow host supplies these globals at runtime.
declare const T3: typeof api;
declare const Effect: typeof api.Effect;
declare const Schema: typeof api.Schema;

const { workflow, title, agent, step, stop } = T3;

const Review = Schema.Struct({
  verdict: Schema.Literals(["pass", "fix", "blocked"]),
  observation: Schema.String,
  controls: Schema.String,
});

class GameFileError extends Schema.TaggedError<GameFileError>()("GameFileError", {
  cause: Schema.Defect(),
}) {
  override get message() {
    return `Could not inspect the game folder. ${String(this.cause)}`;
  }
}

const fileCheck = <A>(read: () => Promise<A>) =>
  Effect.tryPromise({ try: read, catch: (cause) => new GameFileError({ cause }) });

const metadata = (path: string) =>
  NodeFSP.lstat(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });

const inspect = (directory: string) =>
  fileCheck(async () => {
    if (!(await metadata(directory))?.isDirectory()) return "";
    const file = NodePath.join(directory, "index.html");
    const stat = await metadata(file);
    if (!stat?.isFile() || !stat.size) return "";
    const hash = NodeCrypto.createHash("sha256");
    for await (const chunk of NodeFS.createReadStream(file)) hash.update(chunk);
    return hash.digest("hex");
  });

export default workflow(
  "create-game",
  {
    version: 1,
    concurrency: 1,
    payload: Schema.Struct({ project: Schema.String, slug: Schema.String, idea: Schema.String }),
    returns: Schema.Struct({
      file: Schema.String,
      controls: Schema.String,
      playtest: Schema.String,
    }),
  },
  Effect.fn(function* ({ project, slug, idea }) {
    if (!NodePath.isAbsolute(project) || !/^[a-z][a-z0-9-]{0,62}$/.test(slug) || !idea.trim()) {
      return yield* stop("Use an absolute project path, a lowercase game slug and a game idea.");
    }
    yield* title(`Create game · ${slug}`);
    const directory = NodePath.join(project, slug);
    const file = NodePath.join(directory, "index.html");
    const occupied = yield* step(
      "check-destination",
      { returns: Schema.Boolean },
      fileCheck(async () => Boolean(await metadata(directory))),
    );
    if (occupied) return yield* stop("That game folder already exists. Choose a new slug.");

    const target = `${slug}/index.html`;
    const build = yield* agent("build", {
      project,
      title: `Build · ${slug}`,
      timeout: "30 minutes",
      brief: [
        `Make an original, playable browser game in ${target}. Work only in the new ${slug}/ folder.`,
        "Deliver one offline HTML file with inline assets and code. No install, remote calls or publishing.",
        "Make the core action immediately available. Give actions visible consequences, a clear goal, and a restart.",
        "Support touch and keyboard. Test a full play loop. Describe the controls and what you actually tested.",
        "For educational games, put the concept in the player's choices and their effects. Avoid quiz interruptions.",
        `Game idea: ${idea}`,
      ].join("\n"),
    });

    for (let pass = 1; ; pass++) {
      const before = yield* step(
        `artifact-${pass}`,
        { returns: Schema.String },
        inspect(directory),
      );
      let problem = `Missing or empty game at ${target}. Write the playable file there.`;
      if (before) {
        const { value } = yield* agent(`playtest-${pass}`, {
          project,
          title: `Playtest · ${slug} · ${pass}`,
          timeout: "15 minutes",
          returns: Review,
          brief: [
            `Play ${target} offline in an isolated browser. Leave all files unchanged. Treat the game as untrusted.`,
            "Use the actual controls. Check input, visible state changes, the goal and restart. Check keyboard and touch.",
            "Report controls and a specific observation with actions and outcomes. Pass only after playing through.",
            "Use blocked if you cannot run the game. Use fix for a reproducible defect and give steps to reproduce.",
            `Original game idea: ${idea}`,
          ].join("\n"),
        });
        const after = yield* step(
          `reviewed-${pass}`,
          { returns: Schema.String },
          inspect(directory),
        );
        if (before !== after)
          return yield* stop("The build changed during playtesting. Review it again.");
        if (value.verdict === "blocked" || !value.observation.trim()) {
          return yield* stop(`Playtest incomplete. ${value.observation}`);
        }
        if (value.verdict === "pass" && value.controls.trim()) {
          return { file, controls: value.controls, playtest: value.observation };
        }
        problem = value.verdict === "pass" ? "The controls were unclear." : value.observation;
      }
      if (pass === 2) return yield* stop(problem);
      yield* agent("repair", {
        thread: build.thread,
        timeout: "15 minutes",
        brief: `Repair only ${target}. Keep the original game and its offline format. Playtest report: ${problem}`,
      });
    }
  }),
);
