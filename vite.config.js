import { readdirSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Los recursos públicos no se importan en el bundle. Conocer los dorsales
  // disponibles evita peticiones 404 para pilotos generados o sin diseño propio.
  define: {
    __TEAM_LOGO_FILES__: JSON.stringify(
      readdirSync(new URL("./public/assets/teams/", import.meta.url)).filter(name => /\.(webp|png)$/i.test(name)),
    ),
    __SPONSOR_FILES__: JSON.stringify(
      readdirSync(new URL("./public/assets/sponsors/", import.meta.url)).filter(name => /\.(webp|png)$/i.test(name)),
    ),
    __RIDER_NUMBER_FILES__: JSON.stringify(
      readdirSync(new URL("./public/assets/numbers/", import.meta.url)).filter(name => name.endsWith(".webp")),
    ),
  },
});
