import { readFile, readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";

const distributionDirectory = resolve(process.cwd(), "dist");
const assetDirectory = resolve(process.cwd(), "dist", "assets");
const limits = {
  initialJavaScript: 400 * 1024,
  largestAsyncJavaScript: 250 * 1024,
  totalJavaScript: 650 * 1024,
  totalCSS: 120 * 1024,
};

const assets = await Promise.all(
  (await readdir(assetDirectory)).map(async (name) => ({
    name,
    size: (await stat(resolve(assetDirectory, name))).size,
  })),
);
const javaScript = assets.filter((asset) => asset.name.endsWith(".js"));
const css = assets.filter((asset) => asset.name.endsWith(".css"));
const indexHTML = await readFile(resolve(distributionDirectory, "index.html"), "utf8");
const entrySource = indexHTML.match(/<script[^>]+src="\/assets\/([^"]+\.js)"/)?.[1];
if (!entrySource) {
  console.error("Could not find the initial JavaScript entry in dist/index.html");
  process.exit(1);
}

const preloadedSources = [...indexHTML.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="\/assets\/([^"]+\.js)"/g)]
  .map((match) => match[1]);
const initialSources = new Set([entrySource, ...preloadedSources]);
const missingInitialSources = [...initialSources].filter(
  (name) => !javaScript.some((asset) => asset.name === name),
);
if (missingInitialSources.length > 0) {
  console.error(`Initial JavaScript entry ${entrySource} is missing from dist/assets`);
  process.exit(1);
}

const initialJavaScript = javaScript
  .filter((asset) => initialSources.has(asset.name))
  .reduce((total, asset) => total + asset.size, 0);
const asyncJavaScript = javaScript.filter((asset) => !initialSources.has(asset.name));
const largestAsyncJavaScript = Math.max(0, ...asyncJavaScript.map((asset) => asset.size));
const totalJavaScript = javaScript.reduce((total, asset) => total + asset.size, 0);
const totalCSS = css.reduce((total, asset) => total + asset.size, 0);
const measurements = { initialJavaScript, largestAsyncJavaScript, totalJavaScript, totalCSS };
const failures = Object.entries(measurements).filter(([name, size]) => size > limits[name]);

for (const [name, size] of Object.entries(measurements)) {
  console.log(`${name}: ${(size / 1024).toFixed(1)} KiB / ${(limits[name] / 1024).toFixed(0)} KiB`);
}
if (failures.length > 0) {
  console.error(`Bundle budget exceeded: ${failures.map(([name]) => name).join(", ")}`);
  process.exit(1);
}
