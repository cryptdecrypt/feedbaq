// Clicks every button on every signed-in page, one fresh load per button, and reports script errors and server errors.
// Confirm dialogs are dismissed, so nothing is deleted. Run after flows.js (same browser session, so there is data to click on).
async page => {
  const B = 'http://localhost:3101', out = [], log = [];
  let errs = [], clicked = 0;
  page.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  page.on('console', m => { if (m.type() === 'error' && !/status of (400|401|402|403|404|409|429)/.test(m.text())) errs.push(m.text().slice(0, 120)); });
  page.on('response', r => { if (r.status() >= 500) errs.push(r.status() + ' ' + r.url().slice(B.length)); });
  // Answer "cancel" inside the page: playwright-cli stops the script when a real dialog opens.
  await page.addInitScript(() => { window.confirm = () => false; window.alert = () => {}; });
  const skip = /sign out|log out|delete (my )?workspace|delete all|^print$/i;
  const sel = 'button:visible, summary:visible, [role=tab]:visible';
  for (const p of ['home', 'inbox', 'topics', 'rules', 'team', 'pos', 'bookings', 'customers', 'catalog', 'reports', 'business', 'connectors', 'sources', 'import', 'integrations', 'billing', 'settings', 'report-bug', 'ops/bugs', 'ops/orders']) {
    // A click may still be navigating away; go to about:blank first so it cannot cancel the next load.
    const load = async () => { await page.goto('about:blank'); await page.goto(B + '/' + p).catch(() => page.goto(B + '/' + p)); await page.waitForTimeout(900); };
    await page.setViewportSize({ width: 1280, height: 900 });
    await load();
    const n = await page.locator(sel).count();
    const dead = [];
    for (let i = 0; i < n; i++) {
      await load();
      const b = page.locator(sel).nth(i);
      if (!(await b.count()) || !(await b.isEnabled())) continue;
      const name = ((await b.getAttribute('aria-label')) || (await b.innerText())).trim().replace(/\s+/g, ' ').slice(0, 40);
      if (skip.test(name)) continue;
      errs = [];
      try { await b.click({ timeout: 3000 }); clicked++; await page.waitForTimeout(500); }
      catch (e) { dead.push(name + ': ' + e.message.split('\n')[0].slice(0, 80)); }
      if (errs.length) out.push(`FAIL /${p} "${name}" ${errs.join(' | ')}`);
    }
    // every internal link must answer
    await load();
    const links = await page.$$eval('a[href^="/"]', a => [...new Set(a.map(x => x.getAttribute('href').split('#')[0]))]);
    for (const l of links) { const r = await page.request.get(B + l); if (r.status() >= 400) out.push(`FAIL /${p} link ${l} ${r.status()}`); }
    log.push(`${p}:${n}`);
    if (dead.length) out.push(`FAIL /${p} not clickable: ${dead.join('; ')}`);
  }
  return out.join('\n') + `\nclicked ${clicked} | ${log.join(' ')}`;
}
