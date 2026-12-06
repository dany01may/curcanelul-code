/**
 * Pregătește schema Prisma în funcție de mediul de rulare:
 *   - pe Vercel (bază de date Postgres: DATABASE_URL / POSTGRES_URL postgres://…)
 *     → comută providerul pe „postgresql”
 *   - local (sandbox, fișier SQLite) → păstrează „sqlite”
 *
 * Se rulează automat înainte de `prisma generate` (hook postinstall),
 * atât local, cât și la build-ul de pe Vercel. Eșecul scriptului nu blochează
 * niciodată instalarea.
 */
import fs from "node:fs";

const SCHEMA_PATH = new URL("../prisma/schema.prisma", import.meta.url);

const isPostgresEnv =
  /^postgres(ql)?:\/\//.test(process.env.DATABASE_URL || "") ||
  /^postgres(ql)?:\/\//.test(process.env.POSTGRES_URL || "");

const targetProvider = isPostgresEnv ? "postgresql" : "sqlite";

try {
  let schema = fs.readFileSync(SCHEMA_PATH, "utf8");
  const rewritten = schema.replace(
    /provider\s*=\s*"(sqlite|postgresql|mysql|sqlserver|mongodb)"/,
    `provider = "${targetProvider}"`
  );
  if (rewritten !== schema) {
    fs.writeFileSync(SCHEMA_PATH, rewritten);
    console.log(`[prepare-prisma] provider Prisma comutat pe "${targetProvider}".`);
  } else {
    console.log(`[prepare-prisma] provider Prisma rămâne "${targetProvider}".`);
  }
  process.exit(0);
} catch (error) {
  console.error("[prepare-prisma] a eșuat (se continuă cu schema existentă):", error);
  process.exit(0); // niciodată nu blocăm instalarea
}
