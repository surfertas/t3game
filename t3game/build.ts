#!/usr/bin/env node
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";
import { Argument, Command } from "effect/cli";

import { gameBuilder } from "./runtime/builder.ts";

const { build } = gameBuilder({ Effect, Schema });
const command = Command.make(
  "build-game",
  { directory: Argument.String("directory"), output: Argument.String("output") },
  Effect.fn("t3game.export")(function* ({ directory, output }) {
    const fs = yield* FileSystem.FileSystem;
    const result = yield* build(directory);
    yield* fs.writeFileString(output, result.html, { flag: "wx" });
    yield* Console.log(result.playtest, result.sha256, output);
  }),
);

if (import.meta.main) {
  Command.run(command, { version: "0.1.0" }).pipe(
    Effect.provide(NodeServices.layer),
    NodeRuntime.runMain,
  );
}
