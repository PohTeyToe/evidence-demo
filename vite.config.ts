import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
	plugins: [svelte()],
	server: { port: 7063, strictPort: true },
	preview: { port: 7063, strictPort: true }
});
