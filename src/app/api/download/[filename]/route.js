import { NextResponse } from "next/server";
import path from "path";
import { createReadStream, promises as fs } from "fs";
import { Readable } from "stream";

export const runtime = "nodejs";

const uploadsDir = path.join(process.cwd(), "uploads");

function normalizeFileName(raw) {
  if (!raw) {
    throw new Error("Nome file mancante.");
  }

  const decoded = decodeURIComponent(raw);
  const safe = path.basename(decoded);

  if (!safe) {
    throw new Error("Nome file non valido.");
  }

  return safe;
}

export async function GET(_request, { params }) {
  try {
    const fileName = normalizeFileName(params?.filename);
    const filePath = path.join(uploadsDir, fileName);
    const stats = await fs.stat(filePath);

    const stream = createReadStream(filePath);
    const webStream = Readable.toWeb(stream);

    return new NextResponse(webStream, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": stats.size.toString(),
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
      },
    });
  } catch (err) {
    if (err?.code === "ENOENT") {
      return NextResponse.json({ error: "File non trovato." }, { status: 404 });
    }

    if (
      err?.message === "Nome file mancante." ||
      err?.message === "Nome file non valido."
    ) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }

    console.error("Download error", err);
    return NextResponse.json({ error: "Errore durante il download." }, { status: 500 });
  }
}
