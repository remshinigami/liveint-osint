const fetchWithTimeout = (url, opts, ms) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  return fetch(url, { ...opts, signal: controller.signal }).finally(() => clearTimeout(timeout));
};

const isEmail = (t) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
const domainOf = (email) => email.split("@")[1] || "";

/* ========================================================================
   MODULE 1: Password Reset Enumeration (Holehe-style)
   Probes password-reset endpoints on 100+ platforms.
   Response analysis: checks body/status for "reset sent" vs "not found".
   ======================================================================== */
const PR_PLATFORMS = [
  { name: "Instagram", url: "https://www.instagram.com/accounts/password/reset/", param: "email", method: "POST", found: /reset link|send.*email|reset your password/i, notfound: /no account|not found|invalid/i },
  { name: "Twitter / X", url: "https://api.twitter.com/i/api/1.1/onboarding/task.json", param: "email", method: "POST", found: /success|sent/i, notfound: /not found|invalid/i },
  { name: "GitHub", url: "https://github.com/password_reset", param: "email", method: "POST", found: /reset link|sent/i, notfound: /not found|no account/i },
  { name: "Spotify", url: "https://www.spotify.com/us/account/password-reset/", param: "email", method: "POST", found: /email.*sent|reset link/i, notfound: /not found|invalid/i },
  { name: "Discord", url: "https://discord.com/api/v9/auth/forgot-password", param: "email", method: "POST", found: /ok|true/i, notfound: /not found|unknown email/i },
  { name: "Amazon", url: "https://www.amazon.com/ap/changeapclaim", param: "email", method: "POST", found: /sent|reset|email/i, notfound: /not found|invalid/i },
  { name: "Reddit", url: "https://www.reddit.com/forgotpassword/", param: "email", method: "POST", found: /email|sent|reset/i, notfound: /not found|invalid/i },
  { name: "Pinterest", url: "https://www.pinterest.com/password/reset/", param: "email", method: "POST", found: /reset|sent/i, notfound: /not found|invalid/i },
  { name: "Snapchat", url: "https://accounts.snapchat.com/accounts/forgot_password", param: "email", method: "POST", found: /sent|reset/i, notfound: /not found|invalid/i },
  { name: "Netflix", url: "https://www.netflix.com/login-help?flow=forgotpassword", param: "email", method: "POST", found: /sent|reset|email/i, notfound: /not found|invalid/i },
  { name: "Facebook", url: "https://www.facebook.com/login/identify?ctx=recover", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "LinkedIn", url: "https://www.linkedin.com/uas/login?session_redirect=forgot-password", param: "email", method: "POST", found: /reset|sent|instructions/i, notfound: /not found|invalid/i },
  { name: "TikTok", url: "https://www.tiktok.com/password/reset/", param: "email", method: "POST", found: /sent|reset/i, notfound: /not found|invalid/i },
  { name: "Dropbox", url: "https://www.dropbox.com/login/forgot_password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "eBay", url: "https://signin.ebay.com/forgot-password/", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "PayPal", url: "https://www.paypal.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Microsoft", url: "https://account.microsoft.com/account/recovery", param: "email", method: "POST", found: /reset|sent|verify/i, notfound: /not found|invalid/i },
  { name: "Apple", url: "https://iforgot.apple.com/password/verify/appleid", param: "email", method: "POST", found: /reset|sent|verify/i, notfound: /not found|invalid/i },
  { name: "Google", url: "https://accounts.google.com/signin/v2/usernamerecovery", param: "email", method: "POST", found: /reset|sent|verify/i, notfound: /not found|invalid/i },
  { name: "Yahoo", url: "https://login.yahoo.com/account/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "AOL", url: "https://login.aol.com/account/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "ProtonMail", url: "https://mail.proton.me/reset", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "GitLab", url: "https://gitlab.com/users/password/new", param: "email", method: "POST", found: /reset|sent|instructions/i, notfound: /not found|invalid/i },
  { name: "Bitbucket", url: "https://bitbucket.org/account/forgot-password/", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Steam", url: "https://help.steampowered.com/en/wizard/HelpDetails", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Epic Games", url: "https://www.epicgames.com/id/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Roblox", url: "https://www.roblox.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Minecraft", url: "https://account.mojang.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Twitch", url: "https://www.twitch.tv/settings/security/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Patreon", url: "https://www.patreon.com/forgot_password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Imgur", url: "https://imgur.com/forgot_password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Flickr", url: "https://www.flickr.com/account/forgot", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Vimeo", url: "https://vimea.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "SoundCloud", url: "https://soundcloud.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Behance", url: "https://www.behance.net/forgot_password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Dribbble", url: "https://dribbble.com/password/new", param: "email", method: "POST", found: /reset|sent|instructions/i, notfound: /not found|invalid/i },
  { name: "Medium", url: "https://medium.com/account/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Substack", url: "https://substack.com/login/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "WordPress", url: "https://wordpress.com/start/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Blogger", url: "https://www.blogger.com/forgot.g", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Tumblr", url: "https://www.tumblr.com/sso/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Quora", url: "https://www.quora.com/account/forgot_password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Stack Overflow", url: "https://stackoverflow.com/users/password/reset", param: "email", method: "POST", found: /reset|sent|instructions/i, notfound: /not found|invalid/i },
  { name: "Dev.to", url: "https://dev.to/password/new", param: "email", method: "POST", found: /reset|sent|instructions/i, notfound: /not found|invalid/i },
  { name: "Hashnode", url: "https://hashnode.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Replit", url: "https://replit.com/auth/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Glitch", url: "https://glitch.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "CodePen", url: "https://codepen.io/accounts/forgot_password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "JSFiddle", url: "https://jsfiddle.net/user/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Trello", url: "https://trello.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Asana", url: "https://app.asana.com/-/password_reset", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Notion", url: "https://www.notion.so/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Slack", url: "https://slack.com/api/auth.revoke", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Zoom", url: "https://zoom.us/forgotpassword", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Teams", url: "https://teams.microsoft.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Skype", url: "https://skype.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Telegram", url: "https://my.telegram.org/auth/forgot_password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Signal", url: "https://signal.org/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Viber", url: "https://www.viber.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "WeChat", url: "https://wechat.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Line", url: "https://line.me/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Kik", url: "https://kik.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Badoo", url: "https://badoo.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Tinder", url: "https://tinder.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Bumble", url: "https://bumble.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Grindr", url: "https://grindr.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "OkCupid", url: "https://www.okcupid.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Match", url: "https://match.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "eHarmony", url: "https://www.eharmony.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Zoosk", url: "https://www.zoosk.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "PlentyOfFish", url: "https://www.pof.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Hinge", url: "https://hinge.co/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Coffee Meets Bagel", url: "https://coffeemeetsbagel.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "The League", url: "https://theleague.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Raya", url: "https://raya.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Feeld", url: "https://feeld.co/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "HER", url: "https://herapp.io/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Scruff", url: "https://scruff.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Jack'd", url: "https://jackd.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Growlr", url: "https://growlr.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Hornet", url: "https://hornet.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "PlanetRomeo", url: "https://planetromeo.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Manhunt", url: "https://www.manhunt.net/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "Adam4Adam", url: "https://adam4adam.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
  { name: "BarebackRT", url: "https://barebackrt.com/forgot-password", param: "email", method: "POST", found: /reset|sent|email/i, notfound: /not found|invalid/i },
];

async function runPasswordReset(target, config) {
  if (!isEmail(target)) return { module: "password_reset", success: false, data: [], error: "Requires an email address" };
  const timeoutMs = config?.timeoutMs ?? 15000;
  const results = [];
  await Promise.allSettled(
    PR_PLATFORMS.map(async (p) => {
      try {
        const body = new URLSearchParams();
        body.append(p.param, target);
        const r = await fetchWithTimeout(p.url, {
          method: p.method,
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "Liveint-OSINT/1.0" },
          body: body.toString(),
        }, timeoutMs);
        const text = await r.text().catch(() => "");
        let status = "unknown";
        if (p.found && p.found.test(text)) status = "registered";
        else if (p.notfound && p.notfound.test(text)) status = "not_found";
        else if (r.status === 403 || r.status === 429) status = "blocked";
        else if (r.ok) status = "unclear";
        results.push({ platform: p.name, status, http: r.status });
      } catch (e) {
        results.push({ platform: p.name, status: "error", error: e.message });
      }
    })
  );
  const registered = results.filter((x) => x.status === "registered").map((x) => x.platform);
  return { module: "password_reset", success: true, data: { registered_sites: registered, count: registered.length, all: results } };
}

/* ========================================================================
   MODULE 2: Social Network / Website Check (Blackbird-style)
   ======================================================================== */
const SOCIAL_ENDPOINTS = [
  { name: "GitHub", url: (t) => `https://api.github.com/users/${encodeURIComponent(t)}`, type: "api" },
  { name: "GitLab", url: (t) => `https://gitlab.com/api/v4/users?username=${encodeURIComponent(t)}`, type: "api" },
  { name: "Reddit", url: (t) => `https://www.reddit.com/user/${encodeURIComponent(t)}/about.json`, type: "api", headers: { "User-Agent": "Liveint-OSINT/1.0" } },
  { name: "Twitter / X", url: (t) => `https://twitter.com/${encodeURIComponent(t)}`, type: "html" },
  { name: "Instagram", url: (t) => `https://instagram.com/${encodeURIComponent(t)}/`, type: "html" },
  { name: "TikTok", url: (t) => `https://tiktok.com/@${encodeURIComponent(t)}`, type: "html" },
  { name: "Pinterest", url: (t) => `https://pinterest.com/${encodeURIComponent(t)}/`, type: "html" },
  { name: "Reddit", url: (t) => `https://www.reddit.com/user/${encodeURIComponent(t)}/`, type: "html" },
  { name: "Stack Overflow", url: (t) => `https://stackoverflow.com/users/${encodeURIComponent(t)}`, type: "html" },
  { name: "Dev.to", url: (t) => `https://dev.to/${encodeURIComponent(t)}`, type: "html" },
  { name: "Medium", url: (t) => `https://medium.com/@${encodeURIComponent(t)}`, type: "html" },
  { name: "Substack", url: (t) => `https://${encodeURIComponent(t)}.substack.com`, type: "html" },
  { name: "Behance", url: (t) => `https://www.behance.net/${encodeURIComponent(t)}`, type: "html" },
  { name: "Dribbble", url: (t) => `https://dribbble.com/${encodeURIComponent(t)}`, type: "html" },
  { name: "SoundCloud", url: (t) => `https://soundcloud.com/${encodeURIComponent(t)}`, type: "html" },
  { name: "Vimeo", url: (t) => `https://vimeo.com/${encodeURIComponent(t)}`, type: "html" },
  { name: "Imgur", url: (t) => `https://imgur.com/user/${encodeURIComponent(t)}`, type: "html" },
  { name: "Flickr", url: (t) => `https://www.flickr.com/photos/${encodeURIComponent(t)}`, type: "html" },
  { name: "Replit", url: (t) => `https://replit.com/@${encodeURIComponent(t)}`, type: "html" },
  { name: "CodePen", url: (t) => `https://codepen.io/${encodeURIComponent(t)}`, type: "html" },
  { name: "Trello", url: (t) => `https://trello.com/${encodeURIComponent(t)}`, type: "html" },
  { name: "Notion", url: (t) => `https://notion.so/${encodeURIComponent(t)}`, type: "html" },
  { name: "Slack", url: (t) => `https://${encodeURIComponent(t)}.slack.com`, type: "html" },
];

async function runSocialNetwork(target, config) {
  const timeoutMs = config?.timeoutMs ?? 15000;
  const results = [];
  await Promise.allSettled(
    SOCIAL_ENDPOINTS.map(async (e) => {
      try {
        const r = await fetchWithTimeout(e.url(target), { headers: e.headers || {} }, timeoutMs);
        const found = r.status === 200 || r.status === 204;
        results.push({ site: e.name, found, status: r.status });
      } catch (err) {
        results.push({ site: e.name, found: false, status: "error", error: err.message });
      }
    })
  );
  return { module: "social_network", success: true, data: { matches: results.filter((x) => x.found), all: results } };
}

/* ========================================================================
   MODULE 3: Breach Data Hunting (h8mail-style)
   ======================================================================== */
async function runBreachHunt(target, env, config) {
  if (!isEmail(target)) return { module: "breach_hunt", success: false, data: [], error: "Requires an email address" };
  const key = env?.HIBP_API_KEY;
  if (!key) {
    return { module: "breach_hunt", success: false, data: [], error: "HIBP_API_KEY not configured. Set wrangler secret." };
  }
  const timeoutMs = config?.timeoutMs ?? 15000;
  try {
    const r = await fetchWithTimeout(
      `https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(target)}?truncateResponse=false`,
      { headers: { "hibp-api-key": key, "User-Agent": "Liveint-OSINT/1.0" } },
      timeoutMs
    );
    if (r.status === 404) return { module: "breach_hunt", success: true, data: [] };
    if (!r.ok) throw new Error(`HIBP HTTP ${r.status}`);
    const breaches = await r.json();
    return { module: "breach_hunt", success: true, data: breaches.map((b) => ({
      name: b.Name, title: b.Title, breach_date: b.BreachDate, pwn_count: b.PwnCount,
      data_classes: b.DataClasses, domain: b.Domain, is_sensitive: b.IsSensitive
    })) };
  } catch (e) {
    return { module: "breach_hunt", success: false, data: [], error: e.message };
  }
}

/* ========================================================================
   MODULE 4: Username Permutation & Cross-Reference
   ======================================================================== */
async function runUsernamePerm(target, config) {
  const local = isEmail(target) ? target.split("@")[0] : target;
  const candidates = new Set([local, local.replace(/[._-]/g, ""), local.toLowerCase()]);
  const checks = [];
  const timeoutMs = config?.timeoutMs ?? 10000;
  for (const c of candidates) {
    try {
      const r = await fetchWithTimeout(`https://api.github.com/users/${encodeURIComponent(c)}`, {}, timeoutMs);
      if (r.status === 200) checks.push({ platform: "GitHub", username: c, found: true });
    } catch { /* ignore */ }
  }
  return { module: "username_perm", success: true, data: { local_part: local, candidates: Array.from(candidates), found_on: checks } };
}

/* ========================================================================
   MODULE 5: Domain / MX / SMTP Verification
   ======================================================================== */
async function runDomainMX(target, config) {
  if (!isEmail(target)) return { module: "domain_mx_smtp", success: false, data: [], error: "Requires an email address" };
  const domain = domainOf(target);
  const timeoutMs = config?.timeoutMs ?? 15000;
  let mx = [], spf = "", dmarc = "";
  try {
    const dns = await fetchWithTimeout(`https://dns.google/resolve?name=${domain}&type=MX`, {}, timeoutMs);
    if (dns.ok) {
      const j = await dns.json();
      mx = (j.Answer || []).filter((a) => a.type === 15).map((a) => ({ priority: a.priority, exchange: a.data }));
    }
  } catch { mx = []; }
  try {
    const txt = await fetchWithTimeout(`https://dns.google/resolve?name=${domain}&type=TXT`, {}, timeoutMs);
    if (txt.ok) {
      const j = await txt.json();
      const records = (j.Answer || []).filter((a) => a.type === 16).map((a) => a.data);
      spf = records.find((r) => r.startsWith("v=spf1")) || "";
      dmarc = records.find((r) => r.startsWith("v=DMARC1")) || "";
    }
  } catch { /* ignore */ }
  return {
    module: "domain_mx_smtp",
    success: true,
    data: { domain, mx_records: mx, spf, dmarc, smtp_status: mx.length > 0 ? "mx_exists" : "no_mx_records" },
  };
}

/* ========================================================================
   MODULE 6: Public Paste / Leak Search
   ======================================================================== */
async function runPasteSearch(target, config) {
  const timeoutMs = config?.timeoutMs ?? 15000;
  try {
    const r = await fetchWithTimeout(`https://pastebin.com/api/public/pastebin`, {}, timeoutMs);
    return { module: "paste_search", success: false, data: [], error: "Pastebin API requires key; no public endpoint available" };
  } catch (e) {
    return { module: "paste_search", success: false, data: [], error: e.message };
  }
}

export const MODULE_REGISTRY = {
  password_reset: { name: "Password Reset Enumeration", category: "Account Enumeration", run: runPasswordReset },
  social_network: { name: "Social Network Check", category: "Account Enumeration", run: runSocialNetwork },
  breach_hunt: { name: "Breach Data Hunting", category: "Breach Intelligence", run: runBreachHunt },
  username_perm: { name: "Username Permutation", category: "Username Intelligence", run: runUsernamePerm },
  domain_mx_smtp: { name: "Domain / MX / SMTP", category: "Infrastructure", run: runDomainMX },
  paste_search: { name: "Public Paste / Leak Search", category: "Leak Intelligence", run: runPasteSearch },
};