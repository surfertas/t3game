// oxlint-disable effecttsgo/node-builtin-import -- the workflow grader's agent callback is synchronous and writes real files in a disposable project.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { expect, it } from "vite-plus/test";

import { grade } from "./grade.ts";

const workflow = NodePath.resolve(import.meta.dirname, "../../t3game/workflows/create-game.ts");

it("never hands an existing game to the builder or returns a build changed during review", async () => {
  using root = NodeFS.mkdtempDisposableSync(NodePath.join(NodeOS.tmpdir(), "t3game-"));
  const project = root.path;
  NodeFS.mkdirSync(NodePath.join(project, "existing"));

  const problems = await grade(workflow, {
    id: "t3game",
    source: "Protect existing games and keep playtest results tied to the reviewed file.",
    task: "Create a game and playtest it.",
    scenarios: ["existing", "changed", "new"].map((slug) => ({
      name: slug,
      agent(turn) {
        const directory = NodePath.join(project, slug);
        const file = NodePath.join(directory, "index.html");
        if (turn.origin.step === "build") {
          NodeFS.mkdirSync(directory);
          NodeFS.writeFileSync(file, "<button>Jump</button>");
          return { reply: "Built" };
        }
        if (slug === "changed") NodeFS.writeFileSync(file, "<button>Swim</button>");
        return { output: { verdict: "pass", observation: "Jumped a gap", controls: "Space" } };
      },
      check: (world) =>
        world.server(
          Effect.fn(function* (workflows) {
            const { runId } = yield* workflows.start(
              "create-game",
              { project, slug, idea: "Jump a gap" },
              { idempotencyKey: slug },
            );
            const run = yield* world.reaches(workflows, runId, "completed", "stopped", "paused");
            if (Option.isNone(run)) return ["No outcome"];
            if (slug === "existing" && world.turns.length)
              return ["Existing game exposed to edits"];
            const expected = slug === "new" ? "completed" : "stopped";
            return run.value.status === expected ? [] : [`Unexpected outcome: ${run.value.status}`];
          }),
        ),
    })),
  });
  expect(problems).toEqual([]);
});
