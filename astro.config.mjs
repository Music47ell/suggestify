// @ts-check
import { defineConfig } from "astro/config";

import react from "@astrojs/react";
import cloudflare from "@astrojs/cloudflare";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
	site: "https://suggestify.ahmetalmaz.com",
	trailingSlash: "never",
	output: "server",
	build: {
		format: "file",
	},
	vite: {
		plugins: [tailwindcss()],
		resolve: {
			alias: import.meta.env.PROD && {
				"react-dom/server": "react-dom/server.edge",
			},
		},
	},
	integrations: [react()],
	adapter: cloudflare({
		imageService: "passthrough",
	}),
});
