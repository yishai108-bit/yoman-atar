// מצב האפליקציה ומאגר הנתונים (db של הארטיפקט). האוספים:
//   people/<id>    אדם בצוות: {id, first, last, role:"worker"|"operator", contractor, site, phone, note, active, createdAt, updatedAt}
//   reports/<id>   יומן עבודה של יום באתר: {id, date, site, department, task, leadBel, leadCon,
//                   att:{personId:{name, role, contractor, s:"in"|"out", note}}, quantities:[{type, qty}], equipment:[{plate, operator}],
//                   notes, signature, signer, createdAt, updatedAt, by, byName}  (by/byName = מי שמר לאחרונה)
//   settings/main  {shareUrl, department}
// בלי מספרי תעודת זהות. הערות על אנשים: עובדות תפעוליות בלבד.
import { uid } from "./util.js";

export const state = {
  db: null, user: null, downloads: null,
  me: null, canWrite: true, ready: false, offline: false,
  people: [], reports: [],
  settings: { shareUrl: "", department: "" },
};
const listeners = new Set();
export function onChange(fn){ listeners.add(fn); return () => listeners.delete(fn); }
export function emit(){ for (const fn of listeners) fn(); }

const COLLS = ["people", "reports"];
export async function connect(){
  const claude = window.claude;
  if (!claude || typeof claude.use !== "function"){ state.ready = true; state.offline = true; emit(); return; }
  const [db, user, downloads] = await Promise.all([claude.use("db"), claude.use("user"), claude.use("downloads")]);
  state.db = db; state.user = user; state.downloads = downloads;
  if (user){ try { state.me = await user.me(); const w = await user.can("data.write"); if (w === false) state.canWrite = false; } catch {} }
  if (!db){ state.ready = true; state.offline = true; emit(); return; }
  let pending = COLLS.length + 1;
  const timer = setTimeout(() => { if (!state.ready){ state.ready = true; state.offline = true; emit(); } }, 10000);
  const arrived = () => { if (--pending <= 0 && !state.ready){ clearTimeout(timer); state.ready = true; state.offline = false; emit(); } else if (state.ready) emit(); };
  for (const c of COLLS){
    let first = true;
    db.collection(c).onSnapshot(snap => {
      state[c] = snap.docs.filter(d => d.exists).map(d => ({ ...d.data(), id: d.id }));
      if (first){ first = false; arrived(); } else emit();
    }, () => { if (first){ first = false; arrived(); } });
  }
  let firstS = true;
  db.doc("settings/main").onSnapshot(snap => {
    if (snap.exists) state.settings = { ...state.settings, ...snap.data() };
    if (firstS){ firstS = false; arrived(); } else emit();
  }, () => { if (firstS){ firstS = false; arrived(); } });
}
function need(){ if (!state.db) throw new Error("אין חיבור למאגר"); if (!state.canWrite) throw new Error("אין הרשאת כתיבה"); return state.db; }
const clean = o => JSON.parse(JSON.stringify(o));
// כתיבה אופטימית: מעדכנים את המצב המקומי מיד, ואם המאגר נכשל – מחזירים
async function write(coll, doc){
  const db = need();
  const list = state[coll]; const i = list.findIndex(x => x.id === doc.id); const prev = i >= 0 ? list[i] : null;
  if (i >= 0) list[i] = doc; else list.push(doc); emit();
  try { await db.collection(coll).doc(doc.id).set(clean(doc)); }
  catch (e){ if (prev) list[i] = prev; else list.splice(list.indexOf(doc), 1); emit(); throw e; }
}
export async function savePerson(p){ if (!p.id) p.id = uid("p_"); if (!p.createdAt) p.createdAt = new Date().toISOString(); p.updatedAt = new Date().toISOString(); await write("people", p); return p; }
export async function deletePerson(id){ const db = need(); state.people = state.people.filter(e => e.id !== id); emit(); await db.collection("people").doc(id).delete(); }
export async function saveReport(r){ if (!r.id) r.id = uid("r_"); if (!r.createdAt) r.createdAt = new Date().toISOString(); r.updatedAt = new Date().toISOString(); if (state.me){ r.by = state.me.id; r.byName = state.me.name || r.leadBel || ""; } await write("reports", r); return r; }
export async function deleteReport(id){ const db = need(); state.reports = state.reports.filter(e => e.id !== id); emit(); await db.collection("reports").doc(id).delete(); }
export async function saveSettings(patch){ const db = need(); state.settings = { ...state.settings, ...patch }; emit(); await db.doc("settings/main").set(clean(state.settings)); }
export const personById = id => state.people.find(e => e.id === id) || null;
// האתרים שאנשים כבר כתבו (לאנשים ולדוחות), להשלמה אוטומטית
const uniq = arr => [...new Set(arr.map(s => (s || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "he"));
export const sites = () => uniq([...state.people.map(e => e.site), ...state.reports.map(c => c.site)]);
export const contractors = () => uniq(state.people.map(e => e.contractor));
export const datalist = (id, values) => `<datalist id="${id}">${values.map(s => `<option value="${s.replace(/"/g, "&quot;")}">`).join("")}</datalist>`;
