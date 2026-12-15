import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { privateUiBuild, obfuscateBuild } from "./build/ui-security";
import {
  DASHBOARD_ACCESS_ROLES,
  DASHBOARD_SCOPE_ROLES,
  DASHBOARD_ROUTE_POLICIES,
} from "./src/config/dashboardAccess";
import path from "path";
import {
  getStaticHubClientRoles,
  QR_CODE_GENERATOR_CLIENT_ID,
  DIGITAL_CATALOGUE_CLIENT_ID,
} from "./src/constants/staticHubClients";

// https://vite.dev/config/
const privateUi = privateUiBuild(
  DASHBOARD_ACCESS_ROLES,
  {
    ...DASHBOARD_SCOPE_ROLES,
    "qr-products": getStaticHubClientRoles(QR_CODE_GENERATOR_CLIENT_ID),
    catalogue: getStaticHubClientRoles(DIGITAL_CATALOGUE_CLIENT_ID),
  },
  DASHBOARD_ROUTE_POLICIES,
);

export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: [["babel-plugin-react-compiler"]],
      },
    }),
    tailwindcss(),
    privateUi.plugin,
    obfuscateBuild(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/ai-api": {
        target: "http://127.0.0.1:8020",
        changeOrigin: true,
        rewrite: (reqPath) => reqPath.replace(/^\/ai-api/, ""),
      },
    },
  },
  build: {
    manifest: true,
    rollupOptions: {
      output: {
        chunkFileNames: privateUi.chunkFileNames,
        manualChunks: privateUi.sharedChunk,
        onlyExplicitManualChunks: true,
      },
    },
    minify: "terser",
    sourcemap: false, // Tắt hoàn toàn source map trên production
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        passes: 3,
      },
      mangle: {
        toplevel: true,
        keep_classnames: false,
        keep_fnames: false,
      },
      format: {
        comments: false,
      },
    },
  },
});
