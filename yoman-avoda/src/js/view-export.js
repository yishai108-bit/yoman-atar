// לשונית «ייצוא»: נוכחות חודשית (אקסל / PDF), כל יומני החודש ל-PDF, לפי אתר
import { state, sites } from "./store.js";
import { esc, isoDate, monthOf, monthName, monthDays, addMonths, fmtShort, dow, DAY_LETTERS } from "./util.js";
import { monthMatrix, matrixCsv, norm } from "./logic.js";
import { printMatrix, printReports } from "./print.js";
import { download } from "./share.js";

let month = "", site = "";
export function renderExport(root){
  if (!month) month = monthOf(isoDate());
  const allSites = sites(); if (site && !allSites.includes(site)) site = "";
  const days = monthDays(month); const mx = monthMatrix(state.reports, month, site, days);
  const monthReports = state.reports.filter(r => r.date.startsWith(month) && (!norm(site) || norm(r.site) === norm(site))).sort((a, b) => a.date.localeCompare(b.date));
  let h = `<div class="monthnav"><button type="button" class="ghost small" id="mPrev" aria-label="חודש קודם">›</button><span class="mname">${monthName(month)}</span><button type="button" class="ghost small" id="mNext" aria-label="חודש הבא" ${month >= monthOf(isoDate()) ? "disabled" : ""}>‹</button></div>`;
  if (allSites.length > 1) h += `<div class="filters" id="siteFilters"><button type="button" data-site="" aria-pressed="${!site}">כל האתרים</button>${allSites.map(s => `<button type="button" data-site="${esc(s)}" aria-pressed="${site === s}">${esc(s)}</button>`).join("")}</div>`;
  h += `<div class="stats"><div class="stat"><div class="v num">${mx.reports}</div><div class="k">יומנים</div></div><div class="stat"><div class="v num">${mx.reportDays.length}</div><div class="k">ימי דיווח</div></div><div class="stat"><div class="v num">${mx.rows.length}</div><div class="k">אנשים</div></div></div>`;
  if (!mx.reports){ h += `<div class="empty">אין יומנים ב${monthName(month)}${site ? " ב" + esc(site) : ""}.</div>`; }
  else {
    h += `<div class="sechead"><span>נוכחות חודשית · מי עבד כמה ימים</span></div>
      <div class="row2"><button type="button" class="ghost" id="xCsv">📊 אקסל (CSV)</button><button type="button" class="ghost" id="xPdf">🖨 טבלה ל-PDF</button></div>
      <p class="note" style="margin:0 0 10px;font-size:.8rem">שורה לכל אדם, עמודה לכל יום: 1 = עבד, 0 = לא עבד, ריק = לא דווח. מתאים לסיכום לקבלן.</p>
      <div class="mxwrap"><table class="t mx"><thead><tr><th>שם</th>${days.filter(d => mx.reportDays.includes(d)).map(d => `<th class="num">${Number(d.slice(8))}<br><small>${DAY_LETTERS[dow(d)]}</small></th>`).join("")}<th>עבד</th><th>לא</th></tr></thead><tbody>`;
    for (const p of mx.rows) h += `<tr><td class="nm">${esc(p.name)}${p.role === "operator" ? " <small>(מפעיל)</small>" : ""}${p.contractor ? `<br><small>${esc(p.contractor)}</small>` : ""}</td>${days.filter(d => mx.reportDays.includes(d)).map(d => `<td class="c ${p.days[d] || ""}">${p.days[d] === "in" ? "✓" : p.days[d] === "out" ? "✕" : ""}</td>`).join("")}<td class="num"><b>${p.present}</b></td><td class="num">${p.absent || ""}</td></tr>`;
    h += `<tr class="tot"><td>סה״כ עבדו</td>${days.filter(d => mx.reportDays.includes(d)).map(d => `<td class="num">${mx.perDay[d]}</td>`).join("")}<td></td><td></td></tr></tbody></table></div>
      <div class="sechead" style="margin-top:16px"><span>כל יומני החודש</span><span>${monthReports.length}</span></div>
      <div class="row2"><button type="button" class="ghost" id="xAll">🖨 כל היומנים ל-PDF (${monthReports.length})</button></div>
      <p class="note" style="font-size:.8rem">דף לכל יום, במבנה הפנקס: ${monthReports.map(r => fmtShort(r.date)).join(", ")}.</p>`;
  }
  root.innerHTML = h;
  root.querySelector("#mPrev").onclick = () => { month = addMonths(month, -1); renderExport(root); };
  root.querySelector("#mNext").onclick = () => { month = addMonths(month, 1); renderExport(root); };
  root.querySelectorAll("[data-site]").forEach(b => b.onclick = () => { site = b.dataset.site; renderExport(root); });
  const c = root.querySelector("#xCsv"); if (c) c.onclick = () => download("נוכחות-" + month + (site ? "-" + site : "") + ".csv", matrixCsv(mx), "text/csv");
  const p = root.querySelector("#xPdf"); if (p) p.onclick = () => printMatrix(mx);
  const a = root.querySelector("#xAll"); if (a) a.onclick = () => printReports(monthReports.map(r => r.id));
}
