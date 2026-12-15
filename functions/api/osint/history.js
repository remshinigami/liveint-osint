export async function onRequestGet(context) {
  try {
    const { user, env } = context;
    const DB = env.DB;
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