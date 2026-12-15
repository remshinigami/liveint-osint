export const config = { path: "/api/osint/*" };

export async function onRequest(context) {
  const { request, env, next } = context;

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

  // ---- Auth: plug your existing Liveint session verification here ----
  const user = await verifyAuth(request, env);
  if (!user) {
    return jsonError("Authentication required", 401);
  }
  context.user = user;

  // ---- Per-user daily scan limit (10 free; admins unlimited) ----
  if (request.method === "POST" && request.url.includes("/scan")) {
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

  // TODO: Replace with your real Liveint user lookup (D1 users/sessions table)
  // Example:
  // const { results } = await env.DB.prepare("SELECT id, email, role FROM users WHERE session_token = ?").bind(candidate).all();
  // return results[0] || null;

  // Dev fallback — remove in production:
  if (candidate === "demo-token") return { id: "demo-user-1", email: "demo@liveint.local", role: "user" };
  if (candidate === "admin-token") return { id: "admin-user-1", email: "admin@liveint.local", role: "admin" };
  return null;
}

function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), { status, headers: { "Content-Type": "application/json" } });
}