import { NextResponse, type NextRequest } from "next/server";

/**
 * Password gate for the whole demo. It runs before every request, including pages,
 * scripts and images, so nothing from the demo is served without the access cookie.
 *
 * The accepted passwords are not in this repository. They come from environment variables:
 *   DEMO_PASSWORDS     comma-separated list, matched without regard to case
 *   DEMO_GATE_SECRET   any random string, mixed into the cookie value
 * The gate is off only in local development with no passwords set, or with DEMO_GATE=off.
 * In production with no passwords set it stays closed.
 */

const COOKIE = "promesa_access";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

function passwords(): string[] {
  return (process.env.DEMO_PASSWORDS ?? "")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
}

async function accessToken(): Promise<string> {
  const input = new TextEncoder().encode(`${process.env.DEMO_GATE_SECRET ?? ""}|${passwords().join(",")}`);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Only same-site paths are accepted as the place to go after signing in. */
function safeNext(value: unknown): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/enter") ? next : "/";
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

function gatePage(next: string, failed: boolean): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#0E1621">
<title>Promesa</title>
<style>
  *{box-sizing:border-box}
  html,body{height:100%;margin:0}
  body{background:#0e1621;color:#eef2f6;font:400 15px/22px "IBM Plex Sans","Helvetica Neue",Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px}
  main{width:100%;max-width:380px;background:#152030;border:1px solid #2a3a50;border-radius:16px;padding:32px 24px}
  h1{font-size:24px;line-height:32px;font-weight:600;margin:16px 0 4px}
  p{margin:0;color:#a3b1c2}
  label{display:block;margin:24px 0 6px;font-size:13px;line-height:18px;font-weight:500;color:#a3b1c2}
  input{width:100%;height:44px;border-radius:6px;border:1px solid #64788f;background:#1c2a3d;color:#eef2f6;font:inherit;padding:0 12px}
  button{width:100%;height:44px;margin-top:16px;border:0;border-radius:10px;background:#ff7a3d;color:#0e1621;font:inherit;font-weight:600;cursor:pointer}
  button:hover{background:#ff915e}
  input:focus-visible,button:focus-visible{outline:2px solid #8db4ff;outline-offset:2px}
  .error{margin-top:12px;padding:10px 12px;border-radius:6px;background:#3d1a1c;color:#ff6b6b;font-size:14px}
  footer{max-width:380px;margin-top:20px;text-align:center;font-size:12px;line-height:18px;color:#8494a8}
</style>
</head>
<body>
<main>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="40" height="40" role="img" aria-label="Promesa"><path d="M20 14V50" fill="none" stroke="#FF7A3D" stroke-width="10" stroke-linecap="round"></path><path d="M20 14H32A12.5 12.5 0 0 1 41.6 34.5" fill="none" stroke="#FF7A3D" stroke-width="10" stroke-linecap="round"></path></svg>
  <h1>This demo is private</h1>
  <p>Enter the password you were sent to open the Promesa demo.</p>
  <form method="post" action="/enter">
    <input type="hidden" name="next" value="${escapeHtml(next)}">
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required autofocus>
    ${failed ? '<p class="error" role="alert">That password is not right. Check the message you were sent and try again.</p>' : ""}
    <button type="submit">Open the demo</button>
  </form>
</main>
<footer>Demo build. Every player and every number in it is invented sample data. Not affiliated with or endorsed by Atlanta United FC.</footer>
</body>
</html>`;
  return new Response(html, {
    status: 401,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
  });
}

export async function proxy(request: NextRequest) {
  const allowed = passwords();
  if (process.env.DEMO_GATE === "off" || (process.env.NODE_ENV !== "production" && allowed.length === 0)) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const token = await accessToken();
  const signedIn = allowed.length > 0 && request.cookies.get(COOKIE)?.value === token;

  if (pathname === "/enter") {
    if (signedIn) return NextResponse.redirect(new URL("/", request.url), 303);
    if (request.method === "POST") {
      const form = await request.formData().catch(() => null);
      const next = safeNext(form?.get("next"));
      const attempt = String(form?.get("password") ?? "").trim().toLowerCase();
      if (attempt && allowed.includes(attempt)) {
        const res = NextResponse.redirect(new URL(next, request.url), 303);
        res.cookies.set(COOKIE, token, { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: THIRTY_DAYS });
        return res;
      }
      return gatePage(next, true);
    }
    return gatePage("/", false);
  }

  if (signedIn) return NextResponse.next();
  return gatePage(safeNext(pathname + search), false);
}
