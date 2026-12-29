// End-to-end checks of the business flows and the security fixes. Run against a throwaway staging install only: see README.md.
async page => {
  const B = 'http://localhost:3101', H = { origin: B }, out = [];
  const ok = (n, c, x = '') => out.push((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + x));
  let errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/status of (401|402|409)/.test(m.text())) errs.push(m.text().slice(0, 140)); });
  await page.context().clearCookies();
  const pw = () => 'T-' + Math.random().toString(36).slice(2) + 'x9!A';
  const stamp = Date.now();
  ok('signup', (await page.request.post(B + '/api/auth/signup', { data: { name: 'Staging Final', email: `final-${stamp}@example.com`, password: pw() }, headers: H })).ok());
  const api = async d => { const r = await page.request.post(B + '/api/biz/x', { data: d, headers: H }); return { s: r.status(), j: await r.json() }; };
  const get = async p => (await page.request.get(B + '/api/biz/' + p)).json();
  await api({ action: 'settings.save', businessName: 'Salon Final', currency: 'IDR', timezone: 'Asia/Jakarta', bookingOpen: true, capacity: 1, openTime: '09:00', closeTime: '21:00' });

  // money typed the Indonesian way
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(B + '/catalog');
  await page.getByLabel('Name').fill('Sampo');
  await page.getByLabel('Price').fill('1.500.000');
  await page.getByLabel('Cost (for profit)').fill('15.000');
  await page.getByLabel(/^Stock/).fill('10');
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByText('10 in stock').waitFor();
  let item = (await get('items')).items[0];
  ok('price with dots', item.price === 1500000 && item.cost === 15000, `${item.price}/${item.cost}`);
  ok('null price refused', (await api({ action: 'item.save', name: 'X', kind: 'product', price: null })).s === 400);

  const sale = o => ({ action: 'sale.create', ref: 'final-ref-1', method: 'qris', paid: 0, lines: [{ itemId: item.id, qty: 1 }], ...o });
  ok('sale', (await api(sale({ expected: 1500000 }))).s === 200);
  ok('retry same cart', (await api(sale({ expected: 1500000 }))).s === 200);
  const changed = await api(sale({ lines: [{ itemId: item.id, qty: 2 }] }));
  ok('changed cart on old ref', changed.s === 409 && changed.j.saved === true, JSON.stringify(changed));
  ok('stale price refused', (await api(sale({ ref: 'final-ref-2', expected: 1 }))).s === 409);
  // admin opened the form at stock 10, till has sold 1 since
  await api({ action: 'item.save', id: item.id, name: 'Sampo baru', kind: 'product', price: 1500000, cost: 15000, stock: 10, stockWas: 10 });
  item = (await get('items')).items[0];
  ok('edit keeps sold stock', item.stock === 9 && item.name === 'Sampo baru', String(item.stock));
  await api({ action: 'item.save', id: item.id, name: 'Sampo baru', kind: 'product', price: 1500000, cost: 15000, stock: 20, stockWas: 10 });
  ok('explicit stock change', (await get('items')).items[0].stock === 20);
  await api({ action: 'item.save', name: 'Tanpa stok', kind: 'product', price: 1000 });
  const un = (await get('items')).items.find(i => i.name === 'Tanpa stok');
  const s3 = await api({ action: 'sale.create', ref: 'final-ref-3', method: 'qris', paid: 0, lines: [{ itemId: un.id, qty: 5 }] });
  await api({ action: 'item.save', id: un.id, name: 'Tanpa stok', kind: 'product', price: 1000, stock: 7 });
  await api({ action: 'sale.void', id: s3.j.sale.id });
  ok('void does not invent stock', (await get('items')).items.find(i => i.id === un.id).stock === 7);

  // bookings: two visitors race for one slot
  await api({ action: 'item.save', name: 'Potong', kind: 'service', price: 50000, duration: 30 });
  const svc = (await get('items')).items.find(i => i.name === 'Potong');
  const pid = (await get('settings')).settings.public_id;
  const book = n => page.request.post(B + '/api/public/' + pid, { data: { action: 'book', name: 'Tamu ' + n, phone: '0812999999', itemId: svc.id, starts: '2027-02-02T10:00' }, headers: H }).then(r => r.status());
  const race = (await Promise.all([book(1), book(2), book(3)])).sort();
  ok('one booking per slot', race.join() === '200,409,409', race.join());
  const bill = await (await page.request.get(B + '/api/billing?product=kasora')).json();
  ok('online booking leaves staff quota', bill.business.find(x => x.kind === 'bookings').used === 0 && bill.business.find(x => x.kind === 'customers').used === 0);

  // reviews: simultaneous public reviews are all stored once
  await Promise.all([1, 2].map(n => page.request.post(B + '/api/public/' + pid, { data: { action: 'review', rating: 2, text: 'Antre lama ' + n }, headers: H })));
  ok('reviews stored', (await (await page.request.get(B + '/api/items')).text()).split('Antre lama').length - 1 === 2);

  // booking: a named staff member and an unassigned booking share the capacity; opening hours hold online
  const slot = o => api({ action: 'booking.create', starts: '2027-02-03T10:00', duration: 30, ...o });
  ok('staff booking', (await slot({ staff: 'Sari' })).s === 200);
  ok('unassigned cannot double book', (await slot({})).s === 409);
  await api({ action: 'settings.save', businessName: 'Salon Final', currency: 'IDR', timezone: 'Asia/Jakarta', bookingOpen: true, capacity: 2, openTime: '09:00', closeTime: '21:00' });
  ok('second chair is free', (await slot({ staff: 'Budi' })).s === 200);
  ok('same staff stays busy', (await slot({ staff: 'Sari' })).s === 409);
  const online = async starts => (await page.request.post(B + '/api/public/' + pid, { data: { action: 'book', name: 'Malam', phone: '0812999999', itemId: svc.id, starts }, headers: H })).status();
  ok('closed hours refused', (await online('2027-02-04T03:00')) === 400 && (await online('2027-02-04T20:45')) === 400);
  ok('open hours accepted', (await online('2027-02-04T20:30')) === 200);
  ok('bad hours refused', (await api({ action: 'settings.save', businessName: 'S', currency: 'IDR', timezone: 'Asia/Jakarta', bookingOpen: true, capacity: 2, openTime: '21:00', closeTime: '09:00' })).s === 400);

  // Paddle: a signed event is needed to attach a subscription to a workspace
  const ws = bill.workspaceId;
  const hook = (custom, status, sub = 'sub_e2e', offset = 0, price = 'pri_e2e_kasora') => page.evaluate(async ([custom, status, sub, offset, price]) => {
    const body = JSON.stringify({ event_type: 'subscription.updated', occurred_at: new Date(Date.now() + offset).toISOString(), data: { id: sub, status, custom_data: custom, items: [{ price: { id: price } }] } });
    const ts = Math.floor(Date.now() / 1000), enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode('e2e-webhook-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const h1 = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(ts + ':' + body)))].map(b => b.toString(16).padStart(2, '0')).join('');
    return (await fetch('/api/paddle/webhook', { method: 'POST', headers: { 'paddle-signature': `ts=${ts};h1=${h1}` }, body })).json();
  }, [custom, status, sub, offset, price]);
  await page.goto(B + '/legal/terms');
  const plan = async (p = 'kasora') => (await (await page.request.get(B + '/api/billing?product=' + p)).json()).plan;
  ok('unsigned subscription ignored', (await hook({ workspace_id: String(ws) }, 'active')).ignored === 'not verified' && (await plan()) === 'trial');
  ok('wrong signature ignored', (await hook({ workspace_id: String(ws), sig: 'a'.repeat(64) }, 'active')).ignored === 'not verified');
  ok('signed subscription applies', (await hook({ workspace_id: String(ws), sig: bill.workspaceSig }, 'active')).applied === true && (await plan()) === 'pro');
  ok('stranger cannot cancel it', (await hook({ workspace_id: String(ws), sig: bill.workspaceSig }, 'canceled', 'sub_other', 1000)).ignored === 'not verified' && (await plan()) === 'pro');
  ok('own cancel works', (await hook({ workspace_id: String(ws) }, 'canceled', 'sub_e2e', 2000)).applied === true && (await plan()) === 'trial');

  // each product is its own subscription
  const signed = { workspace_id: String(ws), sig: bill.workspaceSig };
  const payroll = () => page.request.post(B + '/api/hr', { data: { action: 'pay.profile', userId: 1, base: 0, allowance: 0, rate: 0, penalty: 0 }, headers: H }).then(r => r.status());
  await hook(signed, 'active', 'sub_echora', 3000, 'pri_e2e_pro');
  ok('echora paid, others free', (await plan('echora')) === 'pro' && (await plan('kasora')) === 'trial' && (await plan('crewora')) === 'trial');
  ok('echora does not unlock payroll', (await payroll()) === 402);
  ok('echora does not unlock sales csv', (await page.request.get(B + '/api/biz/export?kind=sales')).status() === 402);
  await hook(signed, 'active', 'sub_crew', 3100, 'pri_e2e_crewora');
  ok('crewora unlocks payroll', (await plan('crewora')) === 'pro' && (await payroll()) !== 402);
  await hook({ workspace_id: String(ws) }, 'canceled', 'sub_crew', 3200, 'pri_e2e_crewora');
  ok('cancelling one keeps the other', (await plan('crewora')) === 'trial' && (await plan('echora')) === 'pro' && (await payroll()) === 402);
  await hook({ workspace_id: String(ws) }, 'canceled', 'sub_echora', 3300, 'pri_e2e_pro');
  // All-in-One: one subscription gives all three the same plan, ends as one, and can shrink to one product.
  const three = async () => [await plan('echora'), await plan('kasora'), await plan('crewora')].join();
  await hook(signed, 'active', 'sub_all', 3400, 'pri_e2e_all');
  ok('bundle covers all three', (await three()) === 'pro,pro,pro');
  const all = await (await page.request.get(B + '/api/billing?product=all')).json();
  ok('bundle blocks a second checkout', all.bundle === true && all.subscribed === true && !all.clientToken && (await (await page.request.get(B + '/api/billing?product=echora')).json()).subscribed === true);
  await hook({ workspace_id: String(ws) }, 'canceled', 'sub_all', 3500, 'pri_e2e_all');
  ok('bundle ends for all three', (await three()) === 'trial,trial,trial');
  await hook(signed, 'active', 'sub_all2', 3600, 'pri_e2e_all');
  await hook(signed, 'active', 'sub_all2', 3700, 'pri_e2e_kasora');
  ok('bundle moved to one product', (await three()) === 'trial,pro,trial');
  await hook({ workspace_id: String(ws) }, 'canceled', 'sub_all2', 3800, 'pri_e2e_kasora');
  await hook(signed, 'active', 'sub_one', 3900, 'pri_e2e_kasora');
  ok('a single subscription blocks the bundle', (await (await page.request.get(B + '/api/billing?product=all')).json()).subscribed === true);
  await hook({ workspace_id: String(ws) }, 'canceled', 'sub_one', 3950, 'pri_e2e_kasora');

  // webhook targets inside the server are refused
  for (const url of ['https://[::ffff:127.0.0.1]/', 'https://[::1]/', 'https://127.0.0.1/', 'https://100.64.0.1/'])
    ok('blocked ' + url, (await page.request.put(B + '/api/webhook', { data: { url }, headers: H })).status() === 400);

  ok('bad source link is refused, not crashed', (await page.request.post(B + '/api/sources', { data: { type: 'feed_url', url: '', every: 'daily' }, headers: H })).status() === 400);

  // Free plan limits, then back to Pro for the paid features
  const deny = await api({ action: 'sale.create', ref: 'free-ref-01', method: 'debt', paid: 0, lines: [{ itemId: item.id, qty: 1 }] });
  ok('free: no pay later', deny.s === 402, JSON.stringify(deny));
  ok('free: no sales csv', (await page.request.get(B + '/api/biz/export?kind=sales')).status() === 402);
  ok('free: report capped', (await get('report?days=365')).free === true);
  const add = n => page.request.post(B + '/api/users', { data: { name: 'T' + n, email: `t${n}-${stamp}@example.com`, password: pw(), role: 'viewer' }, headers: H }).then(r => r.status());
  ok('free: five members', (await add(1)) === 200 && (await add(2)) === 200 && (await add(3)) === 200 && (await add(4)) === 200 && (await add(5)) === 402);
  ok('paid again', (await hook({ workspace_id: String(ws), sig: bill.workspaceSig }, 'active', 'sub_e2e2', 4000)).applied === true && (await plan()) === 'pro');

  // cash drawer, tax, pay-later, saved orders, charging a booking
  const st = o => api({ action: 'settings.save', businessName: 'Salon Final', currency: 'IDR', timezone: 'Asia/Jakarta', bookingOpen: true, capacity: 5, openTime: '09:00', closeTime: '21:00', ...o });
  await st({ taxPct: 10, servicePct: 5 });
  await api({ action: 'item.save', name: 'Kopi', kind: 'product', price: 20000, sku: '899123' });
  const kopi = (await get('items')).items.find(i => i.name === 'Kopi');
  ok('barcode stored', kopi.sku === '899123');
  ok('shift opens once', (await api({ action: 'shift.open', cash: 100000 })).s === 200 && (await api({ action: 'shift.open', cash: 1 })).s === 409);
  const line = { lines: [{ itemId: kopi.id, qty: 1 }] };
  const taxed = await api({ action: 'sale.create', ref: 'money-ref-1', method: 'cash', paid: 50000, expected: 23100, staff: 'Sari', ...line });
  ok('service then tax', taxed.s === 200 && taxed.j.sale.total === 23100, JSON.stringify(taxed.j));
  ok('pay later needs a customer', (await api({ action: 'sale.create', ref: 'money-ref-2', method: 'debt', paid: 0, ...line })).s === 409);
  const debtor = (await api({ action: 'customer.save', name: 'Bon Andi', phone: '0813' })).j.id;
  ok('down payment must be partial', (await api({ action: 'sale.create', ref: 'money-ref-3', method: 'debt', paid: 23100, customerId: debtor, ...line })).s === 409);
  const debt = (await api({ action: 'sale.create', ref: 'money-ref-4', method: 'debt', paid: 3100, customerId: debtor, ...line })).j.sale;
  const owed = async () => (await get('receipt?id=' + debt.id)).sale.owed;
  ok('owes the rest', (await owed()) === 20000);
  const pays = await Promise.all([1, 2].map(_ => api({ action: 'payment.add', ref: 'pay-ref-000' + _, saleId: debt.id, amount: 15000, method: 'cash' })));
  ok('cannot overpay, even at once', pays.map(x => x.s).sort().join() === '200,409' && (await owed()) === 5000, pays.map(x => x.s).join());
  for (let i = 0; i < 2; i++) await api({ action: 'cash.move', ref: 'cash-ref-001', amount: -5000, label: 'beli es' });
  // 100000 float + 23100 cash sale + 3100 down payment + 15000 repayment - 5000 out
  const expected = (await get('shift')).open.expected;
  ok('drawer expected', expected === 136200, String(expected));
  await api({ action: 'sale.void', id: taxed.j.sale.id });
  const closed = await api({ action: 'shift.close', counted: 113100 });
  ok('close after void matches', closed.s === 200 && closed.j.expected === 113100, JSON.stringify(closed.j));
  ok('report shows debt', (await get('report?days=7')).owed === 5000);
  ok('debtor cannot be deleted', (await api({ action: 'customer.delete', id: debtor })).s === 409);
  // cash taken in a closed shift is handed back from the next one
  const old = (await api({ action: 'sale.create', ref: 'money-ref-6', method: 'cash', paid: 30000, ...line })).j.sale;   // 23100 with service and tax
  await api({ action: 'shift.open', cash: 50000 });
  await api({ action: 'sale.void', id: old.id });
  const after = (await get('shift')).open.expected;
  ok('refund leaves today drawer', after === 50000 - 23100, String(after));
  await api({ action: 'shift.close', counted: after });
  await api({ action: 'hold.save', name: 'Meja 9', discount: 1000, staff: 'Sari', lines: [{ itemId: kopi.id, qty: 1 }] });
  const h9 = (await get('holds')).holds[0];
  ok('order keeps discount and staff', h9.discount === 1000 && h9.staff === 'Sari');
  const twice = await Promise.all([7, 8].map(n => api({ action: 'sale.create', ref: 'money-ref-' + n, method: 'qris', paid: 0, holdId: h9.id, ...line })));
  ok('saved order paid once', twice.map(x => x.s).sort().join() === '200,409', twice.map(x => x.s).join());
  await api({ action: 'hold.save', name: 'Meja 3', lines: [{ itemId: kopi.id, qty: 2 }] });
  const hold = (await get('holds')).holds[0];
  ok('order saved', hold.name === 'Meja 3' && hold.lines[0].qty === 2);
  await api({ action: 'hold.delete', id: hold.id });
  await api({ action: 'booking.create', starts: '2027-03-01T10:00', duration: 30, itemId: svc.id, customerId: debtor });
  const bk = (await get('bookings?day=2027-03-01')).bookings[0];
  await api({ action: 'sale.create', ref: 'money-ref-5', method: 'qris', paid: 0, bookingId: bk.id, customerId: debtor, lines: [{ itemId: svc.id, qty: 1 }] });
  ok('charged booking is done', (await get('booking?id=' + bk.id)).booking.status === 'done');
  ok('booking charged once', (await api({ action: 'sale.create', ref: 'money-ref-9', method: 'qris', paid: 0, bookingId: bk.id, lines: [{ itemId: svc.id, qty: 1 }] })).s === 409);
  // the till screen itself: scan, save for later, resume, pay
  await st({ taxPct: 0, servicePct: 0 });
  await page.goto(B + '/pos');
  await page.getByLabel('Search items').fill('899123');
  await page.getByLabel('Search items').press('Enter');
  await page.getByRole('button', { name: 'Complete sale' }).waitFor();
  await page.getByRole('button', { name: 'Complete sale' }).click();
  await page.getByRole('link', { name: /Send by WhatsApp/ }).waitFor();
  ok('scan and sell on screen', /Terima|struk/.test(decodeURIComponent(await page.getByRole('link', { name: /Send by WhatsApp/ }).getAttribute('href'))));

  // customers, history, exports
  const c = await api({ action: 'customer.save', name: '=HYPERLINK("x")', phone: '0812' });
  const csv = await (await page.request.get(B + '/api/biz/export?kind=customers')).text();
  ok('csv formula defused', csv.includes('"\'=HYPERLINK(""x"")"'), csv.slice(0, 200));
  ok('sales csv', (await (await page.request.get(B + '/api/biz/export?kind=sales')).text()).includes('Sampo'));
  ok('history', Array.isArray((await get('history?id=' + c.j.id)).sales));
  const home = await get('home');
  ok('overview numbers', home.sales === 5 && home.revenue === 1500000 + 23100 + 23100 + 57750 + 20000, `${home.sales}/${home.revenue}`);

  // member removal
  const email = `staf-${stamp}@example.com`, password = pw();
  ok('add member', (await page.request.post(B + '/api/users', { data: { name: 'Staf', email, password, role: 'editor' }, headers: H })).ok());
  const other = await page.context().browser().newContext();
  const o = await other.newPage();
  ok('member login', (await o.request.post(B + '/api/auth/login', { data: { email, password }, headers: H })).ok());
  ok('editor cannot export', (await o.request.get(B + '/api/biz/export?kind=customers')).status() === 403);
  const users = (await (await page.request.get(B + '/api/users')).json()).users;
  const me = users.find(u => u.role === 'admin'), staff = users.find(u => u.email === email);
  ok('editor cannot remove', (await o.request.delete(B + '/api/users?id=' + me.id, { headers: H })).status() === 403);
  ok('cannot remove self', (await page.request.delete(B + '/api/users?id=' + me.id, { headers: H })).status() === 400);
  ok('remove member', (await page.request.delete(B + '/api/users?id=' + staff.id, { headers: H })).status() === 200);
  ok('removed loses access', (await o.request.get(B + '/api/biz/items')).status() === 401);

  // every menu page, both widths
  errs = [];
  for (const p of ['home', 'inbox', 'topics', 'rules', 'team', 'pos', 'bookings', 'customers', 'catalog', 'reports', 'business', 'connectors', 'sources', 'import', 'integrations', 'billing', 'settings', 'report-bug']) {
    for (const [w, h] of [[1280, 800], [390, 844]]) {
      const before = errs.length;
      await page.setViewportSize({ width: w, height: h });
      await page.goto(B + '/' + p);
      await page.waitForTimeout(1400);
      await page.screenshot({ path: `${p}-${w}.png`, fullPage: true });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 1) out.push(`FAIL ${p}@${w} overflow ${over}`);
      if (errs.length > before) out.push(`FAIL ${p}@${w} ${errs.slice(before).join(' | ')}`);
    }
  }
  const qr = await page.goto(B + '/business').then(() => page.getByAltText('QR code for review page').getAttribute('src'));
  ok('QR shown', !!qr && qr.startsWith('data:image/png'));
  await page.goto(B + '/customers');
  await page.getByRole('button', { name: 'History' }).first().click();
  await page.getByText(/No purchases or bookings yet|sale #/).first().waitFor();
  ok('history opens', true);
  await hook(signed, 'active', 'sub_all3', 100000, 'pri_e2e_all');
  await hook(signed, 'active', 'sub_two', 110000, 'pri_e2e_kasora');
  await hook({ workspace_id: String(ws) }, 'canceled', 'sub_two', 120000, 'pri_e2e_kasora');
  ok('a second subscription cannot take a product from a live one', (await three()) === 'pro,pro,pro');
  await hook(signed, 'active', 'sub_all3', 160000, 'pri_e2e_kasora');
  await hook(signed, 'active', 'sub_all3', 140000, 'pri_e2e_all');
  ok('a late event does not restore a dropped product', (await three()) === 'trial,pro,trial');
  await hook({ workspace_id: String(ws) }, 'canceled', 'sub_all3', 170000, 'pri_e2e_kasora');
  return out.filter(x => x.startsWith('FAIL')).join('\n') + '\npassed ' + out.filter(x => x.startsWith('PASS')).length;
}
