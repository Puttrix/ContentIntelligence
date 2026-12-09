import { defineConfig } from "vite";
import { resolve } from "path";

// Two bundles from one CMS-neutral dashboard element (US-1104):
//
//   --mode umbraco     -> Cms.Umbraco/wwwroot/App_Plugins/ContentIntelligence/dashboard.js
//     The Umbraco backoffice host page's import map only knows its own
//     namespaced specifiers (e.g. @umbraco-cms/backoffice/external/lit), not
//     bare "lit" - so "lit" is aliased to Umbraco's copy and everything from
//     @umbraco-cms/backoffice/* stays an external bare import, never bundled.
//
//   --mode standalone  -> Cms.Optimizely/wwwroot/content-intelligence/dashboard.js
//     For hosts with no import map (Optimizely CMS shell): Lit is bundled in.
export default defineConfig(({ mode }) => {
  const umbraco = mode === "umbraco";
  if (!umbraco && mode !== "standalone") {
    throw new Error(`Unknown build mode "${mode}" - use --mode umbraco or --mode standalone`);
  }

  return {
    resolve: umbraco
      ? { alias: [{ find: /^lit$/, replacement: "@umbraco-cms/backoffice/external/lit" }] }
      : {},
    build: {
      outDir: umbraco
        ? resolve(__dirname, "../ContentIntelligence.Cms.Umbraco/wwwroot/App_Plugins/ContentIntelligence")
        : resolve(__dirname, "../ContentIntelligence.Cms.Optimizely/wwwroot/content-intelligence"),
      emptyOutDir: false,
      lib: {
        entry: resolve(__dirname, umbraco ? "src/umbraco.ts" : "src/standalone.ts"),
        formats: ["es"],
        fileName: () => "dashboard.js",
      },
      rollupOptions: {
        external: umbraco ? (id: string) => id.startsWith("@umbraco-cms/backoffice") : [],
      },
    },
  };
});
