import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const certificate = new URL("../../.certs/localhost.pem", import.meta.url);
const privateKey = new URL("../../.certs/localhost-key.pem", import.meta.url);

export default defineConfig(() => {
  const hasCertificates = existsSync(certificate) && existsSync(privateKey);

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      ...(hasCertificates
        ? {
            https: {
              cert: readFileSync(certificate),
              key: readFileSync(privateKey),
            },
          }
        : {}),
      proxy: {
        "/api": "http://127.0.0.1:3001",
        "/auth": "http://127.0.0.1:3001",
      },
    },
  };
});
