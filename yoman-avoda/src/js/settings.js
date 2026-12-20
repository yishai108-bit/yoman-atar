// הגדרות: מחלקה ברירת מחדל, קישור לשיתוף
import { state, saveSettings } from "./store.js";
import { esc, toast } from "./util.js";
import { openSheet, closeSheet } from "./sheet.js";

export function openSettings(){
  const s = state.settings;
  const sh = openSheet(`<h2>הגדרות</h2>
    <div class="f"><label>מחלקה (ברירת מחדל לדוח חדש)</label><input type="text" id="sDep" value="${esc(s.department || "")}" placeholder="למשל: הקמה" ${state.canWrite ? "" : "disabled"}></div>
    <div class="f"><label>קישור לכלי (לשיתוף)</label><input type="text" id="sUrl" value="${esc(s.shareUrl || "")}" style="direction:ltr" placeholder="https://claude.ai/artifact/…" ${state.canWrite ? "" : "disabled"}></div>
    <p class="note">${state.me ? "מחובר: " + esc(state.me.name || "") : "לא מזוהה"} · ${state.canWrite ? "הרשאת כתיבה" : "קריאה בלבד"} · ${state.people.length} אנשים, ${state.reports.length} דוחות</p>
    <p class="note">בלי מספרי תעודת זהות. הערות על אנשים: עובדות תפעוליות בלבד.</p>
    <button type="button" class="add" id="sSave" ${state.canWrite ? "" : "disabled"}>שמירה</button>`);
  sh.querySelector("#sSave").onclick = async () => {
    try { await saveSettings({ department: sh.querySelector("#sDep").value.trim(), shareUrl: sh.querySelector("#sUrl").value.trim() }); closeSheet(); toast("נשמר"); }
    catch { toast("לא נשמר", "bad"); }
  };
}
