const targetEl = document.getElementById("target");
const btnScan = document.getElementById("btnScan");
const statusEl = document.getElementById("status");
const limitEl = document.getElementById("limit");
const resultsCard = document.getElementById("resultsCard");
const badgeEl = document.getElementById("badge");
const summaryBar = document.getElementById("summaryBar");
const modulesGrid = document.getElementById("modulesGrid");
const rawJson = document.getElementById("rawJson");
const historyList = document.getElementById("historyList");

const token = localStorage.getItem("osint_token") || "demo-token";
localStorage.setItem("osint_token", token);

async function loadHistory(){
  try{
    const r = await fetch("/api/osint/history", {headers:{Authorization:`Bearer ${token}`}});
    const j = await r.json();
    historyList.innerHTML = (j.scans||[]).map(s=>{
      const sum = JSON.parse(s.summary_json||"{}");
      return `<div class="hitem"><div><div class="t">${escapeHtml(s.target)}</div><div class="ts">${new Date(s.created_at).toLocaleString()}</div></div><div class="sum">+${sum.positive} -${sum.negative} !${sum.failed}</div></div>`;
    }).join("")||"<div class='muted'>No scans yet.</div>";
  }catch(e){ historyList.innerHTML="<div class='muted'>History unavailable.</div>"; }
}

async function runScan(){
  const target = targetEl.value.trim();
  if(!target){ alert("Enter an email or username."); return; }
  btnScan.disabled = true;
  statusEl.textContent = "Scanning…";
  resultsCard.style.display = "none";
  modulesGrid.innerHTML = "";
  rawJson.textContent = "";

  try{
    const r = await fetch("/api/osint/scan", {
      method:"POST",
      headers:{"Content-Type":"application/json", Authorization:`Bearer ${token}`},
      body: JSON.stringify({target})
    });
    if(r.status===401){ localStorage.removeItem("osint_token"); location.reload(); return; }
    if(r.status===429){ limitEl.textContent = await r.text(); statusEl.textContent="Rate limited"; btnScan.disabled=false; return; }
    const j = await r.json();
    render(j);
    statusEl.textContent = `Complete — ${j.summary.positive} found, ${j.summary.failed} failed`;
  }catch(e){
    statusEl.textContent = "Error: "+e.message;
  }finally{
    btnScan.disabled = false;
  }
}

function render(j){
  resultsCard.style.display = "block";
  badgeEl.textContent = `• ${j.target_type.toUpperCase()}`;
  summaryBar.innerHTML = `
    <div class="stat"><b>${j.summary.total}</b><span>Modules</span></div>
    <div class="stat"><b style="color:var(--ok)">${j.summary.positive}</b><span>Positive</span></div>
    <div class="stat"><b style="color:#00cc66">${j.summary.negative}</b><span>Negative</span></div>
    <div class="stat"><b style="color:var(--err)">${j.summary.failed}</b><span>Failed</span></div>
  `;
  modulesGrid.innerHTML = j.modules.map(m=>{
    const ok = m.success && m.data && (!Array.isArray(m.data) || m.data.length>0 || (m.data.registered_sites && m.data.registered_sites.length>0));
    let detail = "";
    if(m.error) detail = `<div class="sim">Error: ${escapeHtml(m.error)}</div>`;
    else if(m.data && m.data.registered_sites){
      detail = `<div class="data">${escapeHtml(m.data.registered_sites.join(", "))}</div><div class="sim">${m.data.count} sites registered</div>`;
    } else if(Array.isArray(m.data) && m.data.length>0){
      detail = `<div class="data">${escapeHtml(m.data.map(x=>x.platform||x.site||x.name||x.username||JSON.stringify(x)).join(", "))}</div>`;
    } else if(m.data && typeof m.data==="object"){
      detail = `<div class="data">${escapeHtml(JSON.stringify(m.data,null,2).slice(0,400))}</div>`;
    } else {
      detail = `<div class="sim">No results</div>`;
    }
    const chip = ok ? `<span class="status-chip ok">FOUND</span>` : m.success ? `<span class="status-chip info">CHECKED</span>` : `<span class="status-chip err">ERROR</span>`;
    return `<div class="module"><div style="display:flex;justify-content:space-between;align-items:center;"><h4>${escapeHtml(m.name)}</h4>${chip}</div><div class="cat" style="font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:1px;">${escapeHtml(m.category)}</div>${detail}<div class="sim">${m.duration_ms}ms${m.error?" — "+escapeHtml(m.error):""}</div></div>`;
  }).join("");
  rawJson.textContent = JSON.stringify(j,null,2);
  loadHistory();
}

function escapeHtml(s){ if(s==null) return ""; return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

btnScan.addEventListener("click", runScan);
targetEl.addEventListener("keypress", e=>{ if(e.key==="Enter") runScan(); });
loadHistory();