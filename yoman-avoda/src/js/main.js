// נקודת הכניסה: חיבור למאגר, לשוניות, ניווט, שחזור טופס פתוח אחרי עדכון גרסה
import { state, connect, onChange } from "./store.js";
import { $, $$ } from "./util.js";
import { renderToday } from "./view-today.js";
import { renderPeople } from "./view-people.js";
import { renderReports } from "./view-reports.js";
import { renderExport } from "./view-export.js";
import { openSettings } from "./settings.js";
import { openReportForm, draftSnapshot } from "./form.js";
import { LAST } from "./share.js";
import { installCloud } from "./cloud.js";

if (__CLOUD__) installCloud();   // לינק רגיל (Vercel): אותו ממשק מאגר, בלי Claude

export const APP_VERSION = 1;
const VIEWS = { today: renderToday, people: renderPeople, reports: renderReports, export: renderExport };
let current = "today", arg = null;

export function nav(view, a){
  if (!VIEWS[view]) return; current = view; arg = a || null;
  $$("#tabs .tab").forEach(t => t.setAttribute("aria-selected", t.dataset.view === view));
  render(); arg = null;
}
function render(){
  const root = $("#view"); if (!root) return;
  if (!state.ready){ root.innerHTML = '<div class="empty">טוען…</div>'; return; }
  VIEWS[current](root, nav, arg);
  const n = state.people.filter(p => p.active !== false).length;
  const b = $("#badgePeople"); b.hidden = !n; b.textContent = n;
  const nb = $("#netBar");
  if (state.offline){ nb.hidden = false; $("#netMsg").textContent = state.db ? "המאגר לא נענה; הנתונים אולי לא עדכניים." : (__CLOUD__ ? "אין חיבור למאגר הנתונים; בדקו את הקליטה ונסו שוב." : "אין חיבור למאגר הנתונים; פותחים את הכלי מתוך Claude."); } else nb.hidden = true;
}

function boot(){
  $("#verLabel").textContent = "v" + APP_VERSION;
  $$("#tabs .tab").forEach(t => t.onclick = () => nav(t.dataset.view));
  $("#btnSettings").onclick = openSettings;
  onChange(() => { $("#app").classList.remove("skel"); render(); });
  render();
  connect().catch(() => { state.ready = true; state.offline = true; render(); });
  // קישור ישיר לטופס של היום: #new
  const route = () => {
    if (!/^#new$/.test(location.hash || "")) return;
    history.replaceState(null, "", location.pathname + location.search);
    const go = () => openReportForm(null, {});
    if (state.ready) go(); else { const off = onChange(() => { if (state.ready){ off(); go(); } }); }
  };
  window.addEventListener("hashchange", route); route();
  // עדכון גרסה בזמן שממלאים: הטופס הפתוח נשמר ומשוחזר
  const hot = window.claude && window.claude.hot;
  if (hot && typeof hot.snapshot === "function") hot.snapshot(() => ({ view: current, draft: draftSnapshot() }));
  if (hot && typeof hot.ready === "function") hot.ready(d => {
    if (!d) return; if (d.view && VIEWS[d.view]) nav(d.view);
    if (d.draft){ const go = () => openReportForm(d.draft.id ? state.reports.find(r => r.id === d.draft.id) || null : null, { draft: d.draft }); if (state.ready) go(); else { const off = onChange(() => { if (state.ready){ off(); go(); } }); } }
  });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
window.__avoda = { state, nav, LAST };
