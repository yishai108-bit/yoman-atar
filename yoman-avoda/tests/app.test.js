// בדיקות בדפדפן (Playwright, רוחב 400 כמו טלפון): טעינה, לשוניות, טופס יומי, צוות, ייצוא
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { launch, openApp, ROOT } = require("./helpers");
const fixture = require("./fixture");
const SHOTS = path.join(ROOT, "dist", "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let browser;
test.before(async () => { browser = await launch(); });
test.after(async () => { await browser.close(); });
const noOverflow = async page => { const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o <= 0, "גלילה אופקית: " + o + "px"); };
const closeSheet = async page => { await page.keyboard.press("Escape"); await page.click(".scrim", { position: { x: 5, y: 5 } }).catch(() => {}); await page.waitForTimeout(100); };

test("נטען בלי שגיאות JS ברוחב 400, «היום» מציג את השבוע והיומנים האחרונים, סינון לפי אתר", async () => {
  const { page, errors, ctx } = await openApp(browser, { mock: { seed: fixture } });
  assert.deepStrictEqual(errors, []);
  await noOverflow(page);
  const t = await page.textContent("#view");
  assert.ok(t.includes("יומן עבודה להיום"), "אין יומן להיום → כפתור למילוי");
  assert.ok(t.includes("הרכבת קונסטרוקציה") && t.includes("3 עבדו") && t.includes("1 לא"), t.slice(0, 300));
  assert.strictEqual(await page.textContent("#badgePeople"), "5");
  assert.strictEqual(await page.textContent("#siteLabel"), "דוח נוכחות", "בלי שם אתר קבוע בכותרת");
  assert.strictEqual(await page.locator(".week .day").count(), 7);
  await page.screenshot({ path: path.join(SHOTS, "01-today.png") });
  await page.click('#siteFilters [data-site="אתר שני"]'); const t2 = await page.textContent("#view"); assert.ok(t2.includes("גידור") && !t2.includes("הרכבת קונסטרוקציה"));
  await page.click('#siteFilters [data-site="אתר בדיקה"]');
  for (const v of ["people", "reports", "export"]){ await page.click(`.tab[data-view=${v}]`); await page.waitForTimeout(100); await noOverflow(page); await page.screenshot({ path: path.join(SHOTS, "02-" + v + ".png") }); }
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("מאגר ריק: הודעה ברורה, הטופס נפתח, אדם חדש נוסף מתוך הטופס ונשמר לצוות", async () => {
  const { page, errors, ctx } = await openApp(browser, { mock: { seed: {} } });
  assert.deepStrictEqual(errors, []);
  assert.ok((await page.textContent("#view")).includes("ממלאים בטלפון במקום הפנקס"));
  await page.screenshot({ path: path.join(SHOTS, "03-empty.png") });
  await page.click("#btnNew");
  assert.ok((await page.textContent(".sheet h2")).includes("יומן עבודה"));
  assert.ok((await page.textContent("#attList")).includes("אין עדיין אנשים"));
  await page.click('[data-newp="worker"]'); await page.fill("#npFirst", "חדש"); await page.fill("#npLast", "בטופס"); await page.fill("#npCon", "קבלן חדש"); await page.click("#npOk");
  const row = await page.textContent("#attList"); assert.ok(row.includes("חדש בטופס") && row.includes("קבלן חדש"));
  assert.strictEqual(await page.getAttribute("#attList .att .in", "aria-pressed"), "true", "אדם חדש מסומן «עבד»");
  await page.click("#fSave"); assert.ok((await page.textContent("#toast")).includes("מאיזה אתר"), "אתר חובה");
  await page.fill("#fSite", "אתר חדש"); await page.fill("#fTask", "משימה ראשונה");
  await page.click("#fSave"); await page.waitForTimeout(300);
  const writes = await page.evaluate(() => window.__MOCK_WRITES__);
  assert.ok(writes.some(w => w[0] === "set" && w[1].startsWith("people/p_")), "האדם נשמר לצוות");
  assert.ok(writes.some(w => w[0] === "set" && w[1].startsWith("reports/r_")), "היומן נשמר");
  const store = await page.evaluate(() => Object.fromEntries([...window.__MOCK_STORE__.entries()]));
  const [pid, person] = Object.entries(store).find(([k]) => k.startsWith("people/")); const rep = Object.values(store).find(v => v.task === "משימה ראשונה");
  assert.strictEqual(person.site, "אתר חדש"); assert.strictEqual(person.first, "חדש");
  assert.deepStrictEqual(Object.keys(rep.att), [pid.split("/")[1]], "המזהה הזמני הוחלף במזהה הקבוע");
  assert.strictEqual(rep.att[pid.split("/")[1]].s, "in");
  assert.ok((await page.textContent(".sheet")).includes("ייצוא"), "אחרי השמירה נפתח היומן עם ייצוא");
  await closeSheet(page);
  const t = await page.textContent("#view"); assert.ok(t.includes("היומן של היום") && t.includes("1") , t.slice(0, 200));
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("טופס יומי עם צוות: רשימת האתר בלבד, עבד / לא עבד, כולם עבדו, הערה, כמויות, צמ״ה, חתימה, שמירה", async () => {
  const { page, errors, ctx } = await openApp(browser, { mock: { seed: fixture } });
  await page.click("#btnNew");
  assert.strictEqual(await page.inputValue("#fSite"), "אתר בדיקה", "האתר מהסינון");
  assert.strictEqual(await page.inputValue("#fDep"), "הקמה", "מחלקה מההגדרות");
  const names = await page.$$eval("#attList .att .nm", els => els.map(e => e.firstChild.textContent));
  assert.deepStrictEqual(names, ["אבי דוגמה", "בני בדיקה", "גדי ניסוי", "דני מפעיל"], "4 פעילים של האתר, בלי «לא פעיל» ובלי אתר שני");
  await page.screenshot({ path: path.join(SHOTS, "04-form-top.png") });
  await page.click("#allIn"); assert.strictEqual(await page.textContent("#progT"), "4/4 סומנו · 4 עבדו");
  await page.click('.att[data-pid="p_b"] .out'); assert.strictEqual(await page.textContent("#progT"), "4/4 סומנו · 3 עבדו · 1 לא");
  await page.fill('.att[data-pid="p_b"] .nt', "הגיע מאוחר, חצי יום");
  await page.click('.att[data-pid="p_c"] .in'); assert.strictEqual(await page.textContent("#progT"), "3/4 סומנו · 2 עבדו · 1 לא", "לחיצה חוזרת מבטלת סימון");
  await page.click('.att[data-pid="p_c"] .in');
  await page.fill("#qList .qrow .a", "שולחנות"); await page.fill("#qList .qrow .b", "6"); await page.click("#addQ"); await page.fill("#qList .qrow:last-child .a", "פאנלים"); await page.fill("#qList .qrow:last-child .b", "420");
  await page.fill("#eList .qrow .a", "98-765-43"); await page.fill("#eList .qrow .b", "דני מפעיל");
  await page.fill("#fNotes", "עצירה של שעה בגלל רוח");
  await page.locator("#sig").scrollIntoViewIfNeeded(); await page.waitForTimeout(100);
  const box = await page.locator("#sig").boundingBox();
  await page.mouse.move(box.x + 20, box.y + 60); await page.mouse.down(); await page.mouse.move(box.x + 120, box.y + 40, { steps: 5 }); await page.mouse.move(box.x + 200, box.y + 80, { steps: 5 }); await page.mouse.up();
  await page.screenshot({ path: path.join(SHOTS, "05-form-bottom.png") });
  await page.click("#fSave"); await page.waitForTimeout(300);
  const store = await page.evaluate(() => Object.fromEntries([...window.__MOCK_STORE__.entries()]));
  const rep = Object.entries(store).find(([k, v]) => k.startsWith("reports/") && !fixture.reports[k.split("/")[1]])[1];
  assert.strictEqual(rep.site, "אתר בדיקה"); assert.strictEqual(Object.keys(rep.att).length, 4);
  assert.strictEqual(rep.att.p_b.s, "out"); assert.strictEqual(rep.att.p_b.note, "הגיע מאוחר, חצי יום"); assert.strictEqual(rep.att.p_o.role, "operator"); assert.strictEqual(rep.att.p_a.name, "אבי דוגמה");
  assert.deepStrictEqual(rep.quantities, [{ type: "שולחנות", qty: "6" }, { type: "פאנלים", qty: "420" }]);
  assert.deepStrictEqual(rep.equipment, [{ plate: "98-765-43", operator: "דני מפעיל" }]);
  assert.ok(rep.signature.startsWith("data:image/png")); assert.strictEqual(rep.notes, "עצירה של שעה בגלל רוח");
  assert.ok(!JSON.stringify(rep).match(/\b\d{9}\b/), "בלי מספרי ת.ז.");
  // אחרי השמירה: היומן עם ייצוא
  const sheet = await page.textContent(".sheet"); assert.ok(sheet.includes("3") && sheet.includes("לא עבדו") && sheet.includes("הגיע מאוחר"));
  await page.screenshot({ path: path.join(SHOTS, "06-saved.png") });
  await closeSheet(page);
  const t = await page.textContent("#view"); assert.ok(t.includes("היומן של היום · חתום"), t.slice(0, 200));
  assert.ok((await page.textContent(".week .day.today .dc")) === "3");
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("יומן קיים: עריכה שומרת על אותו מזהה; יומן שני לאותו יום ואתר מעדכן את הקיים", async () => {
  const { page, errors, ctx } = await openApp(browser, { mock: { seed: fixture } });
  await page.click(".tab[data-view=reports]"); await page.click('[data-open="r_2"]');
  await page.click("#xEdit"); assert.ok((await page.textContent(".sheet h2")).includes("עריכת"));
  assert.strictEqual(await page.getAttribute('.att[data-pid="p_o"] .out', "aria-pressed"), "true");
  await page.click('.att[data-pid="p_o"] .in'); await page.click("#fSave"); await page.waitForTimeout(300);
  let store = await page.evaluate(() => Object.fromEntries([...window.__MOCK_STORE__.entries()]));
  assert.strictEqual(store["reports/r_2"].att.p_o.s, "in"); assert.strictEqual(store["reports/r_2"].task, "קידוחים");
  assert.strictEqual(Object.keys(store).filter(k => k.startsWith("reports/")).length, 3, "לא נוצר יומן חדש");
  await closeSheet(page);
  // יומן חדש לאותו תאריך ואתר כמו r_1 → אישור עדכון
  await page.click(".tab[data-view=today]");
  if (await page.locator(".week .day.has:not(.today)").count()){ await page.click(".week .day.has:not(.today)"); assert.ok((await page.textContent(".sheet")).includes("ייצוא"), "יום עם יומן נפתח לצפייה"); await closeSheet(page); }
  else if (await page.locator(".week .day:not(.today):not([disabled])").count()){ await page.click(".week .day:not(.today):not([disabled])"); assert.ok((await page.textContent(".sheet h2")).includes("יומן עבודה"), "יום בלי יומן פותח טופס"); await closeSheet(page); }
  await page.click("#btnNew"); await page.fill("#fDate", fixture.reports.r_1.date); await page.$eval("#fDate", e => e.dispatchEvent(new Event("change")));
  assert.ok((await page.textContent("#toast")).includes("כבר יש יומן"));
  await page.click("#allIn"); await page.click("#fSave");
  assert.ok((await page.textContent(".confirm-msg")).includes("לעדכן"));
  await page.click("[data-x=yes]"); await page.waitForTimeout(300);
  store = await page.evaluate(() => Object.fromEntries([...window.__MOCK_STORE__.entries()]));
  assert.strictEqual(Object.keys(store).filter(k => k.startsWith("reports/")).length, 3);
  assert.strictEqual(store["reports/r_1"].att.p_b.s, "in", "r_1 עודכן");
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("צוות: הוספה, עריכה, לא פעיל; ימי עבודה החודש ליד כל אחד", async () => {
  const { page, errors, ctx } = await openApp(browser, { mock: { seed: fixture } });
  await page.click(".tab[data-view=people]");
  const t = await page.textContent("#view"); assert.ok(t.includes("פועלים") && t.includes("מפעילים") && !t.includes("הדר ישן") && t.includes("הצגת 1 לא פעילים"));
  await page.click("#btnAdd"); await page.fill("#pFirst", "חדשה"); await page.click('[data-role="operator"]'); await page.fill("#pCon", "קבלן ב"); await page.click("#pSave"); await page.waitForTimeout(200);
  const store = await page.evaluate(() => Object.fromEntries([...window.__MOCK_STORE__.entries()]));
  const np = Object.values(store).find(v => v.first === "חדשה"); assert.strictEqual(np.role, "operator"); assert.strictEqual(np.active, true);
  await page.click('[data-p="p_a"]'); await page.click('[data-act="0"]'); await page.click("#pSave"); await page.waitForTimeout(200);
  assert.ok((await page.textContent("#view")).includes("הצגת 2 לא פעילים"));
  await page.click("#togInactive"); assert.ok((await page.textContent("#view")).includes("הדר ישן"));
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("ייצוא: מטריצת החודש, CSV יורד דרך downloads, PDF של היומן נפתח/יורד, טקסט וואטסאפ", async () => {
  const { page, errors, ctx } = await openApp(browser, { mock: { seed: fixture } });
  await page.click(".tab[data-view=export]");
  let t = await page.textContent("#view"); assert.ok(t.includes("נוכחות חודשית") && t.includes("אבי דוגמה") && t.includes("סה״כ עבדו"), t.slice(0, 300));
  await noOverflow(page);
  await page.click("#xCsv"); await page.waitForTimeout(200);
  let saved = await page.evaluate(() => window.__MOCK_SAVED__);
  assert.strictEqual(saved.length, 1); assert.ok(saved[0].filename.startsWith("נוכחות-")); assert.ok(saved[0].data.startsWith("\uFEFFשם,תפקיד,קבלן,"));
  assert.ok(saved[0].data.includes("בני בדיקה,פועל,קבלן א"));
  const printed = async () => { const mode = await page.evaluate(() => window.__avoda.LAST.mode); if (mode === "window"){ const ps = ctx.pages(); return await ps[ps.length - 1].content(); } const sv = await page.evaluate(() => window.__MOCK_SAVED__); return sv.filter(s => s.filename.endsWith(".html")).pop().data; };
  await page.click("#xPdf"); await page.waitForTimeout(400);
  const mxDoc = await printed(); assert.ok(mxDoc.includes("נוכחות") && mxDoc.includes("pform wide") && mxDoc.includes("אבי דוגמה"), "מסמך המטריצה");
  await page.click('#siteFilters [data-site="אתר שני"]'); t = await page.textContent("#view"); assert.ok(t.includes("ורד שני") && !t.includes("אבי דוגמה"));
  await page.click("#mPrev"); assert.ok((await page.textContent("#view")).includes("אין יומנים"));
  await page.click("#mNext");
  // יומן בודד: וואטסאפ + PDF
  await page.click(".tab[data-view=reports]"); await page.click('[data-open="r_1"]');
  await page.click("#xWa"); const wa = await page.inputValue("#waText"); assert.ok(wa.includes("*עבדו (3):*") && wa.includes("בני בדיקה – מחלה"));
  assert.ok((await page.getAttribute("#waLink", "href")).startsWith("https://wa.me/?text="));
  await page.click("#xPdf"); await page.waitForTimeout(400);
  const repDoc = await printed(); assert.ok(repDoc.includes("1. דיווח פועלים") && repDoc.includes("4. כלי צמ״ה") && repDoc.includes("12-345-67") && repDoc.includes("מחלה"), "מסמך היומן");
  await page.click("#xCsv"); await page.waitForTimeout(200);
  saved = await page.evaluate(() => window.__MOCK_SAVED__); assert.ok(saved.some(s => s.filename.startsWith("יומן-עבודה-") && s.data.includes("לא עבד")));
  await page.screenshot({ path: path.join(SHOTS, "07-report.png") });
  await closeSheet(page);
  await page.click("#blankForm"); await page.waitForTimeout(400);
  const blank = await printed(); assert.ok(blank.includes("יומן עבודה") && blank.includes("5. הערות"), "טופס ריק");
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("צופה (viewer): קריאה בלבד, הכפתורים מושבתים ואין שגיאות; בלי מאגר: פס «אין חיבור»", async () => {
  const { page, errors, ctx } = await openApp(browser, { mock: { seed: fixture, role: "viewer" } });
  assert.ok(await page.isDisabled("#btnNew"));
  await page.click(".tab[data-view=people]"); assert.ok(await page.isDisabled("#btnAdd"));
  assert.deepStrictEqual(errors, []);
  await ctx.close();
  const o = await openApp(browser, { mock: { noDb: true } });
  assert.strictEqual(await o.page.isHidden("#netBar"), false);
  assert.deepStrictEqual(o.errors, []);
  await o.ctx.close();
});

test("מחליף (editor, לא הבעלים) ממלא יומן: נשמר עם שם הממלא, ומוצג «נשמר על ידי» ביומן וברשימה", async () => {
  const { page, errors, ctx } = await openApp(browser, { mock: { seed: fixture, role: "editor" } });
  assert.deepStrictEqual(errors, []);
  await page.click("#btnNew");
  assert.strictEqual(await page.inputValue("#fLeadBel"), "בודק editor", "שם המחובר כברירת מחדל לר״צ בלקטריק");
  await page.click("#allIn"); await page.fill("#fTask", "משימת מחליף");
  await page.click("#fSave"); await page.waitForTimeout(300);
  const store = await page.evaluate(() => Object.fromEntries([...window.__MOCK_STORE__.entries()]));
  const rep = Object.values(store).find(v => v.task === "משימת מחליף");
  assert.strictEqual(rep.by, "u_testeditor"); assert.strictEqual(rep.byName, "בודק editor");
  const sheet = await page.textContent(".sheet"); assert.ok(sheet.includes("נשמר על ידי") && sheet.includes("בודק editor"), sheet.slice(-300));
  await closeSheet(page);
  await page.click(".tab[data-view=reports]"); await page.waitForTimeout(100);
  assert.ok((await page.textContent("#view")).includes("✎ בודק editor"), "שם הממלא ברשימת היומנים");
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});
