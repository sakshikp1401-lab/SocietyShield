import { build } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
// A single inline bundle works on GitHub Pages, in subdirectories and from file://.
const output = await build({
  envDir: false,
  publicDir: false,
  build: {
    write: false,
    assetsInlineLimit: 500000,
    cssCodeSplit: false,
    rollupOptions: { input: "src/judges.tsx", output: { format: "iife" } },
  },
});
const files = output.output;
const chunks = files.filter((f) => f.type === "chunk");
const css = files.find((f) => f.fileName.endsWith(".css"));
if (chunks.length !== 1 || !css || files.length !== 2)
  throw Error("Unexpected demo dependencies");
const code = chunks[0].code.replaceAll(/<\/script/gi, "<\\/script");
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>SocietyShield · Redevelopment demo</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<meta name="description" content="Explore a housing society’s redevelopment timeline, developer offers, consent counts and supporting evidence.">
<style>${css.source}</style></head><body><div id="root"></div><script>${code}</script></body></html>`;
if (/supabase\.co|sb_publishable_|sb_secret_|VITE_SUPABASE/.test(html))
  throw Error("Unexpected backend in public demo");
await mkdir("release", { recursive: true });
await writeFile("release/index.html", html);
