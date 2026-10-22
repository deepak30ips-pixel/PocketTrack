import { deflateSync } from "node:zlib";

// Builds small, valid PDF files so the document reader can be tested without
// checking binary fixtures into the repository.

function escapePdfText(value) {
  return value.replace(/([()\\])/g, "\\$1");
}

export function textPage(text) {
  return { text };
}

export function imagePage(width, height, rgb) {
  return { image: { width, height, rgb } };
}

export function buildPdf({ pages }) {
  const objects = [];
  const add = (body) => {
    objects.push(body);
    return objects.length;
  };

  const fontId = add(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  );

  const pageIds = [];

  for (const page of pages) {
    let content = "";
    let extraResources = "";

    if (page.image) {
      const { width, height, rgb } = page.image;
      const compressed = deflateSync(Buffer.from(rgb));
      const imageId = add(
        `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${compressed.length} >>\nstream\n${compressed.toString("latin1")}\nendstream`,
      );
      extraResources = `/XObject << /Im0 ${imageId} 0 R >>`;
      content = `q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`;
    } else {
      const parts = ["BT", "/F1 14 Tf", "16 TL", "40 780 Td"];
      for (const line of page.text.split("\n")) {
        parts.push(`(${escapePdfText(line)}) Tj`, "T*");
      }
      parts.push("ET");
      content = `${parts.join("\n")}\n`;
    }

    const stream = Buffer.from(content, "latin1");
    const contentId = add(
      `<< /Length ${stream.length} >>\nstream\n${stream.toString("latin1")}endstream`,
    );

    const resources = `/Font << /F1 ${fontId} 0 R >> ${extraResources}`.trim();
    pageIds.push(
      add(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << ${resources} >> /Contents ${contentId} 0 R >>`,
      ),
    );
  }

  const pagesId = add(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`,
  );
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = "%PDF-1.7\n";
  const offsets = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}

export function pdfFile(buffer, name = "receipt.pdf") {
  return new File([buffer], name, { type: "application/pdf" });
}

export function plainFile(content, name = "notes.txt", type = "text/plain") {
  return new File([content], name, { type });
}

export function solidImageBuffer(width, height) {
  const rgb = Buffer.alloc(width * height * 3, 240);
  return rgb;
}
