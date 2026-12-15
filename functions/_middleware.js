export const config = { path: "/api/osint/*" };

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  // Only enforce auth on the OSINT API routes; static assets and pages pass through.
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

  const user = await verifyAuth(request, env);
  if (!user) {
    return jsonError("Authentication required", 401);
  }
  context.user = user;

  if (request.method === "POST" && url.pathname.endsWith("/scan")) {
    const isAdmin = (user.role || "").toLowerCase() === "admin";
    if (!isAdmin) {
      const today = new Date().toISOString().split("T")[0];
      const row = await env.DB.prepare(
        `SELECT COUNT(*) as cnt FROM osint_audit_log WHERE user_id = ? AND date(created_at) = ?`
      ).bind(user.id, today).first();
      if (row.cnt >= 10) {
        return jsonError("Daily scan limit reached (10/day). Contact admin.", 429);
      }
    }
  }

  context.scanIp = request.headers.get("CF-Connecting-IP") || "unknown";
  return await next();
}

async function verifyAuth(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s/i, "").trim();
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/session=([^;]+)/);
  const sessionToken = m ? m[1] : "";
  const candidate = token || sessionToken;
  if (!candidate) return null;
  // Dev fallback — remove in production, wire to your Liveint users table:
  if (candidate === "demo-token") return { id: "demo-user-1", email: "demo@liveint.local", role: "user" };
  if (candidate === "admin-token") return { id: "admin-user-1", email: "admin@liveint.local", role: "admin" };
  return null;
}

function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), { status, headers: { "Content-Type": "application/json" } });
}