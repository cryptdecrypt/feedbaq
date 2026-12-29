// Re-takes every image in public/shots from the running app with invented data. Needs an EMPTY database,
// the server started with NODE_OPTIONS="--require <repo>/scripts/e2e/fake-shots.js" and PADDLE_PRICE_PRO,
// PADDLE_PRICE_KASORA_PRO, PADDLE_PRICE_CREWORA_PRO as in README.md. Run from an empty folder:
//   playwright-cli run-code "$(cat <repo>/scripts/e2e/shots.js)"   then copy the *.png into public/shots.
async page => {
  const B = 'http://localhost:3101', H = { origin: B }, pw = 'Str0ng-pass-123';
  const br = page.context().browser();
  const wide = { viewport: { width: 1180, height: 820 } }, phone = { viewport: { width: 390, height: 780 } };
  const owner = await br.newContext(wide);
  const must = async (r) => { if (!r.ok()) throw new Error(r.url() + ' ' + r.status() + ' ' + (await r.text()).slice(0, 200)); return r.json(); };
  const post = async (c, url, data) => must(await c.request.post(B + url, { data, headers: H }));
  const biz = (c, data) => post(c, '/api/biz/x', data).catch(e => { throw new Error(e.message + ' for ' + JSON.stringify(data)); });
  const get = async (c, u) => must(await c.request.get(B + u));
  await post(owner, '/api/auth/signup', { email: 'demo@example.com', password: pw, name: 'Dina' });
  const p = await owner.newPage();
  await p.goto(B + '/docs'); await p.waitForLoadState('networkidle');
  for (const [product, price] of [['echora', 'pri_e2e_pro'], ['kasora', 'pri_e2e_kasora'], ['crewora', 'pri_e2e_crewora']]) {
    const bill = await get(owner, '/api/billing?product=' + product);
    await p.evaluate(async ([sig, ws, price, product]) => {
      const ts = String(Math.floor(Date.now() / 1000));
      const body = JSON.stringify({ event_id: 'evt_' + product + ts, event_type: 'subscription.updated', occurred_at: new Date().toISOString(), data: { id: 'sub_' + product, status: 'active', customer_id: 'ctm_demo', custom_data: { workspace_id: String(ws), sig }, items: [{ price: { id: price } }] } });
      const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode('e2e-webhook-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const h1 = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(ts + ':' + body)))].map(b => b.toString(16).padStart(2, '0')).join('');
      await fetch('/api/paddle/webhook', { method: 'POST', headers: { 'paddle-signature': `ts=${ts};h1=${h1}` }, body });
    }, [bill.workspaceSig, bill.workspaceId, price, product]);
  }

  // Reviews
  const reviews = [['Charged twice and nobody answers my messages. Last time I come here.', 1], ['Found hair in my drink and the staff just shrugged.', 1],
    ['Booked for 9:00 and seen at 10:30. Nobody told me anything.', 2], ['Do you offer a student discount on weekdays?', 4], ['Please add oat milk, I would come every day.', 4],
    ['Lovely place, quiet and friendly. We will be back.', 5], ['Best flat white in the neighbourhood.', 5], ['The bus stop is right outside.', 3]];
  const csv = 'text,rating\r\n' + reviews.map(([t, r]) => `"${t}",${r}`).join('\r\n') + '\r\n';
  await must(await owner.request.post(B + '/api/import', { headers: H, multipart: { file: { name: 'reviews.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) } } }));
  await post(owner, '/api/classify', {});

  // Cashier, stock, customers, bookings, reports
  await biz(owner, { action: 'settings.save', businessName: 'Corner Cafe', currency: 'USD', timezone: 'UTC', bookingOpen: true, capacity: 3, openTime: '08:00', closeTime: '20:00' });
  const id = {};
  for (const [name, price, stock] of [['Banana bread', 4, 34], ['Blueberry muffin', 3.75, 20], ['Chicken sandwich', 8.5, 30], ['Flat white', 4.5, 60], ['French fries', 4.25, 5], ['Iced lemon tea', 3.5, 46], ['Matcha latte', 5.25, 40], ['Sparkling water', 2.5, 80]])
    await biz(owner, { action: 'item.save', name, kind: 'product', price, cost: Math.round(price * 40) / 100, stock });
  await biz(owner, { action: 'item.save', name: 'Meeting room (1 hour)', kind: 'service', price: 25, duration: 60 });
  for (const i of (await get(owner, '/api/biz/items')).items) id[i.kind === 'service' ? 'Room' : i.name] = i.id;
  for (const name of ['Rina', 'Tom', 'Aisha']) await biz(owner, { action: 'customer.save', name, phone: '+44 7700 900' + name.length + '21' });
  await biz(owner, { action: 'shift.open', cash: 100 });
  let n = 0;
  for (const [method, lines] of [['card', [['Flat white', 4], ['Banana bread', 2]]], ['cash', [['Chicken sandwich', 2], ['Iced lemon tea', 2]]], ['card', [['Flat white', 3], ['Blueberry muffin', 3]]],
    ['qris', [['Matcha latte', 2], ['Sparkling water', 1]]], ['transfer', [['Room', 1], ['Flat white', 2]]], ['cash', [['French fries', 2], ['Flat white', 2]]], ['card', [['Banana bread', 3], ['Matcha latte', 2]]]])
    await biz(owner, { action: 'sale.create', ref: 'shot-sale-' + ++n + '-ref', method, paid: 500, lines: lines.map(([k, qty]) => ({ itemId: id[k], qty })) });
  const day = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
  await biz(owner, { action: 'expense.add', label: 'Milk delivery', amount: 24, date: day(0) });
  await biz(owner, { action: 'hold.save', name: 'Table 3', lines: [{ itemId: id['Flat white'], qty: 2 }] });
  for (const [t, staff] of [['10:00', 'Sari'], ['13:30', 'Budi']]) await biz(owner, { action: 'booking.create', itemId: id.Room, staff, starts: day(1) + 'T' + t, duration: 60 });

  // Team
  for (const [name, role] of [['Sari', 'staff'], ['Budi', 'cashier'], ['Maya', 'editor']]) await post(owner, '/api/users', { name, email: name.toLowerCase() + '@example.com', password: pw, role });
  const users = (await get(owner, '/api/users')).users, uid = k => users.find(u => u.name === k).id;
  for (const s of [['Morning', '08:00', '16:00'], ['Evening', '14:00', '22:00']]) await post(owner, '/api/hr', { action: 'shift.save', name: s[0], start: s[1], end: s[2] });
  const h = await get(owner, '/api/hr'), am = h.shifts.find(x => x.name === 'Morning').id, pm = h.shifts.find(x => x.name === 'Evening').id;
  const plan = { Sari: [am, am, pm, null, am, am, null], Budi: [pm, pm, null, am, pm, pm, null], Maya: [am, null, am, am, am, null, pm], Dina: [am, am, am, am, am, null, null] };
  for (const [k, days] of Object.entries(plan)) for (let i = 0; i < 7; i++) if (days[i]) await post(owner, '/api/hr', { action: 'roster.set', userId: uid(k), day: h.days[i], shiftId: days[i] });
  const login = async (k) => { const c = await br.newContext(phone); await post(c, '/api/auth/login', { email: k + '@example.com', password: pw }); return c; };
  const sari = await login('sari'), budi = await login('budi');
  await post(sari, '/api/hr', { action: 'request.add', type: 'overtime', day: h.days[2], hours: 2, note: 'Stock count' });
  await post(sari, '/api/hr', { action: 'request.add', type: 'claim', day: h.days[1], amount: 18, note: 'Cleaning supplies' });
  for (const r of (await get(owner, '/api/hr')).requests) await post(owner, '/api/hr', { action: 'request.decide', id: r.id, approve: true });
  await post(budi, '/api/hr', { action: 'request.add', type: 'swap', day: h.days[4], otherId: uid('Sari'), note: 'Family event' });
  await post(sari, '/api/hr', { action: 'request.add', type: 'loan', day: h.days[3], amount: 300, installment: 100 });
  for (const [k, base, allowance] of [['Sari', 1800, 120], ['Budi', 1900, 100], ['Maya', 2600, 200], ['Dina', 3000, 0]]) await post(owner, '/api/hr', { action: 'pay.profile', userId: uid(k), base, allowance, rate: 14, penalty: 8 });

  // Pictures. The help chat bubble and the dev badge are not part of the screen being shown.
  const shot = async (pg, url, wait, path) => {
    await pg.goto(B + url); await pg.getByText(wait).first().waitFor();
    await pg.addStyleTag({ content: '.baqi,nextjs-portal{display:none!important}' }); await pg.waitForTimeout(900); await pg.screenshot({ path });
  };
  await p.goto(B + '/inbox'); await p.getByRole('button', { name: 'Hide' }).click();
  await shot(p, '/inbox', 'Charged twice', 'inbox.png');
  await p.goto(B + '/pos'); for (const k of [/Banana bread/, /Flat white/, /Flat white/, /Matcha latte/]) await p.getByRole('button', { name: k }).first().click();
  await p.addStyleTag({ content: '.baqi,nextjs-portal{display:none!important}' }); await p.waitForTimeout(900); await p.screenshot({ path: 'pos.png' });
  await shot(p, '/schedule', 'Week of', 'schedule.png');
  await shot(p, '/payroll', 'Salary settings', 'payroll.png');
  await shot(p, '/reports', 'Best sellers', 'reports.png');
  await shot(p, '/connectors', 'WhatsApp', 'connectors.png');
  await p.goto(B + '/business'); await p.getByText('Booking page').first().waitFor();
  const paths = await p.locator('a[target="_blank"]').evaluateAll(a => a.map(x => new URL(x.href).pathname));
  const bp = await budi.newPage(); await bp.goto(B + '/pos');
  await bp.getByRole('button', { name: /Flat white/ }).click(); await bp.getByRole('button', { name: /Banana bread/ }).click(); await bp.getByRole('button', { name: /View cart/ }).waitFor();
  await bp.addStyleTag({ content: '.baqi,nextjs-portal{display:none!important}' }); await bp.waitForTimeout(600); await bp.screenshot({ path: 'm-pos.png' });
  const sp = await sari.newPage(); await sp.goto(B + '/attendance'); await sp.getByRole('button', { name: /clock in/i }).click(); await sp.waitForTimeout(1500);
  await sp.addStyleTag({ content: '.baqi,nextjs-portal{display:none!important}' }); await sp.screenshot({ path: 'm-team.png' });
  const guest = await br.newContext(phone), g = await guest.newPage();
  await shot(g, paths.find(x => x.startsWith('/b/')), 'Corner Cafe', 'booking.png');
  await shot(g, paths.find(x => x.startsWith('/r/')), 'Corner Cafe', 'review.png');
  for (const c of [owner, sari, budi, guest]) await c.close();
  return 'shots ok';
}
