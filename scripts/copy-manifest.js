import { copyFileSync, mkdirSync, existsSync, readFileSync, writeFileSync, rmSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const dist = resolve(root, "dist");

// Copy manifest.json to dist
copyFileSync(resolve(root, "manifest.json"), resolve(dist, "manifest.json"));

// Move popup HTML from dist/src/popup/index.html to dist/popup.html
// and fix relative paths (Vite generates them relative to src/popup/)
const popupSrc = resolve(dist, "src/popup/index.html");
if (existsSync(popupSrc)) {
  let html = readFileSync(popupSrc, "utf-8");
  // Fix paths: ../../popup.js -> ./popup.js, ../../chunks/ -> ./chunks/, ../../assets/ -> ./assets/
  html = html.replace(/(?:\.\.\/)+/g, "./");
  writeFileSync(resolve(dist, "popup.html"), html);
  rmSync(resolve(dist, "src"), { recursive: true, force: true });
}

// Copy icons
const iconsDir = resolve(dist, "icons");
if (!existsSync(iconsDir)) {
  mkdirSync(iconsDir, { recursive: true });
}

const iconSizes = ["icon16.png", "icon48.png", "icon128.png"];
for (const icon of iconSizes) {
  const src = resolve(root, "public/icons", icon);
  if (existsSync(src)) {
    copyFileSync(src, resolve(iconsDir, icon));
  }
}

console.log("Build post-processing complete.");
