// לשונית «דוחות»: כל היומנים שנשמרו לפי חודש; צפייה, עריכה, ייצוא, מחיקה
import { state, deleteReport } from "./store.js";
import { esc, fmtDate, fmtStamp, dayName, monthName, monthOf, toast } from "./util.js";
import { attendance, counts, whatsappText, reportCsv, STATUS } from "./logic.js";
import { openSheet, closeSheet, confirmBox } from "./sheet.js";
import { printReports, printBlank } from "./print.js";
import { copyText, download } from "./share.js";
import { openReportForm } from "./form.js";

export function renderReports(root, nav, openId){
  const list = state.reports.slice().sort((a, b) => (b.date + (b.createdAt || "")).localeCompare(a.date + (a.createdAt || "")));
  let h = `<div class="row2"><button type="button" class="ghost" id="blankForm">🖨 טופס ריק להדפסה</button><button type="button" class="ghost" data-go="export">⬇ ייצוא חודשי</button></div>`;
  if (!list.length) h += `<div class="empty">עוד לא נשמרו יומנים. כל יומן שנשמר נשאר כאן: לצפייה, ל-PDF, לאקסל ולוואטסאפ.</div>`;
  let month = "";
  list.forEach((r, i) => {
    const m = monthOf(r.date); if (m !== month){ month = m; h += `<div class="sechead"><span>${monthName(m)}</span><span>${list.filter(x => monthOf(x.date) === m).length}</span></div><div class="list" style="margin-bottom:10px">`; }
    const c = counts(r);
    h += `<button type="button" class="rec ${c.absent ? "warn" : "ok"}" data-open="${r.id}"><div class="ttl">${esc(r.site || "—")} <small style="font-weight:400;color:var(--ink3)">${dayName(r.date)}</small></div>
      <div class="meta"><span class="num">${fmtDate(r.date)}</span>${r.task ? `<span>${esc(r.task)}</span>` : ""}<span><b style="color:var(--sage)">${c.present} עבדו</b>${c.absent ? ` · <b style="color:var(--clay)">${c.absent} לא</b>` : ""}</span>${r.leadCon ? `<span>${esc(r.leadCon)}</span>` : ""}${r.byName ? `<span style="color:var(--ink3)">✎ ${esc(r.byName)}</span>` : ""}</div>
      <div class="side"><span class="chip ${r.signature ? "c-ok" : "c-grey"}">${r.signature ? "חתום" : "בלי חתימה"}</span></div></button>`;
    const next = list[i + 1]; if (!next || monthOf(next.date) !== m) h += `</div>`;
  });
  root.innerHTML = h;
  root.querySelector("#blankForm").onclick = () => printBlank();
  root.querySelector("[data-go]").onclick = () => nav("export");
  root.querySelectorAll("[data-open]").forEach(b => b.onclick = () => showReport(b.dataset.open));
  if (openId && state.reports.find(r => r.id === openId)) showReport(openId);
}

