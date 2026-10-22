import { copyFile, mkdir, readdir, stat } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(root, "public", "ocr");

const WORKER_FILES = ["worker.min.js"];
const CORE_FILES = [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
];
const LANG_FILES = ["eng.traineddata.gz"];

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function firstExisting(paths) {
  for (const path of paths) {
    if (await exists(path)) return path;
  }
  return null;
}

async function findInDirectory(directory, fileNames) {
  let entries = [];
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const entry of entries) {
    if (entry.isDirectory() || !fileNames.includes(entry.name)) continue;
    return join(directory, entry.name);
  }
  return null;
}

async function findLanguageModel() {
  const packageRoot = join(root, "node_modules", "@tesseract.js-data", "eng");
  const preferred = join(packageRoot, "4.0.0_best_int");
  const preferredFile = await findInDirectory(preferred, LANG_FILES);
  if (preferredFile) return preferredFile;

  let entries = [];
  try {
    entries = await readdir(packageRoot, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const found = await findInDirectory(join(packageRoot, entry.name), LANG_FILES);
    if (found) return found;
  }
  return null;
}

async function resolveAssets() {
  const worker = await firstExisting(
    WORKER_FILES.map((file) =>
      join(root, "node_modules", "tesseract.js", "dist", file),
    ),
  );

  const cores = [];
  for (const file of CORE_FILES) {
    const from = await firstExisting([
      join(root, "node_modules", "tesseract.js-core", file),
      join(
        root,
        "node_modules",
        "tesseract.js",
        "node_modules",
        "tesseract.js-core",
        file,
      ),
    ]);
    cores.push({
      label: `OCR engine (${file})`,
      from,
      to: join(outDir, file),
    });
  }

  const language = await findLanguageModel();

  return [
    {
      label: "OCR worker",
      from: worker,
      to: join(outDir, "worker.min.js"),
    },
    ...cores,
    {
      label: "English language model",
      from: language,
      to: join(outDir, "tessdata", "eng.traineddata.gz"),
    },
  ];
}

async function main() {
  const assets = await resolveAssets();
  const missing = [];

  for (const asset of assets) {
    if (!asset.from) {
      missing.push(asset.label);
      continue;
    }
    await mkdir(dirname(asset.to), { recursive: true });
    await copyFile(asset.from, asset.to);
    console.log(
      `prepared ${asset.label} -> public/ocr/${relative(outDir, asset.to)}`,
    );
  }

  if (missing.length > 0) {
    console.warn(
      `\nReceipt scanning assets are incomplete (missing: ${missing.join(", ")}). ` +
        "Run `npm install` so the tesseract packages are present, then `npm run prepare:ocr`.",
    );
  }
}

await main();
