// גרסת הענן (לינק רגיל, בלי Claude): מאגר מעל Blob, והטופס מקצה לקצה מול נקודות הקצה האמיתיות (Blob מדומה בזיכרון).
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const http = require("http");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");

// Blob מדומה: נטען במקום @vercel/blob לפני שנקודות הקצה נטענות
const mem = new Map();
const fakeBlob = {
  async put(p, body, o){ mem.set(p, { body: Buffer.isBuffer(body) ? body : Buffer.from(String(body)), type: o.contentType }); return { pathname: p }; },
  async list({ prefix }){ return { blobs: [...mem.keys()].filter(k => k.startsWith(prefix)).map(pathname => ({ pathname })), hasMore: false }; },
  async del(names){ for (const n of [].concat(names)) mem.delete(n); },
  async get(p){ const b = mem.get(p); if (!b) return null; return { statusCode: 200, stream: new Response(b.body).body, blob: { contentType: b.type } }; },
};
require.cache[require.resolve("@vercel/blob")] = { id: "fake", filename: "fake", loaded: true, exports: fakeBlob };
delete process.env.AVODA_CODE;   // בלי קוד כניסה: כל מי שמחזיק בקישור ממלא
const { makeDb } = require("../api/_store.js");
const handlers = { "/api/db": require("../api/db.js"), "/api/login": require("../api/login.js") };

function memStore(){ const m = new Map(); return { m, list: async p => [...m.keys()].filter(k => k.startsWith(p)), read: async n => m.get(n) ?? null, write: async (n, t) => { m.set(n, t); }, remove: async ns => ns.forEach(n => m.delete(n)) }; }

test("מאגר הענן: כתיבות במקביל לא דורסות זו את זו, מחיקה, ודחיסה לתמונת מצב בלי לאבד נתונים", async () => {
  const s = memStore(); let t = 1700000000000; const db = makeDb(s, () => t);
  await Promise.all([db.write([{ coll: "reports", id: "a", doc: { n: 1 } }]), db.write([{ coll: "reports", id: "b", doc: { n: 2 } }])]);
  let st = await db.load(); assert.deepStrictEqual(Object.keys(st.reports).sort(), ["a", "b"]);
  t += 10; await db.write([{ coll: "reports", id: "a", doc: null }, { coll: "settings", id: "main", doc: { department: "הקמה" } }]);
  st = await db.load(); assert.deepStrictEqual(Object.keys(st.reports), ["b"]); assert.strictEqual(st.settings.main.department, "הקמה");
  for (let i = 0; i < 30; i++){ t += 10; await db.write([{ coll: "people", id: "p" + i, doc: { i } }]); }
  t += 120000; await db.write([{ coll: "people", id: "last", doc: { i: 99 } }]);
  st = await db.load();
  assert.strictEqual(Object.keys(st.people).length, 31);
  const names = [...s.m.keys()];
  assert.strictEqual(names.filter(n => n.startsWith("db/snap/")).length, 1, "נוצרה תמונת מצב אחת");
  assert.strictEqual(names.filter(n => n.startsWith("db/ops/")).length, 1, "נשארה רק הכתיבה הטרייה");
  st = await db.load(); assert.strictEqual(Object.keys(st.people).length, 31); assert.deepStrictEqual(Object.keys(st.reports), ["b"]);
  await assert.rejects(db.write([{ coll: "evil", id: "x", doc: {} }])); await assert.rejects(db.write([{ coll: "reports", id: "../x", doc: {} }]));
});

test("לינק רגיל בלי קוד: הטופס נפתח ישר, יומן נשמר בשרת עם שם הממלא, ונשאר אחרי רענון", async () => {
  execFileSync("npm", ["run", "build:cloud"], { cwd: ROOT, stdio: "ignore" });
  const html = fs.readFileSync(path.join(ROOT, "dist", "cloud", "index.html"));
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");
    const p = u.pathname; req.query = Object.fromEntries(u.searchParams);
    if (!handlers[p]){ res.setHeader("content-type", "text/html; charset=utf-8"); return res.end(html); }
    const chunks = []; for await (const c of req) chunks.push(c); const buf = Buffer.concat(chunks);
    req.body = (req.headers["content-type"] || "").includes("json") ? JSON.parse(buf.toString() || "{}") : buf;
    handlers[p](req, res);
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = "http://localhost:" + server.address().port;
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  try {
    assert.strictEqual((await fetch(base + "/api/db")).status, 200, "בלי קוד כניסה הנתונים פתוחים למי שמחזיק בקישור");
    const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: "he-IL", hasTouch: true });
    const page = await ctx.newPage(); const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    await page.route(/^https:\/\//, r => r.abort());
    await page.goto(base + "/");
    await page.waitForFunction(() => document.querySelector("#app") && !document.querySelector("#app.skel"), null, { timeout: 15000 });
    await page.waitForTimeout(300);
    assert.ok(await page.locator("#btnNew").count(), "כפתור היומן להיום מופיע");
    assert.strictEqual(await page.locator("#codeGate").count(), 0, "בלי קוד אין מסך כניסה");
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(over <= 0, "גלילה אופקית");
    await page.click("#btnNew");
    await page.click('[data-newp="worker"]'); await page.fill("#npFirst", "פועל"); await page.fill("#npLast", "ענן"); await page.click("#npOk");
    await page.fill("#fSite", "אתר ענן"); await page.fill("#fLeadBel", "מחליף בדיקה"); await page.fill("#fTask", "משימת ענן");
    await page.click("#fSave"); await page.waitForTimeout(600);
    const ops = [...mem.keys()].filter(k => k.startsWith("db/ops/"));
    assert.ok(ops.length >= 2, "האדם והיומן נכתבו לשרת");
    const docs = ops.map(k => JSON.parse(mem.get(k).body.toString()));
    const rep = docs.find(d => d.coll === "reports"); assert.strictEqual(rep.doc.byName, "מחליף בדיקה", "בלינק הרגיל שם הממלא = ר״צ בלקטריק");
    assert.ok((await page.textContent(".sheet")).includes("נשמר על ידי"));
    await page.reload(); await page.waitForFunction(() => document.querySelector("#app") && !document.querySelector("#app.skel"), null, { timeout: 15000 }); await page.waitForTimeout(300);
    assert.ok((await page.textContent("#view")).includes("היומן של היום"), "אחרי רענון היומן של היום נטען מהשרת");
    await page.click(".tab[data-view=reports]"); await page.waitForTimeout(100);
    const t = await page.textContent("#view"); assert.ok(t.includes("אתר ענן") && t.includes("✎ מחליף בדיקה"), "היומן נשאר אחרי רענון: " + t.slice(0, 200));
    assert.deepStrictEqual(errors, []);
    await ctx.close();
  } finally { await browser.close(); server.close(); }
});
