import { build } from "vite";

await build({
  configFile: false,
  publicDir: false,
  build: {
    target: "es2022",
    minify: false,
    lib: { entry: "core.ts", formats: ["es"], fileName: () => "core.js" },
    rollupOptions: { external: ["zod"] },
  },
});
