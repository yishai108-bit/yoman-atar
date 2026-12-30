// עזרים: תאריכים, חודשים, בריחת HTML, מזהים
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const uid = (p = "") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const pad2 = n => String(n).padStart(2, "0");
// YYYY-MM-DD בזמן מקומי
export function isoDate(d = new Date()){ return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
export function parseDate(s){ if (!s) return null; const [y, m, d] = s.split("-").map(Number); if (!y || !m || !d) return null; return new Date(y, m - 1, d); }
export function fmtDate(s){ const d = parseDate(s); return d ? pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + "." + d.getFullYear() : "—"; }
// חותמת זמן ISO → «30.12.2026 09:15»
export function fmtStamp(iso){ const d = iso ? new Date(iso) : null; return d && !isNaN(d) ? pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + "." + d.getFullYear() + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) : ""; }
export function fmtShort(s){ const d = parseDate(s); return d ? d.getDate() + "." + (d.getMonth() + 1) : "—"; }
export function addDays(s, n){ const d = parseDate(s); d.setDate(d.getDate() + n); return isoDate(d); }
export const DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
export const DAY_LETTERS = ["א", "ב", "ג", "ד", "ה", "ו", "ש"];
export function dayName(s){ const d = parseDate(s); return d ? DAYS[d.getDay()] : ""; }
export function dow(s){ const d = parseDate(s); return d ? d.getDay() : 0; }
export const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
export const monthOf = s => (s || "").slice(0, 7);
export function monthName(m){ const [y, mo] = (m || "").split("-"); return mo ? MONTHS[Number(mo) - 1] + " " + y : ""; }
// כל הימים בחודש YYYY-MM
export function monthDays(m){ const [y, mo] = m.split("-").map(Number); const n = new Date(y, mo, 0).getDate(); return Array.from({ length: n }, (_, i) => y + "-" + pad2(mo) + "-" + pad2(i + 1)); }
export function addMonths(m, n){ const [y, mo] = m.split("-").map(Number); const d = new Date(y, mo - 1 + n, 1); return d.getFullYear() + "-" + pad2(d.getMonth() + 1); }
export function fmtNum(n){ return n === null || n === undefined || n === "" || isNaN(n) ? "—" : Number(n).toLocaleString("he-IL"); }
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function el(html){ const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export function toast(msg, kind = ""){
  let t = $("#toast"); if (!t){ t = el('<div id="toast" role="status" aria-live="polite"></div>'); document.body.appendChild(t); }
  t.textContent = msg; t.className = "show " + kind; clearTimeout(t._h); t._h = setTimeout(() => t.className = "", 2600);
}
export const LS = { get: k => { try { return localStorage.getItem("avoda." + k) || ""; } catch { return ""; } }, set: (k, v) => { try { localStorage.setItem("avoda." + k, v); } catch {} } };
