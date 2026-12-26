// Bundles AdvantageScope's own windows for the browser. build.mjs copies this
// into the AdvantageScope source and runs it there.
import typescript from "@rollup/plugin-typescript";
import yaml from "@rollup/plugin-yaml";
import fs from "fs";
import { replacePlugin } from "rolldown/plugins";

const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const banner =
  "// Copyright (c) 2021-2026 Littleton Robotics\n// http://github.com/Mechanical-Advantage\n//\n// Use of this source code is governed by a BSD\n// license that can be found in the LICENSE file\n// at the root directory of this application.\n" +
  "try { if (typeof window !== 'undefined' && window.parent !== window && window.parent.__ascopeFrame) window.parent.__ascopeFrame(window); } catch (e) {}";

const bundle = (input) => ({
  input: input.map((f) => "src/" + f),
  output: {
    dir: "practice-bundles/",
    chunkFileNames: "chunk/[name].js",
    format: "es",
    banner,
    comments: false,
    minify: true,
    minifyInternalExports: true
  },
  context: "this",
  checks: { pluginTimings: false },
  plugins: [
    typescript(),
    yaml(),
    replacePlugin(
      {
        __distribution__: "FRC6328",
        __version__: pkg.version,
        __build_date__: process.env.ASCOPE_BUILD_DATE ?? "practice copy",
        __build_type__: "release",
        __commit_hash__: "unknown",
        __copyright__: pkg.build.copyright
      },
      { preventAssignment: true }
    )
  ],
  onwarn(message, warn) {
    if (message.code !== "CIRCULAR_DEPENDENCY") warn(message);
  }
});

export default [
  bundle([
    "practice/lib.ts",
    "hub/hub.ts",
    "satellite.ts",
    "editRange.ts",
    "unitConversion.ts",
    "renameTab.ts",
    "sourceListHelp.ts",
    "betaWelcome.ts",
    "licenses.ts",
    "download.ts",
    "export.ts",
    "xrControls.ts",
    "preferences.ts",
    "editFov.ts",
    "hub/dataSources/wpilog/wpilogWorker.ts",
    "hub/exportWorker.ts",
    "hub/dataSources/csv/csvWorker.ts",
    "hub/dataSources/rlog/rlogWorker.ts",
    "hub/dataSources/roadrunnerlog/roadRunnerWorker.ts",
    "hub/dataSources/dslog/dsLogWorker.ts",
    "shared/renderers/field3d/workers/loadField.ts",
    "shared/renderers/field3d/workers/loadRobot.ts"
  ]),
  bundle(["xrClient/xrClient.ts"])
];
