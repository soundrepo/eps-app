/**
 * Minimal hand-written PDF generator for extraction tests — no dependencies, original text only.
 *
 * Korean text uses a non-embedded Type0 font with Adobe's standard `UniKS-UCS2-H` CMap, so text
 * extraction goes through the same CMap path PDF.js needs for real Korean textbooks.
 */

export type FixturePage =
  | { kind: "korean"; title: string; lines: string[]; track?: number }
  | { kind: "latin"; lines: string[] }
  | { kind: "mojibake"; repeat: number }
  | { kind: "image_only" }
  | { kind: "blank" }
  | { kind: "memo" }
  /** A two-column vocabulary index: Korean headword (10pt), English gloss (8pt), page (8pt). */
  | { kind: "index"; entries: { ko: string; en: string; page: number }[] };

const W = 595;
const H = 842;

const ucs2Hex = (s: string) =>
  [...s.normalize("NFC")].map((ch) => ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")).join("");

const escapeLiteral = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);

function contentStream(page: FixturePage): string {
  switch (page.kind) {
    case "korean": {
      const body = page.lines.map((l, i) => `BT /F2 14 Tf 72 ${H - 160 - i * 28} Td <${ucs2Hex(l)}> Tj ET`).join("\n");
      const track = page.track ? `BT /F1 8 Tf ${W - 60} ${H - 40} Td (${page.track}) Tj ET\n` : "";
      return `${track}BT /F2 28 Tf 72 ${H - 110} Td <${ucs2Hex(page.title)}> Tj ET\n${body}`;
    }
    case "latin":
      return page.lines.map((l, i) => `BT /F1 12 Tf 72 ${H - 100 - i * 20} Td (${escapeLiteral(l)}) Tj ET`).join("\n");
    case "mojibake": {
      // UTF-8 bytes of an original Korean phrase shown through WinAnsi — classic mis-decoding.
      const bytes = Buffer.from("한국어 공부를 합니다", "utf8").toString("hex").toUpperCase();
      return Array.from({ length: page.repeat }, (_, i) => `BT /F1 12 Tf 72 ${H - 100 - i * 20} Td <${bytes}> Tj ET`).join("\n");
    }
    case "image_only":
      return "q 200 0 0 200 150 300 cm\nBI /W 2 /H 2 /CS /G /BPC 8 /F /AHx ID 00FF00FF> EI\nQ";
    case "blank":
      return "";
    case "memo":
      return `BT /F1 24 Tf 72 ${H - 100} Td (MEMO) Tj ET`;
    case "index": {
      const perColumn = Math.ceil(page.entries.length / 2);
      return page.entries
        .map((e, i) => {
          const col = i < perColumn ? 0 : 1;
          const y = H - 100 - (i % perColumn) * 16;
          const [kx, ex, px] = col === 0 ? [60, 120, 260] : [310, 370, 510];
          return [
            `BT /F2 10 Tf ${kx} ${y} Td <${ucs2Hex(e.ko)}> Tj ET`,
            `BT /F1 8 Tf ${ex} ${y} Td (${escapeLiteral(e.en)}) Tj ET`,
            `BT /F1 8 Tf ${px} ${y} Td (${e.page}) Tj ET`,
          ].join("\n");
        })
        .join("\n");
    }
  }
}

/** Build a PDF (Buffer) with the given pages. */
export function makePdf(pages: readonly FixturePage[]): Buffer {
  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length; // object number
  };

  const catalog = add(""); // placeholder, filled below
  const pagesObj = add("");
  const helvetica = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const descriptor = add(
    "<< /Type /FontDescriptor /FontName /HYGoThic-Medium /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 700 /StemV 80 >>",
  );
  const cidFont = add(
    `<< /Type /Font /Subtype /CIDFontType0 /BaseFont /HYGoThic-Medium /CIDSystemInfo << /Registry (Adobe) /Ordering (Korea1) /Supplement 2 >> /FontDescriptor ${descriptor} 0 R /DW 1000 >>`,
  );
  const korean = add(`<< /Type /Font /Subtype /Type0 /BaseFont /HYGoThic-Medium /Encoding /UniKS-UCS2-H /DescendantFonts [${cidFont} 0 R] >>`);

  const pageIds: number[] = [];
  for (const page of pages) {
    const stream = contentStream(page);
    const content = add(`<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`);
    pageIds.push(
      add(
        `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${helvetica} 0 R /F2 ${korean} 0 R >> >> /Contents ${content} 0 R >>`,
      ),
    );
  }
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objects[pagesObj - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let out = "%PDF-1.6\n%\xE2\xE3\xCF\xD3\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

/** The standard fixture used across extraction tests (6 pages, one of each kind). */
export function standardFixture(): Buffer {
  return makePdf([
    { kind: "korean", title: "안녕하세요", lines: ["저는 학생입니다", "한국어를 배워요", "공장에서 일해요"], track: 28 },
    { kind: "image_only" },
    { kind: "mojibake", repeat: 4 },
    { kind: "blank" },
    { kind: "memo" },
    {
      kind: "latin",
      lines: ["This is an English practice page written for the tests.", "It has enough ordinary words to count as normal text."],
    },
  ]);
}
