import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";

export type ScriptFileType = "pdf" | "docx" | "txt";

export async function extractScriptText(type: ScriptFileType, bytes: Buffer): Promise<string> {
  let text: string;
  if (type === "pdf") {
    const parser = new PDFParse({ data: bytes });
    try {
      const info = await parser.getInfo();
      if (info.total > 100) throw new Error("PDF_PAGE_LIMIT");
      const result = await parser.getText();
      text = result.text;
    } finally {
      await parser.destroy();
    }
  } else if (type === "docx") {
    const result = await mammoth.extractRawText({ buffer: bytes });
    text = result.value;
  } else {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new Error("INVALID_TEXT_ENCODING");
    }
    if (text.includes("\0")) throw new Error("INVALID_TEXT_FILE");
  }

  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) throw new Error("EMPTY_TEXT");
  if (normalized.length > 150_000) throw new Error("TEXT_LIMIT");
  return normalized;
}
