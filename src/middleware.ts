import { NextResponse, type NextRequest } from "next/server";

/**
 * Middleware de edge — componentă de bază a Next.js, inclusă garantat în
 * build-ul de producție (spre deosebire de rewrites() din next.config, care
 * nu se aplică fiabil pe build-ul Turbopack/standalone de pe Vercel, și de
 * rutele dinamice [id], care nu sunt incluse constant).
 *
 * Rescrie cererile /api/images/<id> către /api/images?id=<id>, astfel încât
 * imaginile urcate din dashboard să fie servite identic pe orice mediu.
 * Când ruta dinamică /api/images/[id] există (ex. local), rewrite-ul dă
 * exact același rezultat, deci nu există nicio diferență de comportament.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const parts = pathname.split("/").filter(Boolean); // ["api", "images", "<id>"]

  if (parts.length === 3 && parts[0] === "api" && parts[1] === "images") {
    const id = parts[2];
    if (/^[A-Za-z0-9_-]+$/.test(id)) {
      const url = request.nextUrl.clone();
      url.pathname = "/api/images";
      // Păstrăm orice query existent și adăugăm id-ul din cale
      url.searchParams.set("id", id);
      return NextResponse.rewrite(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/images/:path*"],
};
