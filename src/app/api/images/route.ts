import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { upsertImageSnapshot, readImagesSnapshot } from "@/lib/content-snapshot";
import { withDbRetry } from "@/lib/db-schema";

// Ruta servește cereri dinamice (query ?id= / upload multipart); forțăm rularea
// dinamică astfel încât build-ul de producție să includă garantat ruta.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

/** Imagini deja încercate de auto-recuperare în acest proces. */
const healedImageIds = new Set<string>();

interface ImagePayload {
  filename: string;
  mimeType: string;
  data: string; // base64
}

/** Caută imaginea după id: DB → copie de rezervă (+ auto-vindecare în DB). */
async function findImage(id: string): Promise<ImagePayload | null> {
  // 1) DB — sursa principală
  try {
    const record = await withDbRetry(() =>
      db.uploadedImage.findUnique({ where: { id } })
    );
    if (record) {
      return { filename: record.filename, mimeType: record.mimeType, data: record.data };
    }
  } catch {
    // DB indisponibil — trecem pe backup
  }

  // 2) Backup + auto-vindecare (rescriere în DB)
  const snapshotImage = readImagesSnapshot()[id];
  if (!snapshotImage) return null;
  if (!healedImageIds.has(id)) {
    healedImageIds.add(id);
    try {
      await db.uploadedImage.create({
        data: {
          id,
          filename: snapshotImage.filename,
          mimeType: snapshotImage.mimeType,
          data: snapshotImage.data,
        },
      });
    } catch {
      // DB încă indisponibil — servim din backup până se repară
    }
  }
  return snapshotImage;
}

/** Răspuns binar pentru o imagine validă (cache etern — id-ul e unic). */
function imageResponse(image: ImagePayload): NextResponse {
  const bytes = Buffer.from(image.data, "base64");
  const body = new Uint8Array(bytes);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": image.mimeType,
      "Content-Length": String(body.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

/**
 * Extractează id-ul imaginii din cerere: query `?id=` sau, în lipsă, din
 * PATH-ul URL-ului original. Cea din urmă este esențială: middleware-ul
 * rescrie /api/images/<id> către această rută doar la nivel de RUTARE,
 * dar handler-ul vede URL-ul original (comportament Next 16), deci id-ul
 * trebuie citit din cale.
 */
function extractImageId(request: Request): string | null {
  const url = new URL(request.url);

  const fromQuery = url.searchParams.get("id");
  if (fromQuery && /^[A-Za-z0-9_-]+$/.test(fromQuery)) return fromQuery;

  const parts = url.pathname.split("/").filter(Boolean); // ["api","images","<id>"]
  if (parts.length === 3 && parts[0] === "api" && parts[1] === "images") {
    const fromPath = parts[2];
    if (/^[A-Za-z0-9_-]+$/.test(fromPath)) return fromPath;
  }
  return null;
}

/**
 * GET /api/images?id=<id> — servește o imagine FĂRĂ segment dinamic.
 * Alternativă robustă la /api/images/[id]: nu depinde de includerea rutelor
 * dinamice în build-ul de producție (Turbopack/standalone pe Vercel).
 * Acceptă și cererile rescrise de middleware de la /api/images/<id>.
 */
export async function GET(request: Request) {
  try {
    const id = extractImageId(request);
    if (!id) {
      return new NextResponse("Imaginea nu a fost găsită.", { status: 404 });
    }
    const image = await findImage(id);
    if (!image) {
      return new NextResponse("Imaginea nu a fost găsită.", { status: 404 });
    }
    return imageResponse(image);
  } catch {
    return new NextResponse("Eroare la servirea imaginii.", { status: 500 });
  }
}

/** POST /api/images — urcă o imagine (multipart, câmpul „file”) — doar cu sesiune validă. */
export async function POST(request: Request) {
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { ok: false, error: "Acces interzis. Autentifică-te mai întâi." },
      { status: 401 }
    );
  }
  try {
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Fișierul lipsește." },
        { status: 400 }
      );
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { ok: false, error: "Fișierul nu este o imagine." },
        { status: 415 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Imaginea depășește 5 MB." },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const record = await withDbRetry(() =>
      db.uploadedImage.create({
        data: {
          filename: file.name || "imagine",
          mimeType: file.type,
          data: buffer.toString("base64"),
        },
      })
    );

    // Salvare PERMANENTĂ: imaginea se pune și în copia de rezervă de pe disc
    // (data/images-snapshot.json), ca să poată fi recuperată dacă DB se pierde.
    upsertImageSnapshot(record.id, {
      filename: record.filename,
      mimeType: record.mimeType,
      data: record.data,
    });

    // URL în format cale — compatibil cu next/image (fără query string).
    // Pe Vercel este servit prin middleware-ul care rescrie /api/images/<id>
    // către /api/images?id=<id>; local funcționează direct prin ruta [id].
    return NextResponse.json({
      ok: true,
      id: record.id,
      url: `/api/images/${record.id}`,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Încărcarea a eșuat." },
      { status: 500 }
    );
  }
}
