export async function onRequestGet(context) {
  try {
    const { request, env } = context;
    const DB = env.DB;
    // Resolve user from token
    const auth = request.headers.get("Authorization") || "";
    const token = auth.replace(/^Bearer\s/i, "").trim();
    const user = token === "demo-token" ? { id: "demo-user-1", email: "demo@liveint.local", role: "user" }
      : token === "admin-token" ? { id: "admin-user-1", email: "admin@liveint.local", role: "admin" }
      : null;
    if (!user) {
      return new Response(JSON.stringify({ error: "Invalid token", scans: [] }), { status: 401, headers: { "Content-Type": "application/json" } });
    }
    if (!DB) {
      return new Response(JSON.stringify({ scans: [] }), { headers: { "Content-Type": "application/json" } });
    }
    const { results } = await DB.prepare(
      `SELECT id, target, target_type, summary_json, created_at FROM osint_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
    ).bind(user.id).all();
    return new Response(JSON.stringify({ scans: results }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e.message || e), scans: [] }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}