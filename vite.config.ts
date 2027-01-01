// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import { loadEnv, type ConfigEnv } from "vite";
import path from "node:path";

// Public (non-secret) values of THIS project's Lovable Cloud backend.
// Used only when the build environment does not inject them.
const PUBLIC_URL =
  process.env["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"] || "https://ynetgjhghfhvyinwvqkl.supabase.co";
const PUBLIC_KEY =
  process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
  process.env["SUPABASE_PUBLISHABLE_KEY"] ||
  "sb_publishable_I37emY5b4Sy5q6LpARRaXA_uSk9l9Md";
const PUBLIC_ID =
  process.env["VITE_SUPABASE_PROJECT_ID"] || process.env["SUPABASE_PROJECT_ID"] || "ynetgjhghfhvyinwvqkl";

export default (env: ConfigEnv) => {
  Object.assign(process.env, loadEnv(env.mode, process.cwd(), ""));
  return defineConfig({
  plugins: [mcpPlugin()],
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    server: { entry: "server" },
  },
  vite: {
    resolve: {
      alias: [
        { find: "entities/lib/decode.js", replacement: path.resolve("node_modules/entities/lib/decode.js") },
        { find: "entities/lib/encode.js", replacement: path.resolve("node_modules/entities/lib/encode.js") },
        { find: /^entities$/, replacement: path.resolve("node_modules/entities") },
      ],
    },
    server: {
      allowedHosts: [
        "joyerialily3d.com",
        "www.joyerialily3d.com",
        "eygvialejewelry.com",
        "www.eygvialejewelry.com",
      ],
    },
    build: {
      // Production bundles must never publish source maps for public viewer code.
      sourcemap: false,
    },
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(PUBLIC_URL),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(PUBLIC_KEY),
      "import.meta.env.VITE_SUPABASE_PROJECT_ID": JSON.stringify(PUBLIC_ID),
    },
  },
  })(env);
};
