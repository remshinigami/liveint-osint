import { MODULE_REGISTRY } from "./modules.js";

function makeId() {
  return "scan_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function onRequestPost(context) {
  try {
    const { request, user } = context;
    const body = await request.json().catch(() => ({}));
    const { target } = body;
    if (!target || typeof target !== "string") {
      return new Response(JSON.stringify({ error: "target is required" }), { status: 400, headers: { "Content-Type": "application/json" } });
    }

    const targetType = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target) ? "email" : "username";
    const results = [];
    for (const [modId, modDef] of Object.entries(MODULE_REGISTRY)) {
      const start = Date.now();
      let result;
      try {
        result = await modDef.run(target, { timeoutMs: modDef.timeout_ms });
        if (!result) result = {};
        result.module = result.module || modId;
        result.duration_ms = Date.now() - start;
      } catch (e) {
        result = { module: modId, success: false, data: null, error: String(e.message || e), duration_ms: Date.now() - start };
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

    return new Response(
      JSON.stringify({ target, target_type: targetType, modules: results, summary, timestamp: now, scan_id: scanId }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: "internal_error", message: String(e.message || e) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}