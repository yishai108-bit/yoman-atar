// לשונית «צוות»: רשימת הפועלים והמפעילים, הוספה / עריכה / השבתה, לפי אתר וקבלן
import { state, savePerson, deletePerson, personById, sites, contractors, datalist } from "./store.js";
import { esc, fmtDate, toast } from "./util.js";
import { ROLES, fullName, monthMatrix } from "./logic.js";
import { openSheet, closeSheet, confirmBox } from "./sheet.js";
import { isoDate, monthDays, monthOf } from "./util.js";

let showInactive = false;
export function renderPeople(root, nav, focusId){
  const all = state.people.slice().sort((a, b) => (a.role === "operator") - (b.role === "operator") || fullName(a).localeCompare(fullName(b), "he"));
  const list = all.filter(p => showInactive || p.active !== false); const inactive = all.length - all.filter(p => p.active !== false).length;
  const mx = monthMatrix(state.reports, monthOf(isoDate()), "", monthDays(monthOf(isoDate())));
  let h = `<button type="button" class="add" id="btnAdd" ${state.canWrite ? "" : "disabled"}>＋ הוספת פועל / מפעיל</button>`;
  if (!all.length) h += `<div class="empty">הרשימה ריקה. מוסיפים כל פועל ומפעיל שעובד באתר: שם, תפקיד, קבלן ואתר. ביומן היומי מסמנים לכל אחד «עבד» / «לא עבד».<br><small>בלי מספרי תעודת זהות.</small></div>`;
  for (const role of ["worker", "operator"]){
    const items = list.filter(p => (p.role || "worker") === role); if (!items.length) continue;
    h += `<div class="sechead"><span>${ROLES[role].plural}</span><span>${items.length}</span></div><div class="list">`;
    for (const p of items){
      const m = mx.rows.find(x => x.id === p.id);
      const meta = [p.contractor && `<span>${esc(p.contractor)}</span>`, p.site && `<span>${esc(p.site)}</span>`, m && `<span>החודש: <b style="color:var(--sage)">${m.present}</b> ימים${m.absent ? ` · <b style="color:var(--clay)">${m.absent}</b> לא` : ""}</span>`, p.active === false && `<span>לא פעיל</span>`].filter(Boolean);
      h += `<button type="button" class="rec ${p.active === false ? "" : "ok"}" data-p="${p.id}"><div class="ttl">${esc(fullName(p))}</div><div class="meta">${meta.join("")}</div><div class="side">${p.phone ? `<span class="chip c-grey num">${esc(p.phone)}</span>` : ""}</div></button>`;
    }
    h += `</div>`;
  }
  if (inactive) h += `<div class="row2" style="margin-top:12px"><button type="button" class="ghost" id="togInactive">${showInactive ? "הסתרת" : "הצגת"} ${inactive} לא פעילים</button></div>`;
  root.innerHTML = h;
  root.querySelector("#btnAdd").onclick = () => editPerson(null);
  const tg = root.querySelector("#togInactive"); if (tg) tg.onclick = () => { showInactive = !showInactive; renderPeople(root, nav); };
  root.querySelectorAll("[data-p]").forEach(b => b.onclick = () => editPerson(personById(b.dataset.p)));
  if (focusId && personById(focusId)) editPerson(personById(focusId));
}

