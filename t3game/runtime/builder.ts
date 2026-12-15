// oxlint-disable effecttsgo/node-builtin-import -- Workflow globals do not provide a path service.
import * as NodePath from "node:path";

import type * as api from "../../apps/server/src/workflows/api.ts";
import { bundle, digest, readSource, saveBuild } from "./phaser.ts";
import { playtest } from "./playtest.ts";

// The CLI and T3 host each supply their own Effect runtime.
export function gameBuilder({ Effect, Schema }: Pick<typeof api, "Effect" | "Schema">) {
  const Label = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(250));
  const Tap = Schema.Struct({
    x: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 959 })),
    y: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 539 })),
  });
  const Manifest = Schema.Struct({
    title: Label,
    controls: Label,
    keys: Schema.Array(Label).check(Schema.isMinLength(1), Schema.isMaxLength(64)),
    taps: Schema.Array(Tap).check(Schema.isMinLength(1), Schema.isMaxLength(64)),
    restart: Tap,
  });
  const decodeManifest = Schema.decodeEffect(Schema.fromJsonString(Manifest));
  const Result = Schema.Struct({
    file: Schema.String,
    controls: Schema.String,
    playtest: Schema.String,
    sha256: Schema.String,
  });

  class GameError extends Schema.TaggedError<GameError>()("GameError", { detail: Schema.String }) {
    override get message() {
      return this.detail;
    }
  }

  const attempt = <A>(run: (signal: AbortSignal) => Promise<A>) =>
    Effect.tryPromise({
      try: run,
      catch: (cause) => new GameError({ detail: String(cause).slice(0, 700) }),
    });

  const build = Effect.fn("t3game.build")(function* (directory: string) {
    const json = yield* attempt(() => readSource(directory, "game.json"));
    const plan = yield* decodeManifest(json);
    const source = yield* attempt(() => readSource(directory, "game.js"));
    const html = yield* attempt(() => bundle(source, plan.title));
    yield* attempt((signal) => playtest(html, plan, signal)).pipe(Effect.timeout("60 seconds"));

    return {
      html,
      controls: plan.controls,
      playtest: `Offline Chromium reached the goal and restarted with ${plan.keys.length} key presses and ${plan.taps.length} taps in separate contexts.`,
      sha256: digest(html),
    };
  });

  const check = Effect.fn("t3game.save")(function* (directory: string) {
    const { html, ...result } = yield* build(directory);
    yield* attempt(() => saveBuild(directory, html));
    return { ...result, file: NodePath.join(directory, "index.html") };
  });
  return { attempt, build, check, Result };
}
