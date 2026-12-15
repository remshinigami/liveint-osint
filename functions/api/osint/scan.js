import { MODULE_REGISTRY } from "./modules.js";

function makeId() {
  return "scan_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function onRequestPost(context) {
  try {
    const { request, env } = context;
    const DB = env.DB;
    // Resolve user from token (middleware may not propagate context.user)
    const auth = request.headers.get("Authorization") || "";
    const token = auth.replace(/^Bearer\s/i, "").trim();
    const user = token === "demo-token" ? { id: "demo-user-1", email: "demo@liveint.local", role: "user" }
      : token === "admin-token" ? { id: "admin-user-1", email: "admin@liveint.local", role: "admin" }
      : { id: "unknown", email: "unknown", role: "user" };
    const body = await request.json().catch(() => ({}));
    const { target, modules: requestedModules } = body;
    if (!target || typeof target !== "string") {
      return new Response(JSON.stringify({ error: "target is required" }), { status: 400, headers: { "Content-Type": "application/json" } });
    }

    const targetType = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target) ? "email" : "username";

    let enabledModules;
    if (DB) {
      enabledModules = await getEnabledModules(DB, requestedModules);
    } else {
      enabledModules = Object.entries(MODULE_REGISTRY).map(([id, def]) => ({ id, ...def, enabled: 1, timeout_ms: 15000 }));
    }

    const results = [];
    for (const modDef of enabledModules) {
      const mod = MODULE_REGISTRY[modDef.id];
      if (!mod || !mod.run) continue;
      const start = Date.now();
      let result;
      try {
        result = await mod.run(target, { timeoutMs: modDef.timeout_ms, env });
        if (!result) result = {};
        result.module = result.module || modDef.id;
        result.duration_ms = Date.now() - start;
      } catch (e) {
        result = { module: modDef.id, success: false, data: null, error: String(e.message || e), duration_ms: Date.now() - start };
      }
      results.push(result);
    }

    const summary = {
      total: results.length,
      positive: results.filter((r) => r && r.success && r.data && (!Array.isArray(r.data) || r.data.length > 0 || (r.data.registered_sites && r.data.registered_sites.length > 0))).length,
      negative: results.filter((r) => r && r.success && (!r.data || (Array.isArray(r.data) && r.data.length === 0))).length,
      failed: results.filter((r) => r && !r.success).length,
    };

    const scanId = makeId();
    const now = new Date().toISOString();
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    let dbWriteOk = false;
    let dbError = null;

    if (DB) {
      try {
        await DB.prepare(
          `INSERT INTO osint_scans (id, user_id, target, target_type, results_json, summary_json, created_at, ip)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(scanId, user.id, target, targetType, JSON.stringify(results), JSON.stringify(summary), now, ip).run();

        await DB.prepare(
          `INSERT INTO osint_audit_log (id, user_id, target, ip, created_at) VALUES (?, ?, ?, ?, ?)`
        ).bind(makeId(), user.id, target, ip, now).run();
        dbWriteOk = true;
      } catch (e) {
        dbError = String(e.message || e);
      }
    }

    return new Response(
      JSON.stringify({ target, target_type: targetType, modules: results, summary, timestamp: now, scan_id: scanId, db_ok: dbWriteOk, db_error: dbError }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: "internal_error", message: String(e.message || e) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}

async function getEnabledModules(DB, requested) {
  let query = `SELECT * FROM osint_modules WHERE enabled = 1`;
  const params = [];
  if (requested && Array.isArray(requested) && requested.length > 0) {
    const placeholders = requested.map(() => "?").join(",");
    query += ` AND id IN (${placeholders})`;
    params.push(...requested);
  }
  const resp = await DB.prepare(query).bind(...params).all();
  return resp.results || [];
}