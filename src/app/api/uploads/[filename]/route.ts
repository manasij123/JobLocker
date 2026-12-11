import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { UPLOADS_DIR } from "@/lib/db";
import { getSupabaseAuthContext } from "@/lib/jobsService";

function pdfResponse(buffer: Buffer, safeName: string) {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeName}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function readLocalPdf(safeName: string): Buffer | null {
  const filePath = path.join(UPLOADS_DIR, safeName);
  return fs.existsSync(filePath) ? fs.readFileSync(filePath) : null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;
    const safeName = path.basename(filename);
    if (!safeName.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json({ error: "PDF file not found" }, { status: 404 });
    }

    const { supabase, user } = await getSupabaseAuthContext();

    if (supabase) {
      // Cloud mode: only the signed-in owner may read a PDF.
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const { data: blob, error } = await supabase.storage
        .from("job-pdfs")
        .download(`${user.id}/${safeName}`);

      if (!error && blob) {
        return pdfResponse(Buffer.from(await blob.arrayBuffer()), safeName);
      }

      // Fall back to the local copy only if this user owns a job with that PDF.
      const { data: owned } = await supabase
        .from("jobs")
        .select("id")
        .eq("user_id", user.id)
        .eq("pdf_filename", safeName)
        .maybeSingle();

      const local = owned ? readLocalPdf(safeName) : null;
      if (!local) {
        return NextResponse.json({ error: "PDF file not found" }, { status: 404 });
      }
      return pdfResponse(local, safeName);
    }

    // Local single-user mode (no Supabase configured).
    const local = readLocalPdf(safeName);
    if (!local) {
      return NextResponse.json({ error: "PDF file not found" }, { status: 404 });
    }
    return pdfResponse(local, safeName);
  } catch (error) {
    console.error("Failed to serve PDF:", error);
    return NextResponse.json(
      { error: "Failed to load PDF file" },
      { status: 500 }
    );
  }
}
