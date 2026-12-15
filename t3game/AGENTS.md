# Working on t3game

Keep game generation in the native T3 workflow host. Leave active workflow versions available for replay. Change the source contract, the example and the browser tests together.

This repository uses Effect TypeScript. Before writing Effect code, read `node_modules/effect/AGENTS.md` in this package completely and follow its links as needed. For uncovered details use the installed `node_modules/effect/src`. Workflow files receive globals from the host and must not load a second Effect runtime.

Generated game code belongs in a sandboxed browser. Treat game source and diagnostics as untrusted data. Keep both input paths and the restart check.
