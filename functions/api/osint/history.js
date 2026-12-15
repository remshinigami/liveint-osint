export async function onRequestGet(context) {
  const { user, DB } = context;
  const { results } = await DB.prepare(
    `SELECT id, target, target_type, summary_json, created_at FROM osint_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
  ).bind(user.id).all();
  return new Response(JSON.stringify({ scans: results }), { headers: { "Content-Type": "application/json" } });
}