export function showReport(id){
  const r = state.reports.find(x => x.id === id); if (!r) return;
  const a = attendance(r);
  const grp = (rows, label) => rows.length ? `<div class="sechead" style="margin:10px 2px 4px"><span>${label}</span><span>${rows.length}</span></div><table class="t"><tbody>${rows.map(p => `<tr><td class="vmark ${p.s === "in" ? "ok" : "bad"}">${p.s === "in" ? "✓" : "✕"}</td><td>${esc(p.name)}${p.role === "operator" ? ' <span class="chip c-info">מפעיל</span>' : ""}</td><td style="color:var(--ink3)">${esc(p.contractor || "")}</td><td style="color:var(--ink3)">${esc(p.note || "")}</td></tr>`).join("")}</tbody></table>` : "";
  let h = `<h2>${esc(r.site || "")} <small style="font-size:.8rem;color:var(--ink3)">${dayName(r.date)} ${fmtDate(r.date)}</small></h2>
    <p class="note">${[r.department && "מחלקה: " + esc(r.department), r.task && "משימה: " + esc(r.task), r.leadBel && "ר״צ בלקטריק: <b>" + esc(r.leadBel) + "</b>", r.leadCon && "ר״צ קבלן: <b>" + esc(r.leadCon) + "</b>"].filter(Boolean).join(" · ") || "בלי פרטי כותרת"}</p>
    <div class="stats" style="margin-top:10px"><div class="stat ok"><div class="v num">${a.present.length}</div><div class="k">עבדו</div></div><div class="stat ${a.absent.length ? "bad" : "ok"}"><div class="v num">${a.absent.length}</div><div class="k">לא עבדו</div></div><div class="stat"><div class="v num">${(r.equipment || []).length}</div><div class="k">כלי צמ״ה</div></div></div>
    ${grp(a.present, "עבדו")}${grp(a.absent, "לא עבדו")}${!a.rows.length ? `<p class="note">לא סומנה נוכחות.</p>` : ""}
    ${(r.quantities || []).length ? `<div class="sechead" style="margin:10px 2px 4px"><span>כמויות</span></div><table class="t"><tbody>${r.quantities.map(x => `<tr><td>${esc(x.type)}</td><td class="num">${esc(x.qty)}</td></tr>`).join("")}</tbody></table>` : ""}
    ${(r.equipment || []).length ? `<div class="sechead" style="margin:10px 2px 4px"><span>כלי צמ״ה</span></div><table class="t"><tbody>${r.equipment.map(x => `<tr><td class="num">${esc(x.plate)}</td><td>${esc(x.operator)}</td></tr>`).join("")}</tbody></table>` : ""}
    ${r.notes ? `<p class="note" style="margin-top:10px"><b>הערות:</b> ${esc(r.notes).replace(/\n/g, "<br>")}</p>` : ""}
    ${r.signature ? `<p class="note"><b>חתימת ר״צ קבלן${r.signer ? " (" + esc(r.signer) + ")" : ""}:</b><br><img src="${r.signature}" alt="חתימה" style="height:60px;border-bottom:1px solid var(--line)"></p>` : ""}
    ${r.byName ? `<p class="note" style="margin-top:8px">נשמר על ידי <b>${esc(r.byName)}</b>${r.updatedAt ? " · " + esc(fmtStamp(r.updatedAt)) : ""}</p>` : ""}
    <div class="sechead" style="margin-top:14px"><span>ייצוא</span></div>
    <div class="row2"><button type="button" class="ghost" id="xPdf">🖨 PDF</button><button type="button" class="ghost" id="xWa">💬 וואטסאפ</button><button type="button" class="ghost" id="xCsv">📊 אקסל (CSV)</button></div>
    <div id="waBox" hidden><textarea id="waText" rows="8" readonly style="font-size:.86rem"></textarea><div class="row2" style="margin-top:6px"><button type="button" class="ghost" id="waCopy">📋 העתקה</button><a class="ghost" id="waLink" href="#" target="_blank" rel="noopener">פתיחה בוואטסאפ</a></div></div>
    <div class="row2"><button type="button" class="add" id="xEdit" style="margin:0;flex:1" ${state.canWrite ? "" : "disabled"}>✎ עריכה</button><button type="button" class="del" id="xDel" ${state.canWrite ? "" : "disabled"}>מחיקה</button></div>`;
  const sh = openSheet(h);
  sh.querySelector("#xPdf").onclick = () => printReports([r.id]);
  sh.querySelector("#xCsv").onclick = () => download("יומן-עבודה-" + (r.site || "") + "-" + r.date + ".csv", reportCsv(r), "text/csv");
  const text = whatsappText(r, fmtDate);
  sh.querySelector("#xWa").onclick = () => { const box = sh.querySelector("#waBox"); box.hidden = false; const ta = sh.querySelector("#waText"); ta.value = text; sh.querySelector("#waLink").href = "https://wa.me/?text=" + encodeURIComponent(text); copyText(text); ta.focus(); ta.select(); };
  sh.querySelector("#waCopy").onclick = () => copyText(text);
  sh.querySelector("#xEdit").onclick = () => { closeSheet(); openReportForm(r, {}); };
  sh.querySelector("#xDel").onclick = async () => { if (await confirmBox("למחוק את היומן של " + fmtDate(r.date) + " ב" + (r.site || "") + "?", { ok: "מחק", danger: true })){ try { await deleteReport(r.id); closeSheet(); toast("נמחק"); } catch { toast("נכשל", "bad"); } } };
}