export function editPerson(p){
  const isNew = !p; p = p || { role: "worker", first: "", last: "", contractor: contractors().length === 1 ? contractors()[0] : "", site: sites().length === 1 ? sites()[0] : "", phone: "", note: "", active: true };
  const can = state.canWrite ? "" : "disabled";
  const sh = openSheet(`<h2>${isNew ? "פועל / מפעיל חדש" : esc(fullName(p))}</h2>
    <div class="f"><label>תפקיד</label><div class="opts"><button type="button" class="opt" data-role="worker" aria-pressed="${p.role !== "operator"}">פועל</button><button type="button" class="opt" data-role="operator" aria-pressed="${p.role === "operator"}">מפעיל<small style="display:block;font-weight:400;font-size:.76rem">כלי צמ״ה</small></button></div></div>
    <div class="grid2"><div class="f"><label>שם פרטי</label><input type="text" id="pFirst" value="${esc(p.first || "")}" ${can}></div><div class="f"><label>שם משפחה</label><input type="text" id="pLast" value="${esc(p.last || "")}" ${can}></div></div>
    <div class="grid2"><div class="f"><label>קבלן / חברה</label><input type="text" id="pCon" value="${esc(p.contractor || "")}" list="conOpts" ${can}>${datalist("conOpts", contractors())}</div><div class="f"><label>אתר</label><input type="text" id="pSite" value="${esc(p.site || "")}" list="siteOpts" placeholder="ריק = כל האתרים" ${can}>${datalist("siteOpts", sites())}</div></div>
    <div class="grid2"><div class="f"><label>טלפון (לא חובה)</label><input type="tel" id="pPhone" value="${esc(p.phone || "")}" ${can}></div><div class="f"><label>פעיל</label><div class="opts"><button type="button" class="opt" data-act="1" aria-pressed="${p.active !== false}">כן</button><button type="button" class="opt" data-act="0" aria-pressed="${p.active === false}">לא</button></div></div></div>
    <div class="f"><label>הערה (עובדות תפעוליות בלבד)</label><input type="text" id="pNote" value="${esc(p.note || "")}" placeholder="למשל: נהג טנדר, מגיע מבאר שבע" ${can}></div>
    <p class="note">בלי מספר תעודת זהות.${!isNew && p.createdAt ? " נוסף " + fmtDate(p.createdAt.slice(0, 10)) + "." : ""}</p>
    <button type="button" class="add" id="pSave" ${can}>${isNew ? "הוספה" : "שמירה"}</button>
    ${isNew ? "" : `<div class="row2"><button type="button" class="del" id="pDel" ${can}>מחיקה מהרשימה</button></div>`}`);
  let role = p.role === "operator" ? "operator" : "worker", active = p.active !== false;
  sh.querySelectorAll("[data-role]").forEach(b => b.onclick = () => { role = b.dataset.role; sh.querySelectorAll("[data-role]").forEach(x => x.setAttribute("aria-pressed", x.dataset.role === role)); });
  sh.querySelectorAll("[data-act]").forEach(b => b.onclick = () => { active = b.dataset.act === "1"; sh.querySelectorAll("[data-act]").forEach(x => x.setAttribute("aria-pressed", (x.dataset.act === "1") === active)); });
  sh.querySelector("#pSave").onclick = async () => {
    const first = sh.querySelector("#pFirst").value.trim(), last = sh.querySelector("#pLast").value.trim();
    if (!first && !last){ toast("צריך שם", "bad"); sh.querySelector("#pFirst").focus(); return; }
    const dup = state.people.find(x => x.id !== p.id && fullName(x) === fullName({ first, last }) && (x.contractor || "") === sh.querySelector("#pCon").value.trim());
    if (dup && !(await confirmBox("כבר יש " + fullName(dup) + " ברשימה. להוסיף בכל זאת?", { ok: "להוסיף" }))) return;
    try { await savePerson({ ...p, first, last, role, active, contractor: sh.querySelector("#pCon").value.trim(), site: sh.querySelector("#pSite").value.trim(), phone: sh.querySelector("#pPhone").value.trim(), note: sh.querySelector("#pNote").value.trim() }); closeSheet(); toast(isNew ? "נוסף לצוות" : "נשמר"); }
    catch (e){ toast("השמירה נכשלה: " + (e.message || e), "bad"); }
  };
  const del = sh.querySelector("#pDel"); if (del) del.onclick = async () => { if (await confirmBox("למחוק את " + fullName(p) + " מהרשימה? היומנים שכבר נשמרו נשארים עם השם. אפשר במקום זה לסמן «לא פעיל».", { ok: "מחק", danger: true })){ try { await deletePerson(p.id); closeSheet(); toast("נמחק"); } catch { toast("נכשל", "bad"); } } };
}
