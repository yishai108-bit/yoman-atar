// טופס יומן העבודה (ממלאים בטלפון): כותרת → מי עבד / לא עבד → כמויות → כלי צמ״ה → הערות → חתימה → שמירה
import { state, saveReport, savePerson, sites, contractors, datalist } from "./store.js";
import { esc, isoDate, fmtDate, dayName, toast, LS } from "./util.js";
import { ROLES, fullName, peopleForSite, reportFor, counts, norm } from "./logic.js";
import { openSheet, closeSheet, confirmBox } from "./sheet.js";
import { showReport } from "./view-reports.js";

let live = null;   // הטופס הפתוח כרגע (לשחזור אחרי עדכון גרסה)
export const draftSnapshot = () => live ? live.data() : null;

const blankRow = kind => kind === "q" ? { type: "", qty: "" } : { plate: "", operator: "" };
// פותח טופס: existing = דוח שמור לעריכה; opts.date / opts.site לדוח חדש; opts.draft = שחזור
export function openReportForm(existing, opts = {}){
  if (!state.canWrite){ toast("אין לך הרשאת כתיבה במאגר", "bad"); return; }
  const d0 = opts.draft || null;
  const r = existing ? JSON.parse(JSON.stringify(existing)) : {
    id: "", date: opts.date || isoDate(), site: opts.site || LS.get("site") || (sites().length === 1 ? sites()[0] : ""),
    department: state.settings.department || LS.get("department") || "", task: "", leadBel: LS.get("leadBel") || (state.me && state.me.name) || "", leadCon: LS.get("leadCon") || "",
    att: {}, quantities: [], equipment: [], notes: "", signature: "", signer: "",
  };
  if (d0) Object.assign(r, d0, { id: r.id });
  const extra = (d0 && d0.extra) || [];   // אנשים חדשים שנוספו מתוך הטופס ועוד לא נשמרו: {key, first, last, role, contractor}
  if (!r.quantities.length) r.quantities.push(blankRow("q"));
  if (!r.equipment.length) r.equipment.push(blankRow("e"));

  const h = `<h2>${existing ? "עריכת יומן עבודה" : "יומן עבודה"} <small style="font-size:.8rem;color:var(--ink3)" id="fDay"></small></h2>
    <div class="grid2">
      <div class="f"><label>תאריך</label><input type="date" id="fDate" value="${esc(r.date)}"></div>
      <div class="f"><label>פרויקט / אתר</label><input type="text" id="fSite" value="${esc(r.site)}" list="siteOpts" placeholder="מאיזה אתר">${datalist("siteOpts", sites())}</div>
      <div class="f"><label>מחלקה</label><input type="text" id="fDep" value="${esc(r.department)}" placeholder="למשל: הקמה"></div>
      <div class="f"><label>משימה</label><input type="text" id="fTask" value="${esc(r.task)}" placeholder="מה עשו היום"></div>
      <div class="f"><label>שם ר״צ בלקטריק</label><input type="text" id="fLeadBel" value="${esc(r.leadBel)}" autocomplete="name"></div>
      <div class="f"><label>שם ר״צ קבלן</label><input type="text" id="fLeadCon" value="${esc(r.leadCon)}" autocomplete="off"></div>
    </div>
    <div class="prog" id="prog"><span id="progT"></span><i><b id="progB"></b></i></div>
    <div class="sechead" style="margin-top:4px"><span>1. דיווח פועלים · 3. דיווח מפעילים</span><button type="button" class="link" id="allIn" style="padding:0 4px;min-height:32px">✓ כולם עבדו</button></div>
    <p class="note" style="margin:0 0 8px">לכל אחד: <b>עבד</b> או <b>לא עבד</b>. מי שלא סומן לא נכנס לדוח. הערה = עובדה תפעולית בלבד (למשל: חצי יום, הגיע מאוחר, מחלה).</p>
    <div id="attList" class="list"></div>
    <div class="row2" style="margin-top:10px"><button type="button" class="ghost" data-newp="worker">＋ פועל שלא ברשימה</button><button type="button" class="ghost" data-newp="operator">＋ מפעיל שלא ברשימה</button></div>
    <h3>2. כמויות</h3><div id="qList"></div><button type="button" class="link" id="addQ">＋ שורה</button>
    <h3>4. כלי צמ״ה</h3><div id="eList"></div><button type="button" class="link" id="addE">＋ שורה</button>
    <h3>5. הערות</h3><div class="f"><textarea id="fNotes" placeholder="מה חשוב לדעת מהיום (ביקורות, תקלות, עצירות)">${esc(r.notes)}</textarea></div>
    <h3>חתימת ר״צ קבלן</h3><div class="f"><input type="text" id="fSigner" value="${esc(r.signer || r.leadCon || "")}" placeholder="שם החותם"></div>
    <canvas class="sig" id="sig" aria-label="חתימה באצבע"></canvas><div class="sigrow"><span class="hint" style="font-size:.76rem;color:var(--ink3)">חותמים באצבע${r.signature ? " · יש חתימה שמורה" : ""}</span><button type="button" class="del" id="sigClear">ניקוי</button></div>
    <button type="button" class="add" id="fSave" style="margin-top:16px">שמירת היומן</button>
    <p class="note" style="text-align:center">אחרי השמירה: PDF, אקסל ושיתוף בוואטסאפ.</p>`;
  const sh = openSheet(h, { onClose: () => { live = null; } });
  const q = sel => sh.querySelector(sel);
  const roster = () => {
    const site = q("#fSite").value;
    const list = peopleForSite(state.people, site).map(p => ({ id: p.id, name: fullName(p), role: p.role || "worker", contractor: p.contractor || "" }));
    // אנשים שסומנו בדוח אבל כבר לא ברשימה (נמחקו / אתר אחר): נשארים
    for (const [id, a] of Object.entries(r.att)) if (!list.some(p => p.id === id) && !extra.some(x => x.key === id)) list.push({ id, name: a.name, role: a.role || "worker", contractor: a.contractor || "", gone: true });
    for (const x of extra) list.push({ id: x.key, name: fullName(x), role: x.role, contractor: x.contractor, isNew: true });
    return list;
  };
  const prog = () => { const c = counts(r); const n = roster().length; q("#progT").textContent = c.total + "/" + n + " סומנו · " + c.present + " עבדו" + (c.absent ? " · " + c.absent + " לא" : ""); q("#progB").style.width = (n ? Math.round(c.total / n * 100) : 0) + "%"; };
  const renderAtt = () => {
    const list = roster(); const box = q("#attList");
    if (!list.length){ box.innerHTML = `<div class="empty">אין עדיין אנשים ברשימה${norm(q("#fSite").value) ? " לאתר הזה" : ""}. מוסיפים פועל או מפעיל בכפתורים למטה; הם יישמרו לצוות עם היומן.</div>`; prog(); return; }
    let html = "", role = "";
    for (const p of list){
      if (p.role !== role){ role = p.role; html += `<div class="sechead" style="margin:6px 2px 2px"><span>${ROLES[role] ? ROLES[role].plural : role}</span></div>`; }
      const a = r.att[p.id] || {};
      html += `<div class="att ${a.s || ""}" data-pid="${esc(p.id)}"><div class="nm">${esc(p.name)}${p.contractor ? `<small>${esc(p.contractor)}</small>` : ""}${p.isNew ? "<small>חדש</small>" : ""}</div>
        <div class="io"><button type="button" class="in" aria-pressed="${a.s === "in"}">עבד</button><button type="button" class="out" aria-pressed="${a.s === "out"}">לא עבד</button></div>
        <input type="text" class="nt" placeholder="הערה (לא חובה)" value="${esc(a.note || "")}" ${a.s ? "" : "hidden"}></div>`;
    }
    box.innerHTML = html;
    box.querySelectorAll(".att").forEach(row => {
      const pid = row.dataset.pid; const p = list.find(x => x.id === pid);
      const set = s => { const prev = r.att[pid]; if (prev && prev.s === s){ delete r.att[pid]; } else r.att[pid] = { name: p.name, role: p.role, contractor: p.contractor, s, note: (prev && prev.note) || "" };
        const a = r.att[pid]; row.className = "att " + (a ? a.s : ""); row.querySelector(".in").setAttribute("aria-pressed", !!a && a.s === "in"); row.querySelector(".out").setAttribute("aria-pressed", !!a && a.s === "out"); row.querySelector(".nt").hidden = !a; prog(); };
      row.querySelector(".in").onclick = () => set("in"); row.querySelector(".out").onclick = () => set("out");
      row.querySelector(".nt").oninput = e => { if (r.att[pid]) r.att[pid].note = e.target.value; };
    });
    prog();
  };
  const rowsHtml = (kind, arr) => arr.map((x, i) => kind === "q"
    ? `<div class="qrow" data-i="${i}"><input type="text" class="a" placeholder="סוג אלמנט / עבודה" value="${esc(x.type)}"><input type="text" class="b num" inputmode="decimal" placeholder="כמות" value="${esc(x.qty)}"><button type="button" class="del x" aria-label="הסרה">✕</button></div>`
    : `<div class="qrow" data-i="${i}"><input type="text" class="a" placeholder="מס׳ רישוי / כלי" value="${esc(x.plate)}" style="direction:ltr;text-align:right"><input type="text" class="b" placeholder="שם המפעיל" list="opOpts" value="${esc(x.operator)}"><button type="button" class="del x" aria-label="הסרה">✕</button></div>`).join("");
  const renderRows = kind => {
    const arr = kind === "q" ? r.quantities : r.equipment; const box = q(kind === "q" ? "#qList" : "#eList");
    box.innerHTML = rowsHtml(kind, arr) + (kind === "e" ? datalist("opOpts", roster().filter(p => p.role === "operator").map(p => p.name)) : "");
    box.querySelectorAll(".qrow").forEach(row => { const i = Number(row.dataset.i); const x = arr[i];
      row.querySelector(".a").oninput = e => { if (kind === "q") x.type = e.target.value; else x.plate = e.target.value; };
      row.querySelector(".b").oninput = e => { if (kind === "q") x.qty = e.target.value; else x.operator = e.target.value; };
      row.querySelector(".x").onclick = () => { arr.splice(i, 1); if (!arr.length) arr.push(blankRow(kind)); renderRows(kind); }; });
  };
  const day = () => { q("#fDay").textContent = dayName(q("#fDate").value) + " " + fmtDate(q("#fDate").value); };
  q("#fDate").onchange = () => { r.date = q("#fDate").value; day(); warnDup(); };
  q("#fSite").oninput = () => { r.site = q("#fSite").value; renderAtt(); renderRows("e"); };
  q("#fSite").onchange = warnDup;
  function warnDup(){ if (existing) return; const other = reportFor(state.reports, q("#fDate").value, q("#fSite").value); if (other) toast("כבר יש יומן ל-" + fmtDate(other.date) + " באתר הזה; השמירה תעדכן אותו"); }
  q("#allIn").onclick = () => { for (const p of roster()) if (!r.att[p.id]) r.att[p.id] = { name: p.name, role: p.role, contractor: p.contractor, s: "in", note: "" }; renderAtt(); };
  sh.querySelectorAll("[data-newp]").forEach(b => b.onclick = () => addPerson(b.dataset.newp, q("#fSite").value, person => { extra.push(person); r.att[person.key] = { name: fullName(person), role: person.role, contractor: person.contractor, s: "in", note: "" }; renderAtt(); renderRows("e"); }));
  q("#addQ").onclick = () => { r.quantities.push(blankRow("q")); renderRows("q"); q("#qList .qrow:last-child .a").focus(); };
  q("#addE").onclick = () => { r.equipment.push(blankRow("e")); renderRows("e"); q("#eList .qrow:last-child .a").focus(); };
  const sig = signaturePad(q("#sig"), r.signature); q("#sigClear").onclick = () => { sig.clear(); r.signature = ""; };
  day(); renderAtt(); renderRows("q"); renderRows("e");
  live = { data: () => ({ ...r, id: r.id, site: q("#fSite").value, date: q("#fDate").value, department: q("#fDep").value, task: q("#fTask").value, leadBel: q("#fLeadBel").value, leadCon: q("#fLeadCon").value, notes: q("#fNotes").value, signer: q("#fSigner").value, extra }) };

  q("#fSave").onclick = async () => {
    const data = live.data();
    const site = norm(data.site); if (!site){ toast("צריך לכתוב מאיזה אתר", "bad"); q("#fSite").focus(); return; }
    if (!data.date){ toast("צריך תאריך", "bad"); q("#fDate").focus(); return; }
    const c = counts(data); if (!c.total && !(await confirmBox("לא סומן אף אחד. לשמור יומן בלי נוכחות?", { ok: "לשמור" }))) return;
    const dup = existing ? null : reportFor(state.reports, data.date, site);
    if (dup && !(await confirmBox("כבר יש יומן ל-" + fmtDate(data.date) + " ב" + site + ". לעדכן אותו עם מה שמילאת עכשיו?", { ok: "לעדכן" }))) return;
    const btn = q("#fSave"); btn.disabled = true; btn.textContent = "שומר…";
    try {
      // אנשים חדשים נשמרים לצוות; המזהה הזמני בדוח מוחלף במזהה הקבוע
      for (const x of extra){
        const p = await savePerson({ first: x.first, last: x.last, role: x.role, contractor: x.contractor, site, phone: "", note: "", active: true });
        if (data.att[x.key]){ data.att[p.id] = data.att[x.key]; delete data.att[x.key]; }
      }
      extra.length = 0;
      const rep = { id: dup ? dup.id : data.id, date: data.date, site, department: norm(data.department), task: norm(data.task), leadBel: norm(data.leadBel), leadCon: norm(data.leadCon),
        att: Object.fromEntries(Object.entries(data.att).map(([k, a]) => [k, { name: a.name, role: a.role, contractor: a.contractor || "", s: a.s, note: norm(a.note) }])),
        quantities: data.quantities.filter(x => norm(x.type) || norm(String(x.qty))).map(x => ({ type: norm(x.type), qty: norm(String(x.qty)) })),
        equipment: data.equipment.filter(x => norm(x.plate) || norm(x.operator)).map(x => ({ plate: norm(x.plate), operator: norm(x.operator) })),
        notes: norm(data.notes), signer: norm(data.signer), signature: sig.isEmpty() ? (r.signature || "") : sig.toDataURL(), createdAt: existing ? existing.createdAt : (dup ? dup.createdAt : "") };
      LS.set("site", site); LS.set("department", rep.department); LS.set("leadBel", rep.leadBel); LS.set("leadCon", rep.leadCon);
      const saved = await saveReport(rep);
      live = null; closeSheet(); toast("נשמר · " + c.present + " עבדו" + (c.absent ? ", " + c.absent + " לא" : ""));
      showReport(saved.id);
    } catch (e){ btn.disabled = false; btn.textContent = "שמירת היומן"; toast("השמירה נכשלה: " + (e.message || e), "bad"); }
  };
  return sh;
}

