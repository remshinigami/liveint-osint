export const config = { path: "/api/osint/*" };

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  if (!url.pathname.startsWith("/api/osint/")) {
    return await next();
  }

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  // Dev auth — replace with your Liveint session verification
  const auth = request.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s/i, "").trim();
  if (!token) {
    return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  const user = token === "demo-token" ? { id: "demo-user-1", email: "demo@liveint.local", role: "user" }
    : token === "admin-token" ? { id: "admin-user-1", email: "admin@liveint.local", role: "admin" }
    : null;
  if (!user) {
    return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  context.user = user;

  // Per-user daily scan limit (10 free; admins unlimited)
  if (request.method === "POST" && url.pathname.endsWith("/scan")) {
    const isAdmin = (user.role || "").toLowerCase() === "admin";
    const DB = env.DB;
    if (DB && !isAdmin) {
      try {
        const today = new Date().toISOString().split("T")[0];
        const row = await DB.prepare(
          `SELECT COUNT(*) as cnt FROM osint_audit_log WHERE user_id = ? AND date(created_at) = ?`
        ).bind(user.id, today).first();
        if (row && row.cnt >= 10) {
          return new Response(JSON.stringify({ error: "Daily scan limit reached (10/day). Contact admin." }), { status: 429, headers: { "Content-Type": "application/json" } });
        }
      } catch (e) {
        // If DB fails, allow the scan to proceed
      }
    }
  }

  return await next();
}