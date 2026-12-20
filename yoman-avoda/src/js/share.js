// ייצוא: הורדת קובץ (downloads של הארטיפקט), העתקה ללוח, פתיחת מסמך בחלון חדש
import { state } from "./store.js";
import { toast } from "./util.js";

export const LAST = { mode: "" };
// קובץ (CSV / HTML): דרך downloads; בלי זה – מציגים את התוכן להעתקה
export async function download(filename, data, mime = "text/plain"){
  if (state.downloads){
    try { await state.downloads.save({ filename, data, contentType: mime }); LAST.mode = "download"; toast("הקובץ ירד: " + filename); return true; }
    catch (e){ if (e && e.code === "not_granted"){ LAST.mode = "denied"; toast("ההורדה לא אושרה", "bad"); return false; } }
  }
  // בלי downloads: ניסיון עם קישור blob (עובד מחוץ לארטיפקט)
  try {
    const url = URL.createObjectURL(new Blob([data], { type: mime + ";charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000); LAST.mode = "blob"; return true;
  } catch { LAST.mode = "none"; toast("ההורדה לא זמינה כאן", "bad"); return false; }
}
export async function copyText(text){
  try { await navigator.clipboard.writeText(text); LAST.mode = "copy"; toast("הועתק; הדביקו בוואטסאפ"); return true; }
  catch { LAST.mode = "copy-failed"; toast("ההעתקה נחסמה; סמנו את הטקסט והעתיקו ידנית", "bad"); return false; }
}
// מסמך HTML מלא (דוח להדפסה): חלון חדש, אחרת הורדה
export async function openDoc(doc, title){
  let w = null; try { w = window.open("", "_blank"); } catch { w = null; }
  if (w && !w.closed){ try { w.document.open(); w.document.write(doc); w.document.close(); w.focus(); LAST.mode = "window"; return "window"; } catch {} }
  const ok = await download(title.replace(/[\\/:*?"<>|]/g, "-") + ".html", doc, "text/html");
  if (ok) toast("הקובץ ירד; פתחו אותו והדפיסו / שמרו כ-PDF");
  return ok ? "download" : "none";
}
