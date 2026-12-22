import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/worker.js" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "elemixlab",
    entrypoint,
    compatibilityDate: "2026-12-22",
    assets: {
      runWorkerFirst: ["/api/*"],
      notFoundHandling: "single-page-application",
    },
    exports: {
      QuizRoom: exports.durableObject({
        state: "live",
        storage: "sqlite",
      }),
    },
    env: {
      ASSETS: bindings.assets(),
      AI: bindings.ai(),
      QUIZ_ROOM: bindings.durableObject({
        worker: "elemixlab",
        exportName: "QuizRoom",
      }),
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
