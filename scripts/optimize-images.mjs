import { spawnSync } from "node:child_process";
import { stat } from "node:fs/promises";
import path from "node:path";

const assetDir = path.resolve("src/assets");
const files = [
  "Catálogo de joyas con elegancia atemporal-3.png",
  "Catálogo de joyería elegante-2.png",
  "Catálogo digital de joyería elegante-5.png",
  "Collage de joyería premium en tonos dorados-1.png",
  "Joyas que cuentan historias-4.png",
];

const inputs = files.map((file) => path.join(assetDir, file));
const missing = [];

for (const file of inputs) {
  try {
    await stat(file);
  } catch {
    missing.push(path.basename(file));
  }
}

if (missing.length) {
  console.error("No se encontraron estos archivos de entrada:");
  for (const file of missing) console.error(`- ${file}`);
  process.exit(1);
}

const command = process.platform === "win32" ? "bunx.cmd" : "bunx";
const result = spawnSync(
  command,
  [
    "--package",
    "sharp-cli@6.1.1",
    "sharp",
    "--input",
    ...inputs,
    "--output",
    path.join(assetDir, "{name}.webp"),
    "--format",
    "webp",
    "--quality",
    "82",
  ],
  { stdio: "inherit", shell: process.platform === "win32" },
);

if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const rows = [];
let originalTotal = 0;
let webpTotal = 0;

for (const input of inputs) {
  const output = input.replace(/\.png$/i, ".webp");
  const [sourceInfo, outputInfo] = await Promise.all([stat(input), stat(output)]);
  originalTotal += sourceInfo.size;
  webpTotal += outputInfo.size;
  rows.push({
    file: path.basename(input),
    original: sourceInfo.size,
    webp: outputInfo.size,
    saving: sourceInfo.size - outputInfo.size,
  });
}

console.log("\nResumen de conversión WebP (calidad 82):");
for (const row of rows) {
  const percent = ((row.saving / row.original) * 100).toFixed(1);
  console.log(
    `- ${row.file}: ${formatBytes(row.original)} → ${formatBytes(row.webp)} (ahorro ${percent}%)`,
  );
}
console.log(
  `Total: ${formatBytes(originalTotal)} → ${formatBytes(webpTotal)} (ahorro ${((1 - webpTotal / originalTotal) * 100).toFixed(1)}%)`,
);

function formatBytes(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
