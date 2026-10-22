import { cp, mkdir, readdir, stat } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(root, "public", "pdf");
const packageRoot = join(root, "node_modules", "pdfjs-dist");

const files = [
  {
    label: "PDF worker",
    from: join(packageRoot, "build", "pdf.worker.min.mjs"),
    to: join(outDir, "pdf.worker.min.mjs"),
  },
];

const folders = [
  { label: "PDF character maps", name: "cmaps" },
  { label: "PDF standard fonts", name: "standard_fonts" },
  { label: "PDF decoders", name: "wasm" },
  { label: "PDF colour profiles", name: "iccs" },
];

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (!(await exists(packageRoot))) {
    console.warn(
      "\nPDF assets are missing because `pdfjs-dist` is not installed. Run `npm install` and then `npm run prepare:pdf`.",
    );
    return;
  }

  const missing = [];

  for (const file of files) {
    if (!(await exists(file.from))) {
      missing.push(file.label);
      continue;
    }
    await mkdir(dirname(file.to), { recursive: true });
    await cp(file.from, file.to);
    console.log(`prepared ${file.label} -> public/pdf/${relative(outDir, file.to)}`);
  }

  for (const folder of folders) {
    const from = join(packageRoot, folder.name);
    if (!(await exists(from))) {
      missing.push(folder.label);
      continue;
    }
    const to = join(outDir, folder.name);
    await mkdir(to, { recursive: true });
    await cp(from, to, { recursive: true });
    const count = (await readdir(to)).length;
    console.log(
      `prepared ${folder.label} -> public/pdf/${folder.name} (${count} files)`,
    );
  }

  if (missing.length > 0) {
    console.warn(
      `\nPDF assets are incomplete (missing: ${missing.join(", ")}). ` +
        "Run `npm install` so pdfjs-dist is present, then `npm run prepare:pdf`.",
    );
  }
}

await main();
