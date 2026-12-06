import { db } from "@/lib/db";

/**
 * Auto-creare tabele + reîncercare operațiilor DB.
 *
 * Pe Vercel, baza de date Postgres începe goală (fără tabele). Pentru ca
 * site-ul publicat să funcționeze imediat, la prima eroare DB creăm tabelele
 * automat (rulare o dată pe proces), apoi reîncercăm operația. Conținutul
 * editat este replantat apoi automat din copia de rezervă (content-snapshot).
 *
 * Funcționează identic și local pe SQLite (ex. după un reset al fișierului DB).
 */

let ensurePromise: Promise<boolean> | null = null;

function isPostgres(): boolean {
  const url = process.env.DATABASE_URL || "";
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

/** DDL static, echivalent pentru Postgres și SQLite. */
async function createTables(): Promise<void> {
  const ts = isPostgres() ? "TIMESTAMP(3)" : "DATETIME";

  await db.$executeRawUnsafe(
    `CREATE TABLE IF NOT EXISTS "Setting" (
      "key" TEXT NOT NULL PRIMARY KEY,
      "value" TEXT NOT NULL,
      "updatedAt" ${ts} NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`
  );
  await db.$executeRawUnsafe(
    `CREATE TABLE IF NOT EXISTS "UploadedImage" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "filename" TEXT NOT NULL,
      "mimeType" TEXT NOT NULL,
      "data" TEXT NOT NULL,
      "createdAt" ${ts} NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`
  );
}

/** Încearcă crearea tabelelor o dată pe proces; permite reîncercare după eșec. */
export function ensureDbSchema(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = createTables()
      .then(() => true)
      .catch(() => {
        ensurePromise = null; // DB indisponibil — reîncercăm la următoarea ocazie
        return false;
      });
  }
  return ensurePromise;
}

/**
 * Execută o operație DB; dacă eșuează (ex. tabele lipsă), crează schema și
 * reîncearcă o singură dată. Erorile de a doua încercare se propagă apelantului,
 * care are deja fallback-uri proprii (snapshot / default / mesaj de eroare).
 */
export async function withDbRetry<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    await ensureDbSchema();
    return await operation();
  }
}
