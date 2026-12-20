// לשונית «היום»: היומן של היום לכל אתר (מלא / חסר), השבוע במבט אחד, כניסה לטופס
import { state, sites } from "./store.js";
import { esc, isoDate, fmtDate, fmtShort, dayName, addDays, dow, DAY_LETTERS, LS } from "./util.js";
import { counts, reportFor, peopleForSite, norm } from "./logic.js";
import { openReportForm } from "./form.js";
import { showReport } from "./view-reports.js";
import { printReports } from "./print.js";

let siteFilter = "";
export function renderToday(root, nav){
  const today = isoDate(); const allSites = sites();
  if (!siteFilter) siteFilter = LS.get("site") && allSites.includes(LS.get("site")) ? LS.get("site") : (allSites[0] || "");
  if (siteFilter && !allSites.includes(siteFilter)) siteFilter = allSites[0] || "";
  const can = state.canWrite ? "" : "disabled";
  let h = allSites.length > 1 ? `<div class="filters" id="siteFilters">${allSites.map(s => `<button type="button" data-site="${esc(s)}" aria-pressed="${siteFilter === s}">${esc(s)}</button>`).join("")}</div>` : "";
  if (!state.people.length && !state.reports.length){
    h += `<div class="sechead"><span>${dayName(today)} ${fmtDate(today)}</span></div>
      <button type="button" class="add" id="btnNew" ${can}>📋 יומן עבודה להיום</button>
      <div class="empty">ממלאים בטלפון במקום הפנקס: מי עבד ומי לא מתוך רשימת הצוות, כמויות, כלי צמ״ה, הערות וחתימת ר״צ הקבלן.<br>הצוות נבנה מתוך היומן הראשון (או מראש בלשונית «צוות»). אחר כך: PDF, אקסל ווואטסאפ.</div>
      <div class="row2"><button type="button" class="ghost" data-go="people" ${can}>＋ בניית רשימת הצוות</button></div>`;
    root.innerHTML = h; root.querySelector("#btnNew").onclick = () => openReportForm(null, { date: today }); root.querySelector("[data-go]").onclick = () => nav("people"); return;
  }
  const site = siteFilter; const rToday = reportFor(state.reports, today, site);
  const team = peopleForSite(state.people, site).length;
  h += `<div class="sechead"><span>${dayName(today)} ${fmtDate(today)}</span><span>${esc(site || "כל האתרים")} · ${team} בצוות</span></div>`;
  if (rToday){
    const c = counts(rToday);
    h += `<div class="stats"><div class="stat ok"><div class="v num">${c.present}</div><div class="k">עבדו היום</div></div><div class="stat ${c.absent ? "bad" : "ok"}"><div class="v num">${c.absent}</div><div class="k">לא עבדו</div></div><div class="stat ${team - c.total > 0 ? "warn" : "ok"}"><div class="v num">${Math.max(0, team - c.total)}</div><div class="k">לא סומנו</div></div></div>
      <button type="button" class="add" id="btnOpen">📄 היומן של היום${rToday.signature ? " · חתום" : " · בלי חתימה"}</button>
      <div class="row2"><button type="button" class="ghost" id="btnEdit" ${can}>✎ עדכון</button><button type="button" class="ghost" id="btnPdf">🖨 PDF</button></div>`;
  } else {
    h += `<button type="button" class="add" id="btnNew" ${can}>📋 יומן עבודה להיום</button>
      <p class="note" style="text-align:center;margin:0 0 12px">עוד לא מולא יומן להיום${site ? " ב" + esc(site) : ""}.</p>`;
  }
  // השבוע: ראשון–שבת, מה מולא
  const start = addDays(today, -dow(today));
  h += `<div class="sechead"><span>השבוע</span><span>${fmtShort(start)}–${fmtShort(addDays(start, 6))}</span></div><div class="week">`;
  for (let i = 0; i < 7; i++){
    const d = addDays(start, i); const r = reportFor(state.reports, d, site); const c = r ? counts(r) : null; const future = d > today;
    h += `<button type="button" class="day ${r ? "has" : future ? "future" : ""} ${d === today ? "today" : ""}" data-day="${d}" ${future && !r ? "disabled" : ""}><span class="dl">${DAY_LETTERS[i]}</span><span class="dn num">${Number(d.slice(8))}</span><span class="dc">${c ? c.present : future ? "" : "–"}</span></button>`;
  }
  h += `</div><p class="note" style="font-size:.76rem;margin:4px 2px 12px">המספר = כמה עבדו. לחיצה על יום שעבר בלי יומן פותחת טופס לאותו יום.</p>`;
  // יומנים אחרונים
  const recent = state.reports.filter(r => !site || norm(r.site) === norm(site)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  if (recent.length){
    h += `<div class="sechead"><span>יומנים אחרונים</span><button type="button" class="link" data-go="reports" style="padding:0;min-height:32px">הכול</button></div><div class="list">`;
    for (const r of recent){ const c = counts(r); h += `<button type="button" class="rec ${c.absent ? "warn" : "ok"}" data-open="${r.id}"><div class="ttl">${dayName(r.date)} <span class="num">${fmtDate(r.date)}</span></div><div class="meta">${r.task ? `<span>${esc(r.task)}</span>` : ""}<span><b style="color:var(--sage)">${c.present} עבדו</b>${c.absent ? ` · <b style="color:var(--clay)">${c.absent} לא</b>` : ""}</span></div><div class="side"><span class="chip ${r.signature ? "c-ok" : "c-grey"}">${r.signature ? "חתום" : "בלי חתימה"}</span></div></button>`; }
    h += `</div>`;
  }
  root.innerHTML = h;
  root.querySelectorAll("[data-site]").forEach(b => b.onclick = () => { siteFilter = b.dataset.site; LS.set("site", siteFilter); renderToday(root, nav); });
  const bn = root.querySelector("#btnNew"); if (bn) bn.onclick = () => openReportForm(null, { date: today, site });
  const bo = root.querySelector("#btnOpen"); if (bo) bo.onclick = () => showReport(rToday.id);
  const be = root.querySelector("#btnEdit"); if (be) be.onclick = () => openReportForm(rToday, {});
  const bp = root.querySelector("#btnPdf"); if (bp) bp.onclick = () => printReports([rToday.id]);
  root.querySelectorAll("[data-go]").forEach(b => b.onclick = () => nav(b.dataset.go));
  root.querySelectorAll("[data-open]").forEach(b => b.onclick = () => showReport(b.dataset.open));
  root.querySelectorAll("[data-day]").forEach(b => b.onclick = () => { const d = b.dataset.day; const r = reportFor(state.reports, d, site); if (r) showReport(r.id); else if (state.canWrite) openReportForm(null, { date: d, site }); });
}
