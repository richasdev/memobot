import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

declare const process: { env: Record<string, string | undefined> };

const siteUrl = process.env.VITE_SITE_URL?.replace(/\/$/, "");
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const ogImage = siteUrl
  ? `${siteUrl}/og.png`
  : productionHost
    ? `https://${productionHost}/og.png`
    : "https://raw.githubusercontent.com/richasdev/memobot/main/site/public/og.png";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "memobot-social-image-url",
      transformIndexHtml(html) {
        return html.replace(
          'content="https://raw.githubusercontent.com/richasdev/memobot/main/site/public/og.png"',
          `content="${ogImage}"`,
        );
      },
    },
  ],
  // A cena 3D (three.js) fica num chunk próprio, carregado depois do primeiro desenho; ~575 kB sem gzip.
  build: { target: "es2022", chunkSizeWarningLimit: 600 },
});
