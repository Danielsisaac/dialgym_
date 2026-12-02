import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { extractScriptText, type ScriptFileType } from "@/lib/parse-file";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_REQUEST_BYTES = 4.4 * 1024 * 1024;
function getFileType(filename: string): ScriptFileType | null {
  const extension = filename.toLowerCase().split(".").pop();
  return extension === "pdf" || extension === "docx" || extension === "txt" ? extension : null;
}

function isExpectedFormat(type: ScriptFileType, bytes: Buffer) {
  if (type === "pdf") return bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  if (type === "docx") return bytes[0] === 0x50 && bytes[1] === 0x4b;
  return true;
}

function safeFilename(filename: string, type: ScriptFileType) {
  const base = filename.replace(/\\/g, "/").split("/").pop() ?? "script";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120);
  return cleaned.toLowerCase().endsWith(`.${type}`) ? cleaned : `script.${type}`;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to upload a script." }, { status: 401 });

  const requestLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(requestLength) && requestLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "The upload request is too large. Choose a file smaller than 4 MiB." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Upload a valid PDF, DOCX, or TXT file." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  if (file.size < 1 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "Files must be smaller than 4 MiB." }, { status: 413 });
  }

  const type = getFileType(file.name);
  if (!type) return NextResponse.json({ error: "Only PDF, DOCX, and TXT files are supported." }, { status: 415 });

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!isExpectedFormat(type, bytes)) return NextResponse.json({ error: "The file contents do not match its file extension." }, { status: 415 });

  let extractedText: string;
  try {
    extractedText = await extractScriptText(type, bytes);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const message = code === "PDF_PAGE_LIMIT" ? "PDF files can contain up to 100 pages."
      : code === "TEXT_LIMIT" ? "Extracted text is too long. Keep it under 150,000 characters."
      : code === "EMPTY_TEXT" ? "No readable text was found. Scanned PDFs are not supported yet."
      : code === "INVALID_TEXT_ENCODING" || code === "INVALID_TEXT_FILE" ? "TXT files must be UTF-8 text."
      : "We could not read this file. Try exporting it again as PDF, DOCX, or UTF-8 TXT.";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const filename = safeFilename(file.name, type);
  // Keep the parsed content transient in the upload page. It is persisted only
  // when the trainee starts a roleplay, then cleared when the session ends.
  return NextResponse.json({ script: { original_filename: filename, extracted_text: extractedText }, characterCount: extractedText.length }, { status: 201 });
}