// הוספת אדם מתוך הטופס (חלון קטן מעל הטופס): שם פרטי, משפחה, קבלן
function addPerson(role, site, done){
  const box = document.createElement("div"); box.className = "scrim"; box.style.zIndex = 50; box.setAttribute("role", "dialog");
  box.innerHTML = `<div class="sheet" style="max-height:80vh"><div class="grab"></div><h2>${ROLES[role].label} חדש</h2>
    <div class="grid2"><div class="f"><label>שם פרטי</label><input type="text" id="npFirst" autocomplete="off"></div><div class="f"><label>שם משפחה</label><input type="text" id="npLast" autocomplete="off"></div></div>
    <div class="f"><label>קבלן / חברה</label><input type="text" id="npCon" list="conOpts" placeholder="מי מעסיק">${datalist("conOpts", contractors())}</div>
    <p class="note">יישמר לצוות${norm(site) ? " של " + esc(site) : ""} עם שמירת היומן. בלי מספר תעודת זהות.</p>
    <div class="row2"><button type="button" class="ghost" id="npCancel">ביטול</button><button type="button" class="add" id="npOk" style="margin:0;flex:1">הוספה וסימון «עבד»</button></div></div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.addEventListener("click", e => { if (e.target === box) close(); });
  box.querySelector("#npCancel").onclick = close;
  box.querySelector("#npOk").onclick = () => {
    const first = box.querySelector("#npFirst").value.trim(), last = box.querySelector("#npLast").value.trim();
    if (!first && !last){ toast("צריך שם", "bad"); box.querySelector("#npFirst").focus(); return; }
    const key = "new_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    done({ key, first, last, role, contractor: box.querySelector("#npCon").value.trim() }); close();
  };
  if (window.innerWidth > 700) box.querySelector("#npFirst").focus();
}

// חתימה באצבע על קנבס; שומרים PNG קטן. חתימה קיימת מצוירת לרקע
export function signaturePad(canvas, existing){
  const ratio = Math.min(2, window.devicePixelRatio || 1); let drawn = false, drawing = false, last = null;
  const fit = () => { const rct = canvas.getBoundingClientRect(); canvas.width = Math.max(1, Math.round(rct.width * ratio)); canvas.height = Math.max(1, Math.round(rct.height * ratio)); const c = canvas.getContext("2d"); c.lineWidth = 2.2 * ratio; c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = "#121212";
    if (existing){ const img = new Image(); img.onload = () => { try { c.drawImage(img, 0, 0, canvas.width, canvas.height); } catch {} }; img.src = existing; } };
  fit(); if (canvas.width <= 1) requestAnimationFrame(fit);
  const pos = e => { const rct = canvas.getBoundingClientRect(); return [(e.clientX - rct.left) * ratio, (e.clientY - rct.top) * ratio]; };
  canvas.addEventListener("pointerdown", e => { drawing = true; last = pos(e); canvas.setPointerCapture(e.pointerId); e.preventDefault(); });
  canvas.addEventListener("pointermove", e => { if (!drawing) return; const p = pos(e), c = canvas.getContext("2d"); c.beginPath(); c.moveTo(last[0], last[1]); c.lineTo(p[0], p[1]); c.stroke(); last = p; drawn = true; });
  const up = () => { drawing = false; }; canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  return { clear(){ canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height); drawn = false; existing = ""; }, isEmpty: () => !drawn,
    toDataURL(){ const w = 360, hgt = Math.round(canvas.height / canvas.width * w) || 120; const o = document.createElement("canvas"); o.width = w; o.height = hgt; o.getContext("2d").drawImage(canvas, 0, 0, w, hgt); return o.toDataURL("image/png"); } };
}
