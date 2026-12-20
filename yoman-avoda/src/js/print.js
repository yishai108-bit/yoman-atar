// דוח להדפסה / PDF: יומן העבודה במבנה הפנקס (1. פועלים, 2. כמויות, 3. מפעילים, 4. כלי צמ״ה, 5. הערות, חתימה), ומטריצת נוכחות לחודש
import { state } from "./store.js";
import { PRINT_CSS } from "./print-css.js";
import { esc, fmtDate, isoDate, monthName, dow, DAY_LETTERS, toast } from "./util.js";
import { attendance, ROLES, STATUS } from "./logic.js";
import { openDoc } from "./share.js";

const head = sub => `<div class="ph"><div class="brand">BELECTRIC<small>${esc(sub)}</small></div><div class="co">רח׳ הקוצר 20, באר שבע · www.belectric.com</div></div>`;
const peopleTable = (rows, blankRows) => {
  let h = `<table><thead><tr><th style="width:7mm">#</th><th>שם</th><th>קבלן</th><th style="width:18mm">נוכחות</th><th style="width:34%">הערות</th></tr></thead><tbody>`;
  rows.forEach((p, i) => { h += `<tr><td class="n">${i + 1}</td><td>${esc(p.name)}</td><td>${esc(p.contractor || "")}</td><td class="st ${p.s}">${STATUS[p.s] || ""}</td><td>${esc(p.note || "")}</td></tr>`; });
  for (let i = rows.length; i < blankRows; i++) h += `<tr><td class="n">${i + 1}</td><td>&nbsp;</td><td></td><td></td><td></td></tr>`;
  return h + `</tbody></table>`;
};
export function reportHtml(r){
  const blank = !r.id; const a = attendance(r);
  const workers = a.rows.filter(p => p.role !== "operator"), ops = a.rows.filter(p => p.role === "operator");
  const hdr = [["פרויקט", r.site], ["תאריך", blank ? "" : fmtDate(r.date)], ["מחלקה", r.department], ["משימה", r.task, 2], ["שם ר״צ בלקטריק", r.leadBel], ["שם ר״צ קבלן", r.leadCon]];
  let h = `<section class="pform">${head("יומן עבודה")}<h1>יומן עבודה${blank ? "" : " · " + esc(r.site || "")}</h1>
    <div class="hdr">${hdr.map(([l, v, s]) => `<div class="${s === 2 ? "span2" : ""}"><b>${l}:</b> ${esc(v || "")}</div>`).join("")}</div>
    <h2>1. דיווח פועלים${blank ? "" : ` <span style="font-weight:400;color:#555">· עבדו ${workers.filter(p => p.s === "in").length}, לא עבדו ${workers.filter(p => p.s === "out").length}</span>`}</h2>${peopleTable(workers, blank ? 10 : Math.max(workers.length, 1))}
    <h2>2. כמויות</h2><table><thead><tr><th>סוג אלמנט / עבודה</th><th style="width:30mm">כמות</th></tr></thead><tbody>${(r.quantities || []).map(x => `<tr><td>${esc(x.type)}</td><td>${esc(x.qty)}</td></tr>`).join("") || `<tr><td>&nbsp;</td><td></td></tr>`}${blank ? "<tr><td>&nbsp;</td><td></td></tr>".repeat(5) : ""}</tbody></table>
    <h2>3. דיווח מפעילים${blank ? "" : ` <span style="font-weight:400;color:#555">· עבדו ${ops.filter(p => p.s === "in").length}, לא עבדו ${ops.filter(p => p.s === "out").length}</span>`}</h2>${peopleTable(ops, blank ? 5 : Math.max(ops.length, 1))}
    <h2>4. כלי צמ״ה</h2><table><thead><tr><th style="width:7mm">#</th><th>מס׳ רישוי</th><th>שם המפעיל</th></tr></thead><tbody>${(r.equipment || []).map((x, i) => `<tr><td class="n">${i + 1}</td><td style="direction:ltr;text-align:right">${esc(x.plate)}</td><td>${esc(x.operator)}</td></tr>`).join("") || `<tr><td class="n">1</td><td>&nbsp;</td><td></td></tr>`}${blank ? "<tr><td></td><td>&nbsp;</td><td></td></tr>".repeat(3) : ""}</tbody></table>
    <h2>5. הערות</h2><div class="lines">${esc(r.notes || "")}</div>
    <div class="psig"><span><b>שם ר״צ קבלן:</b> ${esc(r.signer || r.leadCon || "")}</span><span><b>חתימה:</b> ${r.signature ? `<img src="${r.signature}" alt="חתימה">` : `<span class="ln">&nbsp;</span>`}</span><span><b>תאריך:</b> ${blank ? "" : fmtDate(r.date)}</span></div>
    <div class="ft"><span>יומן עבודה · BELECTRIC</span><span>${blank ? "" : "נשמר במערכת " + fmtDate((r.createdAt || "").slice(0, 10) || r.date) + " · הודפס " + fmtDate(isoDate())}</span></div></section>`;
  return h;
}
// מטריצת החודש (לרוחב): שורה לאדם, עמודה ליום
export function matrixHtml(mx){
  const days = mx.days;
  let h = `<section class="pform wide">${head("נוכחות חודשית")}<h1>נוכחות ${esc(monthName(mx.month))}${mx.site ? " · " + esc(mx.site) : ""}</h1>
    <p style="font-size:9.5pt;color:#444;margin:0 0 6px">V = עבד · X = לא עבד · ריק = לא דווח · ${mx.reports} יומנים ב-${mx.reportDays.length} ימים</p>
    <table class="mx"><thead><tr><th class="nm">שם</th><th class="nm">קבלן</th>${days.map(d => `<th class="${dow(d) === 6 ? "we" : ""}">${Number(d.slice(8))}<br>${DAY_LETTERS[dow(d)]}</th>`).join("")}<th>עבד</th><th>לא</th></tr></thead><tbody>`;
  for (const p of mx.rows) h += `<tr><td class="nm">${esc(p.name)}${p.role === "operator" ? " (מפעיל)" : ""}</td><td class="nm">${esc(p.contractor)}</td>${days.map(d => `<td class="${p.days[d] || ""}">${p.days[d] === "in" ? "V" : p.days[d] === "out" ? "X" : ""}</td>`).join("")}<td>${p.present}</td><td>${p.absent}</td></tr>`;
  h += `<tr class="tot"><td class="nm" colspan="2">סה״כ עבדו</td>${days.map(d => `<td>${mx.reportDays.includes(d) ? mx.perDay[d] : ""}</td>`).join("")}<td>${mx.rows.reduce((s, p) => s + p.present, 0)}</td><td>${mx.rows.reduce((s, p) => s + p.absent, 0)}</td></tr></tbody></table>
    <div class="ft"><span>יומן עבודה · BELECTRIC</span><span>הודפס ${fmtDate(isoDate())}</span></div></section>`;
  return h;
}
export function standaloneDoc(html, title){
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body><div class="bar"><button type="button" onclick="window.print()">🖨 הדפסה / שמירה כ-PDF</button><span>אפשר גם דרך תפריט הדפדפן: שיתוף ← הדפסה</span></div>${html}</body></html>`;
}
export function printReports(ids){
  const rs = ids.map(id => state.reports.find(r => r.id === id)).filter(Boolean); if (!rs.length){ toast("אין מה להדפיס", "bad"); return; }
  const title = rs.length === 1 ? "יומן עבודה " + (rs[0].site || "") + " " + fmtDate(rs[0].date) : "יומני עבודה " + fmtDate(rs[0].date) + "–" + fmtDate(rs[rs.length - 1].date) + " (" + rs.length + ")";
  return openDoc(standaloneDoc(rs.map(reportHtml).join(""), title), title);
}
export function printBlank(){ return openDoc(standaloneDoc(reportHtml({ site: "", att: {}, quantities: [], equipment: [], notes: "" }), "יומן עבודה (ריק)"), "יומן עבודה (ריק)"); }
export function printMatrix(mx){ const title = "נוכחות " + monthName(mx.month) + (mx.site ? " " + mx.site : ""); return openDoc(standaloneDoc(matrixHtml(mx), title), title); }
