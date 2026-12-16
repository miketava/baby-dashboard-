"""Browser checks for index.html (Playwright + Chromium). Each check passes or fails on its own.

  pip install playwright && python -m playwright install chromium
  python tests/smoke.py              # or: CHROME=/path/to/chrome python tests/smoke.py

Chart.js and PapaParse load from the CDN; set LIBDIR to a node_modules folder holding chart.js and papaparse to run offline.
"""
import asyncio, os, re, sys, json, tempfile
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
PAGE = (ROOT / 'index.html').as_uri()
VERSION = re.search(r"const APP_VERSION = '([^']+)'", (ROOT / 'index.html').read_text(encoding='utf-8')).group(1)
LIBDIR = os.environ.get('LIBDIR')
PROFILES = {
  'placement': "{onboarded:true,path:'placement',units:'imperial',name:'Ava',modules:{newborn:false}}",
  'routine':   "{onboarded:true,path:'routine',units:'imperial',feeding:'solids',name:'Leo',modules:{visits:false,workerReports:false,newborn:false}}",
  'birth':     "{onboarded:true,path:'birth',units:'metric',feeding:'breast',sex:'f',name:'Mia',modules:{schedule:false,visits:false,workerReports:false,food:false,hydration:false,cocooning:false,familyContact:false,checkins:false}}",   # as the setup wizard sets it
}
PHONE, DESKTOP = (390, 844), (1400, 900)
results = []
def check(name, ok, detail=''):
  results.append((name, bool(ok), detail)); print(('  ✓ ' if ok else '  ✗ ') + name + (f'  [{detail}]' if detail and not ok else ''))

async def libs(route):
  u = route.request.url
  if LIBDIR and 'chart.js' in u: return await route.fulfill(path=os.path.join(LIBDIR, 'chart.js/dist/chart.umd.js'), content_type='application/javascript')
  if LIBDIR and 'papaparse' in u: return await route.fulfill(path=os.path.join(LIBDIR, 'papaparse/papaparse.min.js'), content_type='application/javascript')
  if LIBDIR: return await route.abort()
  await route.continue_()

async def hold(pg, sel, ms=650):
  """Press and hold (the button fills), the quick way since 2.8.5: a tile opens its quick sheet, a big button logs now."""
  await pg.evaluate("""([s, ms]) => new Promise(res => { const t = document.querySelector(s), r = t.getBoundingClientRect(), o = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 7 };
    t.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => { t.dispatchEvent(new PointerEvent('pointerup', o)); t.click(); res(); }, ms); })""", [sel, ms])

async def open_page(browser, profile='placement', lang='en', vp=DESKTOP, touch=False, extra=None, at=None):
  ctx = await browser.new_context(viewport={'width': vp[0], 'height': vp[1]}, timezone_id='America/Toronto', has_touch=touch, is_mobile=touch)
  settings = {'seenVersion': VERSION, 'lang': lang, **(extra or {})}
  await ctx.add_init_script("if(!sessionStorage.t && !localStorage.getItem('bld.settings.v1')){sessionStorage.t=1;const s=%s;s.profile=%s;localStorage.setItem('bld.settings.v1',JSON.stringify(s));localStorage.setItem('bld.me.v1','{\"name\":\"Test\"}')}" % (json.dumps(settings), PROFILES[profile]))
  await ctx.route('**/*', lambda r: libs(r) if r.request.url.startswith('http') else r.continue_())
  pg = await ctx.new_page(); errs = []
  if at: await pg.clock.set_fixed_time(at)   # e.g. '2026-11-28T16:00:00-05:00'
  pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
  await pg.goto(PAGE); await pg.wait_for_timeout(900)
  return ctx, pg, errs

async def every_view(b):
  print('Every section renders without errors')
  for prof in PROFILES:
    for lang in ('en', 'fr'):
      for vp in (PHONE, DESKTOP):
        ctx, pg, errs = await open_page(b, prof, lang, vp)
        views = await pg.evaluate("NAV().map(t=>t.v)")
        for v in views: await pg.evaluate(f"setView('{v}')"); await pg.wait_for_timeout(250)
        check(f'{prof} · {lang} · {vp[0]}px · {len(views)} sections', not errs, '; '.join(errs[:3]))
        await ctx.close()

async def quick_log(b):
  print('Quick Log')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE)
  await pg.evaluate("openQuickLog()"); await pg.wait_for_timeout(200)
  groups = await pg.evaluate("[...document.querySelectorAll('.qlgrp h5')].map(h=>h.innerText.toLowerCase())")
  check('buttons are grouped', {'sleep', 'feeding', 'diapers'} <= set(groups), groups)
  await pg.locator('.preset', has_text=re.compile('^🍼\\s*Milk$')).last.click(); await pg.wait_for_timeout(150)
  await pg.locator('[data-for="Milk (oz)"] .chip').nth(2).click()
  fields = await pg.evaluate("[...document.querySelectorAll('#qlForm [name]')].map(e=>e.name)")
  check('Milk form has no Water field', 'Water (ml)' not in fields and 'Milk (oz)' in fields, fields)
  await pg.click('#qlForm button[type=submit]'); await pg.wait_for_timeout(300)
  row = await pg.evaluate("QUEUE.at(-1)?.row")
  check('milk saved with amount and Logged By', row and row['Category'] == 'Milk' and float(row['Milk (oz)']) == 4 and row.get('Logged By') == 'Test', row)
  await pg.evaluate("openQuickLog()"); await pg.locator('.preset', has_text=re.compile('Food')).first.click(); await pg.wait_for_timeout(150)
  await pg.locator('.cattiles [data-set-v="Breakfast"]').click(); await pg.wait_for_timeout(200)
  check('meal picker switches to Breakfast', await pg.input_value('#qlForm [name=Category]') == 'Breakfast')
  # 3.2.2: the category is big tiles on phones, not a text box that opens the keyboard
  await pg.evaluate("openQuickLogWith({ 'Category': 'Diaper - Wet' })"); await pg.wait_for_timeout(250)
  t = await pg.evaluate("[[...$$('#qlForm .cattiles [data-set-v]')].map(b => b.dataset.setV), $('#qlForm [name=Category]').type, Math.round($('#qlForm .cattile').getBoundingClientRect().height)]")
  check('diaper form: category is tiles (wet / poop / both), no text box', t[0] == ['Diaper - Wet', 'Diaper - Poop', 'Diaper - Wet + Poop'] and t[1] == 'hidden' and t[2] >= 44, t)
  await pg.locator('.cattiles [data-set-v="Diaper - Poop"]').click(); await pg.wait_for_timeout(250)
  t = await pg.evaluate("[$('#qlForm [name=Category]').value, $('#qlForm .cattile:not(.off)')?.dataset.setV]")
  check('…a tap switches to Poop', t == ['Diaper - Poop', 'Diaper - Poop'], t)
  await pg.locator('.cattiles [data-cattype]').click(); await pg.wait_for_timeout(250)
  t = await pg.evaluate("[$('#qlForm [name=Category]').type, $('#qlForm [name=Category]').value, document.activeElement?.name]")
  check('…"Other…" brings back the text box, focused', t == ['text', 'Diaper - Poop', 'Category'], t)
  # 3.0.2: hold ＋ Log in the bottom bar: the last thing logged again, without the phone's copy / select menu
  await pg.evaluate("closeQuickLog?.()"); await pg.wait_for_timeout(150)
  t = await pg.evaluate("""(() => { const b = $('#bbar [data-ql]'), cs = getComputedStyle(b), ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); b.dispatchEvent(ev);
    return [cs.userSelect || cs.webkitUserSelect, cs.webkitTouchCallout || 'none', ev.defaultPrevented]; })()""")
  check('hold ＋ Log: no text selection or copy menu', t == ['none', 'none', True], t)
  await pg.evaluate("(() => { const b = $('#bbar [data-ql]'), r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + 20, clientY: r.y + 20 })); })()")
  check('…it fills while held', await pg.evaluate("$('#bbar [data-ql]').classList.contains('holding')"))
  await pg.wait_for_timeout(600)
  check('…and opens the last thing logged here, ready to save', await pg.evaluate("$('#qlog').classList.contains('on') && !!$('#qlForm') && $('#qlForm [name=Category]').value === 'Breakfast' || $('#qlForm [name=Category]').value === 'Milk'"), await pg.evaluate("$('#qlForm [name=Category]')?.value"))
  await pg.evaluate("$('#bbar [data-ql]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))")
  # 3.2.3: nothing under an open sheet can be tapped (Quick Log's Milk behind the Measurements sheet)
  await pg.evaluate("closeQuickLog?.(); openQuickLog()"); await pg.wait_for_timeout(200)
  t = await pg.evaluate("[$('main').inert, $('#bbar').inert, $('#qlog').inert]")
  check('Quick Log open: the page behind is inert, the sheet is not', t == [True, True, False], t)
  await pg.evaluate("openMeasure()"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("[$('#qlog').inert, $('main').inert, $('#m2sheet').inert]")
  check('…a sheet on top makes Quick Log inert too', t == [True, True, False], t)
  await pg.evaluate("closeMini(); closeQuickLog()"); await pg.wait_for_timeout(200)
  t = await pg.evaluate("[...document.body.children].filter(e => e.inert).map(e => e.id || e.tagName)")
  check('…and everything is live again once they close', t == [], t)
  # 2.9.8: one Measurements button: tick weight / length / head, one field each, one entry each
  await pg.evaluate("closeQuickLog?.(); openQuickLog()"); await pg.wait_for_timeout(150)
  check('one 📏 Measurements button (no separate Weight / Length)', await pg.evaluate("[...$$('#qlog .qlgrp[data-g=health] .preset')].map(b => b.textContent).filter(t => /Measurements|Weight|Length/.test(t)).length") == 1)
  await pg.locator('#qlog .preset', has_text='Measurements').click(); await pg.wait_for_timeout(350)
  t = await pg.evaluate("[$('#m2sheet').classList.contains('on'), [...$$('#m2sheetBody .m2tog')].map(b => [b.dataset.mtog, b.classList.contains('on')]), $$('#m2sheetBody [data-mval]').length]")
  check('…opens a sheet with big Weight / Length / Head tiles, Weight ticked, one field', t == [True, [['Weight', True], ['Height', False], ['Head Circumference', False]], 1], t)
  await pg.fill('#m2sheetBody [data-mval=Weight]', '9.7 kg')
  await pg.click('#m2sheetBody [data-mtog="Head Circumference"]'); await pg.wait_for_timeout(150)
  await pg.click('#m2sheetBody [data-mtog="Height"]'); await pg.wait_for_timeout(150)
  t = await pg.evaluate("[[...$$('#m2sheetBody [data-mval]')].map(i => i.dataset.mval), $('#m2sheetBody [data-mval=Weight]').value, $('#m2sheetBody .m2save').textContent.trim()]")
  check('…ticking adds a field for each (in order), keeps what was typed, and the button counts them', t == [['Weight', 'Height', 'Head Circumference'], '9.7 kg', '✓ Save 3 measurements'], t)
  await pg.fill('#m2sheetBody [data-mval=Height]', '76')
  check('…fields use the full keyboard (units can be typed) with unit buttons, imperial by default here', await pg.evaluate("[$('#m2sheetBody [data-mval=Height]').inputMode, [...$$('#m2sheetBody [data-munit=Height]')].map(b => b.textContent + (b.classList.contains('on') ? '*' : '')).join()]") == ['text', 'cm,in*'])
  await pg.click('#m2sheetBody [data-munit=Height][data-u=cm]'); await pg.wait_for_timeout(150)
  check('…tapping cm keeps the number and remembers cm for length', await pg.evaluate("[$('#m2sheetBody [data-mval=Height]').value, S.measUnits.length]") == ['76', 'cm'])
  await pg.click('#m2sheetBody .m2save'); await pg.wait_for_timeout(250)
  check('…an empty ticked field is asked for, nothing saved', await pg.evaluate("$('#m2sheet').classList.contains('on')"))
  await pg.fill('#m2sheetBody [data-mval="Head Circumference"]', '45.5 cm'); await pg.fill('#m2sheetBody [data-mdate]', '2026-11-20'); await pg.fill('#m2sheetBody [data-mnote]', '12-month checkup')
  n0 = await pg.evaluate("QUEUE.length")
  await pg.click('#m2sheetBody .m2save'); await pg.wait_for_timeout(400)
  rows = await pg.evaluate(f"QUEUE.slice({n0}).map(q => [q.row['Category'], q.row['Value'], q.row['Date'], q.row['Start Time'], q.row['Notes']])")
  check('…saves three entries, same date and notes, all-day; “kg” and “cm” kept as typed even on an imperial profile', rows == [['Weight', '9.7 kg', '2026-11-20', '', '12-month checkup'], ['Height', '76 cm', '2026-11-20', '', '12-month checkup'], ['Head Circumference', '45.5 cm', '2026-11-20', '', '12-month checkup']], rows)
  check('…read in the units typed (French “po” too)', await pg.evaluate("[parseMeasure('9.7 kg', 'weight'), parseMeasure('45.5 cm', 'head'), metric(), +parseMeasure('18 po', 'head').toFixed(2)]") == [9.7, 45.5, False, 45.72])
  await pg.wait_for_timeout(200)
  check('…one snackbar with Undo for all three', await pg.evaluate("/Weight 9.7 kg · Length 76 cm · Head 45.5 cm/.test($('#snack').textContent) && !!$('#snack [data-snack=undo], #snack button')"))
  await pg.evaluate("openMeasure()"); await pg.wait_for_timeout(200)
  check('…next time, the same three are ticked', await pg.evaluate("$$('#m2sheetBody .m2tog.on').length") == 3)
  await pg.evaluate("closeMini(); setView('health'); UI.growthMk = 'head'; renderView(); $('#btnPastMeasure').click()"); await pg.wait_for_timeout(250)
  check('“＋ Past measurement” on the Head tab opens it with Head ticked and a date to set', await pg.evaluate("[...$$('#m2sheetBody .m2tog.on')].map(b => b.dataset.mtog).join() === 'Head Circumference' && !!$('#m2sheetBody [data-mdate]')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def score_weights(b):
  print('Routine score weights')
  ctx, pg, errs = await open_page(b)
  await pg.evaluate("openSettings('score')"); await pg.wait_for_timeout(200)
  await pg.locator('[data-sw=night]').fill('50'); await pg.wait_for_timeout(100)
  check('total is capped at 100', await pg.evaluate("swTotal()") == 100)
  await pg.click('.sw-row[data-k=milk] [data-d="-5"]')
  check('lowering shows points left', '5' in await pg.inner_text('#swPool'))
  await ctx.close()

async def filters(b):
  print('Filter buttons')
  ctx, pg, errs = await open_page(b)
  for v in ('timeline', 'health', 'nutrition', 'patterns'): await pg.evaluate(f"setView('{v}')"); await pg.wait_for_timeout(200)
  bad = await pg.evaluate("NO_FILTER_CARDS.filter(sel=>{const c=document.querySelector(sel)?.closest('.card');return c&&c.querySelector('.card-head > .fbtn')})")
  check('own-window sections have no filter button', not bad, bad)
  check('timeline has the filter button', await pg.evaluate("!!document.querySelector('#v-timeline .card-head > .fbtn')"))
  await ctx.close()

async def tour(b):
  print('Guided tour')
  for lang, vp in (('en', PHONE), ('en', DESKTOP), ('fr', PHONE)):
    ctx, pg, errs = await open_page(b, 'placement', lang, vp)
    n = await pg.evaluate("tourSteps().length"); await pg.evaluate("startTour()"); await pg.wait_for_timeout(500); miss = []
    for i in range(n):
      await pg.evaluate(f"showTourStep({i})"); await pg.wait_for_timeout(120)
      r = await pg.evaluate(f"(()=>{{const s=TOUR.steps[{i}];const el=typeof s.el==='function'?s.el():(s.el?$(s.el):document.body);return el&&el.getBoundingClientRect().width>0?'':String(typeof s.title==='function'?s.title():s.title)}})()")
      if r: miss.append(r)
    await pg.evaluate("endTour()")
    check(f'{lang} · {vp[0]}px · all {n} steps find their target', not miss and not errs, miss + errs[:2]); await ctx.close()

async def day_panel(b):
  print('Day panel')
  ctx, pg, errs = await open_page(b)
  await pg.evaluate("openDrawer(todayIdx())"); await pg.wait_for_timeout(300)
  check('next is disabled on today', await pg.evaluate("$('#drNext').disabled"))
  await pg.click('#drPrev'); await pg.wait_for_timeout(500)
  check('‹ goes to yesterday', await pg.evaluate("drawerDay === todayIdx()-1"))
  await ctx.close()

async def swipes(b):
  print('Phone swipes')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  cdp = await ctx.new_cdp_session(pg)
  async def drag(x, y, dx, dy):
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    for i in range(1, 9): await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + dx * i / 8, 'y': y + dy * i / 8}]}); await pg.wait_for_timeout(20)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(550)
  await drag(300, 500, -220, 0); check('swipe left: Today → Timeline', await pg.evaluate("VIEW") == 'timeline')
  await pg.evaluate("setView('today')"); await pg.wait_for_timeout(200); await drag(90, 500, 220, 0)
  check('swipe right at Today stays on Today', await pg.evaluate("VIEW") == 'today')
  await pg.evaluate("openQuickLog()"); await pg.wait_for_timeout(300)
  hd = await pg.evaluate("(()=>{const r=document.querySelector('#qlog header').getBoundingClientRect();return [r.x+60,r.y+r.height/2]})()")
  await drag(hd[0], hd[1], 0, 300); check('swipe Quick Log down closes it', not await pg.evaluate("$('#qlog').classList.contains('on')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def templates_and_appointments(b):
  print('Template library and calendar appointments')
  ctx, pg, errs = await open_page(b)
  ids = await pg.evaluate("S.templates.map(t=>t.id)")
  check('placement path gets visit and appointment days', {'early-visit', 'late-visit', 'midday-visit', 'afternoon-visit', 'appt-am', 'appt-midday', 'appt-pm'} <= set(ids), ids)
  picks = []
  for st in ('09:00', '11:00', '12:00', '14:30'):
    picks.append(await pg.evaluate(f"(DATA.base.planned=[{{date:isoOf(todayIdx()+1),start:'{st}',end:'{st}'}}], templateFor({{D:todayIdx()+1}}).id)"))
  check('visits pick early / late / midday / afternoon by start time', picks == ['early-visit', 'late-visit', 'midday-visit', 'afternoon-visit'], picks)
  await pg.evaluate("DATA.base.planned=[]; DATA.base.appts=[{id:'t1',date:isoOf(todayIdx()),start:'14:30',end:'15:15',title:'Dentiste',calendar:'Famille'},{id:'t2',date:isoOf(todayIdx()+1),start:'10:00',end:'10:30',title:'Médecin',calendar:'Parent'}]; analyze(); renderAll(); setView('today')")
  await pg.wait_for_timeout(300)
  check('new appointments are asked about in the banner', await pg.locator('[data-appt=t1][data-v=yes]').count() == 1)
  await pg.locator('[data-appt=t1][data-v=yes]').first.click(); await pg.wait_for_timeout(200)
  check('an accepted afternoon appointment picks its template', await pg.evaluate("templateFor({D:todayIdx()}).id") == 'appt-pm')
  await pg.locator('[data-appt=t2][data-v=ignore]').first.click(); await pg.wait_for_timeout(200)
  check('ignoring a calendar clears its questions', await pg.evaluate("apptPending().length") == 0)
  await pg.evaluate("DATA.base.appts=[{id:'h1',date:isoOf(todayIdx()+1),start:'14:00',end:'15:00',title:'Visite TS à domicile',calendar:'Famille',home:true}]; S.apptFor={h1:'main'}; analyze()")
  hv = await pg.evaluate("(()=>{const t=templateFor({D:todayIdx()+1}), b=tplById('baseline'); const v=t.items.find(i=>i.home); return [t.id, t.items.filter(i=>i.kind==='nap').map(i=>i.start).join()===b.items.filter(i=>i.kind==='nap').map(i=>i.start).join(), v&&v.start, v&&/Nap 2/.test(v.note)]})()")
  check('a home visit keeps the usual naps and flags the overlap', hv == ['home-visit', True, '14:00', True], hv)
  check('no page errors', not errs, errs[:3]); await ctx.close()
  for prof, want in (('routine', {'baseline', 'appt-am', 'appt-midday', 'appt-pm'}), ('birth', {'baseline'})):
    ctx, pg, errs = await open_page(b, prof)
    got = set(await pg.evaluate("S.templates.map(t=>t.id)"))
    check(f'{prof} path: no visit templates', got == want, sorted(got)); await ctx.close()

async def settling(b):
  print('Going up vs. asleep, soothing, time nudges')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE)
  st = await pg.evaluate("(()=>{const e=DATA.events.find(e=>e.k==='nap'&&!/car/i.test(e.cat)&&e.t!=null&&e.settleHow==='assumed');return e?[e.so-e.s, e.dur, e.t-e.s]:null})()")
  check('a nap without an asleep time settles 15 min after going up', st and st[0] == 15 and st[1] == st[2] - 15, st)
  await pg.evaluate("openQuickLogWith({Date:isoOf(todayIdx()),Category:'Sleep - Nap','Start Time':'09:57','End Time':'11:20'})"); await pg.wait_for_timeout(200)
  for n in ('10', '-1', '-1', '5'): await pg.locator(f'#qlForm [data-for="Start Time"] [data-nudge="{n}"]').click()
  check('time nudges add up (09:57 +10 −1 −1 +5 = 10:10)', await pg.input_value('#qlForm [name="Start Time"]') == '10:10')
  await pg.fill('#qlForm [name="Start Time"]', '09:57'); await pg.locator('#qlForm [data-after="15"]').click()
  check('+15 after going up fills 10:12', await pg.input_value('#qlForm [name="Asleep At"]') == '10:12')
  await pg.locator('#qlForm .ctchips [data-tag=rocking]').click(); await pg.click('#qlForm button[type=submit]'); await pg.wait_for_timeout(400)
  e = await pg.evaluate("(()=>{const e=DATA.events.filter(x=>x.local&&isSleep(x)).at(-1);return e?[e.so-e.s,e.dur,e.tags.includes('rocking')]:null})()")
  check('logged asleep time and soothing tag are used', e == [15, 68, True], e)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def connect(b):
  print('Connecting: claim, another phone, viewer keys, script update (script v1.7)')
  EP = 'https://script.google.com/macros/s/TESTDEPLOY/exec'
  st = {'secret': None, 'viewers': {}, 'posts': []}
  async def fake(route):
    req = route.request
    if req.method == 'POST':
      body = json.loads(req.post_data or '{}'); st['posts'].append(body.get('action')); a = body.get('action')
      if a == 'claim':
        if st['secret']: r = {'ok': False, 'claimed': True, 'error': 'already'}
        else: st['secret'] = body['secret']; st['viewers'] = body.get('viewers') or {}; r = {'ok': True}
      elif body.get('token') != st['secret']: r = {'ok': False, 'error': 'Unauthorized: token mismatch'}
      elif a == 'viewers': st['viewers'] = body.get('viewers') or {}; r = {'ok': True}
      else: r = {'ok': True}
    else:
      tok = re.search(r'[?&]token=([^&]*)', req.url); tok = tok.group(1) if tok else ''
      cb = re.search(r'[?&]callback=([^&]*)', req.url)
      if not st['secret']: r = {'ok': False, 'unclaimed': True, 'scriptVersion': '1.8'}
      elif tok != st['secret']: r = {'ok': False, 'error': 'Unauthorized: token mismatch'}
      else: r = {'ok': True, 'headers': ['Date', 'Start Time', 'End Time', 'Duration (min)', 'Category', 'Milk (oz)', 'Notes'], 'rows': [], 'scriptVersion': '1.8', 'config': {}, 'meds': None}
      if cb: return await route.fulfill(body=f'{cb.group(1)}({json.dumps(r)})', content_type='application/javascript')
    await route.fulfill(body=json.dumps(r), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE)
  await pg.route('https://script.google.com/**', fake)
  await pg.evaluate(f"S.endpoint={json.dumps(EP)}; S.token=''; saveSettings()")
  ok = await pg.evaluate("syncLive({quiet:true})")
  tok = await pg.evaluate("S.token")
  check('a new script is claimed with a generated secret', ok and st['secret'] == tok and len(tok) >= 16, [ok, st['posts']])
  check('then the dashboard syncs live', await pg.evaluate("DATA.source") == 'live')
  await pg.evaluate("openSettings('source')"); await pg.wait_for_timeout(200)
  check('Data source shows “Connect another phone”', await pg.locator('[data-act=connectLink]').count() == 1)
  link = await pg.evaluate("connectLink()")
  ctx2 = await b.new_context(viewport={'width': PHONE[0], 'height': PHONE[1]})
  await ctx2.add_init_script("if(!sessionStorage.t){sessionStorage.t=1;localStorage.setItem('bld.settings.v1',JSON.stringify({seenVersion:%s,lang:'en',profile:%s}))}" % (json.dumps(VERSION), PROFILES['placement']))
  await ctx2.route('**/*', lambda r: libs(r) if r.request.url.startswith('http') and 'script.google' not in r.request.url else r.continue_())
  await ctx2.route('https://script.google.com/**', fake)
  pg2 = await ctx2.new_page(); await pg2.goto(PAGE + link[link.index('#'):]); await pg2.wait_for_timeout(1200)
  got = await pg2.evaluate("[S.endpoint, S.token, location.hash, DATA.source]")
  check('the connect link sets up another phone and leaves the address bar', got == [EP, tok, '', 'live'], got)
  await pg2.evaluate("S.endpoint=''; S.token=''; saveSettings(); openSettings('source')"); await pg2.wait_for_timeout(200)
  await pg2.fill('#connectPaste', 'Here you go: ' + link); await pg2.locator('[data-act=connectPaste]').click(); await pg2.wait_for_timeout(800)
  got = await pg2.evaluate("[S.endpoint, S.token, DATA.source]")
  check('a pasted connect link (iPhone Home Screen app) connects too', got == [EP, tok, 'live'], got); await ctx2.close()
  await pg.evaluate("openSettings('sharing')"); await pg.wait_for_timeout(200)
  await pg.locator('[data-act=vCreate]').click(); await pg.wait_for_timeout(400)
  key = await pg.evaluate("S.share.viewers.at(-1).key")
  check('a new viewer key is pushed to the script', key in st['viewers'] and st['viewers'][key]['exclude'], st['viewers'])
  check('no “paste this line” steps on script v1.7', await pg.locator('[data-act=vCopy]').count() == 0)
  pg.once('dialog', lambda d: asyncio.ensure_future(d.accept()))
  await pg.locator('[data-act=vRemove]').last.click(); await pg.wait_for_timeout(400)
  check('removing it revokes it on the script', key not in st['viewers'])
  await pg.evaluate("openSettings('source')"); await pg.wait_for_timeout(200)
  check('no Update script button or one-tap text (removed in v1.48)', await pg.locator('[data-act=updateScript]').count() == 0 and 'one-tap' not in (await pg.locator('#mSettings').inner_text()).lower())
  check('the copied script holds no secret and no self-update', await pg.evaluate("!/const SECRET\\s*=\\s*'/.test(APPS_SCRIPT) && !/selfUpdate|script\\.googleapis/.test(APPS_SCRIPT) && typeof APPS_MANIFEST === 'undefined'"))
  check('no page errors', not [e for e in errs if 'Failed to load resource' not in e], errs[:3]); await ctx.close()

DOC_INJECT = """(() => {
  const b = demoRecords(), T = todayIdx(); b.headers = [...b.headers, 'Private Notes'];
  const add = (d, st, en, cat, notes, tags, priv) => b.records.push({ 'Date': isoOf(T + d), 'Start Time': st, 'End Time': en, 'Category': cat, 'Notes': notes || '', 'Tags': tags || '', 'Private Notes': priv || '' });
  add(-1, '10:00', '', 'Health / Incident', 'Runny nose', '', 'PRIV-SECRET-123'); add(-1, '12:30', '', 'Lunch', 'Après la sieste, elle a mangé', '', '');
  add(-2, '18:00', '', 'Temperature', 'after nap', '', ''); b.records[b.records.length - 1]['Value'] = '38.4';
  add(-1, '07:30', '', 'Diaper - Poop', '', 'hard'); add(-2, '07:30', '', 'Diaper - Poop', '', 'hard'); add(-3, '07:30', '', 'Diaper - Poop', '', 'hard');
  b.planned = []; b.appts = [{ id:'doc1', date: isoOf(T + 1), start:'10:00', end:'10:30', title:'Pédiatre - Dr Roy', calendar:'Famille' }];
  S.apptFor = { doc1: apptKid() }; ingest(b, 'demo', 'Demo Mode');
})()"""

async def doctor_report(b):
  print('Doctor visit summary (V6)')
  for prof in PROFILES:
    for lang in ('en', 'fr'):
      ctx, pg, errs = await open_page(b, prof, lang)
      await pg.evaluate(DOC_INJECT); await pg.wait_for_timeout(200)
      await pg.evaluate("openDoctorReport('doc1')"); await pg.wait_for_timeout(300)
      html = await pg.evaluate("$('#repBody').innerHTML"); txt = await pg.evaluate("$('#repBody').innerText")
      ok = ('Doctor visit summary' if lang == 'en' else 'Sommaire pour la visite médicale') in txt and 'Pédiatre' in txt
      check(f'{prof} · {lang}: renders with the appointment', ok and not errs, '; '.join(errs[:3]) or txt[:120])
      check(f'{prof} · {lang}: no Private Notes text', 'PRIV-SECRET-123' not in html)
      check(f'{prof} · {lang}: no family-contact or visit details', not re.search(r'Family contact|Contacts famille|Visite parents|caseworker|intervenant', txt), txt[:80])
      await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', at='2026-11-28T16:00:00-05:00')
  await pg.evaluate(DOC_INJECT); await pg.wait_for_timeout(200)
  check('waking rule: a 3-min fuss is not a waking, 5 min or no end time is', await pg.evaluate("[isWaking({k:'awake',s:0,t:3}), isWaking({k:'awake',s:0,t:5}), isWaking({k:'awake',s:0,t:null})]") == [False, True, True])
  before = await pg.evaluate("[...DAYS.values()].reduce((a,d)=>a+(d.wakings||0),0)")
  await pg.evaluate("""(() => { const b = DATA.base, D = todayIdx() - 2, n = b.records.find(r => r['Category'] === 'Sleep - Night' && r['Date'] === isoOf(D));
    b.records.push({ 'Date': isoOf(D + 1), 'Start Time': '01:00', 'End Time': '01:03', 'Category': 'Awake / Restless' }, { 'Date': isoOf(D + 1), 'Start Time': '03:00', 'End Time': '03:12', 'Category': 'Awake / Restless' }); reingest(); })()""")
  after = await pg.evaluate("[...DAYS.values()].reduce((a,d)=>a+(d.wakings||0),0)")
  check('waking rule: a night gets +1 waking for a 3-min and a 12-min row', after - before == 1, (before, after))
  await pg.evaluate("S.upOpen = true; setView('today'); renderAll()"); await pg.wait_for_timeout(300)
  await pg.locator('.ucal[data-up]').last.click(); await pg.wait_for_timeout(150)
  check('Coming up: “Summary for this appointment” on tomorrow’s appointment', await pg.locator('#upPop [data-docrep=doc1]').count() == 1)
  check('Tomorrow card has the button too', await pg.locator('#tomorrowCard [data-docrep=doc1]').count() == 1)
  await pg.locator('#upPop [data-docrep=doc1]').click(); await pg.wait_for_timeout(300)
  txt = await pg.evaluate("$('#repBody').innerText")
  check('it opens the summary for that appointment', await pg.evaluate("$('#report').classList.contains('on') && repMode === 'doctor'") and 'Pédiatre - Dr Roy' in txt)
  check('suggested questions come from the flags (hard poops, fever)', 'Poop: hard 3 of the last' in txt and 'Fever on 1 day' in txt, txt[-600:])
  await pg.fill('#repComment', 'Is the rash an allergy?'); await pg.wait_for_timeout(700)
  check('questions typed before printing are in the summary', 'Is the rash an allergy?' in await pg.evaluate("$('#repBody').innerText"))
  await pg.click('#repSave'); await pg.wait_for_timeout(200)
  check('a saved copy keeps the questions', await pg.evaluate("REPS.snaps.at(-1).html.includes('Is the rash an allergy?') && REPS.snaps.at(-1).label.startsWith('Doctor visit')"))
  await pg.select_option('#repDocSince', '30'); await pg.wait_for_timeout(200)
  check('period picker: last 30 days', await pg.evaluate("reportRange().len") == 30)
  check('no page errors', not errs, errs[:3]); await ctx.close()

TAP_AUDIT = """sel => [...document.querySelectorAll(sel)].filter(el => { const r = el.getBoundingClientRect(); return r.width && r.height && getComputedStyle(el).visibility !== 'hidden' && el.offsetParent !== null && !(/^(checkbox|radio)$/.test(el.type) && el.closest('label')); })
  .map(el => { const r = el.getBoundingClientRect(); return [String(el.className || el.tagName), (el.innerText || '').trim().slice(0, 20), Math.round(r.width), Math.round(r.height)]; }).filter(x => x[2] < 44 || x[3] < 44)"""
TAPPABLE = 'button, a, select, input, [role=button], .chip'

async def redesign_home(b):
  print('V7 phase 1: Home, one-tap logging, Insights (phone)')
  for prof in PROFILES:
    for lang in ('en', 'fr'):
      ctx, pg, errs = await open_page(b, prof, lang, PHONE, touch=True, at='2026-11-28T13:20:00-05:00')
      ok = await pg.evaluate("!!$('#m2home .m2hero') && getComputedStyle($('#today')).display === 'none'")
      check(f'{prof} · {lang}: Home hero shows, the old banner is behind Details', ok and not errs, '; '.join(errs[:3]))
      small = await pg.evaluate(TAP_AUDIT, f'#m2home :is({TAPPABLE}), .bbar :is({TAPPABLE})')
      check(f'{prof} · {lang}: Home and bottom bar tap targets ≥ 44 px', not small, small[:4])
      await pg.evaluate("setView('insights')"); await pg.wait_for_timeout(200)
      check(f'{prof} · {lang}: Insights hub renders', await pg.locator('.m2ins').count() >= 3 and not errs, errs[:2])
      await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-28T13:20:00-05:00')
  cnt = "DATA.events.filter(e => e.k === 'diaper' && e.d === todayIdx()).length"
  n0 = await pg.evaluate(cnt)
  await hold(pg, '.m2tile[data-tile=diaper]'); await pg.wait_for_timeout(400)
  check('Diaper tile opens a sheet with big buttons (≥ 44 px)', await pg.locator('#m2sheet.on .m2big').count() == 3 and not await pg.evaluate(TAP_AUDIT, f'#m2sheet :is({TAPPABLE})'))
  await pg.tap('.m2pill[data-v=hard]'); await pg.tap('[data-mact=poop]'); await pg.wait_for_timeout(300)
  check('one tap saves the diaper with its consistency', await pg.evaluate(cnt) == n0 + 1 and await pg.evaluate("DATA.events.filter(e => e.k === 'diaper' && e.d === todayIdx()).pop().tags.includes('hard')"))
  # 3.10.4: Soft (type 5), between Formed and Loose
  await hold(pg, '.m2tile[data-tile=diaper]'); await pg.wait_for_timeout(400)
  r = await pg.evaluate("[...document.querySelectorAll('.m2pill[data-v]')].map(b => b.dataset.v).filter(v => STOOL_KEYS.includes(v))")
  check('poop consistency has Soft between Formed and Loose', r == ['hard', 'formed', 'soft', 'loose', 'watery'], r)
  await pg.tap('.m2pill[data-v=soft]'); await pg.tap('[data-mact=poop]'); await pg.wait_for_timeout(300)
  check('…and saves as the tag “soft”', await pg.evaluate("DATA.events.filter(e => e.k === 'diaper' && e.d === todayIdx()).pop().tags.join() === 'soft'"))
  check('the snackbar offers Undo and Edit', await pg.locator('#snack.on [data-sn=undo]').count() == 1 and await pg.locator('#snack.on [data-sn=edit]').count() == 1)
  await pg.tap('[data-sn=undo]'); await pg.wait_for_timeout(400)
  check('Undo removes it again', await pg.evaluate(cnt) == n0 + 1)   # the Soft one stays; the Hard one is undone
  VSWIPE = """([sel, dy]) => { const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 120;
    const t = (cy) => new Touch({ identifier: 2, target: el, clientX: x, clientY: cy });
    el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(y)], changedTouches: [t(y)] }));
    for (let i = 1; i <= 6; i++) el.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [t(y + dy * i / 6)], changedTouches: [t(y + dy * i / 6)] }));
    el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(y + dy)] })); }"""
  await hold(pg, '.m2tile[data-tile=diaper]'); await pg.wait_for_timeout(400)
  check('the sheet says it can be swiped up for time and notes', 'Swipe up' in await pg.inner_text('#m2pullhint'))
  await pg.tap('.m2pill[data-v=hard]'); await pg.wait_for_timeout(100)
  await pg.evaluate(VSWIPE, ['#m2sheet .m2panel', -160]); await pg.wait_for_timeout(500)
  ql = await pg.evaluate("QL && [QL.row['Category'], QL.row['Tags'], !!QL.row['Start Time'], $('#qlog').classList.contains('on'), !$('#m2sheet').classList.contains('on')]")
  check('swiping up opens the full form with what was picked (Poop · hard, start time now)', ql and ql[0] == 'Diaper - Poop' and 'hard' in ql[1] and ql[2] and ql[3] and ql[4], ql)
  check('…which has Notes and End time', await pg.locator('#qlog textarea, #qlog [name=Notes], #qlog #qNotes').count() > 0)
  await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(300)
  await hold(pg, '.m2tile[data-tile=meal]'); await pg.wait_for_timeout(400)
  await pg.tap('#m2sheet [data-mact=detail]'); await pg.wait_for_timeout(400)
  check('“Time, notes & more” does the same (meal type kept)', await pg.evaluate("$('#qlog').classList.contains('on') && ['Breakfast','Lunch','Snack','Dinner'].includes(QL.row['Category'])"))
  await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(300)
  await hold(pg, '.m2primary'); await pg.wait_for_timeout(300)
  check('the primary button starts a nap, then becomes Woke up', await pg.evaluate("DATA.events.some(e => e.ongoing && isNap(e))") and 'Woke up' in await pg.inner_text('.m2primary'))
  await pg.wait_for_timeout(5300)
  await hold(pg, '.m2primary'); await pg.wait_for_timeout(300)
  check('Woke up shows Awake at once but waits for the undo window', 'Awake' in await pg.inner_text('.m2state') and await pg.evaluate("DATA.events.some(e => e.ongoing && isNap(e))"))
  await pg.wait_for_timeout(5400)
  check('…then ends the nap', not await pg.evaluate("DATA.events.some(e => e.ongoing && isNap(e))"))
  await pg.evaluate("openQuickLog()"); await pg.wait_for_timeout(300)
  small = await pg.evaluate(TAP_AUDIT, f'#qlog :is({TAPPABLE})')
  check('Quick Log tap targets ≥ 44 px', not small, small[:4])
  check('no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-28T23:40:00-05:00')
  acts = "[...document.querySelectorAll('.m2acts button')].map(b => b.innerText)"
  a = await pg.evaluate(acts)
  check('at night the main button is Night waking, not the end of the night', 'Night waking' in a[0] and 'Up for the day' in a[1], a)
  await hold(pg, '.m2primary'); await pg.wait_for_timeout(300)
  a = await pg.evaluate(acts)
  check('during a waking: Back asleep, and the hero says awake in the night', 'Back asleep' in a[0] and 'Awake in the night' in await pg.inner_text('.m2state'), a)
  await ctx.close()
  global PAGE
  import tempfile
  app_page = PAGE; stage = Path(tempfile.mkdtemp()) / 'index.html'
  stage.write_text((ROOT / 'index.html').read_text(encoding='utf-8').replace('const NEXT_BUILD = false;', 'const NEXT_BUILD = true;', 1), encoding='utf-8')
  PAGE = stage.as_uri()   # the staging copy (tools/deploy-next.sh flips NEXT_BUILD)
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE)
  imp = await pg.evaluate("JSON.parse(localStorage['bld2.imported'] || 'null')")   # property access reads the raw key
  check('staging copy: settings and Who am I copied, no offline queue', imp and 'settings.v1' in imp['keys'] and 'me.v1' in imp['keys'] and 'local.v2' not in imp['keys'], imp)
  await pg.evaluate("S.title = 'Next only'; saveSettings()")
  raw = await pg.evaluate("[JSON.parse(localStorage['bld2.settings.v1']).title, JSON.parse(localStorage['bld.settings.v1']).title || '']")
  check('the staging copy writes its own keys and leaves the app’s settings alone', raw[0] == 'Next only' and raw[1] != 'Next only', raw)
  await ctx.close()
  PAGE = app_page
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE)
  await pg.evaluate("S.title = 'App title'; saveSettings()")
  raw = await pg.evaluate("[JSON.parse(localStorage['bld.settings.v1']).title, localStorage['bld2.settings.v1'] || '']")
  check('the app itself keeps using its own storage (offline queue and drafts carry on)', raw[0] == 'App title' and 'App title' not in raw[1], raw)
  await ctx.close()

SWIPE_JS = """([sel, dx]) => { const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.left + r.width * .7, y = r.top + r.height / 2;
  const t = (cx) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: y });
  el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(x)], changedTouches: [t(x)] }));
  for (let i = 1; i <= 6; i++) el.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [t(x + dx * i / 6)], changedTouches: [t(x + dx * i / 6)] }));
  el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(x + dx)] })); }"""

async def redesign_sections(b):
  print('V7 phase 2: sections, day panel, swipe rows (phone)')
  for prof in ('placement', 'birth'):
    ctx, pg, errs = await open_page(b, prof, 'en', PHONE, touch=True)
    views = await pg.evaluate("NAV().map(t => t.v).filter(v => v !== 'timeline')")
    for v in views:
      await pg.evaluate(f"setView('{v}')"); await pg.wait_for_timeout(250)
      small = await pg.evaluate(TAP_AUDIT, f'#v-{v} :is({TAPPABLE})')
      check(f'{prof} · {v}: tap targets ≥ 44 px', not small, small[:4])
    await pg.evaluate("setView('today'); openDrawer(todayIdx() - 1)"); await pg.wait_for_timeout(400)
    small = await pg.evaluate(TAP_AUDIT, f'#drawer :is({TAPPABLE})')
    check(f'{prof} · day panel: tap targets ≥ 44 px', not small, small[:4])
    check(f'{prof}: no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-29T15:00:00-05:00')   # a fixed afternoon: a run across midnight moved “today”
  await hold(pg, '.m2tile[data-tile=diaper]'); await pg.wait_for_timeout(350); await pg.tap('[data-mact=wet]'); await pg.wait_for_timeout(300)
  await pg.evaluate("snackFlush()")
  mineN = "[...document.querySelectorAll('#todayEv li[data-ev]')].filter(li => { const e = evById(li.dataset.ev); return e && e.local && e.cat === 'Diaper - Wet'; }).length"
  n0 = await pg.evaluate(mineN)
  await pg.evaluate("[...document.querySelectorAll('#todayEv li[data-ev]')].find(li => { const e = evById(li.dataset.ev); return e && e.local && e.cat === 'Diaper - Wet'; }).dataset.mine = 1")
  await pg.evaluate(SWIPE_JS, ['#todayEv li[data-mine]', -170]); await pg.wait_for_timeout(350)
  check('swipe left on an entry shows Edit and Delete', await pg.locator('#todayEv li.sw-open .swact [data-swdel]').count() == 1)
  await pg.tap('#todayEv li.sw-open [data-swdel]'); await pg.wait_for_timeout(350)
  await pg.evaluate("renderTodayEntries()")
  check('Delete hides it at once, even through a re-render', await pg.evaluate(mineN) == n0 - 1)
  await pg.tap('[data-sn=undo]'); await pg.wait_for_timeout(300)
  check('Undo brings it back', await pg.evaluate(mineN) == n0 == 1)
  await pg.evaluate("[...document.querySelectorAll('#todayEv li[data-ev]')].find(li => { const e = evById(li.dataset.ev); return e && e.local && e.cat === 'Diaper - Wet'; }).dataset.mine = 1")
  await pg.evaluate(SWIPE_JS, ['#todayEv li[data-mine]', -170]); await pg.wait_for_timeout(300)
  await pg.tap('#todayEv li.sw-open [data-swdel]'); await pg.wait_for_timeout(200); await pg.evaluate("snackFlush()"); await pg.wait_for_timeout(300)
  check('…or it is deleted after the undo window', await pg.evaluate("!DATA.events.some(e => e.local && e.cat === 'Diaper - Wet' && e.d === todayIdx())"))
  await pg.evaluate("setView('insights')"); await pg.wait_for_timeout(200)
  check('Insights cards carry a 14-day sparkline', await pg.locator('.m2ins .ispark').count() >= 2)
async def translations(b):
  print('Notes in the app’s language (v1.47)')
  ctx, pg, errs = await open_page(b, 'placement', 'fr')
  await pg.evaluate(DOC_INJECT); await pg.wait_for_timeout(200)
  # pretend to be live with Apps Script v1.10 and a translate endpoint
  await pg.evaluate("""(() => { DATA.source = 'live'; S.endpoint = 'https://example.invalid/exec'; S.token = 'x'.repeat(20); SCRIPT_SEEN = '1.13';
    window.__trCalls = []; window.cfgPost = async body => { __trCalls.push(body); return { ok: true, translations: body.texts.map(t => [body.to, t, 'FR: ' + t]) }; }; })()""")
  n = await pg.evaluate("ensureTranslations()")
  calls = await pg.evaluate("__trCalls")
  check('asks the script for English notes, in batches of 40, into French', n > 0 and all(c['action'] == 'translate' and c['to'] == 'fr' and len(c['texts']) <= 40 for c in calls), (n, len(calls)))
  check('never sends private notes', not any('PRIV-SECRET-123' in t for c in calls for t in c['texts']))
  check('French-looking notes are not sent', not any(t == 'Après la sieste, elle a mangé' for c in calls for t in c['texts']))
  again = await pg.evaluate("__trCalls.length = 0, ensureTranslations().then(() => __trCalls.length)")
  check('each note is translated once', again == 0, again)
  await pg.evaluate("setView('today')"); await pg.wait_for_timeout(200)
  check('entries show the translation with a 🌐 (original on hover)', await pg.locator('#todayEv .trm').count() > 0)
  await pg.evaluate("openDoctorReport('doc1'); docSince = '30'; S.report.includeNotes = true; renderReport()"); await pg.wait_for_timeout(300)
  txt = await pg.evaluate("$('#repBody').innerText")
  check('the doctor summary uses the French notes and says so', 'FR: Runny nose' in txt and 'Notes traduites automatiquement' in txt, txt[-300:])
  await pg.evaluate("S.report.origNotes = true; renderReport()"); await pg.wait_for_timeout(200)
  txt = await pg.evaluate("$('#repBody').innerText")
  check('Original notes puts the English back', 'Runny nose' in txt and 'FR: Runny nose' not in txt and 'traduites automatiquement' not in txt)
  await pg.evaluate("S.report.origNotes = false")
  await pg.fill('#repComment', 'Is the rash an allergy?'); await pg.wait_for_timeout(600)
  check('questions typed in English offer 🌐 Translate', await pg.is_visible('#repTrQ'))
  await pg.click('#repTrQ'); await pg.wait_for_timeout(400)
  check('…and are replaced by the translation', await pg.input_value('#repComment') == 'FR: Is the rash an allergy?')
  await pg.evaluate("S.translateNotes = false; renderAll()")
  check('the setting turns it off', await pg.locator('#todayEv .trm').count() == 0)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def redesign_timeline(b):
  print('V7 phase 3: Timeline day view (phone)')
  for prof in PROFILES:
    for lang in ('en', 'fr'):
      ctx, pg, errs = await open_page(b, prof, lang, PHONE, touch=True)
      await pg.evaluate("setView('timeline')"); await pg.wait_for_timeout(300)
      ok = await pg.evaluate("document.body.classList.contains('tl-day') && !!$('#dayView .dvag') && getComputedStyle($('#tlGridCard')).display === 'none'")
      check(f'{prof} · {lang}: Timeline opens on today as a day view', ok and not errs, errs[:2])
      await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("setView('timeline')"); await pg.wait_for_timeout(300)
  T0 = await pg.evaluate("todayIdx()")
  y0 = await pg.evaluate("scrollY")
  await pg.evaluate("window.__card = $('#dayView .dvcard'); window.__nav = $('#dayView .dvnav')")
  await pg.tap('[data-dvgo="-1"]'); await pg.wait_for_timeout(500)
  check('changing day keeps the same card and header (no rebuild, no flash)', await pg.evaluate("$('#dayView .dvcard') === __card && $('#dayView .dvnav') === __nav"))
  await pg.tap('[data-dvgo="1"]'); await pg.wait_for_timeout(500)
  await pg.tap('[data-dvgo="-1"]'); await pg.wait_for_timeout(500)
  check('changing day keeps the page where it was (no jump to now)', abs(await pg.evaluate("scrollY") - y0) < 2 and await pg.is_visible('#dayView .dvnav'), (y0, await pg.evaluate("scrollY")))
  check('‹ goes to yesterday', await pg.evaluate("dvDay()") == T0 - 1 and 'Yesterday' in await pg.inner_text('#dayView h2'))
  await pg.evaluate(SWIPE_JS, ['#dayView .dvag', 160]); await pg.wait_for_timeout(500)
  check('swiping right goes back another day', await pg.evaluate("dvDay()") == T0 - 2)
  check('the day has blocks and instant markers', await pg.locator('#dayView .dvb').count() > 3 and await pg.locator('#dayView .dvm').count() > 0)
  await pg.locator('#dayView .dvb').first.tap(); await pg.wait_for_timeout(400)
  check('tapping a block shows its details in a sheet', await pg.is_visible('#m2sheet.on .dvinfo') and await pg.locator('#m2sheet [data-dvopen]').count() == 1)
  await pg.tap('#m2sheet [data-dvopen]'); await pg.wait_for_timeout(500)
  check('…with Open the day', await pg.evaluate("$('#drawer').classList.contains('on')"))
  await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(200)
  small = await pg.evaluate(TAP_AUDIT, '#dayView :is(.dvmode button, .dvnav button, .dvchips button)')
  check('day view controls ≥ 44 px', not small, small[:3])
  await pg.tap('[data-dvmode=grid]'); await pg.wait_for_timeout(300)
  check('All days switches back to the 24-hour grid', await pg.evaluate("!document.body.classList.contains('tl-day') && getComputedStyle($('#tlGridCard')).display !== 'none' && $$('#timeline .tl-row').length > 3"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def redesign_phase4(b):
  print('V7 phase 4: Settings list, report flow, wizard, tablets')
  for lang in ('en', 'fr'):
    ctx, pg, errs = await open_page(b, 'placement', lang, PHONE, touch=True)
    await pg.tap('#btnSettings'); await pg.wait_for_timeout(400)
    rows = await pg.locator('#mSettings.setacc #setNav button[data-p] .sdesc').count()
    check(f'{lang}: Settings opens as one page of sections, all folded, each saying what it holds', rows >= 10 and not await pg.is_visible('#setPane'))
    pages = await pg.evaluate("[...document.querySelectorAll('#setNav button[data-p]')].filter(b => b.offsetParent).map(b => b.dataset.p)")
    worst = []
    for pn in pages:
      await pg.evaluate(f"$('#setNav button[data-p={pn}]').click()"); await pg.wait_for_timeout(150)
      small = await pg.evaluate(TAP_AUDIT, f'#mSettings :is({TAPPABLE})')
      if small: worst.append((pn, small[:2]))
    check(f'{lang}: every section: tap targets ≥ 44 px', not worst, worst[:3])
    await pg.evaluate("$('#setNav button[data-p=targets]').click()"); await pg.wait_for_timeout(300)
    r = await pg.evaluate("(() => { const w = $('#setSec'); return [!!w && w.contains($('#setPane')) && w.querySelector(':scope > button').dataset.p, getComputedStyle(w.querySelector(':scope > button')).position, Math.round(w.getBoundingClientRect().top - $('#mSettings .mbody').getBoundingClientRect().top)]; })()")
    check(f'{lang}: a section opens in place under its row, scrolled to the top, with a sticky header', r[0] == 'targets' and r[1] == 'sticky' and abs(r[2]) < 4, r)
    await pg.evaluate("$('#mSettings .mbody').scrollTop += 500"); await pg.wait_for_timeout(150)
    stuck = await pg.evaluate("Math.round($('#setSec > button').getBoundingClientRect().top - $('#mSettings .mbody').getBoundingClientRect().top)")
    check(f'{lang}: …the header stays at the top while scrolling its section', abs(stuck) < 3, stuck)
    await pg.evaluate("$('#setSec > button').click()"); await pg.wait_for_timeout(200)
    check(f'{lang}: tapping the header again folds it', not await pg.is_visible('#setPane') and not await pg.evaluate("!!$('#setSec')"))
    await pg.evaluate("$('#mSettings [data-close]').click(); openSettings('about')"); await pg.wait_for_timeout(400)
    check(f'{lang}: opening Settings on a page opens that section', await pg.evaluate("$('#setSec > button')?.dataset.p === 'about'") and await pg.is_visible('#setPane'))
    await pg.evaluate("$('#mSettings [data-close]').click(); setView('insights')"); await pg.wait_for_timeout(300)
    UNDER = "(() => { const i = $('#bbarInd'), b = $('.bbar button.on'); if (!i || !b) return false; const r = i.getBoundingClientRect(), q = b.getBoundingClientRect(); return Math.abs(r.left - q.left) < 2 && Math.abs(r.width - q.width) < 2 && getComputedStyle(i).backgroundColor !== 'rgba(0, 0, 0, 0)' && getComputedStyle(b).fontWeight >= 700; })()"
    await pg.wait_for_timeout(450)
    check(f'{lang}: a light-purple square sits under the selected bottom tab', await pg.evaluate(UNDER))
    await pg.evaluate("setView('timeline')"); await pg.wait_for_timeout(500)
    check(f'{lang}: the square slides to the newly selected tab (one square, no pill)', await pg.evaluate(UNDER) and await pg.evaluate("document.querySelectorAll('#bbarInd').length === 1 && !document.getAnimations().some(a => a.animationName === 'm2pill')"))
    await pg.evaluate("setView('insights')"); await pg.wait_for_timeout(300)
    t = await pg.evaluate("$('#m2ins [data-goview=awards] b, [data-goview=awards].m2ins b')?.textContent || ''")
    import re as _re
    check(f'{lang}: Insights badges card counts tiers out of the total', bool(_re.search(r'\d+ (of|sur) \d+', t)), t)
    await pg.evaluate("setView('awards')"); await pg.wait_for_timeout(400)
    r = await pg.evaluate("[...document.querySelectorAll('.achsumc')].map(c => c.textContent)")
    check(f'{lang}: Badges page opens with a per-tier summary (bronze, silver, gold…)', len(r) >= 3 and ('Bronze' in r[0]), r)
    await pg.evaluate("setView('insights')"); await pg.wait_for_timeout(300)
    await pg.evaluate("openReport('doctor')"); await pg.wait_for_timeout(400)
    check(f'{lang}: report options are folded, Print is pinned at the bottom', not await pg.is_visible('#repOpts') and await pg.evaluate("getComputedStyle($('#repPrint')).position === 'fixed'"))
    await pg.tap('#repOptsBtn'); await pg.wait_for_timeout(200)
    check(f'{lang}: …and open with one tap (questions for the doctor)', await pg.is_visible('#repComment'))
    small = await pg.evaluate(TAP_AUDIT, f'#report :is(.rep-tools, .rep-opts) :is({TAPPABLE})')
    check(f'{lang}: report controls ≥ 44 px', not small, small[:3])
    await pg.evaluate("closeReport(); openWizard()"); await pg.wait_for_timeout(300)
    small = await pg.evaluate(TAP_AUDIT, f'.modal.on :is({TAPPABLE})')
    check(f'{lang}: setup wizard tap targets ≥ 44 px', not small, small[:3])
    check(f'{lang}: no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', (820, 1180), touch=True)
  check('tablet (820 px): Home with six tiles across', await pg.evaluate("!!$('#m2home .m2hero') && getComputedStyle($('.m2tiles')).gridTemplateColumns.split(' ').length === 6"))
  small = await pg.evaluate(TAP_AUDIT, f'#m2home :is({TAPPABLE})')
  check('tablet: Home tap targets ≥ 44 px', not small, small[:3])
  check('no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', DESKTOP)
  check('computer: classic Today banner, no Home', await pg.evaluate("!$('#m2home').innerHTML && getComputedStyle($('#today')).display !== 'none'"))
  await ctx.close()

async def redesign_fold(b):
  print('V7 phase 2 remainder: takeaway-first cards, compact day panel (phone)')
  for lang in ('en', 'fr'):
    ctx, pg, errs = await open_page(b, 'placement', lang, PHONE, touch=True)
    for v in ('sleep', 'nutrition', 'health', 'patterns', 'checkins', 'contact'):
      await pg.evaluate(f"UI.healthTab = 'all'; setView('{v}')"); await pg.wait_for_timeout(250)   # health: the “All” tab folds like the others
      r = await pg.evaluate(f"(() => {{ const cs = [...document.querySelectorAll('#v-{v} .m2fold')]; return [cs.length, cs.filter(c => c.classList.contains('open')).length, cs.filter(c => (c.querySelector(':scope > .m2take, :scope > .take')?.textContent || '').trim()).length]; }})()")
      check(f'{lang} · {v}: foldable cards, all open to start, most with a takeaway', r[0] >= 3 and r[1] == r[0] and r[2] >= r[0] * .6, r)
    check(f'{lang}: no page errors', not errs, errs[:2]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("setView('nutrition')"); await pg.wait_for_timeout(250)
  c2 = pg.locator('#v-nutrition .m2fold').nth(1)
  await c2.locator('.card-head h2').tap(); await pg.wait_for_timeout(300)
  check('tapping a title folds it to its takeaway, chart hidden', not await c2.locator('canvas').first.is_visible())
  await pg.evaluate("setView('sleep'); setView('nutrition')"); await pg.wait_for_timeout(250)
  check('…and stays folded (remembered on this device)', not await pg.evaluate("document.querySelectorAll('#v-nutrition .m2fold')[1].classList.contains('open')"))
  await c2.locator('.card-head h2').tap(); await pg.wait_for_timeout(300)
  check('tapping it again opens it with its chart drawn', await c2.locator('canvas').first.is_visible() and await pg.evaluate("(() => { const c = document.querySelectorAll('#v-nutrition .m2fold')[1].querySelector('canvas'); return c.width > 50; })()"))
  await pg.click('#v-nutrition [data-m2all="0"]'); await pg.wait_for_timeout(250)
  t = await pg.evaluate("[[...$$('#v-nutrition .m2fold')].filter(c => c.classList.contains('open')).length, !!$('#v-nutrition [data-m2all=\"1\"]')]")
  check('“Fold all” folds every section; then it offers “Open all”', t == [0, True], t)
  await pg.click('#v-nutrition [data-m2all="1"]'); await pg.wait_for_timeout(250)
  check('…which opens them all again', await pg.evaluate("[...$$('#v-nutrition .m2fold')].every(c => c.classList.contains('open'))"))
  await pg.evaluate("setView('today'); openDrawer(todayIdx() - 1, null, 'summary')"); await pg.wait_for_timeout(400)
  r = await pg.evaluate("[document.querySelectorAll('#drBody .pr').length, [...document.querySelectorAll('#drBody .pr')].filter(p => p.offsetParent).length, !!$('#drBody .drallparts')]")
  check('day panel: only the score parts that lost points, with All parts', r[2] and r[1] < r[0], r)
  await pg.tap('#drBody .drallparts'); await pg.wait_for_timeout(200)
  check('…All parts shows the rest', await pg.evaluate("[...document.querySelectorAll('#drBody .pr')].every(p => p.offsetParent)"))
  await pg.evaluate("closeDrawer()")
  check('no page errors', not errs, errs[:3]); await ctx.close()

# An invented family (never a real one): grandparents, a divorce and remarriage, half- and step-siblings, a foster child in both trees
FAKE_FAMILY = {'people': [
  {'id': 'kid', 'tree': 'both', 'name': '(your child)'},
  {'id': 'ana', 'tree': 'ours', 'name': 'Ana', 'sex': 'F', 'born': '1985-04'}, {'id': 'ben', 'tree': 'ours', 'name': 'Ben', 'sex': 'M', 'born': '1984'},
  {'id': 'gma', 'tree': 'ours', 'name': 'Rosa', 'sex': 'F'}, {'id': 'gpa', 'tree': 'ours', 'name': 'Tom', 'sex': 'M', 'died': '2019'},
  {'id': 'gpa2', 'tree': 'ours', 'name': 'Ugo', 'sex': 'M'},
  {'id': 'cla', 'tree': 'ours', 'name': 'Clara', 'sex': 'F'}, {'id': 'hal', 'tree': 'ours', 'name': 'Hal', 'sex': 'M'},
  {'id': 'dan', 'tree': 'ours', 'name': 'Dan', 'sex': 'M'}, {'id': 'eve', 'tree': 'ours', 'name': 'Eve', 'sex': 'F'},
  {'id': 'fay', 'tree': 'ours', 'name': 'Fay', 'sex': 'F'}, {'id': 'gus', 'tree': 'ours', 'name': 'Gus', 'sex': 'M'},
  {'id': 'ivy', 'tree': 'ours', 'name': 'Ivy', 'sex': 'F'}, {'id': 'jo', 'tree': 'ours', 'name': 'Jo'},
  {'id': 'unk', 'tree': 'ours', 'name': '?', 'note': 'Ben’s father'}],
 'links': [
  {'a': 'ana', 'b': 'kid', 'type': 'parent', 'kind': 'foster'}, {'a': 'ben', 'b': 'kid', 'type': 'parent', 'kind': 'foster'},
  {'a': 'ana', 'b': 'ben', 'type': 'partner', 'kind': 'married', 'start': '2015'},
  {'a': 'gma', 'b': 'ana', 'type': 'parent'}, {'a': 'gpa', 'b': 'ana', 'type': 'parent'}, {'a': 'gma', 'b': 'gpa', 'type': 'partner', 'kind': 'divorced'},
  {'a': 'gma', 'b': 'gpa2', 'type': 'partner', 'kind': 'married'}, {'a': 'gma', 'b': 'hal', 'type': 'parent'}, {'a': 'gpa2', 'b': 'hal', 'type': 'parent'},
  {'a': 'gma', 'b': 'cla', 'type': 'parent'}, {'a': 'gpa', 'b': 'cla', 'type': 'parent'},
  {'a': 'cla', 'b': 'dan', 'type': 'partner', 'kind': 'married'}, {'a': 'cla', 'b': 'eve', 'type': 'parent'}, {'a': 'dan', 'b': 'eve', 'type': 'parent'},
  {'a': 'hal', 'b': 'fay', 'type': 'partner', 'kind': 'divorced'}, {'a': 'hal', 'b': 'gus', 'type': 'parent'}, {'a': 'fay', 'b': 'gus', 'type': 'parent'},
  {'a': 'hal', 'b': 'ivy', 'type': 'partner', 'kind': 'married'}, {'a': 'ivy', 'b': 'jo', 'type': 'parent'}, {'a': 'hal', 'b': 'jo', 'type': 'parent', 'kind': 'step'},
  {'a': 'unk', 'b': 'ben', 'type': 'parent'}]}

async def family_tree(b):
  print('V8: family trees')
  for name, vp, touch in (('phones', PHONE, True), ('narrow window', (900, 800), False)):
    ctx, pg, errs = await open_page(b, 'placement', 'en', vp, touch=touch)
    check(f'{name}: no language switch in the header', await pg.evaluate("getComputedStyle($('#btnLang')).display") == 'none')
    await pg.evaluate("openMore()"); await pg.wait_for_timeout(400)
    t = await pg.evaluate("""(() => { const f = $('#moreFoot'), s = $('#moreSheet').getBoundingClientRect(), r = f.getBoundingClientRect();
      return [!!f.offsetParent, Math.abs(r.bottom - s.bottom) < 2, $('#moreFoot .on')?.dataset.lang, !$('#moreList [data-act=lang]')]; })()""")
    check(f'{name}: EN | FR pinned to the bottom of More, EN highlighted, no tile in the grid', t == [True, True, 'en', True], t)
    await pg.evaluate("$('#moreList').scrollTop = 9999"); await pg.wait_for_timeout(100)
    check(f'{name}: …still pinned after scrolling the list', await pg.evaluate("Math.abs($('#moreFoot').getBoundingClientRect().bottom - $('#moreSheet').getBoundingClientRect().bottom) < 2"))
    await pg.click('#moreFoot [data-lang=fr]'); await pg.wait_for_timeout(300)
    check(f'{name}: …tapping FR switches to French; More stays open in French with FR highlighted', await pg.evaluate("S.lang === 'fr' && $('#moreFoot .on').dataset.lang === 'fr' && $('#moreFootLbl').textContent === 'Langue' && /Paramètres/.test($('#moreList').textContent) && !!$('#moreList').offsetParent"))
    await pg.evaluate("setLang('en')")
    check(f'{name}: …the Settings language picker keeps it in step', await pg.evaluate("$('#moreFoot .on').dataset.lang === 'en' && $('#moreFootLbl').textContent === 'Language'"))
    check(f'{name}: no console errors', not errs, errs)
    await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', DESKTOP)
  t = await pg.evaluate("""(() => { const f = $('#tabs .tablang'), s = $('#tabs').getBoundingClientRect(), r = f?.getBoundingClientRect();
    return [getComputedStyle($('#btnLang')).display, !!f?.offsetParent, r && Math.abs(r.bottom - s.bottom) < 2, $('#tabs .tablang .on')?.dataset.lang]; })()""")
  check('computer: no header switch; EN | FR pinned to the bottom of the left sidebar, EN highlighted', t == ['none', True, True, 'en'], t)
  await pg.click('#tabs .tablang [data-lang=fr]'); await pg.wait_for_timeout(300)
  check('…clicking FR switches the app to French, FR highlighted, sidebar in French', await pg.evaluate("S.lang === 'fr' && $('#tabs .tablang .on').dataset.lang === 'fr' && /Langue/.test($('#tabs .tablang').textContent) && /Sommeil/.test($('#tabs').textContent)"))
  await pg.evaluate("setLang('en')")
  check('…the Settings picker keeps it in step', await pg.evaluate("$('#tabs .tablang .on').dataset.lang === 'en'"))
  await pg.evaluate("openMore()"); await pg.wait_for_timeout(300)
  check('…and More has no second language bar on a computer', await pg.evaluate("!$('#moreFoot').offsetParent"))
  check('computer: no console errors', not errs, errs); await ctx.close()
  for lang in ('en', 'fr'):
    ctx, pg, errs = await open_page(b, 'placement', lang, PHONE, touch=True)
    await pg.evaluate("setView('family')"); await pg.wait_for_timeout(300)
    check(f'{lang}: empty state offers to start with the child or import', await pg.is_visible('[data-fact=start]') and await pg.is_visible('#famRoot [data-fact=import]'))
    await pg.evaluate("d => { famImport(d); renderFamily(); }", FAKE_FAMILY); await pg.wait_for_timeout(500)
    n = await pg.evaluate("document.querySelectorAll('#famSvg .ftn').length")
    check(f'{lang}: the tree draws everyone in Our family', n == 15, n)
    r = await pg.evaluate("""(() => { const c = $('#famSvg .ftn.anc').getBoundingClientRect(), s = $('#famStage').getBoundingClientRect(); return [Math.round(c.left + c.width / 2 - s.left - s.width / 2), $('#famSvg .ftn.anc .nm').textContent]; })()""")
    check(f'{lang}: it opens centred on the child, shown with the app’s child name', abs(r[0]) < 4 and '(' not in r[1], r)
    over = await pg.evaluate("""(() => { const rs = [...document.querySelectorAll('#famSvg .ftn .card')].map(e => e.getBoundingClientRect()); let o = 0;
      rs.forEach((a, i) => rs.slice(i + 1).forEach(b => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) o++; })); return o; })()""")
    check(f'{lang}: no two cards overlap', over == 0, over)
    sides = await pg.evaluate("""(() => { const N = FT.lay.nodeOf, x = id => N.get(id).cx, row = id => N.get(id).y / FT_ROW;
      return { ben: x('ben') < 0, unk: x('unk') < 0, ana: x('ana') > 0, right: ['gma','gpa','gpa2','cla','dan','eve','hal','fay','gus','ivy','jo'].every(id => x(id) > 0),
        gpRow: row('gma') === -2 && row('gpa') === -2, cla: row('cla') === -1 && Math.abs(x('cla') - x('ana')) < 3 * (FT_CW + FT_G2), eve: row('eve') === 0 }; })()""")
    check(f'{lang}: one parent’s side on the left, the other’s on the right; grandparents above, aunt beside, cousin on the child’s row', all(sides.values()), sides)
    rd = await pg.evaluate("(() => { famPutPerson({ id: 'cla2', tree: 'ours', name: 'Cleo', born: '1990' }); famPutLink({ a: 'gma', b: 'cla2', type: 'parent' }); famPutLink({ a: 'gpa', b: 'cla2', type: 'parent' });"
      + " famPutPerson({ id: 'ben2', tree: 'ours', name: 'Bo', born: '1980' }); famPutPerson({ id: 'ben3', tree: 'ours', name: 'Bree', born: '1988' }); ['ben2','ben3'].forEach(x => famPutLink({ a: 'unk', b: x, type: 'parent' }));"
      + " famPutLink({ a: 'unk', b: 'ben', type: 'parent' }); famSave(); ftDraw(); const N = FT.lay.nodeOf, lr = a => a.slice().sort((x, y) => N.get(x).cx - N.get(y).cx);"
      + " const r = [lr(['ben2','ben3','ben']), lr(['ana','cla','cla2'])]; ['cla2','ben2','ben3'].forEach(famDropPerson); famSave(); ftDraw(); return r; })()")
    check(f'{lang}: siblings read eldest → youngest left to right on both sides, the parent nearest the centre', rd == [['ben2', 'ben3', 'ben'], ['ana', 'cla2', 'cla']], rd)
    thru = await pg.evaluate("""(() => { const cards = FT.lay.nodes.map(n => [n.x, n.y, n.x + FT_CW, n.y + FT_CH]); let bad = [];
      document.querySelectorAll('#famSvg .ul').forEach(p => { const segs = [...p.getAttribute('d').matchAll(/M([-\\d.]+),([-\\d.]+) V([-\\d.]+)/g)];
        segs.forEach(m => { const x = +m[1], y0 = Math.min(+m[2], +m[3]), y1 = Math.max(+m[2], +m[3]);
          cards.forEach(c => { if (x > c[0] + 2 && x < c[2] - 2 && y0 < c[3] - 2 && y1 > c[1] + 2) bad.push(p.getAttribute('d')); }); }); }); return bad; })()""")
    check(f'{lang}: no line runs through a card', not thru, thru[:2])
    rel = await pg.evaluate("['ana','gma','cla','eve','hal','gus','jo','gpa2','fay'].map(id => famRelation(id, 'kid'))")
    want = (['Mother (foster)', 'Grandmother', 'Aunt', 'Cousin', 'Uncle', 'Cousin', 'Cousin']) if lang == 'en' else None
    check(f'{lang}: relations to the child: foster mother, grandmother, aunt, cousin…', rel[0].startswith(('Mother', 'Mère')) and rel[1] in ('Grandmother', 'Grand-mère') and rel[2] in ('Aunt', 'Tante') and rel[3] in ('Cousin', 'Cousine'), rel)
    sib = await pg.evaluate("[...famSiblings('ana')].concat([...famSiblings('gus')])")
    check(f'{lang}: half- and step-siblings are worked out from the links', ['hal', 'half'] in sib and ['jo', 'step'] in sib, sib)
    fills = await pg.evaluate("['ana','eve'].map(id => $(`#famSvg .ftn[data-pid=${id}] .card`).style.fill)")
    check(f'{lang}: colour fades with distance from the child', fills[0] != fills[1] and '46%' in await pg.evaluate("$('#famSvg .ftn.anc .card').style.fill"), fills)
    await pg.evaluate("ftSelect('cla')"); await pg.wait_for_timeout(450)
    check(f'{lang}: tapping someone opens their panel with the edit actions', await pg.is_visible('#famSheet.on [data-fadd=partner]') and await pg.evaluate("$('#famSheet b').textContent.includes('Clara')"))
    small = await pg.evaluate(TAP_AUDIT, f'#famRoot :is({TAPPABLE})')
    check(f'{lang}: family tree tap targets ≥ 44 px', not small, small[:3])
    await pg.tap('#famSheet [data-fadd=child]'); await pg.wait_for_timeout(300)
    await pg.fill('#fmName', 'Nell'); await pg.tap('#mFam [data-sexseg] [data-sex=F]'); await pg.tap('#mFam [data-fsave]'); await pg.wait_for_timeout(500)
    k = await pg.evaluate("(() => { const p = famLive().people.find(p => p.name === 'Nell'); return p && famParents(p.id).map(x => x.id).sort(); })()")
    check(f'{lang}: ＋ Child adds them under the couple (with the partner)', k == ['cla', 'dan'], k)
    await pg.wait_for_timeout(300)
    sn = await pg.evaluate("(() => { const r = $('#snack').getBoundingClientRect(), hit = sel => { const q = $(sel)?.getBoundingClientRect(); return q && q.height && r.bottom > q.top && r.top < q.bottom && r.right > q.left && r.left < q.right; }; return { top: Math.round(r.top), clear: !hit('#famSheet.on') && !hit('#bbar') }; })()")
    check(f'{lang}: the Undo snackbar shows at the top, clear of the panel and the bottom bar', sn['top'] < 40 and sn['clear'], sn)
    await pg.evaluate("$('#snack [data-sn=undo]').click()"); await pg.wait_for_timeout(300)
    check(f'{lang}: …and Undo takes it back', await pg.evaluate("!famLive().people.some(p => p.name === 'Nell')"))
    await pg.evaluate("snack('test', {})"); await pg.wait_for_timeout(300)
    await pg.evaluate("(() => { const t = $('#snack .sn-t'), r = t.getBoundingClientRect(), o = { bubbles: true, clientX: r.left + 10, pointerId: 9 }; t.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientY: r.top + 20 })); t.dispatchEvent(new PointerEvent('pointermove', { ...o, clientY: r.top - 20 })); t.dispatchEvent(new PointerEvent('pointerup', { ...o, clientY: r.top - 30 })); })()")
    await pg.wait_for_timeout(200)
    check(f'{lang}: flicking the snackbar up dismisses it', not await pg.evaluate("$('#snack').classList.contains('on')"))
    await pg.evaluate("FT.sel = 'kid'; ftOpenEdit('kid')"); await pg.wait_for_timeout(250)
    await pg.evaluate("[...document.querySelectorAll('#fmBody .fm-link')].slice(0, 2).forEach(r => { r.querySelector('[data-lkind]').value = 'adoptive'; })")
    await pg.tap('#mFam [data-fsave]'); await pg.wait_for_timeout(400)
    w = await pg.evaluate("famParents('kid').map(x => [x.kind, x.l.was])")
    check(f'{lang}: foster → adoptive keeps the history on the link', all(x[0] == 'adoptive' and x[1].startswith('foster') for x in w), w)
    check(f'{lang}: the child can’t be deleted (it joins both trees)', await pg.evaluate("ftOpenEdit('kid'), !$('#mFam [data-fdel]')"))
    await pg.tap('#mFam .mhead [data-close]'); await pg.wait_for_timeout(250)
    check(f'{lang}: the edit form closes with ✕', not await pg.evaluate("$('#mFam').classList.contains('on')"))
    await pg.evaluate("ftOpenEdit('ana')"); await pg.wait_for_timeout(250); await pg.tap('#fmBody [data-close]'); await pg.wait_for_timeout(250)
    check(f'{lang}: …with Cancel', not await pg.evaluate("$('#mFam').classList.contains('on')"))
    await pg.evaluate("ftOpenAdd('partner', 'eve')"); await pg.wait_for_timeout(300); await pg.go_back(); await pg.wait_for_timeout(350)
    check(f'{lang}: …and with the phone’s Back button, staying on the tree', not await pg.evaluate("$('#mFam').classList.contains('on')") and await pg.evaluate("VIEW === 'family'"))
    sx = await pg.evaluate("[$('#famSvg .ftn[data-pid=ana] .sx')?.textContent, $('#famSvg .ftn[data-pid=ben] .sx')?.textContent, !!$('#famSvg .ftn[data-pid=jo] .sx')]")
    check(f'{lang}: cards show ♀ / ♂ when known, nothing when not', sx == ['♀', '♂', False], sx)
    st = await pg.evaluate("['fay','gpa','gma','hal','cla'].map(id => { const g = $(`#famSvg .ftn[data-pid=${id}]`); return [g.classList.contains('ex'), g.classList.contains('dead')]; })")
    check(f'{lang}: exes who married in get a dotted border, the deceased are greyed; blood relatives stay solid', st == [[True, False], [True, True], [False, False], [False, False], [False, False]], st)
    pr = await pg.evaluate("famPutPerson({ id: 'zoe', tree: 'ours', name: 'Zoe', sex: 'F' }); famPutLink({ a: 'eve', b: 'zoe', type: 'partner', kind: 'married' }); famSave(); ftDraw(); ['eve','zoe','cla','dan'].map(id => !!$(`#famSvg .ftn[data-pid=${id}] .pride`))")
    check(f'{lang}: a same-sex couple gets a little rainbow flag on both cards', pr == [True, True, False, False], pr)
    await pg.evaluate("famDropPerson('zoe'); famSave(); ftDraw()")
    check(f'{lang}: divorced partner lines are dotted', await pg.evaluate("document.querySelectorAll('#famSvg .ml.ex').length") == 2)
    ages = await pg.evaluate("(() => { const n = new Date(2026, 10, 28), A = b => ftAge(b, n); return [A({ born: '1986-05' }), A({ born: '1984' }), A({ born: '2025-06' }), A({ born: '1956', died: '2019' }), A({ born: '1956', died: '✝' }), A({})]; })()")
    want = (['age 40', 'age ≈42', '17 mo', '✝ at ≈63', '', ''] if lang == 'en' else ['40 ans', '≈42 ans', '17 mois', '✝ à ≈63 ans', '', ''])
    check(f'{lang}: ages from the birth month (≈ with a year only, months under 2, age at death)', ages == want, ages)
    await pg.evaluate("closeModals()"); await pg.tap('[data-fact=age]'); await pg.wait_for_timeout(300)
    t = await pg.evaluate("$('#famSvg .ftn[data-pid=ana] .sb').textContent")
    check(f'{lang}: 🎂 Ages swaps birth years for ages on the cards, and is remembered', ('age' in t or 'ans' in t) and '1985' not in t and await pg.evaluate("UI.famAge === true"), t)
    await pg.tap('[data-fact=age]'); await pg.wait_for_timeout(300)
    check(f'{lang}: …and back to birth years', '1985' in await pg.evaluate("$('#famSvg .ftn[data-pid=ana] .sb').textContent"))
    await pg.evaluate("closeModals()")
    fold = await pg.evaluate("(() => { const k = [...document.querySelectorAll('#famSvg [data-fold]')].map(e => e.dataset.fold).find(k => k === 'fay|hal'); FT.fold.add(k); ftDraw(); return document.querySelectorAll('#famSvg .ftn').length; })()")
    check(f'{lang}: folding a branch hides it (+n), never the child’s own line', fold == 14 and await pg.evaluate("!!$('#famSvg .ftn.anc') && [...document.querySelectorAll('#famSvg .ftfold text')].some(t => t.textContent === '+1')"), fold)
    await pg.evaluate("FT.fold.clear(); ftDraw(); ftSelect('kid')"); await pg.wait_for_timeout(450)
    before = await pg.evaluate("(() => { const r = $('#famSvg .ftn.anc .card').getBoundingClientRect(); return [r.left, r.top]; })()")
    await pg.tap('#famSeg [data-tree=birth]'); await pg.wait_for_timeout(500)
    after = await pg.evaluate("(() => { const r = $('#famSvg .ftn.anc .card').getBoundingClientRect(); return [r.left, r.top]; })()")
    check(f'{lang}: switching to Birth family keeps the child in the same spot', abs(before[0] - after[0]) < 2 and abs(before[1] - after[1]) < 2, (before, after))
    col = await pg.evaluate("getComputedStyle($('#famBox')).getPropertyValue('--tc').trim()")
    check(f'{lang}: …in its own colours, with a way to start it', col.startswith('#0d9488') and await pg.is_visible('[data-fstartp=F]') and await pg.evaluate("document.querySelectorAll('#famSvg .ftn').length === 1"), col)
    await pg.tap('[data-fstartp=F]'); await pg.wait_for_timeout(400)
    await pg.fill('#fmName', 'Mara'); await pg.tap('#mFam [data-fsave]'); await pg.wait_for_timeout(400)
    t = await pg.evaluate("[famLive().people.find(p => p.name === 'Mara')?.tree, famParents('kid').find(x => famP(x.id).name === 'Mara')?.kind]")
    check(f'{lang}: the birth mother goes in the birth tree only, as a birth parent', t == ['birth', 'bio'], t)
    check(f'{lang}: the two trees stay apart', await pg.evaluate("ftSwitch('ours'), !famLive().people.filter(p => p.tree === 'ours').some(p => p.name === 'Mara') && !document.querySelector('#famSvg .ftn[data-pid=\"' + famLive().people.find(p => p.name === 'Mara').id + '\"]')"))
    await pg.wait_for_timeout(400)
    await pg.tap('[data-fmode=list]'); await pg.wait_for_timeout(250)
    hs = await pg.evaluate("[...document.querySelectorAll('#famList h3')].map(h => h.firstChild.textContent.trim())")
    check(f'{lang}: list mode groups people by how they’re related', len(hs) >= 4, hs)
    await pg.fill('#famQ', 'gu'); await pg.wait_for_timeout(150)
    check(f'{lang}: …and finds someone by name', await pg.evaluate("document.querySelectorAll('#famList [data-pick]').length") == 2)
    bad = await pg.evaluate("famCheck(famParse(JSON.stringify({ people: [{ id: 'x' }, { id: 'x' }], links: [{ a: 'x', b: 'nobody', type: 'parent' }] })))")
    check(f'{lang}: import flags duplicate ids and links to missing people', bad['dup'] == ['x'] and len(bad['dangling']) == 1, bad)
    tsv = await pg.evaluate("famParse('id\\ttree\\tname\\na1\\tours\\tAl\\n\\na\\tb\\ttype\\tkind\\na1\\tkid\\tparent\\tbio')")
    check(f'{lang}: tables pasted from a spreadsheet are read too', len(tsv['people']) == 1 and tsv['links'][0]['b'] == 'kid', tsv)
    check(f'{lang}: the canvas isn’t a section-swipe target', await pg.evaluate("FT.mode = 'tree', renderFamily(), !!$('#famStage[data-noswipe]') && !!$('#famSeg[data-noswipe]')"))
    check(f'{lang}: no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("d => { famImport(d); DATA.viewer = { label: 'TS' }; applyModules(); }", FAKE_FAMILY)
  check('viewer keys never see the family tree', await pg.evaluate("!NAV().some(t => t.v === 'family')"))
  await ctx.close()

async def branding(b):
  print('CribSheets: one name, everywhere (2.8.0)')
  import json as _j
  name = re.search(r"const APP_NAME = '([^']+)'", (ROOT / 'src' / 'core' / 'version.js').read_text(encoding='utf-8')).group(1)
  man = _j.loads((ROOT / 'manifest.webmanifest').read_text(encoding='utf-8'))
  check('manifest name and short name come from APP_NAME', man['name'] == name and man['short_name'] == name, man.get('name'))
  check('service worker, Apps Script and README headers carry the name', all(name in (ROOT / f).read_text(encoding='utf-8').split('\n')[0] for f in ('sw.js', 'apps-script/Code.gs', 'README.md')))
  for lang in ('en', 'fr'):
    ctx, pg, errs = await open_page(b, 'placement', lang, PHONE, touch=True)
    t = await pg.evaluate("[$('#appTitle').textContent, document.title]")
    check(f'{lang}: header and tab show {name}', t == [name, name], t)
    await pg.evaluate("S.title = 'Baby Routine Dashboard'; renderAll()"); await pg.wait_for_timeout(200)
    check(f'{lang}: an old default title counts as unset', await pg.evaluate("$('#appTitle').textContent") == name)
    await pg.evaluate("S.title = 'Ava’s Routine'; renderAll()"); await pg.wait_for_timeout(200)
    t = await pg.evaluate("[$('#appTitle').textContent, $('#appSub').textContent, getComputedStyle($('#appSub')).display, document.title]")
    check(f'{lang}: a title the family chose becomes a subtitle: brand stays in the header and leads the tab (subtitle hidden on phones)', t == [name, 'Ava’s Routine', 'none', f'{name} · Ava’s Routine'], t)
    await pg.evaluate("S.title = ''; openWizard && openWizard()"); await pg.wait_for_timeout(400)
    w = await pg.evaluate("$('#wizBody h3:not([hidden])')?.textContent || ''")
    check(f'{lang}: the welcome step names the app', name in w, w)
    await pg.evaluate("closeModals(); openReport('doctor')"); await pg.wait_for_timeout(500)
    check(f'{lang}: reports end with “Prepared with {name}”', name in await pg.evaluate("$('#repBody .madewith')?.textContent || ''"))
    check(f'{lang}: no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE)
  await pg.evaluate("localStorage.removeItem('bld.fromNext'); localStorage.removeItem('bld.family.v1'); localStorage.setItem('bld2.family.v1', JSON.stringify({ people: [{ id: 'k', tree: 'both', name: '(your child)', at: 1 }], links: [], dirty: {} })); localStorage.setItem('bld2.ui.v2', JSON.stringify({ famAge: true, m2details: true }))")
  await pg.reload(); await pg.wait_for_timeout(900)
  r = await pg.evaluate("[JSON.parse(localStorage.getItem('bld.family.v1') || 'null')?.people?.length, FAM.people.length, UI.famAge === true, JSON.parse(localStorage.getItem('bld.fromNext')).keys]")
  check('the app brings over the family tree started on the staging copy, once', r[0] == 1 and r[1] == 1 and r[2] and r[3] == ['family.v1', 'ui.v2'], r)
  await pg.evaluate("localStorage.setItem('bld2.family.v1', JSON.stringify({ people: [], links: [] }))"); await pg.reload(); await pg.wait_for_timeout(700)
  check('…and never again (later staging changes don’t overwrite it)', await pg.evaluate("FAM.people.length") == 1)
  await ctx.close()

async def snack_edit_live(b):
  print('Edit from the Undo bar, info sheets and the day panel (2.8.1–2.8.2)')
  EP = 'https://script.google.com/macros/s/TESTEDIT/exec'
  H = ['Date', 'Start Time', 'End Time', 'Duration (min)', 'Category', 'Milk (oz)', 'Notes', 'Logged At']
  rows = []
  async def fake(route):
    req = route.request
    if req.method == 'POST':
      body = json.loads(req.post_data or '{}')
      if body.get('action') == 'append': r0 = body.get('row') or {}; rows.append({**{h: r0.get(h, '') for h in H}, '_row': len(rows) + 2})
      return await route.fulfill(body=json.dumps({'ok': True}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
    await asyncio.sleep(1.2)   # a slow reload: Edit is tapped before the new row is back
    r = {'ok': True, 'headers': H, 'rows': rows, 'scriptVersion': '1.13', 'config': {}, 'meds': None}
    cb = re.search(r'[?&]callback=([^&]*)', req.url)
    if cb: return await route.fulfill(body=f'{cb.group(1)}({json.dumps(r)})', content_type='application/javascript')
    await route.fulfill(body=json.dumps(r), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.route('https://script.google.com/**', fake)
  await pg.evaluate(f"S.endpoint={json.dumps(EP)}; S.token='tok-123456789012345'; saveSettings()")
  await pg.evaluate("syncLive({quiet:true})"); await pg.wait_for_timeout(300)
  check('live mode with an empty Sheet', await pg.evaluate("DATA.source") == 'live')
  await hold(pg, '.m2tile[data-tile=diaper]'); await pg.wait_for_timeout(350); await pg.tap('[data-mact=wet]'); await pg.wait_for_timeout(250)
  await pg.tap('#snack .sn-t'); await pg.wait_for_timeout(3500)
  r = await pg.evaluate("[$('#qlog').classList.contains('on'), QL && QL.op, QL && QL.ev && QL.ev.cat]")
  check('tapping the bar opens the new entry for editing, even before the Sheet has reloaded', r == [True, 'update', 'Diaper - Wet'], r)
  check('no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await hold(pg, '.m2tile[data-tile=diaper]'); await pg.wait_for_timeout(350); await pg.tap('[data-mact=wet]'); await pg.wait_for_timeout(250)
  await pg.tap('#snack [data-sn=edit]'); await pg.wait_for_timeout(500)
  check('with example data too, Edit opens the entry you just logged', await pg.evaluate("$('#qlog').classList.contains('on') && QL.ev?.local === true"))
  await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(300)
  eid = await pg.evaluate("DATA.events.filter(e => e.local).at(-1).id")
  await pg.evaluate(f"dvInfo({eid})"); await pg.wait_for_timeout(350)
  await pg.tap('#m2sheet [data-edit]'); await pg.wait_for_timeout(400)
  check('Edit from an entry’s info sheet closes the sheet and shows the form on top', await pg.evaluate("$('#qlog').classList.contains('on') && !$('#m2sheet').classList.contains('on')"))
  await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(300)
  await pg.evaluate(f"openDrawer(evById({eid}).d, {eid})"); await pg.wait_for_timeout(350)
  await pg.evaluate(f"document.querySelector('#drawer li[data-ev=\"{eid}\"]') ? openEdit(evById({eid})) : null"); await pg.wait_for_timeout(350)
  check('…and from the day panel, the panel closes', await pg.evaluate("$('#qlog').classList.contains('on') && !$('#drawer').classList.contains('on')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def catch_up(b):
  print('Catching up: When row, hold for details, meds (2.8.4)')
  for lang in ('en', 'fr'):
    ctx, pg, errs = await open_page(b, 'placement', lang, PHONE, touch=True, at='2026-11-29T21:00:00-05:00')
    last = "(() => { const e = DATA.events.filter(e => e.local).at(-1); return e && [e.cat, fmtTime(e.st), e.d === todayIdx()]; })()"
    await hold(pg, '.m2tile[data-tile=diaper]'); await pg.wait_for_timeout(350)
    check(f'{lang}: quick sheets open with a When row, Now picked', await pg.evaluate("!!$('#m2sheet .m2when [data-mwhen=\"0\"].on')"))
    await pg.tap('#m2sheet [data-mwhen="30"]'); await pg.wait_for_timeout(150); await pg.tap('#m2sheet [data-mact=wet]'); await pg.wait_for_timeout(400)
    r = await pg.evaluate(last); check(f'{lang}: −30 min logs it half an hour ago', r == ['Diaper - Wet', '20:30', True], r)
    await pg.evaluate("snackFlush()")
    await hold(pg, '.m2tile[data-tile=milk]'); await pg.wait_for_timeout(350)
    await pg.evaluate("(() => { const i = $('#m2sheet [data-mat]'); i.value = '18:45'; i.dispatchEvent(new Event('change', { bubbles: true })); })()"); await pg.wait_for_timeout(200)
    check(f'{lang}: a picked time is shown as chosen', await pg.evaluate("$('#m2sheet .m2at').classList.contains('on') && $('#m2sheet [data-mat]').value === '18:45'"))
    await pg.evaluate("$('#m2sheet [data-mact^=\"milk:\"]').click()"); await pg.wait_for_timeout(400)
    r = await pg.evaluate("DATA.events.filter(e => e.local && e.cat === 'Milk').map(e => fmtTime(e.st))"); check(f'{lang}: …and the entry gets that time', r == ['18:45'], r)
    await pg.evaluate("snackFlush()")
    await hold(pg, '.m2tile[data-tile=diaper]'); await pg.wait_for_timeout(350); await pg.tap('#m2sheet [data-mwhen="15"]'); await pg.wait_for_timeout(150)
    await pg.tap('#m2sheet [data-mact=detail]'); await pg.wait_for_timeout(400)
    r = await pg.evaluate("[$('#qlog').classList.contains('on'), $('#qlForm [name=\"Start Time\"]')?.value]")
    check(f'{lang}: “Time, notes & more” carries the chosen time into the full form', r == [True, '20:45'], r)
    await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(300)
    n0 = await pg.evaluate("DATA.events.filter(e => e.local).length")
    await pg.tap('.m2tile[data-tile=meal]'); await pg.wait_for_timeout(400)
    r = await pg.evaluate("[$('#qlog').classList.contains('on'), !$('#m2sheet').classList.contains('on'), DATA.events.filter(e => e.local).length]")
    check(f'{lang}: tapping a tile opens the full form with time and notes (nothing logged yet)', r == [True, True, n0], r)
    await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(300)
    await pg.evaluate("(() => { const t = $('.m2tile[data-tile=meal]'), r = t.getBoundingClientRect(); t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 20, clientY: r.top + 20, pointerId: 8 })); })()")
    await pg.wait_for_timeout(200); filling = await pg.evaluate("$('.m2tile[data-tile=meal]').classList.contains('holding')")
    await pg.wait_for_timeout(500); await pg.evaluate("(() => { const t = $('.m2tile[data-tile=meal]'); t.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 8 })); t.click(); })()"); await pg.wait_for_timeout(350)
    check(f'{lang}: holding a tile fills it, then opens the quick sheet', filling and await pg.evaluate("$('#m2sheet').classList.contains('on') && !$('#qlog').classList.contains('on')"))
    await pg.evaluate("closeMini()")
    await pg.tap('.m2primary'); await pg.wait_for_timeout(400)
    check(f'{lang}: tapping a big button opens its full form', await pg.evaluate("$('#qlog').classList.contains('on')"))
    await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(300)
    await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(300)
    await pg.evaluate("S.meds = [{ name: 'Vitamin D', dose: '1 drop', times: '09:00' }, { name: 'Iron', dose: '1 ml', times: '18:00' }]; saveSettings(); renderAll()")
    await pg.evaluate("(() => { const r = blankRow(); r['Category'] = 'Meds'; r['Start Time'] = '09:10'; r['Notes'] = 'drops'; return quickAppend(r, 'Meds'); })()"); await pg.wait_for_timeout(400); await pg.evaluate("snackFlush()")
    r = await pg.evaluate("medDoses().map(d => [d.md.name, !!d.given, !!d.loose])")
    check(f'{lang}: a Meds entry that doesn’t name the medicine checks off the closest dose', r == [['Vitamin D', True, True], ['Iron', False, False]], r)
    await hold(pg, '.m2tile[data-tile=meds]'); await pg.wait_for_timeout(350); await pg.tap('#m2sheet [data-mwhen="60"]'); await pg.wait_for_timeout(150)
    await pg.tap('#m2sheet [data-medgive="1"]'); await pg.wait_for_timeout(600)
    r = await pg.evaluate("[medDoses().every(d => d.given), fmtTime(medDoses()[1].given.st)]")
    check(f'{lang}: ✓ Given uses the chosen time, and the Meds tile shows all given', r == [True, '20:00'] and await pg.evaluate("/all given|tout donné/.test($('.m2tile[data-tile=meds]').textContent)"), r)
    check(f'{lang}: no page errors', not errs, errs[:3]); await ctx.close()

async def day_summaries(b):
  print('Day summaries: add, date check, read, Copy for AI, Keep import, Sheet (2.9.0)')
  import zipfile, io
  SUM = "November 27, 2026 — Daily Log Summary\n\nMorning\nWoke at 6:40, cheerful.\n\n**Nap 1:** 9:30–10:45 in the carrier.\n- Teething, Tylenol at 13:00"
  for lang in ('en', 'fr'):
    ctx, pg, errs = await open_page(b, 'placement', lang, PHONE, touch=True, at='2026-11-29T21:00:00-05:00')
    await pg.evaluate("UI.tlMode = 'day'; setView('timeline')"); await pg.wait_for_timeout(500)
    check(f'{lang}: the day view offers ＋ day summary and Copy for AI', await pg.evaluate("!!$('#dayView .dsbar [data-dsmode=edit]') && !!$('#dayView .dsbar [data-dscopy]')"))
    await pg.tap('#dayView .dsbar [data-dsopen]'); await pg.wait_for_timeout(400)
    await pg.fill('#dsText', SUM); await pg.wait_for_timeout(200)
    check(f'{lang}: a summary dated another day is flagged before saving', await pg.evaluate("!!$('#dsWarn [data-ds=savemove]') && DSV.move === parseDate('2026-11-27')"))
    small = await pg.evaluate(TAP_AUDIT, f'#mDaySum :is({TAPPABLE})'); check(f'{lang}: day summary tap targets ≥ 44 px', not small, small[:3])
    await pg.tap('#dsWarn [data-ds=savemove]'); await pg.wait_for_timeout(500)
    check(f'{lang}: “Save it under Nov 27” files it under its own date', await pg.evaluate("isoOf(DSV.D) === '2026-11-27' && dsHas(parseDate('2026-11-27')) && !dsHas(todayIdx())"))
    check(f'{lang}: it reads back with headings, bold and bullets', await pg.evaluate("[...document.querySelectorAll('#dsBody .dshead')].map(b => b.textContent).join('|') === 'Morning' && /Nap 1:/.test($('#dsBody b:not(.dshead)')?.textContent || '') && !!$('#dsBody .dsli')"))
    t = await pg.evaluate("daySumAIText(parseDate('2026-11-27'))")
    check(f'{lang}: Copy for AI = blend instruction + entries + score + the full write-up', ('Blend' in t or 'Fusionne' in t) and 'Nap 1:' in t and ('Log (' in t or 'Journal (' in t), t[:80])
    await pg.evaluate("dsPut(parseDate('2026-11-27'), 'November 27, 2026\\nShorter')"); await pg.wait_for_timeout(200)
    check(f'{lang}: one per day: saving again replaces it', await pg.evaluate("dsDates().filter(d => d === '2026-11-27').length === 1 && DS.txt['2026-11-27'].text.endsWith('Shorter')"))
    await pg.evaluate("closeModals()")
    zb = io.BytesIO(); z = zipfile.ZipFile(zb, 'w', zipfile.ZIP_DEFLATED)
    z.writestr('Takeout/Keep/a.json', json.dumps({'title': 'November 25, 2026 — Daily Log Summary', 'textContent': 'Long day. ' * 30, 'createdTimestampUsec': 1764000000000000}))
    z.writestr('Takeout/Keep/a.html', '<div class="title">November 25, 2026</div><div class="content">duplicate</div>')
    z.writestr('Takeout/Keep/g.json', json.dumps({'title': 'Groceries', 'textContent': 'milk, eggs', 'createdTimestampUsec': 1764100000000000}))
    z.writestr('Takeout/Keep/t.json', json.dumps({'title': 'November 20, 2026', 'textContent': 'in the bin', 'isTrashed': True}))
    z.close(); zp = Path(tempfile.mkdtemp()) / 'takeout.zip'; zp.write_bytes(zb.getvalue())
    await pg.evaluate("openDaySumImport()"); await pg.wait_for_timeout(300); await pg.set_input_files('#dsFiles', str(zp))
    await pg.wait_for_timeout(150)
    pk = [await pg.inner_text('#dsPicked'), await pg.inner_text('#dsBody [data-ds=parse]')]
    check(f'{lang}: choosing files shows how many, which and how big, and Next says so', ('1 file chosen' in pk[0] or '1 fichier choisi' in pk[0]) and 'takeout.zip' in pk[0] and '(1 ' in pk[1], pk)
    await pg.fill('#dsPaste', "Nov 24, 2026 — Daily Log Summary\nquiet\n\n24 novembre 2026\nlonger version of the same day wins here\n\nSunday, November 23, 2026\nVisit day.")
    await pg.tap('[data-ds=parse]'); await pg.wait_for_timeout(600)
    it = await pg.evaluate("DSV.items.map(x => [x.D != null ? isoOf(x.D) : null, x.on])")
    check(f'{lang}: Keep Takeout zip + pasted text: one per day (longest wins), bin skipped, a note without a date line starts unticked', it == [['2025-11-25', False], ['2026-11-23', True], ['2026-11-24', True], ['2026-11-25', True]], it)
    keep = [json.dumps({'title': f'Day {i} - November {3 + i}th', 'textContent': f'November {3 + i}th - Day {i}\nWoke at 6:40.', 'createdTimestampUsec': (1793836800 + i * 86400) * 1000000, 'userEditedTimestampUsec': 1795996800000000}) for i in (1, 2, 3)]
    yl = await pg.evaluate("ks => ks.map(k => { const it = dsKeepJSON(k); return [isoOf(it.D), it.on, it.guess]; })", keep)
    check(f'{lang}: Keep notes dated “Day 1 - November 4th” (no year) go to Nov 4, 5, 6, not the day they were last edited', yl == [['2026-11-04', True, False], ['2026-11-05', True, False], ['2026-11-06', True, False]], yl)
    sp = await pg.evaluate("t => dsSplit(t).map(x => isoOf(dsHeaderDate(x)))", "November 4th - Day 1\nslept\nCalled on Nov 3 about it\n\nDay 2 - November 5th\nbetter\nThursday November 6th\nok")
    check(f'{lang}: pasted text splits at date headings only (“Day 2 - November 5th”, “Thursday November 6th”), not at a date mid-sentence', sp == ['2026-11-04', '2026-11-05', '2026-11-06'], sp)
    await pg.tap('[data-ds=importgo]'); await pg.wait_for_timeout(600)
    check(f'{lang}: …and imports the ticked ones', await pg.evaluate("['2026-11-23','2026-11-24','2026-11-25'].every(d => dsDates().includes(d)) && !dsDates().includes('2025-11-25') && /longer/.test(DS.txt['2026-11-24'].text)"))
    await pg.evaluate("UI.tlDay = parseDate('2026-11-23'); renderDayView()"); await pg.wait_for_timeout(200)
    check(f'{lang}: a day with a summary shows 📝 Day summary', await pg.evaluate("!!$('#dayView .dsbar .dshas')"))
    n = await pg.evaluate("(() => { for (let i = 0; i < 4; i++) { dvGo(-1); } for (let i = 0; i < 4; i++) { dvGo(1); } renderDayView(); return [$$('#dayView .dsbar').length, $$('#drawer .dsbar').length]; })()")
    check(f'{lang}: changing days keeps a single summary bar (3.2.1)', n[0] == 1, n)
    check(f'{lang}: no page errors', not errs, errs[:3]); await ctx.close()
  # with a Sheet: only dates load with the page; the text (and its French) comes when a day is opened
  calls = []
  async def fake(route):
    req = route.request
    if req.method == 'POST':
      body = json.loads(req.post_data or '{}'); calls.append(body)
      if body.get('action') == 'daysum' and body.get('op') == 'get':
        return await route.fulfill(body=json.dumps({'ok': True, 'items': [{'date': '2026-11-27', 'text': 'November 27, 2026\nGood day.', 'fr': '27 novembre 2026\nBonne journée.', 'at': 100, 'by': 'Mike', 'words': 5}]}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
      if body.get('action') == 'daysum' and body.get('op') == 'put':
        return await route.fulfill(body=json.dumps({'ok': True, 'saved': [{'date': body['date'], 'at': 200, 'words': 2, 'fr': False}]}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
      return await route.fulfill(body=json.dumps({'ok': True}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
    r = {'ok': True, 'headers': ['Date', 'Start Time', 'End Time', 'Category', 'Notes'], 'rows': [{'Date': '2026-11-27', 'Start Time': '09:00', 'End Time': '', 'Category': 'Diaper - Wet', 'Notes': '', '_row': 2}], 'scriptVersion': '1.13', 'config': {}, 'meds': None, 'daySums': [{'date': '2026-11-27', 'words': 5, 'at': 100, 'fr': True}]}
    cb = re.search(r'[?&]callback=([^&]*)', req.url)
    if cb: return await route.fulfill(body=f'{cb.group(1)}({json.dumps(r)})', content_type='application/javascript')
    await route.fulfill(body=json.dumps(r), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
  ctx, pg, errs = await open_page(b, 'placement', 'fr', PHONE, touch=True, at='2026-11-29T21:00:00-05:00')
  await pg.route('https://script.google.com/**', fake)
  await pg.evaluate("S.endpoint = 'https://script.google.com/macros/s/TESTDS/exec'; S.token = 'tok-123456789012345'; saveSettings()")
  await pg.evaluate("syncLive({ quiet: true })"); await pg.wait_for_timeout(600)
  check('Sheet: the page load brings only which days have a summary', await pg.evaluate("dsHas(parseDate('2026-11-27')) && !DS.txt['2026-11-27']") and not any(c.get('action') == 'daysum' for c in calls))
  await pg.evaluate("openDaySum(parseDate('2026-11-27'))"); await pg.wait_for_timeout(700)
  check('…opening the day fetches it, shown in French with the original one tap away', any(c.get('op') == 'get' for c in calls) and 'Bonne journée' in await pg.inner_text('#dsBody') and await pg.is_visible('#dsBody [data-ds=orig]'))
  await pg.evaluate("closeModals(); openDaySum(parseDate('2026-11-26'), 'edit')"); await pg.wait_for_timeout(400)
  await pg.fill('#dsText', 'Une journée'); await pg.tap('#dsBody [data-ds=save]'); await pg.wait_for_timeout(600)
  put = [c for c in calls if c.get('op') == 'put']
  check('…saving sends it to the Sheet', put and put[-1]['date'] == '2026-11-26' and put[-1]['text'] == 'Une journée', put[-1:] if put else calls[-2:])
  await pg.evaluate("closeModals(); DATA.viewer = { label: 'TS' }; applyModules(); UI.tlMode = 'day'; setView('timeline')"); await pg.wait_for_timeout(300)
  check('viewer keys never see day summaries', await pg.evaluate("!$('#dayView .dsbar')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()
  # safety net: imported while the script is older than v1.13 → kept on the phone with a warning, sent once the script is updated
  st = {'ver': '1.12'}; calls2 = []
  async def fake2(route):
    req = route.request
    if req.method == 'POST':
      body = json.loads(req.post_data or '{}'); calls2.append(body)
      if body.get('op') == 'putMany':
        return await route.fulfill(body=json.dumps({'ok': True, 'saved': [{'date': x['date'], 'at': 300, 'words': 2, 'fr': False} for x in body['items']]}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
      return await route.fulfill(body=json.dumps({'ok': True}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
    r = {'ok': True, 'headers': ['Date', 'Start Time', 'End Time', 'Category', 'Notes'], 'rows': [{'Date': '2026-11-27', 'Start Time': '09:00', 'End Time': '', 'Category': 'Diaper - Wet', 'Notes': '', '_row': 2}], 'scriptVersion': st['ver'], 'config': {}, 'meds': None}
    if st['ver'] == '1.13': r['daySums'] = [{'date': '2026-11-20', 'words': 3, 'at': 50, 'fr': False}]
    cb = re.search(r'[?&]callback=([^&]*)', req.url)
    if cb: return await route.fulfill(body=f'{cb.group(1)}({json.dumps(r)})', content_type='application/javascript')
    await route.fulfill(body=json.dumps(r), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-29T21:00:00-05:00')
  await pg.route('https://script.google.com/**', fake2)
  await pg.evaluate("S.endpoint = 'https://script.google.com/macros/s/TESTDS2/exec'; S.token = 'tok-123456789012345'; saveSettings()")
  await pg.evaluate("syncLive({ quiet: true })"); await pg.wait_for_timeout(600)
  check('script v1.12: the import screen warns summaries stay on this device until the update', await pg.evaluate("/v1\\.12/.test(dsWhereWarn()) && /this device only/.test(dsWhereWarn())"))
  await pg.evaluate("""['2026-11-20', '2026-11-21', '2026-11-22'].forEach(k => { DS.txt[k] = { text: k + ' Local note', fr: '', at: 0, seen: Date.now(), local: true }; }); dsSaveLocal()""")
  check('…nothing is sent while the script is old', not any(c.get('action') == 'daysum' for c in calls2))
  st['ver'] = '1.13'
  await pg.evaluate("syncLive({ quiet: true })"); await pg.wait_for_timeout(900)
  pm = [c for c in calls2 if c.get('op') == 'putMany']
  sent = sorted(x['date'] for c in pm for x in c['items'])
  check('after the update: local summaries go to the Sheet in one putMany, skipping a day the Sheet already has', sent == ['2026-11-21', '2026-11-22'], sent)
  check('…and are then marked as on the Sheet', await pg.evaluate("!DS.txt['2026-11-21'].local && DS.idx['2026-11-22'] && !DS.txt['2026-11-20']"))
  check('…no warning anymore', await pg.evaluate("dsWhereWarn() === ''"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def music_and_trend_baseline(b):
  print('2.9.4: music timing, trend baseline')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-29T06:00:00-05:00')
  r = await pg.evaluate("""(() => { const D = todayIdx(), m = DAYS.get(D);
    const nap = tplItems(m.tpl, 'nap').filter(i => !i.optional).map(i => parseTime(i.start))[0], bed = tplItems(m.tpl, 'bedtime').map(i => parseTime(i.start))[0];
    const saved = DATA.events; DATA.events = DATA.events.filter(e => e.d < D && !e.ongoing);   // awake, nothing logged today yet
    const out = [sleepWindow(m, nap - 60), sleepWindow(m, nap - 40), sleepWindow(m, nap + 75), sleepWindow(m, nap + 130), sleepWindow(m, bed - 40), sleepWindow(m, bed + 100)];
    const n0 = saved.find(e => isNap(e) && e.st != null); DATA.events.push({ ...n0, d: D, st: nap + 70, s: D * DAY + nap + 70, t: D * DAY + nap + 140, ongoing: false });
    out.push(sleepWindow(m, nap + 100));
    DATA.events = saved; return out; })()""")
  check('music: shows 45 min early (not 60), stays while she runs late (75 min), gone 2 h+ late; bedtime the same; gone once the late nap is logged', r == [None, 'nap', 'nap', None, 'bed', 'bed', None], r)
  # 3.8.3: ✕ hides the music button for this nap only
  r = await pg.evaluate("""(() => { const D = todayIdx(), m = DAYS.get(D); S.music = { nap: 'https://open.spotify.com/playlist/x' };
    const nap = tplItems(m.tpl, 'nap').filter(i => !i.optional).map(i => parseTime(i.start)), bed = tplItems(m.tpl, 'bedtime').map(i => parseTime(i.start))[0];
    const saved = DATA.events; DATA.events = DATA.events.filter(e => e.d < D && !e.ongoing);
    const a = sleepMusicCallout(m, nap[0] - 20); document.body.insertAdjacentHTML('beforeend', `<div id="mtest">${a.html}</div>`); $('#mtest [data-musicoff]').click(); $('#mtest').remove();
    const out = [!!a, !!sleepMusicCallout(m, nap[0] - 10), !!sleepMusicCallout(m, bed - 20)]; DATA.events = saved; UI.musicOff = []; return out; })()""")
  check('music: ✕ hides it for this nap; it comes back for the next sleep', r == [True, False, True], r)
  t = await pg.evaluate("trendAlerts().length")
  await pg.evaluate("setTrendFrom(isoOf(todayIdx() - 6))")
  t2 = await pg.evaluate("[trendAlerts().length, trendBaseNeed(), !!(S.trendFrom || {})[trendKidKey()]]")
  check('trends: a “new routine since” date leaves out the days before it; trends wait for 5 days after it', t2[0] == 0 and t2[1] == 2 and t2[2], [t, t2])
  await pg.evaluate("setView('patterns')"); await pg.wait_for_timeout(300)
  check('…the Routine tab says what “usually” counts from, with Change', await pg.evaluate("/new routine/.test($('#trendBox').textContent) && !!$('#trendBox [data-act=trendFrom]')"))
  await pg.evaluate("$('#trendBox [data-act=trendFrom]').click()"); await pg.wait_for_timeout(300)
  check('…Change opens the date picker with “Use all days again”', await pg.is_visible('#trendFromIn') and await pg.is_visible('[data-act=trendFromClear]'))
  await pg.tap('[data-act=trendFromClear]'); await pg.wait_for_timeout(600)
  r2 = await pg.evaluate("[trendFrom(), trendAlerts().length, $('#m2sheet').classList.contains('on')]")
  check('…which clears it and closes the sheet', r2 == [None, t, False], r2)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def report_sidebar_questions(b):
  print('2.9.5: report beside the sidebar, icon sidebar, doctor checklist, past-note translation')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T11:00:00-05:00')
  t = await pg.evaluate("[getComputedStyle($('#scorePill')).display, /Today \\d+/.test($('#scorePill').textContent)]")
  check('phones: today’s score is in the header again', t == ['flex', True], t)
  await pg.tap('#scorePill'); await pg.wait_for_timeout(900)
  t = await pg.evaluate("(()=>{const c=$('#calBox').closest('.card'),r=c.getBoundingClientRect();return [VIEW, c.classList.contains('open'), r.top >= $('header.app').offsetHeight - 2 && r.top < innerHeight/2]})()")
  check('…tapping it opens the routine calendar (3.20.1), unfolded and in view', t == ['patterns', True, True], t)
  await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T06:20:00-05:00')
  t = await pg.evaluate("[getComputedStyle($('#scorePill')).display, DAYS.get(todayIdx())?.score?.score ?? null, $('#scorePill').textContent.trim()]")
  check('3.20.1: before the day can be scored the pill still shows, as “Today —”', t[0] == 'flex' and (t[1] is not None or t[2] == 'Today —'), t)
  check('no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', DESKTOP)
  await pg.evaluate("openReport('doctor')"); await pg.wait_for_timeout(500)
  t = await pg.evaluate("[Math.round($('#report').getBoundingClientRect().left), !!$('#tabs .tablang').offsetParent, $('#tabs').getBoundingClientRect().right]")
  check('computer: the report opens beside the sidebar; the language switch stays reachable', t[0] == 216 and t[1] and t[2] <= 217, t)
  await pg.click('#tabs .tablang [data-lang=fr]'); await pg.wait_for_timeout(400)
  check('…switching language there re-renders the report in French', await pg.evaluate("/Sommaire pour la visite/.test($('#repBody').textContent)"))
  await pg.evaluate("setLang('en')"); await pg.wait_for_timeout(300)
  await pg.click('#tabs [data-v=sleep]'); await pg.wait_for_timeout(300)
  check('…a section in the sidebar closes the report and opens that section', await pg.evaluate("!$('#report').classList.contains('on') && VIEW === 'sleep'"))
  await pg.click('#tabs [data-navmini]'); await pg.wait_for_timeout(300)
  t = await pg.evaluate("[$('#tabs').getBoundingClientRect().width, getComputedStyle($('#tabs .tab .tn')).display, getComputedStyle(document.body).paddingLeft, !!$('#tabs .tablang [data-lang=fr]').offsetParent, $('#tabs [data-v=sleep]').title]")
  check('collapse: the sidebar shrinks to icons (with names on hover), the page widens, EN | FR still there', t[0] == 64 and t[1] == 'none' and t[2] == '64px' and t[3] and t[4] == 'Sleep', t)
  await pg.evaluate("openReport('doctor')"); await pg.wait_for_timeout(300)
  check('…and the report follows the narrower sidebar', await pg.evaluate("Math.round($('#report').getBoundingClientRect().left)") == 64)
  await pg.evaluate("closeReport()"); await pg.reload(); await pg.wait_for_function("typeof S !== 'undefined' && !!document.querySelector('#tabs .tab')", timeout=15000)
  try: await pg.wait_for_function("document.body.classList.contains('navmini')", timeout=8000)
  except Exception: pass
  check('…remembered after a reload', await pg.evaluate("document.body.classList.contains('navmini')"), await pg.evaluate("[S.navMini, JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /settings/i.test(k)) || 'null'))?.navMini, Object.keys(localStorage).join(), VIEW, innerWidth]"))
  await pg.click('#tabs [data-navmini]'); await pg.wait_for_timeout(200)
  check('…and expands again', await pg.evaluate("$('#tabs').getBoundingClientRect().width") == 216)
  # doctor questions: a bulleted list prints as a checklist
  await pg.evaluate("openReport('doctor'); REPS.comments[reportRange().key] = 'Context line\\n- Is her night waking normal for 13 months?\\n* Should we drop the bottle?\\n  (she still asks at bedtime)\\n1. When for the next vaccines?'; renderReport()"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("[...$$('#repBody .dqchk li')].map(li => li.textContent.trim())")
  check('doctor report: a pasted bulleted / numbered list becomes a tickable checklist (wrapped lines join their item)', t == ['Is her night waking normal for 13 months?', 'Should we drop the bottle? (she still asks at bedtime)', 'When for the next vaccines?'], t)
  check('…other lines stay as written', await pg.evaluate("$('#repBody .dq')?.textContent") == 'Context line')
  await pg.evaluate("$('#repBody .dqchk input').click()")
  check('…and the boxes can be ticked', await pg.evaluate("$('#repBody .dqchk input').checked"))
  await pg.evaluate("$('#repOptsBtn').click()"); await pg.wait_for_timeout(200)
  check('…the options show ✨ Copy prompt for Gemini', await pg.is_visible('#repQPrompt'))
  for lang, must in (('en', ['3 to 6 topics', 'Always in English', 'starts with "- "', 'Doctor visit summary']), ('fr', ['3 à 6 sujets', 'Toujours en français', 'commence par « - »', 'Sommaire pour la visite'])):
    await pg.evaluate(f"setLang('{lang}')"); await pg.wait_for_timeout(300)
    pr = await pg.evaluate("docQuestionsPrompt()")
    check(f'{lang}: the prompt carries the summary, asks for 3–6 topics, and fixes the list to the report’s language and bullets', all(m in pr for m in must), [m for m in must if m not in pr])
  await pg.evaluate("setLang('en'); repMode = 'period'; renderReport()")
  check('…not offered on the caseworker report', not await pg.is_visible('#repQPrompt'))
  check('no page errors', not errs, errs[:3]); await ctx.close()
  # translate all past notes: both directions, 40 per call, stops at the daily limit
  calls = []; st = {'quota': False}
  async def fake(route):
    req = route.request
    if req.method == 'POST':
      body = json.loads(req.post_data or '{}'); calls.append(body)
      if body.get('action') == 'translate':
        if st['quota'] and len([c for c in calls if c.get('action') == 'translate']) > 2:
          return await route.fulfill(body=json.dumps({'ok': False, 'error': 'Translation failed: Service invoked too many times for one day: translate.'}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
        return await route.fulfill(body=json.dumps({'ok': True, 'translations': [[body['to'], t, '[' + body['to'] + '] ' + t] for t in body['texts']]}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
      return await route.fulfill(body=json.dumps({'ok': True}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
    rows = [{'Date': f'2026-0{1 + i // 28}-{1 + i % 28:02d}', 'Start Time': '09:00', 'End Time': '', 'Category': 'Diaper - Wet', 'Notes': (f'she slept well after the walk number {i}' if i % 2 else f'elle a très bien dormi après la marche numéro {i}'), '_row': i + 2} for i in range(110)]
    r = {'ok': True, 'headers': ['Date', 'Start Time', 'End Time', 'Category', 'Notes'], 'rows': rows, 'scriptVersion': '1.13', 'config': {}, 'meds': None}
    cb = re.search(r'[?&]callback=([^&]*)', req.url)
    if cb: return await route.fulfill(body=f'{cb.group(1)}({json.dumps(r)})', content_type='application/javascript')
    await route.fulfill(body=json.dumps(r), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
  ctx, pg, errs = await open_page(b, 'placement', 'en', DESKTOP, at='2026-11-29T21:00:00-05:00')
  await pg.route('https://script.google.com/**', fake)
  await pg.evaluate("S.endpoint = 'https://script.google.com/macros/s/TESTTR/exec'; S.token = 'tok-123456789012345'; saveSettings()")
  await pg.evaluate("syncLive({ quiet: true })"); await pg.wait_for_timeout(800)
  calls.clear()
  check('past notes: 110 notes from months ago still need a translation', await pg.evaluate("trBackLeft().length") == 110)
  await pg.evaluate("openSettings && openSettings('notes')"); await pg.wait_for_timeout(400)
  check('…Settings offers “Translate all past notes (110)”', '(110)' in (await pg.inner_text('#trBack')))
  await pg.click('[data-act=trBack]'); await pg.wait_for_timeout(1500)
  tc = [c for c in calls if c.get('action') == 'translate']
  check('…sent 40 at a time, French ones into English and English ones into French', [len(c['texts']) for c in tc] == [40, 15, 40, 15] and {c['to'] for c in tc} == {'fr', 'en'}, [(c['to'], len(c['texts'])) for c in tc])
  check('…all done, and the notes now read in English', await pg.evaluate("trBackLeft().length === 0 && noteTr('elle a très bien dormi après la marche numéro 0').auto") and 'Every note' in (await pg.inner_text('#trBack')))
  await pg.evaluate("TR = new Map(); saveTr(); renderSettings()"); st['quota'] = True; calls.clear(); await pg.wait_for_timeout(200)
  await pg.click('[data-act=trBack]'); await pg.wait_for_timeout(1500)
  check('…at Google’s daily limit it keeps what it got and says to tap again tomorrow', await pg.evaluate("trBackLeft().length") == 55 and 'tomorrow' in await pg.inner_text('#toasts'), await pg.evaluate("trBackLeft().length"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def tags_in_french(b):
  print('2.9.7: tags in the app’s language, search in both languages')
  ctx, pg, errs = await open_page(b, 'placement', 'fr', DESKTOP)
  r = await pg.evaluate("""(() => { TR.set(trKey('fr', 'sweet corn'), 'maïs sucré'); TR.set(trKey('fr', 'she napped in the car'), 'elle a fait la sieste en auto'); S.translateNotes = true;
    const out = [tagL('white-noise'), tagL('heavy pee'), tagL('smiles=often'), tagL('falls-asleep=rocked+held'), tagL('sweet-corn'), tagL('kale-chips')];
    TR.set(trKey('fr', 'amoxicillin'), 'amoxicilline'); const sm = S.meds; S.meds = [{ name: 'Amoxicillin' }]; out.push(tagL('amoxicillin') === 'amoxicillin'); S.meds = sm;
    setLang('en'); out.push(tagL('white-noise'), tagL('sieste')); setLang('fr'); return out; })()""")
  check('French names for schema tags, check-in answers read as “question: answers”, other tags from the translation pass, medication names untouched; English shows plain words', r == ['bruit blanc', 'beaucoup de pipi', 'sourires: souvent', 's’endort: bercée, dans les bras', 'maïs sucré', 'kale chips', True, 'white noise', 'nap'], r)
  r = await pg.evaluate("""(() => { const e = { notes: 'she napped in the car', tags: ['white-noise', 'sweet-corn'] };
    return ['sieste', 'bruit blanc', 'white noise', 'maïs', 'napped', 'zzz'].map(q => qMatchAny(e, q)); })()""")
  check('search finds an entry by its note or tags in either language', r == [True, True, True, True, True, False], r)
  r = await pg.evaluate("""(() => { const e = { k: 'meal', notes: '', tags: ['eggs', 'kale-chips', 'smiles=often', 'pêches'] };
    return [tagTexts([e], 'fr'), tagTexts([e], 'en')]; })()""")
  check('the translation pass sends tags outside the vocabulary (not check-in answers); French-looking tags go into English', r == [['kale chips', 'pêches'], ['pêches']], r)
  await pg.evaluate("setView('timeline')"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("[...$$('.tagchip')].map(x => [x.textContent, x.title]).find(([a, b]) => a !== b && b)")
  check('timeline chips show the French name with the original on hover', bool(t), t)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def story_book(b):
  print('2.9.7: 📖 the story so far, summaries in search')
  LONG = "\n\n".join(f"Paragraph {i}. She woke at seven and had her bottle, then we played on the mat with the stacking cups for a long while; she babbled at the mirror and laughed when the cups fell over." for i in range(10))
  for name, vp, touch in (('computer', DESKTOP, False), ('phone', PHONE, True)):
    ctx, pg, errs = await open_page(b, 'placement', 'en', vp, touch=touch, at='2026-11-30T11:00:00-05:00')
    check(f'{name}: no story section before there are summaries', not await pg.evaluate("NAV().some(t => t.v === 'story')"))
    await pg.evaluate("""(L) => { [-12, -11, -10, -6, -5, -1].forEach((o, k) => { const D = todayIdx() + o; DS.txt[isoOf(D)] = { text: k === 1 ? L : `Short day ${k}. We went to the park and saw a heron.`, fr: '', at: 0, seen: Date.now(), local: true }; }); dsSaveLocal(); renderNav(); setView('story'); }""", LONG)
    await pg.wait_for_timeout(400)
    r = await pg.evaluate("""[BOOK.weeks.length, BOOK.weeks.map(c => c.days.length), BOOK.pages[0].t, BOOK.pages[1].t, BOOK.pages.filter(x => x.t === 'ch').length,
      BOOK.pages.filter(x => x.t === 'day' && x.p === 0).length, BOOK.pages.some(x => x.t === 'day' && x.n > 1), BOOK.g.two]""")
    check(f'{name}: a cover, contents, one chapter per week (Mon–Sun), every day on a new page, long days over several pages; facing pages on a computer only', r[:6] == [2, [3, 3], 'cover', 'toc', 2, 6] and r[6] and r[7] == (name == 'computer'), r)
    n0 = await pg.evaluate("BOOK.i")
    if touch:
      check('phone: no page buttons, the page has the room', await pg.evaluate("getComputedStyle($('.sp-nav')).display") == 'none')
      box = await pg.locator('#spBook').bounding_box(); await pg.mouse.click(box['x'] + box['width'] * .9, box['y'] + box['height'] / 2); await pg.wait_for_timeout(650)
      check('phone: tapping the right edge turns a page', await pg.evaluate("BOOK.i") == n0 + 1 and not await pg.evaluate("!!$('#spBook .sp-flip')"))
      t = await pg.evaluate("(() => { storyTurn(1); const f = $('#spBook .sp-flip'); return [!!f, f?.style.transform || '', f?.querySelectorAll('.sp-face').length]; })()"); await pg.wait_for_timeout(650)
      check('phone: the page curls over in 3D as it turns (front and back of the sheet)', t[0] and 'rotateY' in t[1] and t[2] == 2, t)
      await pg.evaluate(f"storyGo({n0 + 1})"); await pg.wait_for_timeout(200)
    else:
      await pg.click('[data-sturn="1"]'); await pg.wait_for_timeout(650)
      check(f'{name}: › turns two pages', await pg.evaluate("BOOK.i") == n0 + 2)
    if touch:
      await pg.evaluate("""(() => { const el = $('#spBook'), t = (type, x) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 })], changedTouches: [new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 })] })); t('touchstart', 300); [280, 250, 220, 190].forEach(x => t('touchmove', x)); t('touchend', 150); })()"""); await pg.wait_for_timeout(650)
      check('phone: swiping left turns the page', await pg.evaluate("BOOK.i") == n0 + 2)
    else:
      await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(650)
      check('computer: ← goes back', await pg.evaluate("BOOK.i") == n0)
    await pg.evaluate("storyGo(1)"); await pg.wait_for_timeout(200)
    # a swipe that doesn't go far enough lets the page fall back
    if touch:
      await pg.evaluate("""(() => { const el = $('#spBook'), t = (type, x) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 })], changedTouches: [new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 })] })); t('touchstart', 300); t('touchmove', 290); t('touchmove', 282); setTimeout(() => t('touchend', 281), 400); })()"""); await pg.wait_for_timeout(1100)
      t = await pg.evaluate("[BOOK.i, !!$('#spBook .sp-flip'), !!FLIP]")
      check('phone: a short, slow swipe lets the page fall back', t == [1, False, False], t)
    # 3.3.2: reopening goes back to where you left off, with a 🔖 ribbon on that page
    t = await pg.evaluate("(() => { S.storyMark = { t: 'day', D: todayIdx() - 11, p: 1 }; BOOK.mark = undefined; BOOK.at = null; BOOK.key = ''; renderStory(); const x = BOOK.pages[BOOK.i], y = BOOK.pages[BOOK.i + 1]; return [[x, y].some(z => z?.t === 'day' && z.D === todayIdx() - 11 && z.p === 1), $$('#spBook .sp-mark').length]; })()")
    check(f'{name}: reopening the book goes back to the page you left off, with a bookmark ribbon', t == [True, 1], t)
    if touch:
      t = await pg.evaluate("(() => { scrollTo(0, 0); const r = $('#spBook .sp-page').getBoundingClientRect(), bb = $('#bbar').getBoundingClientRect(); return [getComputedStyle(document.documentElement).overflowY, Math.round(r.bottom), Math.round(bb.top)]; })()")
      check('phone: the book page doesn’t scroll, and the page ends above the bottom bar', t[0] == 'hidden' and t[1] <= t[2], t)
    # 3.3.3: Settings → Display → page-turn speed
    t = await pg.evaluate("(() => { openSettings('general'); const r = $('#setPane [data-set=storyTurn]'); if (!r) return null; const a = TURN().ms; r.value = '1'; r.dispatchEvent(new Event('input', { bubbles: true })); const b = [TURN().ms, TURN().drag, $('#storyTurnLbl').textContent, S.storyTurn]; closeModals(); return [a, b]; })()")
    check(f'{name}: a page-turn slider in Settings → Display; Gentle makes turns slower and the swipe longer', t and t[0] == 320 and t[1] == [720, 1.0, 'Gentle', 1], t)
    await pg.evaluate("S.storyTurn = 3; setView('story')"); await pg.wait_for_timeout(200)
    await pg.evaluate("storyGo(1)"); await pg.wait_for_timeout(200)
    await pg.evaluate("$$('#spBook [data-sgo]')[1].click()"); await pg.wait_for_timeout(200)
    check(f'{name}: the contents jump to a chapter', await pg.evaluate("BOOK.pages[BOOK.i].t === 'ch' && BOOK.pages[BOOK.i].c.n === 2 || (BOOK.g.two && BOOK.pages[BOOK.i + 1]?.c?.n === 2)"))
    lng = await pg.evaluate("isoOf(todayIdx() - 11)")
    await pg.evaluate(f"setView('today'); openStoryAt(todayIdx() - 11)"); await pg.wait_for_timeout(300)
    check(f'{name}: “📖 In the story” opens the book at that day', await pg.evaluate(f"VIEW === 'story' && [BOOK.pages[BOOK.i], BOOK.pages[BOOK.i + 1]].some(x => x?.t === 'day' && isoOf(x.D) === '{lng}' && x.p === 0)"))
    await pg.evaluate("setLang('fr')"); await pg.wait_for_timeout(300)
    check(f'{name}: in French the book is titled and dated in French', await pg.evaluate("/L’histoire jusqu’ici/.test($('#storyRoot').textContent) && !/undefined/.test($('#storyRoot').textContent)"))
    await pg.evaluate("setLang('en')")
    # search: a day matches when only its summary mentions the word
    await pg.evaluate("setView('timeline'); F.range = 'all'; F.q = 'heron'; saveFilter(); renderAll()"); await pg.wait_for_timeout(300)
    r = await pg.evaluate("visibleDays().map(m => m.D - todayIdx())")
    check(f'{name}: search finds days by words in their summary', sorted(r) == [-12, -10, -6, -5, -1], r)
    await pg.evaluate("F.q = ''; saveFilter(); renderAll()")
    await pg.evaluate("S.share = { role: 'viewer' }; renderNav()")
    check(f'{name}: viewer keys never get the book', await pg.evaluate("viewOnly() ? !NAV().some(t => t.v === 'story') : true"))
    check(f'{name}: no page errors', not errs, errs[:3]); await ctx.close()
  # live: the book loads summaries as you read, French on request; search loads them all once
  calls = []
  async def fake(route):
    req = route.request
    if req.method == 'POST':
      body = json.loads(req.post_data or '{}'); calls.append(body)
      if body.get('op') == 'get':
        return await route.fulfill(body=json.dumps({'ok': True, 'items': [{'date': d, 'text': f'English {d} otter', 'fr': (f'Français {d} loutre' if body.get('lang') == 'fr' else ''), 'at': 5, 'words': 3} for d in body['dates']]}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
      return await route.fulfill(body=json.dumps({'ok': True}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
    r = {'ok': True, 'headers': ['Date', 'Start Time', 'End Time', 'Category', 'Notes'], 'rows': [{'Date': '2026-11-27', 'Start Time': '09:00', 'End Time': '', 'Category': 'Diaper - Wet', 'Notes': '', '_row': 2}], 'scriptVersion': '1.13', 'config': {}, 'meds': None,
         'daySums': [{'date': f'2026-11-{d:02d}', 'words': 3, 'at': 5, 'fr': False} for d in range(2, 28)]}
    cb = re.search(r'[?&]callback=([^&]*)', req.url)
    if cb: return await route.fulfill(body=f'{cb.group(1)}({json.dumps(r)})', content_type='application/javascript')
    await route.fulfill(body=json.dumps(r), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
  ctx, pg, errs = await open_page(b, 'placement', 'fr', DESKTOP, at='2026-11-29T21:00:00-05:00')
  await pg.route('https://script.google.com/**', fake)
  await pg.evaluate("S.endpoint = 'https://script.google.com/macros/s/TESTBK/exec'; S.token = 'tok-123456789012345'; saveSettings()")
  await pg.evaluate("syncLive({ quiet: true })"); await pg.wait_for_timeout(800)
  await pg.evaluate("setView('story')"); await pg.wait_for_timeout(1200)
  gets = [c for c in calls if c.get('op') == 'get']
  check('live: opening the book loads only the first days, in French, ≤ 10 per call', gets and all(c['lang'] == 'fr' and len(c['dates']) <= 10 for c in gets) and len({d for c in gets for d in c['dates']}) < 26, [(c['lang'], len(c['dates'])) for c in gets])
  await pg.evaluate("storyGo(BOOK.pages.findIndex(x => x.t === 'day'))"); await pg.wait_for_timeout(500)
  check('…and shows the French text', await pg.evaluate("/Français 2026-11-02 loutre/.test($('#storyRoot').textContent)"))
  calls.clear()
  await pg.fill('#fSearch', 'otter') if await pg.is_visible('#fSearch') else await pg.evaluate("F.q = 'otter'; sumLoadAll(); renderAll()")
  await pg.wait_for_timeout(1500)
  gets = [c for c in calls if c.get('op') == 'get']
  check('…a search loads every summary once (English, no translation spent)', gets and all(c['lang'] == 'en' for c in gets) and len({d for c in gets for d in c['dates']}) <= 26, [(c['lang'], len(c['dates'])) for c in gets])
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def money(b):
  print('V9: 💰 money')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-20T12:00:00-05:00')
  check('placement path: a Money section', await pg.evaluate("NAV().some(t => t.v === 'money') && mod('placementMoney')"))
  r = await pg.evaluate("""(() => { S.money = { perDay: 5, rate: '0.50', since: '', places: [{ id: 'h', ic: '🏠', name: 'Home', addr: '1 A St' }, { id: 'y', ic: '🏢', name: 'Youth centre', addr: '2 B St' }], home: 'h', dist: { '1 a st|2 b st': 14.2 }, distV: 2, stipend: [], parents: [] }; saveSettings();
    const a = enrichMonth('2026-11'); S.money.since = '2026-11-11'; const b = enrichMonth('2026-11'); S.money.since = ''; return [a.target, a.toDate, a.daysLeft, b.target, b.toDate, num$('24,99'), num$('$1,240.50')]; })()""")
  check('$5 a day: Nov target $150, $100 by the 20th, 11 days left (today counts); from a mid-month placement date only those days count; amounts read “24,99” and “$1,240.50”', r == [150, 100, 11, 100, 50, 24.99, 1240.5], r)
  await pg.evaluate("setView('money')"); await pg.wait_for_timeout(300)
  # expense
  await pg.click('[data-mnadd=expense]'); await pg.wait_for_timeout(300)
  await pg.fill('#m2sheetBody [data-mfv=amount]', '32,50'); await pg.click('#m2sheetBody [data-mfset=type][data-v=books]'); await pg.fill('#m2sheetBody [data-mfv=note]', 'Board books')
  await pg.click('#m2sheetBody [data-mfdo=save]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("[moneyRows().map(r => [r.kind, r.type, r.amount, r.date, r.note]), enrichMonth('2026-11').spent, /Board books/.test($('#moneyRoot').textContent), /\\$67\\.50 behind pace|\\$68 behind pace/.test($('#moneyRoot').textContent)]")
  check('＋ Expense: amount, a big type tile, note → one record that counts toward the $5 a day, with how far behind pace', r[0] == [['expense', 'books', '32.5', '2026-11-20', 'Board books']] and r[1] == 32.5 and r[2] and r[3], r)
  await pg.click('[data-mnadd=expense][data-mntype=parking]'); await pg.wait_for_timeout(300)
  await pg.fill('#m2sheetBody [data-mfv=amount]', '6'); await pg.click('#m2sheetBody [data-mfdo=save]'); await pg.wait_for_timeout(300)
  check('…🅿️ Parking is claimable and not part of the $5 a day', await pg.evaluate("[claimable(moneyRows().at(-1)), enrichMonth('2026-11').spent]") == [True, 32.5])
  # trip
  await pg.click('[data-mnadd=trip]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("[MF.r.from, MF.r.to, String(MF.r.way)]")
  check('＋ Trip starts from home to the other usual place, round trip', r == ['h', 'y', '2'], r)
  await pg.click('#m2sheetBody [data-mfset=to][data-v=y]'); await pg.wait_for_timeout(200)
  check('…the known distance fills in, with the reimbursement preview', await pg.evaluate("MF.r.km === '14.2' && /28\\.4 km.*\\$14\\.20/.test($('#m2sheetBody .mn-prev').textContent)"))
  await pg.evaluate("$('#m2sheetBody [data-mfv=note]').value = 'Supervised visit'; $('#m2sheetBody [data-mfv=note]').dispatchEvent(new Event('input', { bubbles: true }))")
  await pg.click('#m2sheetBody [data-mfdo=save]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("[moneyMonth('2026-11').km, moneyMonth('2026-11').unclaimed]")
  check('…saved: 28.4 km this month, $20.20 not claimed yet (trip + parking)', r == [28.4, 20.2], r)
  # claim report
  await pg.click('[data-mn=claim]'); await pg.wait_for_timeout(300)
  t = await pg.inner_text('#claimDoc')
  check('claim report: the trip with addresses and purpose, parking, the total', all(x in t for x in ['Home', '1 A St', 'Youth centre', 'Supervised visit', 'round trip', '28.4', '$14.20', 'Parking', '$6.00', '$20.20']), t[:400])
  check('…Copy gives the same as text', 'Amount claimed: $20.20' in await pg.evaluate("claimText()"))
  await pg.click('[data-mn=markclaimed]'); await pg.wait_for_timeout(300)
  check('…“Mark as claimed” clears what’s owed', await pg.evaluate("moneyMonth('2026-11').unclaimed === 0 && moneyRows().filter(claimable).every(r => r.claimed === '2026-11-20')"))
  await pg.evaluate("UIM.claim = null; renderMoney()")
  # stipend: schedule, a new amount becomes the baseline
  await pg.evaluate("S.money.stipend = [{ from: '2026-09-01', amount: '2400' }]; saveSettings(); renderMoney()")
  await pg.click('[data-mnadd=stipend]'); await pg.wait_for_timeout(300)
  check('＋ Stipend deposit is filled with the expected amount', await pg.input_value('#m2sheetBody [data-mfv=amount]') == '2400')
  await pg.fill('#m2sheetBody [data-mfv=amount]', '2310'); await pg.wait_for_timeout(800)
  await pg.click('#m2sheetBody [data-mfchk=newbase]'); await pg.click('#m2sheetBody [data-mfdo=save]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("[stipExpected('2026-09'), stipExpected('2026-10'), stipExpected('2026-11'), stipMonth('2026-10').got]")
  check('…a different amount can become the new monthly amount from that month on (logged in November: it’s October’s)', r == [2400, 2310, 2310, 2310], r)
  check('…September with no deposit is flagged', await pg.evaluate("moneyAlerts().some(a => /No stipend logged for September/.test(a[1]))"))
  r = await pg.evaluate("""(() => { const keep = { ...S.money }; S.money.since = '2026-11-11'; S.money.until = '2027-03-15'; S.money.stipend = [{ id: 's1', from: '2026-11-01', amount: '2400' }];
    const out = [stipExpected('2026-10'), stipExpected('2026-11'), stipExpected('2026-12'), stipExpected('2027-03'), stipExpected('2027-04'), isoOf(stipPay1('2026-10')), isoOf(stipPay1('2026-11')), isoOf(stipPay1('2027-01')), enrichMonth('2027-03').target, isoOf(stipPay2('2026-10')), isoOf(stipPay2('2026-11'))];
    Object.assign(S.money, keep); return out; })()""")
  check('stipend: prorated for the first and last month of the placement, paid the next month on the 1st and the 15th (next weekday if a weekend)', r == [None, 1600, 2400, 1161.29, None, '2026-11-02', '2026-12-01', '2027-02-01', 75, '2026-11-16', '2026-12-15'], r)
  # QPIP
  await pg.evaluate("""S.money.parents = [{ id: 'p1', name: 'Tracey', weekly: '', weeks: ['2026-10-25', '2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22'] }]; saveSettings(); renderMoney()""")
  await pg.click('[data-mnadd=qpip]'); await pg.wait_for_timeout(300)
  await pg.fill('#m2sheetBody [data-mfv=amount]', '812.40'); await pg.wait_for_timeout(800)
  check('＋ QPIP deposit: the oldest unpaid week is picked (deposits are weekly)', await pg.evaluate("MF.r.for") == '2026-10-25')
  await pg.click('#m2sheetBody [data-mfweek="2026-11-01"]'); await pg.wait_for_timeout(150)
  check('…tap to add another week it pays', await pg.evaluate("MF.r.for") == '2026-10-25,2026-11-01')
  await pg.click('#m2sheetBody [data-mfdo=save]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("(q => [q.nPaid, q.due.map(x => x.w), q.later.map(x => x.w), Math.round(q.netWeek * 100) / 100])(qpipStatus(parents()[0]))")
  check('…paid, waiting and coming weeks; net per week from what actually landed', r == [2, ['2026-11-08'], ['2026-11-15', '2026-11-22'], 406.2], r)
  await pg.click('[data-mnweeks=p1]'); await pg.wait_for_timeout(300)
  await pg.click('#m2sheetBody [data-mfwk="2026-11-29"]'); await pg.wait_for_timeout(150)
  check('leave-week grid: tap a week to add it', '2026-11-29' in await pg.evaluate("parents()[0].weeks"))
  r = await pg.evaluate("""(async () => { const g = $('#m2sheetBody .mn-weeks'), pan = $('#m2sheetBody').closest('.m2panel'); g.scrollTop = 120; pan.scrollTop = 60;
    const before = [g.scrollTop, pan.scrollTop]; $('#m2sheetBody [data-mfwk="2027-01-03"]').click(); await new Promise(r => setTimeout(r, 100));
    return [before[0] === g.scrollTop, $('#m2sheetBody .mn-weeks') === g, $('#m2sheetBody [data-mfwk="2027-01-03"]').classList.contains('sel'), /7 weeks picked/.test($('#m2sheetBody [data-wkcount]').textContent)]; })()""")
  check('…tapping a week keeps the grid where it was (no jump to the top), and the count updates', r == [True, True, True, True], r)
  await pg.fill('#m2sheetBody [data-mfr=a]', '2026-12-01'); await pg.fill('#m2sheetBody [data-mfr=b]', '2026-12-31'); await pg.click('#m2sheetBody [data-mfrng=add]'); await pg.wait_for_timeout(150)
  check('…or add a range (Tracey’s 33 weeks in one go)', await pg.evaluate("parents()[0].weeks.filter(w => w.startsWith('2026-12')).join()") == '2026-12-06,2026-12-13,2026-12-20,2026-12-27')
  await pg.evaluate("closeMini()")
  await pg.evaluate("renderMoney()"); await pg.wait_for_timeout(300)
  check('In and out chart is drawn', await pg.evaluate("!!CH.chMoney && CH.chMoney.data.datasets.length === 3"))
  # viewer keys and the birth path
  await pg.evaluate("DATA.viewer = { label: 'TS' }; renderNav()")
  check('viewer keys: no Money section', not await pg.evaluate("NAV().some(t => t.v === 'money') || moneyOn()"))
  await pg.evaluate("DATA.viewer = null; S.profile.path = 'birth'; delete S.profile.modules.placementMoney; renderNav(); renderMoney()")
  t = await pg.inner_text('#moneyRoot')
  check('birth path: QPIP and expenses, no $5 a day, stipend or mileage', 'QPIP' in t and 'Expenses' in t and 'a day for' not in t and 'stipend' not in t.lower() and 'Mileage' not in t, t[:200])
  check('no page errors', not errs, errs[:3]); await ctx.close()
  # live: records go to the Sheet's Money tab, distances from Google Maps through the script
  calls = []
  async def fake(route):
    req = route.request
    if req.method == 'POST':
      body = json.loads(req.post_data or '{}'); calls.append(body)
      if body.get('action') == 'money': return await route.fulfill(body=json.dumps({'ok': True, 'money': body['rows'] + [{'id': 'other', 'kind': 'expense', 'date': '2026-11-02', 'amount': '20', 'type': 'toys', 'at': 5}]}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
      if body.get('action') == 'distance': return await route.fulfill(body=json.dumps({'ok': True, 'km': 15.1, 'min': 19, 'from': body['from'] + ', Montréal, QC', 'to': body['to'] + ', Montréal, QC', 'routes': [{'km': 15.1, 'min': 19, 'via': 'A-15 S'}, {'km': 17.4, 'min': 23, 'via': 'R-117'}]}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
      return await route.fulfill(body=json.dumps({'ok': True}), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
    r = {'ok': True, 'headers': ['Date', 'Start Time', 'End Time', 'Category', 'Notes'], 'rows': [{'Date': '2026-11-19', 'Start Time': '09:00', 'End Time': '', 'Category': 'Diaper - Wet', 'Notes': '', '_row': 2}], 'scriptVersion': '1.15', 'config': {}, 'meds': None,
         'money': [{'id': 'srv1', 'kind': 'income', 'date': '2026-11-20', 'amount': '210.50', 'type': 'Family allowance', 'at': 3}]}
    cb = re.search(r'[?&]callback=([^&]*)', req.url)
    if cb: return await route.fulfill(body=f'{cb.group(1)}({json.dumps(r)})', content_type='application/javascript')
    await route.fulfill(body=json.dumps(r), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
  ctx, pg, errs = await open_page(b, 'placement', 'en', DESKTOP, at='2026-11-20T12:00:00-05:00')
  await pg.route('https://script.google.com/**', fake)
  await pg.evaluate("S.endpoint = 'https://script.google.com/macros/s/TESTMN/exec'; S.token = 'tok-123456789012345'; S.money = { perDay: 5, rate: '0.5', places: [{ id: 'h', name: 'Home', addr: '1 A St' }, { id: 'hp', name: 'Hospital', addr: '3 C St' }], home: 'h', dist: { '1 a st|3 c st': 57.4 } }; saveSettings()")
  check('distances saved by the old lookup are forgotten once', await pg.evaluate("knownKm('h', 'hp') === null && S.money.distV === 2"))
  await pg.evaluate("syncLive({ quiet: true })"); await pg.wait_for_timeout(900)
  check('live: records from the Sheet come in', await pg.evaluate("moneyRows().some(r => r.id === 'srv1')"))
  await pg.evaluate("setView('money')"); await pg.wait_for_timeout(300)
  await pg.click('[data-mnadd=trip]'); await pg.wait_for_timeout(300)
  await pg.click('#m2sheetBody [data-mfset=to][data-v=hp]'); await pg.wait_for_timeout(1000)
  check('…picking two places with addresses asks Google Maps (through the script) for the distance', await pg.evaluate("MF?.r.km") == '15.1' and any(c.get('action') == 'distance' and c['from'] == '1 A St' and c['to'] == '3 C St' for c in calls))
  check('…shows which addresses Google matched, and the other routes to pick from', await pg.evaluate("/Google matched 1 A St, Montréal, QC → 3 C St, Montréal, QC/.test($('#m2sheetBody .mn-match').textContent) && $$('#m2sheetBody [data-mfroute]').length === 2"))
  await pg.click('#m2sheetBody [data-mfroute="17.4"]'); await pg.wait_for_timeout(150)
  check('…tapping a route uses its distance', await pg.evaluate("MF.r.km") == '17.4')
  await pg.click('#m2sheetBody [data-mfroute="15.1"]'); await pg.wait_for_timeout(150)
  await pg.click('#m2sheetBody [data-mfdo=save]'); await pg.wait_for_timeout(1600)
  mc = [c for c in calls if c.get('action') == 'money']
  check('…the trip is sent to the Money tab and the Sheet’s other records merge back', mc and mc[-1]['rows'][0]['kind'] == 'trip' and mc[-1]['rows'][0]['km'] == '15.1' and await pg.evaluate("moneyRows().some(r => r.id === 'other') && !Object.keys(MONEY.dirty).length"), [c['rows'] for c in mc])
  check('…and the distance is remembered for next time', await pg.evaluate("knownKm('h', 'hp')") == 15.1)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def visit_people(b):
  print('3.4.0: who was there; a drop-off and its pick-up are one visit')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T11:00:00-05:00')
  t = await pg.evaluate("(() => { const p = [...VPAIR().values()].filter(x => x.drop.d < todayIdx()); return [p.length > 0, p.every(x => x.pick.s > x.drop.s && x.pick.s - x.drop.s < 720)]; })()")
  check('past drop-offs pair with their pick-ups', t == [True, True], t)
  await pg.evaluate("openQuickLogWith({ 'Category': 'Handover', 'Tags': 'drop-off', 'Notes': 'Drop-off', 'Start Time': '10:00' })"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("[...$$('#qlForm .pplchips [data-ppl]')].map(b => b.dataset.ppl)")
  check('drop-off form: pills for who was there (mom, dad, grandma, workers, educators)', all(x in t for x in ['Mom', 'Dad', 'Grandma', 'Social worker 1', 'Educator 2']), t)
  await pg.click('#qlForm [data-ppl="Mom"]'); await pg.click('#qlForm [data-ppl="Social worker 1"]')
  await pg.click('#qlForm [data-ppladd]'); await pg.fill('#qlForm .pladdin', 'Alex (friend)'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(150)
  t = await pg.evaluate("[$('#qlForm [name=Present]').value, S.people.includes('Alex (friend)'), !!$('#qlForm [data-ppl=\"Alex (friend)\"]:not(.off)')]")
  check('tap several; “＋ Someone else” adds a pill for next time too', t == ['Mom, Social worker 1, Alex (friend)', True, True], t)
  await pg.click('#qlForm button[type=submit]'); await pg.wait_for_timeout(500)
  check('…saved in a Present column', await pg.evaluate("QUEUE.at(-1)?.row?.Present") == 'Mom, Social worker 1, Alex (friend)')
  t = await pg.evaluate("(() => { const d = openDrop(); return d && [d.tags.includes('drop-off'), pplOf(d)]; })()")
  check('a visit is on: Quick Log offers the pick-up, with the same people', t and t[0] and t[1] == ['Mom', 'Social worker 1', 'Alex (friend)'], t)
  await pg.evaluate("openQuickLog()"); await pg.wait_for_timeout(250)
  t = await pg.evaluate("[...$$('#qlog [data-p], #qlog button')].map(b => b.textContent).filter(x => /Pick-up|Drop-off/.test(x)).map(x => x.trim().slice(0, 30))")
  check('…instead of Drop-off (like bedtime / wake)', any('Pick-up' in x for x in t) and not any('Drop-off' in x for x in t), t)
  await pg.evaluate("closeQuickLog(); openQuickLogWith({ 'Category': 'Handover', 'Tags': 'pick-up', 'Notes': 'Pick-up', 'Start Time': '11:30', 'Present': pplOf(openDrop()).join(', '), 'Outcome / Rating': 'Unsettled' })"); await pg.wait_for_timeout(250)
  await pg.click('#qlForm button[type=submit]'); await pg.wait_for_timeout(500)
  await pg.evaluate("setView('today'); renderAll()"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("(() => { const li = [...$$('#todayEv li')].filter(l => /Handover/.test(l.textContent)); return [li.length, li[0]?.querySelector('.vppl')?.textContent || '']; })()")
  check('today’s list: one row for the visit, with the pick-up, its length and who was there', t[0] == 1 and 'Pick-up 11:30' in t[1] and '1h 30' in t[1].replace('1h30', '1h 30') and 'Alex (friend)' in t[1], t)
  t = await pg.evaluate("(() => { S.people[S.people.indexOf('Mom')] = 'Mom'; const i = S.people.indexOf('Social worker 1'); openSettings('general'); const x = $(`#setPane [data-pplset=\"visit:${i}\"]`); x.value = 'Julie (SW)'; x.dispatchEvent(new Event('change', { bubbles: true })); closeModals(); return pplOf(openDrop() || DATA.events.filter(e => e.k === 'handover' && e.present.length).at(-1)); })()")
  check('renaming “Social worker 1” in Settings renames past entries too', 'Julie (SW)' in t and 'Social worker 1' not in t, t)
  await pg.evaluate("(() => { const p = [...new Set(VPAIR().values())].filter(x => x.drop.d < todayIdx()); p.forEach((x, i) => x.drop.present = i % 2 ? ['Dad', 'Julie (SW)'] : ['Julie (SW)']); setView('patterns'); })()"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("$('#visitBox .whot')?.innerText || ''")
  check('Patterns → Visits: who was there, with vs without each person', 'Julie (SW)' in t and 'Dad' in t and 'vs' in t, t[:300])
  # 3.9.0: Family Contact counts the visits themselves (in person), beside texts and calls
  await pg.evaluate("setView('contact')"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("(() => { const b = $('#ctVisits'); return [b?.offsetParent != null, b?.querySelectorAll('.kpi').length || 0, b?.innerText || '', b?.querySelectorAll('tr[data-day]').length || 0]; })()")
  check('Family Contact: an In Person: Visits section with counts, time together, who came and a visit list', t[0] and t[1] >= 4 and 'Julie (SW)' in t[2] and 'Between visits' in t[2] and t[3] >= 1, [t[0], t[1], t[2][:300], t[3]])
  await pg.click('#ctVisits tr[data-day]'); await pg.wait_for_timeout(300)
  check('…tapping a visit opens its day', await pg.evaluate("drawerDay != null")); await pg.evaluate("closeModals()")
  # 3.4.1: guests are their own group, with their own people and where it was
  await pg.evaluate("openQuickLogWith({ 'Category': 'Guest', 'Start Time': '15:00', 'End Time': '16:00' })"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("[$('#qlForm .pplbox')?.dataset.g, [...$$('#qlForm .pplbox [data-ppl]')].map(b => b.dataset.ppl), [...$$('#qlForm [data-where]')].map(b => b.dataset.where)]")
  check('guest form: its own people (grandparents…, not the social workers) and where it was', t[0] == 'guest' and 'Grandpa' in t[1] and 'Julie (SW)' not in t[1] and t[2] == ['at-home', 'at-their-place', 'elsewhere'], t)
  await pg.click('#qlForm [data-ppl="Grandpa"]'); await pg.click('#qlForm [data-where="at-their-place"]'); await pg.click('#qlForm [data-where="at-home"]'); await pg.click('#qlForm [data-where="at-their-place"]')
  await pg.click('#qlForm [data-ppladd]'); await pg.fill('#qlForm .pladdin', 'Sam'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(150)
  t = await pg.evaluate("[$('#qlForm [name=Tags]').value, $('#qlForm [name=Present]').value, S.guests.includes('Sam'), S.people.includes('Sam')]")
  check('…one place at a time (a tag), and a new guest joins the guest list only', t == ['at-their-place', 'Grandpa, Sam', True, False], t)
  await pg.click('#qlForm button[type=submit]'); await pg.wait_for_timeout(500)
  check('…saved', await pg.evaluate("[QUEUE.at(-1)?.row?.Present, QUEUE.at(-1)?.row?.Tags]") == ['Grandpa, Sam', 'at-their-place'])
  t = await pg.evaluate("(() => { const g = DATA.events.filter(e => e.k === 'guest' && e.d < todayIdx()); g.forEach((e, i) => { e.present = i % 2 ? ['Grandma'] : ['Grandpa', 'Grandma']; if (i % 2) e.tags = [...e.tags, 'at-their-place']; }); setView('patterns'); return g.length; })()"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("[$('#guestBox .whot')?.innerText || '', $('#visitBox .whot')?.innerText || '']")
  check('Patterns: a Guests table (people and “their place”), apart from the visits table', 'Grandma' in t[0] and 'Their place' in t[0] and 'Grandma' not in t[1] and 'Their place' not in t[1], [t[0][:200], t[1][:120]])
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def growth_check(b):
  print('3.3.0: growth values that look off')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T12:00:00-05:00')
  t = await pg.evaluate("""(() => { S.profile.units = 'imperial'; const cm = i => i * 2.54, x = measDrift('length', [{id:1,d:100,mv:cm(20.1)},{id:2,d:103,mv:cm(22.4)},{id:3,d:106,mv:cm(20.6)}]).get(2);
    const w = measDrift('weight', [{id:1,d:1,mv:3},{id:2,d:10,mv:8},{id:3,d:15,mv:3.4},{id:4,d:20,mv:3.6}]);
    return [!!x, measSuggest('length', '22.4 in', x)?.raw, [...w.keys()].join()]; })()""")
  check('22.4 in between 20.1 and 20.6 is flagged, "did you mean 20.4 in?"; only the 8 kg in 3 · 8 · 3.4 · 3.6', t == [True, '20.4 in', '2'], t)
  await pg.evaluate("setView('health'); UI.growthMk = 'length'; renderView()"); await pg.wait_for_timeout(400)
  ids = await pg.evaluate("(() => { const l = DATA.events.filter(e => e.mk === 'length' && e.mv != null).sort((a, b) => a.s - b.s); if (l.length < 3) return null; const e = l[Math.floor(l.length / 2)]; e.mv *= 1.15; renderGrowth(); return [e.id, l.length]; })()")
  if not ids: check('demo has length measurements', False); await ctx.close(); return
  t = await pg.evaluate("id => [!!$('#growthBox .gflags'), [...$$('#growthBox tr.gbad')].map(t => +t.dataset.ev).join() == id, !!$('#growthBox .gflags [data-gact=edit]')]", ids[0])
  check('growth table: the odd value is listed and its row marked', t == [True, True, True], t)
  await pg.evaluate("UI.healthTab = 'growth'; renderView(); $('#chGrowth').closest('.card').classList.add('open'); renderGrowth()"); await pg.wait_for_timeout(300)
  xy = await pg.evaluate("id => { const ch = CH.chGrowth; ch.canvas.scrollIntoView({ block: 'center' }); const p = ch.data.datasets[0].data.find(p => p.e.id === id), r = ch.canvas.getBoundingClientRect(); return [r.x + ch.scales.x.getPixelForValue(p.x) + 6, r.y + ch.scales.y.getPixelForValue(p.y) + 4]; }", ids[0])
  await pg.mouse.click(*xy); await pg.wait_for_timeout(300)
  check('tap a point on the chart: its row flashes in the table', await pg.evaluate("id => $(`#growthBox tr[data-ev=\"${id}\"]`).classList.contains('flash')", ids[0]))
  t = await pg.evaluate("(() => { const e = DATA.events.find(e => e.mk === 'length'), o = openEdit; let got = null; openEdit = x => { got = x.id; }; openDrawer(-5, e.id); openEdit = o; return got === e.id; })()")
  check('a row from a day outside the tracked days opens the entry to edit', t)
  await pg.evaluate("closeQuickLog(); openMeasure(['Head Circumference'])"); await pg.wait_for_timeout(300)
  await pg.fill('#m2sheetBody [data-mval]', '43.5 in'); await pg.click('#m2sheetBody .m2save'); await pg.wait_for_timeout(250)
  t = await pg.evaluate("[$('#m2sheet').classList.contains('on'), $('#m2sheetBody .mwarn')?.innerText || '']")
  check('saving a 43.5 in head stops: "not a possible head size"', t[0] and 'not a possible head size' in t[1], t)
  await pg.click('#m2sheetBody [data-mact^=wchange]'); await pg.wait_for_timeout(200)
  check('…"Change it" puts the cursor back in the field', await pg.evaluate("document.activeElement?.dataset?.mval === 'Head Circumference' && !$('#m2sheetBody .mwarn')"))
  last = await pg.evaluate("(() => { const h = DATA.events.filter(e => e.mk === 'head' && e.mv != null).sort((a, b) => a.s - b.s).at(-1); return (h.mv / 2.54).toFixed(1); })()")
  await pg.fill('#m2sheetBody [data-mval]', last + ' cm'); await pg.click('#m2sheetBody .m2save'); await pg.wait_for_timeout(250)
  t = await pg.evaluate("$('#m2sheetBody .mwarn')?.innerText || ''")
  check(f'{last} cm (meant inches) → "did you mean {last} in?"', f'{last} in' in t, t)
  await pg.click('#m2sheetBody [data-mact^=wfix]'); await pg.wait_for_timeout(300)
  t = await pg.evaluate("[$('#m2sheet').classList.contains('on'), QUEUE.at(-1)?.row?.Value]")
  check('…"Yes, use" saves it fixed', t == [False, last + ' in'], t)
  await pg.evaluate("openQuickLogWith({ 'Category': 'Head Circumference', 'Value': '43.5 in' })"); await pg.wait_for_timeout(300)
  n = await pg.evaluate("QUEUE.length"); await pg.click('#qlForm button[type=submit]'); await pg.wait_for_timeout(250)
  t = await pg.evaluate("[!!$('#qlForm .mwarn'), QUEUE.length]")
  check('the full form stops on it too', t == [True, n], t)
  await pg.click('#qlForm [data-qlw=ok]'); await pg.wait_for_timeout(300)
  check('…"It’s right, save" saves it as typed', await pg.evaluate("QUEUE.at(-1)?.row?.Value") == '43.5 in')
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def tomorrow_fold(b):
  print('3.8.6: tomorrow’s visit card: the wake time, the rest folded')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T17:10:00-05:00')
  t = await pg.evaluate("""(() => { DATA.base.planned = [{ date: isoOf(todayIdx() + 1), start: '10:30', end: '12:00' }]; ingest(DATA.base, DATA.source, DATA.label); setView('today');
    const c = $('#tomorrowCard'), vis = [...c.querySelectorAll(':scope .card > .pl > .pl-row b')].map(x => x.textContent);
    return [vis, !!c.querySelector('details.tmrest'), c.querySelector('details.tmrest')?.open, c.querySelectorAll('details.tmrest .pl-row').length]; })()""")
  check('before the fold: only the wake time; the rest of the day folded under “Rest of the day”', len(t[0]) == 1 and t[1:3] == [True, False] and t[3] >= 3, t)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def today_green(b):
  print('3.8.5: Coming up: Today is green when that row has something today, even once it’s over')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T14:14:00-05:00')
  t = await pg.evaluate("""(() => { const iso = d => isoOf(todayIdx() + d); DATA.base.planned = [{ date: iso(0), start: '10:30', end: '12:00' }, { date: iso(4), start: '10:30', end: '12:00' }];
    S.upOpen = true; ingest(DATA.base, DATA.source, DATA.label); setView('today');
    const rows = [...$$('.urow')].map(r => [r.querySelector('.ucal.today')?.className.includes('has'), r.querySelector('.uic')?.textContent]);
    return [rows, $('.upk .upn')?.textContent]; })()""")
  check('visit this morning (over by 14:14): the visits row’s Today is green; rows with nothing today stay dashed; the count is what’s ahead', t[0][0] == [True, '🚗'] and all(not r[0] for r in t[0][1:]) and t[1] == '1', t)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def filter_note(b):
  print('3.8.4: filtered sections say so')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("setView('timeline')"); await pg.wait_for_timeout(300)
  check('no filters → no note', await pg.evaluate("$$('.fltnote').length") == 0)
  await pg.evaluate("F.hidden = ['Milk', 'Bath']; F.dayType = 'visit'; saveFilter(); renderAll()"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("$('#v-timeline .fltnote')?.innerText || ''")
  check('filters on → “Filtered · …” under the section title, saying what', 'Filtered' in t and '2 categories hidden' in t and 'Milk' in t, t)
  await pg.locator('#v-timeline .fltnote [data-fclear]').first.click(); await pg.wait_for_timeout(300)
  check('…Clear resets them and the note goes', await pg.evaluate("[$$('.fltnote').length, F.hidden.length, F.dayType]") == [0, 0, 'all'])
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def milk_windows(b):
  print('3.10.3: milk counts around a nap or bedtime from 90 min before (wind-down) to 30 min after; anything else is Other times')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-05T21:00:00-05:00')
  r = await pg.evaluate("""(() => { const iso = '2026-12-04', R = (s, e, c, m) => ({ 'Date': iso, 'Start Time': s, 'End Time': e || '', 'Category': c, ...(m ? { 'Milk (oz)': String(m) } : {}) });
    DATA.base.records = DATA.base.records.filter(x => x.Date !== iso);
    DATA.base.records.push(R('06:30', '', 'Wake Up'), R('06:45', '', 'Milk', 6), R('09:15', '', 'Milk', 4), R('10:15', '11:30', 'Nap'), R('12:30', '', 'Milk', 2),
      R('14:10', '', 'Milk', 4), R('14:45', '16:00', 'Nap'), R('18:20', '', 'Milk', 5), R('19:30', '', 'Bedtime'), R('23:30', '', 'Milk', 3));
    ingest(DATA.base, DATA.source, DATA.label); const d = DAYS.get(parseDate(iso)); return [d.milk, d.milkWin.Morning, d.milkWin['Nap 1'], d.milkWin['Nap 2'], d.milkWin.Bedtime, d.milkWin.Overnight, d.milkWin.Other]; })()""")
  check('a feed 60 min before nap 1 is “around Nap 1”; 35 min before nap 2 is “around Nap 2”; 70 min before bed is bedtime; midday is Other times; every ounce lands somewhere', r == [24, 6, 4, 4, 5, 3, 2], r)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def private_and_hold(b):
  print('3.10.5: private notes kept when editing or ending; press and hold in Quick Log')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, extra={'privateNotes': True}, at='2026-12-05T10:00:00-05:00')
  r = await pg.evaluate("""(() => { editBlock = () => ''; const e = DATA.events.filter(e => e.k === 'handover').pop(); e.priv = 'seemed tired, ask about the new formula'; openEdit(e);
    return [$('#qlForm [name="Private Notes"]')?.value, QL.row['Private Notes']]; })()""")
  check('editing a drop-off shows its private note (it was blank, and saving wiped it)', r == ['seemed tired, ask about the new formula'] * 2, r)
  await pg.evaluate("closeQuickLog()")
  r = await pg.evaluate("""(() => { const t = { cat: 'Sleep - Nap', st: 540, s: todayIdx() * DAY + 540, d: todayIdx(), priv: 'old' }; QL = { op: 'end', row: { 'Category': t.cat, 'End Time': '10:00', 'Notes': '', 'Outcome / Rating': '' }, target: t };
    renderQuickLog(); let sent = null; const keep = saveQuickOp; saveQuickOp = (op, row) => { sent = [op, row['Private Notes']]; }; $('#qlForm [name="Private Notes"]').value = 'new';
    submitQuickLog($('#qlForm')); saveQuickOp = keep; return sent; })()""")
  check('…ending a nap keeps a private note typed then (added to the one there)', r == ['end', 'old; new'], r)
  await pg.evaluate("openQuickLog()"); await pg.wait_for_timeout(300)
  n0 = await pg.evaluate("DATA.events.filter(e => e.k === 'handover').length")
  i = await pg.evaluate("window.__qlp.findIndex(p => p.label === 'Drop-off')")
  await hold(pg, f'#qlog .preset[data-p="{i}"]'); await pg.wait_for_timeout(500)
  r = await pg.evaluate("[$('#qlog').classList.contains('on'), DATA.events.filter(e => e.k === 'handover').length, DATA.events.filter(e => e.k === 'handover').pop().tags.join()]")
  check('Quick Log: holding Drop-off logs it now (no form)', r[0] is False and r[1] == n0 + 1 and 'drop-off' in r[2], r)
  await pg.evaluate("openQuickLog()"); await pg.wait_for_timeout(300)
  i = await pg.evaluate("window.__qlp.findIndex(p => p.cat === 'Milk' && !p.water)")
  await hold(pg, f'#qlog .preset[data-p="{i}"]'); await pg.wait_for_timeout(400)
  check('…holding Milk opens its quick sheet (pick an amount)', await pg.evaluate("$('#m2sheet').classList.contains('on') && M2S.kind === 'milk' && !$('#qlog').classList.contains('on')"))
  await pg.evaluate("closeMini(); openQuickLog()"); await pg.wait_for_timeout(300)
  i = await pg.evaluate("window.__qlp.findIndex(p => p.cat === 'Bath')")
  await pg.click(f'#qlog .preset[data-p="{i}"]'); await pg.wait_for_timeout(300)
  check('…a plain tap still opens the form', await pg.evaluate("!!$('#qlForm') && QL.row.Category === 'Bath'"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def search_all(b):
  print('3.11.0: search everything from the header')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, extra={'privateNotes': True})
  r = await pg.evaluate("['#btnSearch','#btnRefresh','#btnSettings'].map(s => { const b = $(s).getBoundingClientRect(), c = $(s + ' svg').getBoundingClientRect(); return Math.abs((c.left - b.left) - (b.right - c.right)) <= 1; })")
  check('header icons are centred in their buttons', all(r), r)
  await pg.click('#btnSearch'); await pg.wait_for_timeout(300)
  check('🔍 in the header opens search, with the box focused and kind pills', await pg.evaluate("$('#mSearch').classList.contains('on') && document.activeElement === $('#srQ') && $$('#srKinds [data-skind]').length === 7"))
  await pg.fill('#srQ', 'teeth'); await pg.wait_for_timeout(400)
  t = await pg.evaluate("[...$$('#srBody .srsec')].map(s => s.querySelector('h4').textContent)")
  check('“teeth”: features, logs, settings sections', any('Features' in x for x in t) and any('Logs' in x for x in t), t)
  await pg.click('#srBody .srow:has-text("Log a new tooth")'); await pg.wait_for_timeout(700)
  check('…“Log a new tooth” goes to Health → Teeth and flashes the card', await pg.evaluate("VIEW === 'health' && UI.healthTab === 'teeth' && !!$('#v-health .srflash') && !$('#mSearch').classList.contains('on')"))
  await pg.keyboard.press('/'); await pg.wait_for_timeout(200)
  check('“/” opens it too', await pg.evaluate("$('#mSearch').classList.contains('on')"))
  await pg.fill('#srQ', 'appscript'); await pg.wait_for_timeout(400)
  t = await pg.evaluate("$('#srBody .srow b')?.textContent")
  check('“appscript” (no space) finds the Apps Script connection first', 'Apps Script' in (t or ''), t)
  await pg.click('#srBody .srow'); await pg.wait_for_timeout(400)
  check('…and opens Settings → Data source', await pg.evaluate("$('#mSettings').classList.contains('on') && setPane === 'source'"))
  await pg.evaluate("closeModals()"); await pg.evaluate("openSearch('recipt')"); await pg.wait_for_timeout(400)
  check('a typo (“recipt”) still finds the expense / receipt', await pg.evaluate("[...$$('#srBody .srow b')].some(b => /receipt/i.test(b.textContent))"))
  r = await pg.evaluate("""(() => { const e = DATA.events.find(x => x.k === 'diaper'); e.priv = 'zebra-striped onesie'; SRCH.kind = 'all'; $('#srQ').value = SRCH.q = 'zebra'; srRender();
    return [$$('#srBody .srow').length, $('#srBody .srow')?.dataset.sgo, e.id, e.d]; })()""")
  check('private notes are searched (not for viewer keys)', r[0] == 1 and r[1] == f'ev:{r[2]}', r)
  await pg.click('#srBody .srow'); await pg.wait_for_timeout(400)
  check('…a log result opens its day with the entry highlighted', await pg.evaluate("[drawerDay, drawerEv]") == [r[3], r[2]])
  await pg.evaluate("closeDrawer(); openSearch('poop')"); await pg.wait_for_timeout(300)
  await pg.click('[data-skind=logs]'); await pg.wait_for_timeout(200)
  check('the Logs pill shows only logs', await pg.evaluate("[...$$('#srBody .srsec h4')].map(h => h.textContent).every(t => /Logs/.test(t))"))
  await pg.click('[data-skind=all]'); await pg.click('[data-sper="10"]'); await pg.wait_for_timeout(200)
  check('results per section can be set (10), remembered', await pg.evaluate("S.searchMax === 10 && $('[data-sper=\"10\"]').classList.contains('on')"))
  await pg.evaluate("S.searchMax = 5; saveSettings(); S.profile.modules.money = false; applyModules(); openSearch('stipend')"); await pg.wait_for_timeout(300)
  r = await pg.evaluate("[!!$('#srBody .srow.off'), $('#srBody .srow.off small')?.textContent]")
  check('a feature that’s off is still found, marked “Turned off”, and goes to Settings → Child & features', r[0] and 'Turned off' in r[1], r)
  await pg.click('#srBody .srow.off'); await pg.wait_for_timeout(300)
  check('…', await pg.evaluate("$('#mSettings').classList.contains('on') && setPane === 'profile'"))
  check('no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'fr', PHONE, touch=True)
  await pg.evaluate("openSearch('dents')"); await pg.wait_for_timeout(400)
  check('in French: “dents” finds the tooth chart (Noter une nouvelle dent)', await pg.evaluate("[...$$('#srBody .srow b')].some(b => /nouvelle dent/i.test(b.textContent))"))
  check('no page errors (fr)', not errs, errs[:3]); await ctx.close()

async def chart_to_day(b):
  print('3.12.0: a day chart opens its day; the day panel has Entries / Summary tabs and a way to the timeline')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("setView('nutrition')"); await pg.wait_for_timeout(600)
  box = await pg.locator('#chMilk').bounding_box()
  r = await pg.evaluate("(() => { const ch = CH.chMilk; for (let k = 0; k < ch.data.datasets.length; k++) { const m = ch.getDatasetMeta(k); if (m.type !== 'bar') continue; const i = m.data.length - 3, el = m.data[i]; if (el && el.base - el.y > 10) return [el.x, (el.y + el.base) / 2, i]; } })()")
  x, y = box['x'] + r[0], box['y'] + r[1]
  await pg.mouse.click(x, y); await pg.wait_for_timeout(300)
  t = await pg.evaluate("[drawerDay, CH.chMilk.tooltip.footer]")
  check('daily milk chart, phone: the first tap shows the tooltip with “Tap again to see the day’s entries”', t[0] is None and 'Tap again' in ' '.join(t[1] or []), t)
  await pg.mouse.click(x, y); await pg.wait_for_timeout(400)
  D = await pg.evaluate("visibleDays()[" + str(r[2]) + "].D")
  t = await pg.evaluate("[drawerDay, UI.drTab, $$('#drBody .evlist li').length, !!$('#drBody .totals')]")
  check('…the second tap opens that day on its Entries tab', t[0] == D and t[1] == 'entries' and t[2] > 3 and not t[3], t)
  await pg.click('[data-drtab=summary]'); await pg.wait_for_timeout(200)
  check('…Summary shows the score and totals', await pg.evaluate("!!$('#drBody .totals') && !$('#drBody .evlist')"))
  await pg.click('[data-drtl]'); await pg.wait_for_timeout(500)
  check('…“Timeline” shows that day in the timeline', await pg.evaluate("VIEW === 'timeline' && UI.tlDay") == D)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def app_use(b):
  print('3.13.0: app use by person and platform (Stats)')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-05T12:00:00-05:00')
  r = await pg.evaluate("""(() => { ME.name = 'Mike'; const d = USE.days[useToday()]; return [!!USE.device, d?.opens >= 1, usePlatform()]; })()""")
  check('this device counts its opens, with its platform', r[0] and r[1] and ' · ' in r[2], r)
  await pg.evaluate("useBump('min', 12); useBump('logs', 2); useBump('refreshes')")
  await pg.evaluate("""useFromServer([{ date: '2026-12-05', device: 'other', who: 'Tracey', platform: 'iPhone · app', opens: '3', refreshes: '4', min: '25', logs: '5' },
    { date: '2026-12-04', device: 'other', who: 'Tracey', platform: 'iPhone · app', opens: '2', refreshes: '1', min: '10', logs: '1' },
    { date: '2026-12-04', device: 'pc', who: 'Tracey', platform: 'Windows · browser', opens: '1', refreshes: '0', min: '30', logs: '0' },
    { date: '2026-12-05', device: USE.device, who: 'Mike', platform: 'old', opens: '1', refreshes: '0', min: '1', logs: '0' }]); setView('stats')""")
  await pg.wait_for_timeout(500)
  t = await pg.evaluate("[$('.use-card')?.innerText || '', $$('.use-card .use-row').length, $$('.use-tbl tbody tr').length, !!CH.chUse]")
  check('Stats → App use: one row per person (Tracey first, 65 min), each split by platform, and a platform table', t[1] == 2 and t[2] >= 3 and t[0].index('Tracey') < t[0].index('Mike') and '1h 5m' in t[0] and 'iPhone · app 54%' in t[0] and t[3], [t[0][:500], t[1], t[2], t[3]])
  check('…this device’s own counts win over the Sheet’s older copy of them', await pg.evaluate("useRows().filter(r => r.device === USE.device && r.date === '2026-12-05').length === 1 && useRows().find(r => r.device === USE.device).min >= 12"))
  await pg.click('[data-userng="7"]'); await pg.wait_for_timeout(200)
  check('…7 days / 30 days / All', await pg.evaluate("UI.useRange === 7 && $('[data-userng=\"7\"]').classList.contains('on')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def screen_time(b):
  print('3.14.0: screen time (log, limit, greatest hits) and the timeline’s Today button')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-05T16:00:00-05:00')
  r = await pg.evaluate("[mod('screen'), (todayIdx() - parseDate(childDob())) / 30.44 < 18]")
  check('screen time is off for a child under 18 months (until turned on)', r == [False, True], r)
  await pg.evaluate("S.profile.dob = isoOf(todayIdx() - 600); delete S.profile.modules.screen; delete S.profile.modules.potty; saveSettings(); renderAll()")
  r = await pg.evaluate("[!mod('screen'), [...$$('#m2home .offer [data-offer]')].map(b => b.dataset.offer + ':' + b.dataset.ans)]")
  check('…at 18 months it’s offered on Today (potty training first), not turned on by itself', r[0] and r[1][:3] == ['potty:on', 'potty:later', 'potty:no'], r)
  await pg.click('#m2home [data-offer=potty][data-ans=later]'); await pg.wait_for_timeout(200)
  r = await pg.evaluate("[S.profile.offered.potty, [...$$('#m2home .offer [data-offer]')].map(b => b.dataset.offer)[0]]")
  check('…“In a month” waits 30 days; then screen time is offered', r[0] == 'later:' + '2027-01-04' and r[1] == 'screen', r)
  await pg.click('#m2home [data-offer=screen][data-ans=on]'); await pg.wait_for_timeout(200)
  check('…“Turn it on” turns it on', await pg.evaluate("mod('screen') && scrLimit() === 0 && catKind('Screen Time') === 'screen' && !$('#m2home .offer')"))
  await pg.evaluate("""(() => { const R = (d, s, e, tags, content, ep, oc) => ({ 'Date': d, 'Start Time': s, 'End Time': e, 'Category': 'Screen Time', 'Tags': tags, 'Content': content, 'Episode': ep || '', 'Outcome / Rating': oc || '' });
    DATA.base.records.push(R('2026-12-05', '09:00', '09:25', 'tv, tv-show, disney-plus, engaged', 'Bluey', 'S2E5 Sleepytime', '★★★★★'), R('2026-12-05', '14:00', '14:30', 'tablet, online-video, youtube, zoned-out', 'Ms Rachel', '', '★★★'),
      R('2026-12-04', '10:00', '10:20', 'phone, video-call', 'Grandma', '', ''), R('2026-12-04', '17:00', '18:00', 'tv, movie, disney-plus, background', 'Toy Story', '', '★★★★'), R('2026-12-03', '09:00', '09:10', 'tv, tv-show, disney-plus, playful', 'Bluey', 'S1E1', '★★★★'));
    DATA.base.headers.push('Content', 'Episode'); ingest(DATA.base, DATA.source, DATA.label); })()""")
  r = await pg.evaluate("[scrToday(), scrEvents().map(x => [x.c.content, x.c.min, x.c.stars])]")
  check('counted minutes: video calls 0, background half; stars read from ★', r[0] == 55 and ['Grandma', 0, None] in r[1] and ['Toy Story', 30, 4] in r[1] and ['Bluey', 25, 5] in r[1], r)
  await pg.evaluate("setView('today')"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("[...$$('#todayBody .bpill')].map(b => b.innerText).find(t => /Screen time/.test(t)) || ''")
  check('Today: a screen-time pill, flagged over the limit (none before 2)', '55m' in t and '⚠' in t, t)
  await pg.evaluate("setView('screen')"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("[$('#screenRoot').innerText, [...$$('.scrhits tbody tr')].map(r => r.cells[0].innerText), !!CH.chScreen]")
  check('Screen time section: KPIs, greatest hits by stars (Bluey first, on Disney+), the chart', t[1][:1] == ['Bluey'] and 'Disney+' in t[0] and t[2], [t[0][:300], t[1]])
  await pg.click('[data-scrby=platform]'); await pg.wait_for_timeout(200)
  check('…bars by platform', await pg.evaluate("UI.scrBy === 'platform' && CH.chScreen.data.datasets.map(d => d.label).includes('Disney+')"))
  await pg.fill('[data-scrlim]', '30'); await pg.dispatch_event('[data-scrlim]', 'change'); await pg.wait_for_timeout(200)
  check('…a limit per child (30 min)', await pg.evaluate("scrLimit() === 30 && S.screen.limit[kidIdx()] === 30"))
  await pg.evaluate("openQuickLogWith({ 'Category': 'Screen Time', 'Start Time': '15:00' })"); await pg.wait_for_timeout(300)
  await pg.click('#qlForm [data-scrc="Bluey"]'); await pg.wait_for_timeout(150)
  r = await pg.evaluate("[$('#qlForm [name=Content]').value, $('#qlForm [name=Tags]').value, $('#qlForm [name=Episode]').placeholder, [...$$('#qlForm [name=\"Outcome / Rating\"] option')].map(o => o.value).slice(-1)[0]]")
  check('Quick Log: tapping Bluey fills it in, with where and how it was watched last time, and the last episode; stars to rate', r[0] == 'Bluey' and 'disney-plus' in r[1] and 'tv-show' in r[1] and 'S2E5' in r[2] and r[3] == '★★★★★', r)
  # 3.14.1: links
  await pg.fill('#qlForm [name=Content]', 'Wheels on the Bus'); await pg.fill('#qlForm [name=Link]', 'https://youtu.be/e_04ZrNroTo'); await pg.dispatch_event('#qlForm [name=Link]', 'input')
  r = await pg.evaluate("$('#qlForm [name=Tags]').value")
  check('pasting a YouTube link picks YouTube as the platform', 'youtube' in r and 'disney-plus' not in r, r)
  r = await pg.evaluate("[scrLinkFor('Bluey', 'disney-plus', '', ''), scrLinkFor('Ms Rachel', 'youtube', '', 'Potty song'), scrLinkFor('Bluey', 'netflix', '', '')[0], scrLinkFor('Caillou', 'tou-tv', '', '')[1], scrLinkFor('X', '', '', '')[0], scrLinkFor('X', 'youtube', 'https://youtu.be/abc', '')]")
  check('…otherwise a link per platform: a search where it’s stable, the app’s home, or where to watch (JustWatch)', r[1][0].endswith('search_query=Ms%20Rachel%20Potty%20song') and 'netflix.com/search?q=Bluey' in r[2] and r[3] == 'open' and 'justwatch.com/ca/search?q=X' in r[4] and r[5] == ['https://youtu.be/abc', 'link'], r)
  await pg.evaluate("closeQuickLog(); setView('screen')"); await pg.wait_for_timeout(300)
  r = await pg.evaluate("[...$$('.scrhits a.scrlink')].map(a => a.href)")
  check('Greatest hits: a Watch link for each', len(r) >= 3 and any('youtube.com/results' in x for x in r), r)
  await pg.evaluate("closeQuickLog(); S.profile.modules.screen = false; applyModules()")
  check('turned off: no section, no pill', await pg.evaluate("!NAV().some(t => t.v === 'screen') && !mod('screen')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("UI.tlDay = todayIdx() - 3; setView('timeline')"); await pg.wait_for_timeout(400)
  r = await pg.evaluate("[$('.dvdate').classList.contains('past'), $('.dvdate .dvrel').textContent, $('[data-dvtoday]').hidden]")
  check('Timeline on an older day: marked (“3 days ago”) with a Today button', r == [True, '3 days ago', False], r)
  await pg.click('[data-dvtoday]'); await pg.wait_for_timeout(600)
  check('…Today goes back to today, green', await pg.evaluate("UI.tlDay === todayIdx() && $('.dvdate').classList.contains('istoday') && $('[data-dvtoday]').hidden"))
  check('no page errors (timeline)', not errs, errs[:3]); await ctx.close()

async def plan_three(b):
  print('3.14.2: Today’s plan folded to just happened · now · next; full schedule and “earlier” remembered')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-05T13:10:00-05:00')
  await pg.wait_for_timeout(300)
  r = await pg.evaluate("[[...$$('#planList .pl3b small')].map(x => x.textContent), $$('#planList .pl-row').length, $('#planFull')?.textContent]")
  check('folded: three boxes and a Full schedule button, no long list', r[0] == ['Just happened', 'Now', 'Next'] and r[1] == 0 and 'Full schedule' in r[2], r)
  r = await pg.evaluate("[...$$('#planList .pl3b b')].map(x => x.textContent)")
  check('…Lunch just happened, awake now, wind-down next', r[0] == 'Lunch' and r[1] == 'Awake' and 'Wind-down' in r[2], r)
  await pg.click('.pl3b.next'); await pg.wait_for_timeout(300)
  check('tapping a box opens the full schedule', await pg.evaluate("UI.planFull && $$('#planList .pl-row').length > 5"))
  await pg.click('#planPast'); await pg.wait_for_timeout(200)
  await pg.reload(); await pg.wait_for_timeout(800)
  check('…the full schedule and “earlier today” stay open after a reload', await pg.evaluate("UI.planFull === true && UI.planPast === true && !!$('#planList .pl.showpast')"))
  await pg.click('#planFull'); await pg.wait_for_timeout(200)
  check('…Show less folds it again', await pg.evaluate("!UI.planFull && !$$('#planList .pl-row').length"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def pumping_stash(b):
  print('3.15.0: pumping (each side, where it went) and the milk stash')
  ctx, pg, errs = await open_page(b, 'birth', 'en', PHONE, touch=True, at='2026-12-06T10:00:00-05:00', extra={'profile': None})
  await pg.evaluate("S.profile.units = 'imperial'; saveSettings()")
  check('breastfeeding path: pumping and the stash are on', await pg.evaluate("breastOn()"))
  await pg.evaluate("S.stash = { portion: 3, items: [{ id:'a', where:'fridge', oz:4, pumped:'2026-12-01' }, { id:'b', where:'fridge', oz:3, pumped:'2026-12-05' }, { id:'c', where:'freezer', oz:5, pumped:'2026-05-01', frozen:'2026-05-01' }, { id:'d', where:'freezer', oz:2.5, pumped:'2026-11-20', frozen:'2026-11-20' }] }; saveSettings(); setView('nutrition')")
  await pg.wait_for_timeout(400)
  r = await pg.evaluate("[stashAge(S.stash.items[0]).st, stashAge(S.stash.items[1]).st, stashAge(S.stash.items[2]).st, stashAge(S.stash.items[3]).st, $$('#stashBox .stshelf.fridge .stb:not(.add)').length, $('#stashBox .stshelf.freezer .sth').innerText]")
  check('ages by the CDC guide: fridge 4 days (Dec 1 is past), freezer best 6 months (May is past best), and the freezer shelf counts portions', r[:4] == ['over', 'ok', 'soon', 'ok'] and r[4] == 2 and '7.5 oz' in r[5] and '2 portions' in r[5], r)
  await pg.click('[data-stadd=freezer]'); await pg.wait_for_timeout(200)
  check('＋ adds a bottle of her portion (3 oz) to the freezer', await pg.evaluate("stashItems().filter(x => x.where === 'freezer').length === 3 && stashItems().some(x => x.where === 'freezer' && x.oz === 3 && x.frozen === '2026-12-06')"))
  await pg.click('[data-stash=c]'); await pg.click('[data-stdo=thaw]'); await pg.wait_for_timeout(200)
  r = await pg.evaluate("(x => [x.where, x.thawed, stashAge(x).by - todayIdx()])(S.stash.items.find(i => i.id === 'c'))")
  check('Thaw moves it to the fridge with 24 hours to use it, and no Freeze button after', r == ['fridge', '2026-12-06', 1], r)
  check('…', await pg.evaluate("!$('[data-stdo=freeze]') && !!$('[data-stdo=feed]')"))
  n0 = await pg.evaluate("DATA.events.filter(e => /milk/i.test(e.cat)).length")
  await pg.click('[data-stdo=feed]'); await pg.wait_for_timeout(500)
  r = await pg.evaluate("[!stashItems().some(i => i.id === 'c'), DATA.events.filter(e => /milk/i.test(e.cat)).length, DATA.events.filter(e => /milk/i.test(e.cat)).sort((a,b) => b.s - a.s)[0]?.tags.join()]")
  check('Give it: logs a 5 oz bottle of breast milk and takes it out of the stash', r[0] and r[1] == n0 + 1 and 'breast-milk' in r[2], r)
  await pg.evaluate("snackFlush()")
  await pg.evaluate("openQuickLogWith({ 'Category': 'Pump', 'Start Time': '09:00', 'End Time': '09:20' })"); await pg.wait_for_timeout(300)
  await pg.fill('#qlForm [name=Left]', '2'); await pg.dispatch_event('#qlForm [name=Left]', 'input'); await pg.fill('#qlForm [name=Right]', '2.5'); await pg.dispatch_event('#qlForm [name=Right]', 'input')
  await pg.click('#qlForm [data-tag=freezer]'); await pg.click('#qlForm [data-tag=work]')
  r = await pg.evaluate("[$('#qlForm [name=Value]').value, $('#qlForm [name=Tags]').value]")
  check('pump form: left + right fill the total and the side', r[0] == '4.5 oz' and 'both' in r[1] and 'freezer' in r[1] and 'work' in r[1], r)
  f0 = await pg.evaluate("stashItems().filter(x => x.where === 'freezer').length")
  await pg.click('#qlForm button[type=submit]'); await pg.wait_for_timeout(700)
  r = await pg.evaluate("[stashItems().filter(x => x.where === 'freezer').length, stashItems().some(x => x.oz === 4.5 && x.where === 'freezer'), (e => e && [e.raw.left, e.raw.right, pumpInfo(e).side, pumpInfo(e).place])(DATA.events.filter(e => e.k === 'pump').sort((a,b) => b.s - a.s)[0])]")
  check('…saving it puts 4.5 oz in the freezer stash, and the sides are kept', r[0] == f0 + 1 and r[1] and r[2][2:] == ['both', 'work'], r)
  await pg.evaluate("snackFlush(); const r = blankRow(); r['Category'] = 'Milk'; r['Milk (oz)'] = 3; r['Tags'] = 'breast-milk'; quickAppend(r, 'Milk')"); await pg.wait_for_timeout(2200)
  t = await pg.evaluate("$('#snack')?.innerText || ''")
  check('a bottle of breast milk logged elsewhere asks to take it from the stash', 'from the stash' in t, t)
  b0 = await pg.evaluate("stashItems().reduce((a, x) => a + x.oz, 0)")
  await pg.click('#snack [data-sn=edit]'); await pg.wait_for_timeout(300)
  check('…Take it removes 3 oz, oldest first', round(b0 - await pg.evaluate("stashItems().reduce((a, x) => a + x.oz, 0)"), 2) == 3)
  check('stash is a shared setting (through the Sheet, no script update)', await pg.evaluate("CFG_GLOBAL_KEYS.includes('stash') && CFG_GLOBAL_KEYS.includes('pumpSetup')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("setView('nutrition')"); await pg.wait_for_timeout(300)
  check('adoption path: no stash, no pumping', await pg.evaluate("!breastOn() && !$('#stashBox') && !$('#pumpBox').innerHTML.trim()"))
  check('no page errors (placement)', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'routine', 'en', PHONE, touch=True)
  await pg.evaluate("S.profile.feeding = 'breast'; saveSettings(); openMini('milk')"); await pg.wait_for_timeout(300)
  check('still breastfeeding after the newborn weeks: the Milk sheet has Breast left / right', await pg.evaluate("!mod('newborn') && breastOn() && !!$('#m2sheet [data-mact=\"feed:left\"]') && !!$('#m2sheet [data-mact=\"feed:right\"]')"))
  check('no page errors (routine)', not errs, errs[:3]); await ctx.close()

async def end_from_start(b):
  print('3.15.1: a blank End time starts from the Start time + how long it usually lasts')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-06T10:00:00-05:00')
  await pg.evaluate("openQuickLogWith({ 'Category': 'Bath', 'Date': isoOf(todayIdx() - 1), 'Start Time': '02:10' })"); await pg.wait_for_timeout(300)
  want = await pg.evaluate("fmtTime(130 + typicalDur('Bath'))")
  await pg.click('#qlForm input[name="End Time"]'); await pg.wait_for_timeout(100)
  check('tapping a blank End time fills Start + the usual length, not now', await pg.input_value('#qlForm input[name="End Time"]') == want and want != '10:00', want)
  await pg.fill('#qlForm input[name="End Time"]', '03:00'); await pg.click('#qlForm input[name="End Time"]')
  check('…and never replaces a time already there', await pg.input_value('#qlForm input[name="End Time"]') == '03:00')
  check('usual length comes from the last 15 days (median), else a sensible default', await pg.evaluate("typicalDur('Sleep - Nap') > 20 && typicalDur('Something new') === 15"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def grooming_potty(b):
  print('3.16.0: grooming & creams, potty training')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-06T12:00:00-05:00')
  await pg.click('.m2tile[data-tile=groom]'); await pg.wait_for_timeout(300)
  for sel in ['[data-gtog=what][data-v=nails]', '[data-gtog=nails][data-v=hands]', '[data-gtog=nails][data-v=feet]', '[data-gtog=tools][data-v=clipper]', '[data-gtog=tools][data-v=grinder]']: await pg.click('#m2sheetBody ' + sel)
  await pg.click('#m2sheetBody [data-gsave]'); await pg.wait_for_timeout(400)
  r = await pg.evaluate("DATA.events.filter(e => e.k === 'groom').map(e => [e.cat, e.tags.join()])")
  check('Grooming tile: nails on hands and feet with a clipper and a Dremel, in one entry', r == [['Grooming', 'nails,hands,feet,clipper,grinder']], r)
  await pg.evaluate("snackFlush(); UI.healthTab = 'care'; setView('health')"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("$('#groomBox').innerText")
  check('Health → Care: last done, with the tools', 'Fingernails' in t and 'today' in t and 'Grinder (Dremel)' in t, t[:200])
  await pg.click('[data-cradd]'); await pg.fill('[data-crf=name]', 'Aveeno Eczema'); await pg.fill('[data-crf=area]', 'cheeks'); await pg.click('[data-crsave]'); await pg.wait_for_timeout(200)
  check('a cream: 3 times a day by default', await pg.evaluate("creams().length === 1 && creams()[0].perDay === 3 && creamActive(creams()[0])"))
  await pg.evaluate("setView('today')"); await pg.wait_for_timeout(200)
  await hold(pg, '.m2tile[data-tile=groom]'); await pg.wait_for_timeout(500)
  r = await pg.evaluate("[creamUses(creams()[0], todayIdx()), [...$$('.m2chip')].map(c => c.innerText.replace(/\\n/g, ' ')).find(t => /cream/.test(t))]")
  check('holding the Grooming tile checks off the cream; the glance chip shows 1/3', r[0] == 1 and r[1] and '1/3' in r[1], r)
  await pg.evaluate("snackFlush(); setView('health')"); await pg.wait_for_timeout(200)
  await pg.click('[data-crswitch]'); await pg.fill('[data-crf=name]', 'CeraVe Baby'); await pg.fill('[data-crf=why]', 'still red after 2 weeks'); await pg.click('[data-crsave]'); await pg.wait_for_timeout(200)
  r = await pg.evaluate("[creams().filter(c => creamActive(c)).map(c => c.name), creams().find(c => c.name === 'Aveeno Eczema')?.why, $('#groomBox .gr-past')?.textContent || '']")
  check('Change cream: the new one takes over; the old one is kept with what didn’t work', r[0] == ['CeraVe Baby'] and r[1] == 'still red after 2 weeks' and 'still red' in r[2], r)
  check('…and the doctor summary lists them', await pg.evaluate("/CeraVe Baby/.test(docCreamsLine(todayIdx() - 30, todayIdx())) && /still red/.test(docCreamsLine(todayIdx() - 30, todayIdx()))"))
  check('creams are shared through the Sheet', await pg.evaluate("CFG_GLOBAL_KEYS.includes('creams') && CFG_GLOBAL_KEYS.includes('potty')"))
  # potty
  await pg.evaluate("S.profile.modules.potty = true; saveSettings(); renderAll(); setView('today')"); await pg.wait_for_timeout(300)
  await pg.click('.m2tile[data-tile=potty]'); await pg.wait_for_timeout(300)
  await pg.click('#m2sheetBody [data-mpick=how][data-v=asked]'); await pg.click('#m2sheetBody [data-mpick=reward][data-v=sticker]')
  await pg.click('#m2sheetBody [data-mact="potty:pee"]'); await pg.wait_for_timeout(400)
  await pg.evaluate("snackFlush(); openMini('potty')"); await pg.click('#m2sheetBody [data-mact="potty:acc-pee"]'); await pg.wait_for_timeout(300)
  await pg.evaluate("snackFlush(); openMini('potty')"); await pg.click('#m2sheetBody [data-mact="potty:dry"]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("DATA.events.filter(e => e.k === 'potty').map(e => e.tags.join())")
  check('Potty tile: in the potty (they asked, a sticker), an accident, a dry check', r == ['pee,in-potty,asked,sticker', 'pee,accident', 'dry-check,dry'], r)
  await pg.evaluate("snackFlush(); setView('potty')"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("$('#pottyRoot').textContent")
  check('Potty training section: today, in the potty 50%, asked 100%, dry checks, the chart, the reminder setting', '50%' in t and '100%' in t and 'Dry checks' in t and await pg.evaluate("!!CH.chPotty && !!$('[data-pottyevery]')"), t[:300])
  check('no page errors', not errs, errs[:3]); await ctx.close()

HUCK_CSV = """Type,Start,End,Duration,Start Condition,Start Location,End Condition,Notes
Sleep,2026-05-01 13:00,2026-05-01 14:10,01:10,,,,good nap
Sleep,2026-05-01 19:40,2026-05-02 06:30,10:50,,,,
Feed,2026-05-02 06:40,2026-05-02 06:55,00:15,00:07R,Breast,00:08L,
Feed,2026-05-02 10:00,,,Formula,Bottle,140ml,
Feed,2026-05-02 14:00,,,Mixed,Bottle,4.0oz,
Diaper,2026-05-02 07:00,,yellow,,,Both,
Diaper,2026-05-02 09:00,,,,,Pee,
Pump,2026-05-02 08:00,2026-05-02 08:20,00:20,100ml,,120ml,
Growth,2026-05-03 10:00,,,7.2kg,64cm,,
Medication,2026-05-03 09:00,,,2.5 ml,Tylenol,,
Tummy time,2026-05-03 11:00,2026-05-03 11:15,00:15,,,,
Sleep,2026-05-01 13:00,2026-05-01 14:10,01:10,,,,good nap
Sleep,,,,,,,
"""

async def food_picker(b):
  print('3.22.0: food suggestions at meals and snacks')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  sg = await pg.evaluate("foodSuggest('Lunch', '', [])")
  check('recent and often come from the log (this meal first), without repeats', len(sg['recent']) == 8 and len(sg['often']) > 0 and not set(sg['recent']) & set(sg['often']), sg)
  await pg.evaluate("openMini('meal')"); await pg.wait_for_timeout(300)
  first = sg['recent'][0]
  await pg.click(f'#m2food .fchip[data-food="{first}"]'); await pg.wait_for_timeout(150)
  await pg.fill('#m2sheetBody [data-ftype]', 'kiwi'); await pg.press('#m2sheetBody [data-ftype]', 'Enter'); await pg.wait_for_timeout(150)
  r = await pg.evaluate("[M2S.sel.foods.slice(), $$('#m2food .fchip.on').length]")
  check('Food sheet: tap a suggestion, type one and press Enter: both on the plate', r[0] == [first, 'kiwi'] and r[1] == 2, r)
  await pg.fill('#m2sheetBody [data-ftype]', 'bana'); await pg.wait_for_timeout(150)
  check('typing shows a short list of matches', await pg.evaluate("[...$$('#m2food .fchip:not(.on)')].map(c => c.dataset.food)[0] === 'banana'"))
  await pg.evaluate("$('#m2sheetBody [data-ftype]').value = ''; M2S.sel.ftyped = ''"); await pg.evaluate("[...$$('#m2sheetBody .m2big')].find(b => /Ate well/.test(b.textContent)).click()"); await pg.wait_for_timeout(500)
  r = await pg.evaluate("(() => { const e = DATA.events.filter(e => e.k === 'meal').sort((a, b) => (b.loggedAt || b.s) - (a.loggedAt || a.s))[0]; const q = (typeof QUEUE !== 'undefined' ? QUEUE : []).slice(-1)[0]; return [q?.row?.Tags || e?.tags.join(', '), q?.row?.Category || e?.cat]; })()")
  check('Ate well saves the meal with the foods as tags', r[0] and first in r[0] and 'kiwi' in r[0], r)
  check('…and kiwi joins the suggestions', await pg.evaluate("snackFlush && snackFlush(), !!foodDB().kiwi"))
  await pg.evaluate("openQuickLogWith({ 'Category': 'Snack' })"); await pg.wait_for_timeout(300)
  f2 = await pg.evaluate("$('#qlFood .fchip')?.dataset.food")
  await pg.click('#qlFood .fchip'); await pg.wait_for_timeout(100)
  await pg.focus('#qlForm [name=Tags]'); await pg.press('#qlForm [name=Tags]', 'End'); await pg.keyboard.type('chee'); await pg.wait_for_timeout(150)
  m = await pg.evaluate("[...$$('#qlFood .fchip:not(.on)')].map(c => c.dataset.food)")
  await pg.click('#qlFood .fchip:not(.on)'); await pg.wait_for_timeout(100)
  v = await pg.evaluate("$('#qlForm [name=Tags]').value")
  check('Quick Log form: tap a food, type part of one and tap the match: Tags fill in', v.startswith(f2 + ', ') and m and m[0] in v and 'chee,' not in v, [f2, m[:3], v])
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def huck_import(b):
  print('3.21.0: import a Huckleberry export, merged with the log')
  ctx, pg, errs = await open_page(b, 'birth', 'en', PHONE, touch=True)
  p = await pg.evaluate("t => { const p = huckParse(t); return { n: p.rows.length, cats: p.counts, skipped: p.skipped.length, why: p.skipped, dup: p.dup, rows: p.rows.map(r => [r.Date, r['Start Time'], r['End Time'], r.Category, r.Tags, r['Milk (oz)'], r.Value, r.Left, r.Right]) }; }", HUCK_CSV)
  rows = p['rows']; cat = lambda c: [r for r in rows if r[3] == c]
  check('sleeps: a nap and a night (crossing midnight)', [r[3] for r in rows[:2]] == ['Sleep - Nap', 'Sleep - Night'] and rows[1][2] == '06:30', rows[:2])
  check('breastfeed: one row per side, back to back, right first', [(r[1], r[2], r[4]) for r in cat('Breastfeed')] == [('06:40', '06:47', 'right'), ('06:47', '06:55', 'left')], cat('Breastfeed'))
  check('bottles: formula 140 ml → oz, mixed 4 oz', [(r[4], round(float(r[5]), 1)) for r in cat('Milk')] == [('formula', 4.7), ('formula, breast-milk', 4.0)], cat('Milk'))
  check('diapers: both (with its colour) and pee', [(r[3], r[4]) for r in rows if r[3].startswith('Diaper')] == [('Diaper - Wet + Poop', 'yellow'), ('Diaper - Wet', '')], [r for r in rows if r[3].startswith('Diaper')])
  check('pumping: left and right, total in oz', [(r[7], r[8], round(float(r[5]), 1)) for r in cat('Pump')] == [('100 ml', '120 ml', 7.4)], cat('Pump'))
  check('growth, meds, tummy time', [r[6] for r in cat('Weight')] == ['7.2kg'] and [r[6] for r in cat('Height')] == ['64cm'] and cat('Meds')[0][4] == 'Tylenol' and len(cat('Tummy Time')) == 1, rows)
  check('a repeated row is dropped, a blank one is listed as unreadable', p['dup']['file'] == 1 and p['skipped'] == 1, [p['dup'], p['skipped'], p.get('why')])
  # merge: what's already in the log is skipped
  d = await pg.evaluate("t => { DATA.events.push({ k: catKind('Sleep - Nap'), d: parseDate('2026-05-01'), st: 13 * 60 + 5, cat: 'Sleep - Nap', tags: [] }); const p = huckParse(t); return [p.rows.length, p.dup.log]; }", HUCK_CSV)
  check('merging: an entry already logged here (5 min apart) is skipped', d[0] == p['n'] - 1 and d[1] >= 1, d)
  # the write: batched through appendMany, then a sync
  w = await pg.evaluate("""async t => { const sent = []; DATA.source = 'live'; SCRIPT_SEEN = '1.17'; S.endpoint = 'https://x'; S.token = 'x'.repeat(20);
    scriptPost = async body => { sent.push(body); return { ok: true, appended: body.rows.length }; }; syncLive = async () => true;
    openSettings('backup'); await new Promise(r => setTimeout(r, 100)); HUCK = huckParse(t); $('#huckOut').innerHTML = huckPreviewHTML(HUCK);
    const prev = $('#huckOut').innerText; await huckImport(); return [sent.length, sent[0].action, sent[0].rows.length, prev.includes('entries to add'), $('#huckOut').innerText]; }""", HUCK_CSV)
  check('Import: one appendMany batch, a preview first, then a ✓', w[0] == 1 and w[1] == 'appendMany' and w[2] == p['n'] - 1 and w[3] and 'imported' in w[4], w)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def calendar_view(b):
  print('3.20.0: calendar and week start')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-08T09:00:00-05:00')
  await pg.evaluate("""DATA.base.planned = [{ date: isoOf(todayIdx() + 2), start: '10:00', end: '11:30' }];
    DATA.base.appts = [{ id: 'a1', title: 'Pédiatre - 12 mois', date: isoOf(todayIdx() + 5), start: '09:00', end: '09:30', calendar: 'Famille' }]; setView('calendar')""")
  await pg.wait_for_timeout(400)
  r = await pg.evaluate("[$('.calh span').textContent, $$('.calg .calc').length % 7, calEvents(todayIdx() + 2).map(e => e.kind), calEvents(todayIdx() + 5).map(e => [e.kind, e.pending, e.t]), $('#v-calendar').innerText.includes('Coming up')]")
  check('Calendar: Monday first, whole weeks, a planned visit, an unanswered appointment (faded ?), Coming up', r[0] == 'Mon' and r[1] == 0 and r[2] == ['visit'] and r[3] == [['appt', True, 'Pédiatre ?']] and r[4], r)
  await pg.click(f'[data-calday="{await pg.evaluate("todayIdx() + 2")}"]'); await pg.wait_for_timeout(200)
  check('tap a day: its list', 'Family visit' in await pg.evaluate("$('.calday').innerText"))
  await pg.evaluate("S.weekStart = 0; renderCalendar()"); await pg.wait_for_timeout(200)
  r = await pg.evaluate("[$('.calh span').textContent, idxDate(+$('.calg .calc').dataset.calday).getUTCDay(), weekStartOf(todayIdx()) === todayIdx() - idxDate(todayIdx()).getUTCDay(), (F.range = 'week', rangeBounds()[0] === weekStartOf(dataSpan()[1]))]")
  check('weeks starting on Sunday: header, grid, the This week filter follow', r[0] == 'Sun' and r[1] == 0 and r[2] and r[3], r)
  check('no filter button on the calendar (date filters don’t apply)', await pg.evaluate("!$('#calRoot .fbtn')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def feed_flip(b):
  print('3.19.3: the Feed sheet’s left / right icons face opposite ways')
  ctx, pg, errs = await open_page(b, 'birth', 'en', PHONE, touch=True)
  await pg.evaluate("openMini('feed')"); await pg.wait_for_timeout(400)
  r = await pg.evaluate("[!!$('[data-mact=\"feed:left\"] .m2flip'), !$('[data-mact=\"feed:right\"] .m2flip'), getComputedStyle($('.m2flip')).transform]")
  check('Start left’s 🤱 is mirrored, Start right’s isn’t', r[0] and r[1] and r[2].startswith('matrix(-1'), r)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def oral_card(b):
  print('3.19.2: oral hygiene card under Health → Care')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("S.profile.modules.teeth = true; UI.healthTab = 'care'; setView('health')"); await pg.wait_for_timeout(400)
  r = await pg.evaluate("[!!$('#oralBox').closest('.card[data-htab=care]'), !$('#oralBox').closest('.card').classList.contains('htoff'), $('#oralBox').closest('.card').querySelector('h2').textContent, !$('[data-htab=teeth] #oralBox')]")
  check('Oral hygiene is its own card on the Care tab, out of the Teeth card', r[0] and r[1] and 'Oral hygiene' in r[2] and r[3], r)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def sticky_header(b):
  print('3.19.1: the header stays at the top while scrolling')
  for vp, touch in ((PHONE, True), ((1400, 900), False)):
    ctx, pg, errs = await open_page(b, 'placement', 'en', vp, touch=touch)
    await pg.evaluate("setView('sleep')"); await pg.wait_for_timeout(300); await pg.evaluate("scrollTo(0, 1500)"); await pg.wait_for_timeout(200)
    r = await pg.evaluate("[scrollY > 300, Math.round($('header.app').getBoundingClientRect().top), getComputedStyle(document.documentElement).getPropertyValue('--hdrh') === $('header.app').offsetHeight + 'px']")
    check(f'{"phone" if touch else "computer"}: scrolled down, the header is still at the top and --hdrh matches it', r == [True, 0, True], r)
    if touch:
      await pg.evaluate("setView('timeline')"); await pg.wait_for_timeout(300); await pg.evaluate("scrollTo(0, 1500)"); await pg.wait_for_timeout(200)
      r = await pg.evaluate("Math.round($('.dvnav').getBoundingClientRect().top) - $('header.app').offsetHeight")
      check('…and the day view’s date bar sits right under it', r == 0, r)
    check('no page errors', not errs, errs[:3]); await ctx.close()

async def bath_cadence(b):
  print('3.19.0: bath nights every N nights, optionally not on visit days')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-06T12:00:00-05:00')
  r = await pg.evaluate("""(() => { const T0 = todayIdx(); [...DAYS.values()].forEach(d => { if (d.D >= T0 - 10) d.bath = false; }); DAYS.get(T0 - 1) && (DAYS.get(T0 - 1).bath = true);
    S.targets.bathEvery = 2; S.targets.bathAvoidVisits = false; const a = [bathNightOn(T0), bathNightOn(T0 + 1), bathNightOn(T0 + 2)];
    DATA.base.planned = [{ date: isoOf(T0 + 1), start: '10:00', end: '11:00' }]; S.targets.bathAvoidVisits = true; const b = [bathNightOn(T0 + 1), bathNightOn(T0 + 2), bathNightOn(T0 + 3)];
    S.targets.bathEvery = 3; S.targets.bathAvoidVisits = false; const c = [bathNightOn(T0 + 1), bathNightOn(T0 + 2)];
    const items = forWeekday(tplById('baseline'), { D: T0 + 2 }).items.map(i => i.label);
    return { a, b, c, items, def: DEFAULT_TEMPLATES[0].items.filter(i => i.bath).map(i => [i.bath, !!i.days]),
      mig: migrate6({ schema: 5, targets: { bathMin: 3 }, templates: [{ items: [{ label: 'Bath + bedtime routine', kind: 'note', days: 'Mon', beforeBed: 45 }, { label: 'Bedtime routine', kind: 'note', days: 'Tue', beforeBed: 30 }] }] }) }; })()""")
  check('bath last night, every 2: not tonight, tomorrow yes, then every other night', r['a'] == [False, True, False], r['a'])
  check('a visit tomorrow (skip visit days on): the bath moves to the night after', r['b'] == [False, True, False], r['b'])
  check('every 3 nights', r['c'] == [False, True], r['c'])
  check('the plan on a bath night shows the bath routine, not the plain one', 'Bath + bedtime routine' in r['items'] and 'Bedtime routine' not in r['items'], r['items'])
  check('stock templates tie routines to bath nights, not weekdays', r['def'] == [['yes', False], ['no', False]], r['def'])
  m = r['mig']; check('older templates: weekday bath routines become bath / not-bath nights; cadence from the old minimum', [i.get('bath') for i in m['templates'][0]['items']] == ['yes', 'no'] and not any('days' in i for i in m['templates'][0]['items']) and m['targets']['bathEvery'] == 3, m)
  await pg.evaluate("openSettings && openSettings('targets')"); await pg.wait_for_timeout(300)
  check('Settings: bath every, and the visit-day switch on the placement path', await pg.evaluate("!!$('[data-set=\"targets.bathEvery\"]') && !!$('[data-set=\"targets.bathAvoidVisits\"]')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def more_badges(b):
  print('3.18.0: badges and stats for the newer features; Trophy Case')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-06T19:00:00-05:00')
  await pg.evaluate("""(() => { const iso = isoOf(todayIdx()), y = isoOf(todayIdx() - 1); if (DATA.base.headers && !DATA.base.headers.includes('Content')) DATA.base.headers.push('Content');
    DATA.base.records.push({ 'Date': y, 'Start Time': '19:00', 'Category': 'Story Time', 'Content': 'The Purple Owl', 'Tags': 'bedtime, listening', 'Value': '3' },
      { 'Date': iso, 'Start Time': '18:50', 'Category': 'Story Time', 'Content': 'Moon Boat', 'Tags': 'bedtime, turning-pages' },
      { 'Date': iso, 'Start Time': '10:00', 'Category': 'Grooming', 'Tags': 'nails, hands, grinder' });
    S.profile.modules.grooming = true; ingest(DATA.base, DATA.source, DATA.label); computeAchievements(); })()""")
  r = await pg.evaluate("Object.fromEntries(ACH.list.map(x => [x.a.id, x.value]))")
  check('placement path: no pumping or stash badges', not any(k in r for k in ('liquidgold', 'tetris', 'fifo', 'inspector')), list(r)[:60])
  check('stories: 4 read, 2 books, one “again” run, 2 reading steps, 2 bedtimes in a row', [r.get(k) for k in ('bookworm', 'library', 'again', 'reader', 'bedtimestory')] == [4, 2, 1, 2, 2], [r.get(k) for k in ('bookworm', 'library', 'again', 'reader', 'bedtimestory')])
  check('grooming: a nail trim, and the Dremel badge appears once the grinder is used', r.get('claws') == 1 and r.get('dremel') == 1, [r.get('claws'), r.get('dremel')])
  t = await pg.evaluate("(() => { const tr = ACH.list.find(x => x.a.id === 'trophy'), others = ACH.list.filter(x => x.a.id !== 'trophy'); return [tr.value, others.filter(x => x.earned).length, tr.tiers.map(x => x.th), others.length, ACH.list.at(-1).a.id]; })()")
  check('Trophy Case counts the badges earned, last in the list, with fixed tiers up to how many badges you can get', t[0] == t[1] and t[4] == 'trophy' and t[2] == [x for x in [5, 10, 20, 30, 40, 50, 60, 75] if x <= t[3]], t)
  await pg.evaluate("setView('stats')"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("$('#statsRoot').innerText")
  check('Stats: stories read, nail trims and the most-read book', 'stories read' in t and 'nail trims' in t and 'Most-read book' in t and 'The Purple Owl' in t, t[:400])
  await pg.evaluate("setView('awards')"); await pg.wait_for_timeout(400)
  check('Badges page shows the new ones', await pg.evaluate("!!$('[data-ach=bookworm]') && !!$('[data-ach=trophy]')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()
  ctx, pg, errs = await open_page(b, 'birth', 'en', PHONE, touch=True, at='2026-12-06T12:00:00-05:00')
  await pg.evaluate("setView('nutrition')"); await pg.wait_for_timeout(300)
  await pg.evaluate("stashAdd({ where: 'freezer', oz: 3, pumped: isoOf(todayIdx()), frozen: isoOf(todayIdx()) }); stashAdd({ where: 'fridge', oz: 3, pumped: isoOf(todayIdx()) }); stashTake(3); computeAchievements()")
  r = await pg.evaluate("Object.fromEntries(ACH.list.map(x => [x.a.id, x.value]))")
  check('birth path, breastfeeding: stash badges count portions added and given', r.get('tetris') == 2 and r.get('fifo') == 1 and 'liquidgold' in r, [r.get('tetris'), r.get('fifo'), 'liquidgold' in r])
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def books_stories(b):
  print('3.17.0: books & stories')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-06T19:00:00-05:00')
  check('Story Time is its own kind; the module is on by default', await pg.evaluate("catKind('Story Time') === 'book' && catKind('Bedtime story') === 'book' && mod('books') && !!$('.m2tile[data-tile=book]')"))
  await pg.click('.m2tile[data-tile=book]'); await pg.wait_for_timeout(300)
  check('the sheet guesses the moment: bedtime at 7 pm', await pg.evaluate("!!$('#m2sheetBody [data-bmom=bedtime].on')"))
  await pg.fill('#m2sheetBody [data-btitle]', 'The Purple Owl')
  for sel in ['[data-beng=listening]', '[data-beng=turning-pages]', '[data-bstar="4"]', '[data-btimes="2"]']: await pg.click('#m2sheetBody ' + sel)
  await pg.click('#m2sheetBody [data-bsave]'); await pg.wait_for_timeout(500)
  r = await pg.evaluate("DATA.events.filter(e => e.k === 'book').map(e => [e.cat, e.raw.content, e.tags.join(), e.outcome, bookInfo(e).times])")
  check('Story tile: title, bedtime, listening + turning pages, 4 stars, read twice', r == [['Story Time', 'The Purple Owl', 'bedtime,listening,turning-pages', '★★★★', 2]], r)
  check('…and the first time turning pages is celebrated', await pg.evaluate("/First time: Listening, Turning pages/.test($('#toasts').textContent)"))
  await pg.evaluate("snackFlush(); openMini('book')"); await pg.wait_for_timeout(200)
  check('the book now comes up as a quick pick', await pg.evaluate("!!$('#m2sheetBody [data-btit=\"The Purple Owl\"]')"))
  await pg.click('#m2sheetBody [data-btit="The Purple Owl"]'); await pg.click('#m2sheetBody [data-beng=pointing]'); await pg.click('#m2sheetBody [data-bstar="5"]'); await pg.click('#m2sheetBody [data-bsave]'); await pg.wait_for_timeout(400)
  await pg.evaluate("snackFlush(); setView('books')"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("$('#booksRoot').innerText")
  check('Books section: 3 stories, all at bedtime, the favourite with stars, the firsts', 'The Purple Owl' in t and '100%' in t and 'first' in t and await pg.evaluate("!!CH.chBooks && $$('.bkstep.on').length === 3"), t[:300])
  check('the Quick Log form has the book chips', await pg.evaluate("(openQuickLogWith({ 'Category': 'Story Time' }), !!$('#qlForm .bookchips') && !!$('#qlForm [data-tag=board-book]') && !!$('#qlForm [name=Content]'))"))
  check('book list shared through the Sheet', await pg.evaluate("CFG_GLOBAL_KEYS.includes('books')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def care_marks(b):
  print('3.8.2: diapers and meds on the timeline as icons')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, extra={'showCare': False, 'schema': 4})
  t = await pg.evaluate("""(() => { const iso = isoOf(todayIdx()); DATA.base.records.push({ 'Date': iso, 'Start Time': '14:07', 'End Time': '14:10', 'Category': 'Diaper - Wet + Poop' }); ingest(DATA.base, DATA.source, DATA.label);
    const g = daySegments(todayIdx()); return [S.showCare, S.schema, g.marks.some(m => m.e.k === 'diaper' && m.e.st === 847), g.segs.some(x => x.e.k === 'diaper')]; })()""")
  check('older settings with the switch off → on once; a 14:07–14:10 diaper is an icon mark, not a sliver', t == [True, 5, True, False], t)
  await pg.evaluate("setView('timeline')"); await pg.wait_for_timeout(400)
  check('…and it shows on the phone day view', await pg.evaluate("[...$$('#dayView .dvm')].some(m => /💩|💧|🧷/.test(m.textContent))"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def welcome_first_run(b):
  print('3.8.0: first visit: welcome, tour with example data or set up')
  async def fresh():
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    await ctx.route('**/*', lambda r: r.abort() if 'script.google.com' in r.request.url else r.continue_())
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(PAGE); await pg.wait_for_timeout(1200); return ctx, pg, errs
  ctx, pg, errs = await fresh()
  t = await pg.evaluate("[$('#mWizard').classList.contains('on'), !!$('#wizBody .welcome'), $$('#wizBody .wl-f').length, !!$('#wTourGo'), !!$('#wSetupGo'), getComputedStyle($('#mWizard .wiz-f')).display === 'none']")
  check('a new visitor gets the welcome: key features, “Take the tour” and “Set up for your child”', t[:2] == [True, True] and t[2] >= 8 and t[3:] == [True, True, True], t)
  await pg.click('#wDemo [data-demo=placement]'); await pg.click('#wTourGo'); await pg.wait_for_timeout(900)
  t = await pg.evaluate("[!!TOUR, DATA.source, S.profile.trial, S.profile.path]")
  check('Take the tour → example data for the chosen path, and the tour starts', t == [True, 'demo', True, 'placement'], t)
  await pg.evaluate("endTour()"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("[!!$('#trialBar'), DATA.source]")
  check('after the tour: still example data, with a bar to set up for your child', t == [True, 'demo'], t)
  await pg.click('#trialBar [data-trialsetup]'); await pg.wait_for_timeout(400)
  t = await pg.evaluate("[$('#mWizard').classList.contains('on'), !!$('#wizBody .welcome'), !!$('#wName')]")
  check('…which opens setup at the child step (no welcome again)', t == [True, False, True], t)
  await ctx.close()
  ctx, pg, errs = await fresh()
  await pg.click('#wSetupGo'); await pg.wait_for_timeout(300)
  check('Set up → straight to the child step', await pg.evaluate("!!$('#wName')"))
  await pg.fill('#wName', 'Test'); await pg.click('#wizNext'); await pg.wait_for_timeout(200)
  for _ in range(8):   # 3.28.0: the app's question steps (age, joined, units, care) come before features
    if await pg.evaluate("!!$('#wizBody [data-wmods]')"): break
    await pg.click('#wizNext'); await pg.wait_for_timeout(200)
  await pg.click('#wizBody [data-wmods=min]'); await pg.wait_for_timeout(100)
  t = await pg.evaluate("Object.keys(W.modules).filter(k => W.modules[k]).sort()")   # 3.28.0: feature cards, state in W.modules
  check('features: one tap for just the basics…', t == sorted(['schedule', 'diapers', 'growth', 'health', 'quicklog', 'reminders']), t)
  await pg.click('#wizBody [data-wmods=all]'); await pg.wait_for_timeout(100)
  check('…or everything', await pg.evaluate("MODULES.every(([k]) => W.modules[k])"))
  await pg.click('#wizNext'); await pg.wait_for_timeout(200)
  t = await pg.evaluate("[$('#wizBody .datacard.on')?.dataset.wdata, !!$('#wizBody [data-wdata=sheet]')]")
  check('data step defaults to “On this device” for a real setup, with the Google Sheet offered', t == ['empty', True], t)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def coming_tomorrow(b):
  print('3.7.1: Coming up marks tomorrow')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  t = await pg.evaluate("""(() => { const iso = d => isoOf(todayIdx() + d); DATA.base.planned = [{ date: iso(1), start: '10:30', end: '12:00' }, { date: iso(4), start: '10:30', end: '12:00' }];
    S.upOpen = true; ingest(DATA.base, DATA.source, DATA.label); setView('today');
    return [...$$('.ucal')].filter(b => b.classList.contains('tmrw')).map(b => b.textContent); })()""")
  t2 = await pg.evaluate("[...$$('.ucal.today')].map(b => b.className + ':' + b.querySelector('.m').textContent)")
  check('today’s page reads “Today” (dashed when nothing is on today)', t2 and all('Today' in x for x in t2) and all('has' not in x for x in t2), t2)
  check('tomorrow’s page is marked “Tmrw” (and only that one)', t == ['Tmrw' + str(int(await pg.evaluate("isoOf(todayIdx() + 1).slice(8)")))], t)
  t = await pg.evaluate("(() => { S.upOpen = false; setView('today'); return $('.upnext')?.className + '|' + $('.upnext')?.textContent; })()")
  check('…and folded, the summary says tomorrow in amber', 'tmrw' in t and 'tomorrow' in t.lower(), t)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def fun_stats(b):
  print('3.7.0: new badges and Just for fun')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("""(() => { const T = isoOf(todayIdx() - 1); DATA.base.records.push(
      { 'Date': T, 'Start Time': '07:30', 'Category': 'Brush Teeth' }, { 'Date': T, 'Start Time': '19:30', 'Category': 'Brush Teeth' },
      { 'Date': T, 'Start Time': '08:00', 'Category': 'Milk', 'Milk (oz)': '40', 'Tags': 'cow-milk', 'Given By': 'Dad' }, { 'Date': T, 'Start Time': '15:00', 'End Time': '16:00', 'Category': 'Guest', 'Present': 'Grandma, Grandpa, Sam' });
    (DATA.base.headers || DATA.base.fields || []).push?.('Given By', 'Present'); ingest(DATA.base, DATA.source, DATA.label); ACH = null; setView('awards'); })()"""); await pg.wait_for_timeout(600)
  t = await pg.evaluate("Object.fromEntries(ACH.list.map(r => [r.a.id, Math.round(r.value * 10) / 10]))")
  check('new badges count: brushings, cow’s milk (Moo-fluencer), people who gave a bottle, guests, people seen, visits, baths', t.get('brush') == 2 and t.get('moo', 0) >= 1 and t.get('hands') == 1 and t.get('butterfly', 0) >= 3 and t.get('village') == 3 and t.get('bridge', 0) > 0 and t.get('splash', 0) > 0, t)
  check('Full Smile goes to all 20 teeth in 6 tiers', await pg.evaluate("ACHIEVEMENTS.find(a => a.id === 'teeth').tiers.join()") == '1,4,8,12,16,20')
  t = await pg.evaluate("[!!$('#awardsRoot .funstats'), NAV().find(t => t.v === 'stats')?.g]")
  check('Stats is its own page in More → Just for fun, not on Badges', t == [False, 'fun'], t)
  await pg.evaluate("setView('stats')"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("$('#statsRoot .funstats')?.innerText || ''")
  check('Stats: all-time totals, records and who logged what', all(x in t for x in ['entries', 'days tracked', 'Records', 'Longest nap', 'Best routine score', 'brushings']), t[:300])
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def nap_future_end(b):
  print('3.6.2: a nap logged with an end still ahead counts as napping now')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T16:53:00-05:00')
  t = await pg.evaluate("""(() => { const iso = isoOf(todayIdx()); DATA.base.records = DATA.base.records.filter(r => !(String(r['Date']).startsWith(iso) && /Sleep/.test(r['Category']) && r['Start Time'] > '14:00'));
    DATA.base.records.push({ 'Date': iso, 'Start Time': '15:46', 'End Time': '17:00', 'Category': 'Sleep - Nap', 'Outcome / Rating': 'Fussy' }); ingest(DATA.base, DATA.source, DATA.label); setView('today');
    return [todayState().sleepNow?.st, $('#v-today').innerText.includes('Napping'), /Awake for/.test($('#v-today').innerText)]; })()""")
  check('15:46–17:00 nap at 16:53 → “Napping”, not “Awake for 4h33m”', t == [946, True, False], t)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def feeding_extras(b):
  print('3.6.0: milk type, given by, brushing')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("openMini('milk')"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("[[...$$('#m2sheetBody [data-mpick=mtype]')].map(b => b.dataset.v), [...$$('#m2sheetBody [data-mpick=by]')].map(b => b.dataset.v)]")
  check('Milk sheet: type (formula / cow’s milk; no breast milk on the placement path) and given by (Mom / Dad)', t == [['formula', 'cow-milk'], ['Mom', 'Dad']], t)
  await pg.click('#m2sheetBody [data-mpick=mtype][data-v=cow-milk]'); await pg.click('#m2sheetBody [data-mpick=by][data-v=Dad]')
  await pg.locator('#m2sheetBody .m2big').first.click(); await pg.wait_for_timeout(500)
  t = await pg.evaluate("[QUEUE.at(-1)?.row?.Category, QUEUE.at(-1)?.row?.Tags, QUEUE.at(-1)?.row?.['Given By'], S.lastMilkType, S.lastFeeder]")
  check('…a tap on an amount saves the type (tag) and who gave it, remembered for next time', t == ['Milk', 'cow-milk', 'Dad', 'cow-milk', 'Dad'], t)
  await pg.evaluate("openMini('milk')"); await pg.wait_for_timeout(250)
  t = await pg.evaluate("[...$$('#m2sheetBody .m2pill.on[data-mpick]')].map(b => b.dataset.v)")
  check('…next time they’re already picked', t == ['cow-milk', 'Dad'], t)
  await pg.evaluate("closeMini(); openQuickLogWith({ 'Category': 'Milk', 'Milk (oz)': '4' })"); await pg.wait_for_timeout(300)
  t = await pg.evaluate("[...$$('#qlForm .cattiles [data-set-v]')].map(b => b.dataset.setV).concat([...$$('#qlForm datalist option')].map(o => o.value))")
  check('adoption path: no Breastfeed or Pump among the milk categories (tiles or list)', 'Milk' in t and not any(x in ('Breastfeed', 'Pump') for x in t), [x for x in t if x in ('Milk', 'Breastfeed', 'Pump', 'Bottle')])
  await pg.click('#qlForm [data-feederadd]'); await pg.fill('#qlForm .feederin', 'Grandma'); await pg.keyboard.press('Enter'); await pg.click('#qlForm [data-mtypeq=formula]')
  t = await pg.evaluate("[$('#qlForm [name=\"Given By\"]').value, $('#qlForm [name=Tags]').value, S.feeders]")
  check('full form: type and given by, “＋ Someone else” adds Grandma for next time', t == ['Grandma', 'formula', ['Mom', 'Dad', 'Grandma']], t)
  t = await pg.evaluate("""(() => { S.peopleAlias = { Mom: 'Bio mom' }; const e = { givenBy: 'Mom' }; const a = givenByOf(e);
    closeQuickLog(); openSettings('general'); const i = S.feeders.indexOf('Dad'), x = $(`#setPane [data-pplset="feed:${i}"]`); x.value = 'Mike'; x.dispatchEvent(new Event('change', { bubbles: true })); closeModals();
    return [a, givenByOf({ givenBy: 'Dad' }), pplAlias('Dad'), S.feeders.includes('Mike')]; })()""")
  check('renaming the birth mom at visits doesn’t rename the Mom who gives bottles; feeder renames stay with feeders', t == ['Mom', 'Mike', 'Dad', True], t)
  await pg.evaluate("S.peopleAlias = {}; S.feedAlias = {}; S.feeders = ['Mom', 'Dad', 'Grandma']")
  await pg.evaluate("closeQuickLog(); setView('nutrition')"); await pg.wait_for_timeout(300)
  await pg.evaluate("openQuickLog()"); await pg.wait_for_timeout(250)
  n = await pg.evaluate("QUEUE.length"); await pg.evaluate("closeQuickLog(); logBrush()"); await pg.wait_for_timeout(500)   # 3.28.0: a tap opens the form, a hold logs it
  check('🪥 Brush teeth (hold) logs it at once', await pg.evaluate("[QUEUE.length, QUEUE.at(-1)?.row?.Category, catKind('Brush Teeth')]") == [n + 1, 'Brush Teeth', 'brush'])
  await pg.evaluate("UI.healthTab = 'care'; setView('health')"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("$('#oralBox').closest('.card').innerText")
  check('Health → Care: Oral hygiene (today, days this week, twice a day, streak)', 'Oral hygiene' in t and 'days brushed this week' in t and 'day streak' in t, t[:160])
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def visit_presets(b):
  print('3.5.2: Visit and Home visit in Quick Log, with who was there')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("openQuickLog()"); await pg.wait_for_timeout(300)
  for lbl, cat in (('Visit', 'Visit'), ('Home visit', 'Home Visit')):
    await pg.evaluate("openQuickLog()"); await pg.wait_for_timeout(250)
    await pg.locator('#qlog button', has_text=lbl).filter(has_not_text='Drop').first.click(); await pg.wait_for_timeout(300)
    t = await pg.evaluate("[$('#qlForm [name=Category]')?.value, $('#qlForm .pplbox')?.dataset.g, $$('#qlForm .pplbox [data-ppl]').length]")
    check(f'Visits & family → {lbl}: the form opens with who was there', t[0] == cat and t[1] == 'visit' and t[2] >= 5, t)
    await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(150)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def visit_flag(b):
  print('3.5.1: drop-off / pick-up and calendar visits flag the day as a visit day')
  ctx, pg, errs = await open_page(b, 'placement', 'en', DESKTOP)
  t = await pg.evaluate("""(() => { const D = todayIdx() - 2, iso = isoOf(D);
    DATA.base.records = DATA.base.records.filter(r => !(String(r['Date']).startsWith(iso) && /Visit|Handover/.test(r['Category'])));
    DATA.base.records.push({ 'Date': iso, 'Start Time': '10:33', 'Category': 'Handover', 'Tags': 'drop-off', 'Notes': 'Drop-off' }, { 'Date': iso, 'Start Time': '12:05', 'Category': 'Handover', 'Tags': 'pick-up', 'Notes': 'Pick-up' });
    const D2 = todayIdx() - 3, iso2 = isoOf(D2); DATA.base.records = DATA.base.records.filter(r => !(String(r['Date']).startsWith(iso2) && /Visit|Handover/.test(r['Category'])));
    DATA.base.planned = [...(DATA.base.planned || []), { date: iso2, start: '10:30', end: '12:00' }];
    ingest(DATA.base, DATA.source, DATA.label); setView('patterns');
    return [DAYS.get(D).visit, DAYS.get(D).visitStart, DAYS.get(D2).visit, !!$(`#calBox [data-day="${D}"] .vtag`), !!$(`#calBox [data-day="${D2}"] .vtag`)]; })()""")
  check('handovers only → a visit day, from the drop-off; a calendar visit too; both tagged Visit on the routine calendar', t == [True, 633, True, True, True], t)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def bath_nights(b):
  print('3.5.0: bath nights vs other nights')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True)
  await pg.evaluate("setView('nutrition')"); await pg.wait_for_timeout(400)
  t = await pg.evaluate("[$('#bathBox h3')?.textContent || '', $('#bathBox .take')?.textContent || '', $$('#bathBox table tbody tr').length]")
  check('Bath cadence compares evening-bath nights with the others, with a one-line verdict', 'Bath nights vs other nights' in t[0] and ('bath nights' in t[1].lower()) and t[2] == 2, t)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def nap_nudge(b):
  print('3.4.4: a car nap counts as the day’s nap for the “not logged yet” nudge')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, at='2026-11-30T13:30:00-05:00')
  t = await pg.evaluate("""(() => { const T = todayIdx(), iso = isoOf(T), src = DATA.source; DATA.source = 'local';
    const strip = () => { DATA.base.records = DATA.base.records.filter(r => !(String(r['Date']).startsWith(iso) && /Sleep - (Nap|Car)/.test(r['Category']))); ingest(DATA.base, 'local', ''); };
    const typical = (() => { const n = []; for (let d = T - 14; d < T; d++) { const f = DATA.events.filter(e => e.d === d && e.k === 'nap').sort((a, b) => a.st - b.st)[0]; if (f) n.push(f.st); } return n.length; })();
    strip(); DATA.source = 'local'; const a = nudgeCallouts(DAYS.get(T), T).map(x => x.html).filter(h => /nap/i.test(h));
    DATA.base.records.push({ 'Date': iso, 'Start Time': '09:48', 'End Time': '10:15', 'Category': 'Sleep - Car Nap', 'Notes': '' }); ingest(DATA.base, 'local', ''); DATA.source = 'local';
    const b = nudgeCallouts(DAYS.get(T), T).map(x => x.html).filter(h => /nap/i.test(h)); DATA.source = src; return [typical, a.length, b.length, a[0] || '']; })()""")
  check('no nap yet → the nudge; a car nap logged → no nudge', t[0] >= 10 and t[1] == 1 and t[2] == 0 and 'No <b>nap</b>' in t[3], t)
  await ctx.close()

async def theme_early(b):
  print('3.4.3: the theme is set before anything loads')
  html = open(PAGE.replace('file://', '')).read() if PAGE.startswith('file://') else ''
  i, j = html.find('the theme before anything is drawn'), html.find('chart.umd.js')
  check('the theme script comes before the libraries and the app', 0 < i < j, (i, j))
  ctx = await b.new_context(viewport={'width': 390, 'height': 844}, color_scheme='light')
  await ctx.add_init_script("localStorage.setItem('bld.settings.v1', JSON.stringify({ theme: 'dark', seenVersion: '%s' }))" % VERSION)
  await ctx.route('**/*', lambda r: r.abort() if 'cdn.jsdelivr' in r.request.url else r.continue_())
  pg = await ctx.new_page(); await pg.goto(PAGE, wait_until='commit')
  t = await pg.evaluate("document.documentElement.dataset.theme")
  check('dark stays dark from the first paint (no light flash on reload)', t == 'dark', t)
  await ctx.close()

async def health_tabs(b):
  print('3.4.2: Health & Growth in tabs')
  for name, vp, touch in (('phone', PHONE, True), ('computer', DESKTOP, False)):
    ctx, pg, errs = await open_page(b, 'placement', 'en', vp, touch=touch)
    await pg.evaluate("setView('health')"); await pg.wait_for_timeout(400)
    t = await pg.evaluate("[[...$$('#hTabs [data-htabgo]')].map(b => b.dataset.htabgo), [...$$('#v-health [data-htab]')].filter(c => c.offsetParent).map(c => c.dataset.htab)]")
    check(f'{name}: tabs for the sections; one shows at a time', t[0][:2] == ['milestones', 'growth'] and t[0][-1] == 'all' and t[1] == ['milestones'], t)
    await pg.click('#hTabs [data-htabgo=growth]'); await pg.wait_for_timeout(500)
    t = await pg.evaluate("[[...$$('#v-health [data-htab]')].filter(c => c.offsetParent).map(c => c.dataset.htab), CH.chGrowth?.width > 200, !$('#chGrowth').closest('.card').classList.contains('m2fold') || $('#chGrowth').closest('.card').classList.contains('open')]")
    check(f'{name}: Growth is one tap away, its chart drawn full size', t == [['growth'], True, True], t)
    await pg.reload(); await pg.wait_for_timeout(900); await pg.evaluate("setView('health')"); await pg.wait_for_timeout(300)
    check(f'{name}: …and remembered', await pg.evaluate("$('#v-health').dataset.ht") == 'growth')
    await pg.click('#hTabs [data-htabgo=all]'); await pg.wait_for_timeout(300)
    check(f'{name}: All shows every section as before', await pg.evaluate("[...$$('#v-health [data-htab]')].filter(c => c.offsetParent).length") >= 5)
    check(f'{name}: no page errors', not errs, errs[:3]); await ctx.close()

async def measure_swipe(b):
  print('3.2.3: swiping up on the Measurements sheet keeps it')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T12:00:00-05:00')
  await pg.evaluate("openMeasure(['Weight'])"); await pg.wait_for_timeout(400)
  await pg.fill('#m2sheetBody [data-mval]', '7.5')
  t = await pg.evaluate("""(async () => { const p = $('#m2sheet .m2panel'), r = p.getBoundingClientRect(), x = r.x + r.width / 2;
    const ev = (type, y) => { const t = new Touch({ identifier: 1, target: p, clientX: x, clientY: y }); p.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t] })); };
    ev('touchstart', r.y + 120); for (let i = 1; i <= 6; i++) ev('touchmove', r.y + 120 - i * 25); ev('touchend', r.y - 30);
    await new Promise(z => setTimeout(z, 400));
    return [$('#m2sheet').classList.contains('on'), M2S?.kind, $('#m2sheetBody [data-mval]')?.value, $('#qlog').classList.contains('on')]; })()""")
  check('swipe up on Measurements: sheet stays, value kept, no Milk form', t == [True, 'measure', '7.5', False], t)
  t = await pg.evaluate("(async () => { closeMini(); openMini('milk'); await new Promise(z => setTimeout(z, 300)); miniDetail(); await new Promise(z => setTimeout(z, 300)); return $('#qlForm [name=Category]')?.value; })()")
  check('…Milk still swipes up to its full form', t == 'Milk', t)
  await ctx.close()

async def teeth_tap(b):
  print('3.0.3: tooth chart on phones')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T12:00:00-05:00')
  await pg.evaluate("setView('health')"); await pg.wait_for_timeout(400)
  if not await pg.evaluate("mod('teeth') && !!$('#teethBox svg')"):
    check('tooth chart present', False); await ctx.close(); return
  TAP = "id => $('#teethBox [data-tooth=\"' + id + '\"] rect').dispatchEvent(new MouseEvent('click', { bubbles: true }))"
  free = await pg.evaluate("TEETH.find(t => !teethState().map.has(t.id) && t.type === 'second-molar').id")
  n0 = await pg.evaluate("QUEUE.length")
  await pg.evaluate(TAP, free); await pg.wait_for_timeout(250)
  t = await pg.evaluate("$('#toothInfo').textContent")
  check('first tap: the tooth’s usual age and how it compares with her age, nothing logged', 'second molar' in t.lower() and 'mo' in t and 'later' in t.lower() and not await pg.evaluate("$('#qlog').classList.contains('on')") and await pg.evaluate("QUEUE.length") == n0, t)
  check('…the tooth is highlighted', await pg.evaluate("id => $('#teethBox [data-tooth=\"' + id + '\"]').classList.contains('sel')", free))
  await pg.evaluate(TAP, free); await pg.wait_for_timeout(300)
  check('second tap: the Tooth form opens for that tooth', await pg.evaluate("id => $('#qlog').classList.contains('on') && $('#qlForm [name=Category]').value === 'Tooth' && $('#qlForm [name=Tags]').value === id", free))
  await pg.evaluate("closeQuickLog()"); await pg.wait_for_timeout(200)
  inn = await pg.evaluate("[...teethState().map.keys()][0] || null")
  if inn:
    await pg.evaluate(TAP, inn); await pg.wait_for_timeout(250)
    check('a tooth already in: when it came in, with “Open that day”', 'Came in' in await pg.evaluate("$('#toothInfo').textContent") and await pg.evaluate("!!$('#toothInfo [data-toothgo]')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def settings_back_money(b):
  print('3.0.4: Back folds a Settings section; Money settings in Settings')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-20T12:00:00-05:00')
  await pg.evaluate("openSettings()"); await pg.wait_for_timeout(300)
  check('Settings has a 💰 Money section', await pg.evaluate("!!$('#setNav button[data-p=money]') && /QPIP/.test($('#setNav button[data-p=money]').textContent)"))
  await pg.tap('#setNav button[data-p=money]'); await pg.wait_for_timeout(400)
  check('…with the money settings in it (per day, rate, places, stipend, QPIP parents)', await pg.evaluate("SET_OPEN && setPane === 'money' && !!$('#mnSetPane [data-mss=perDay]') && !!$('#mnSetPane [data-mss=rate]') && !!$('#mnSetPane [data-msdo=parent]') && !$('#mnSetPane [data-msdo=done]')"))
  await pg.fill('#mnSetPane [data-mss=rate]', '0.55'); await pg.click('#mnSetPane [data-msdo=starter]'); await pg.wait_for_timeout(200)
  await pg.click('#mnSetPane [data-msdo=parent]'); await pg.wait_for_timeout(200)
  pid = await pg.evaluate("parents().at(-1).id")
  await pg.fill(f'#mnSetPane [data-mspar="{pid}"][data-k=name]', 'Tracey')
  r = await pg.evaluate("[S.money.rate, S.money.places.map(p => p.name).join(), parents().at(-1).name]")
  check('…edits save as you type', r == ['0.55', 'Home,Youth centre,Hospital', 'Tracey'], r)
  await pg.fill(f'#mnSetPane [data-mspar="{pid}"][data-k=salary]', '120000'); await pg.wait_for_timeout(100)
  r = await pg.evaluate("id => [Math.round(qpipGross(parentOf(id)) * 100) / 100, Math.round(qpipNetEst(qpipGross(parentOf(id)))), $('#mnSetPane [data-qest=\"' + id + '\"]').textContent]", pid)
  check('QPIP: 75% of the salary capped at the year’s maximum ($103,000 in 2026), with an estimated net after Québec and federal tax', r[0] == 1485.58 and 1080 < r[1] < 1220 and '1,485.58' in r[2] and 'capped at $103,000' in r[2], r)
  await pg.fill(f'#mnSetPane [data-mspar="{pid}"][data-k=salary]', '60000'); await pg.fill(f'#mnSetPane [data-mspar="{pid}"][data-k=pct]', '55'); await pg.wait_for_timeout(100)
  r = await pg.evaluate("id => [Math.round(qpipGross(parentOf(id)) * 100) / 100, qpipNetEst(qpipGross(parentOf(id))) < qpipGross(parentOf(id)), /capped/.test($('#mnSetPane [data-qest=\"' + id + '\"]').textContent)]", pid)
  check('…under the cap, and another rate (55%)', r == [634.62, True, False], r)
  # 3.0.6: the phone keyboard resizes the window; the field keeps the cursor
  await pg.focus(f'#mnSetPane [data-mspar="{pid}"][data-k=salary]')
  await pg.set_viewport_size({'width': PHONE[0], 'height': PHONE[1] - 300}); await pg.wait_for_timeout(500)
  await pg.keyboard.type('5')
  r = await pg.evaluate("id => [document.activeElement?.dataset?.k, parentOf(id).salary]", pid)
  check('Settings on a phone: the keyboard opening doesn’t take the cursor out of a field', r == ['salary', '600005'], r)
  await pg.set_viewport_size({'width': PHONE[0], 'height': PHONE[1]}); await pg.wait_for_timeout(300)
  await pg.fill(f'#mnSetPane [data-mspar="{pid}"][data-k=weekly]', '1050'); await pg.wait_for_timeout(100)
  r = await pg.evaluate("id => [qpipGross(parentOf(id)), $('#mnSetPane [data-qest=\"' + id + '\"]').textContent]", pid)
  check('QPIP: a gross per week typed in wins over the salary estimate', r[0] == 1050 and '$1,050.00 gross (as entered)' in r[1], r)
  # 3.0.5: stipend amounts with from-dates
  await pg.click('#mnSetPane [data-msdo=stip]'); await pg.wait_for_timeout(200)
  sid = await pg.evaluate("stipRows().at(-1).id")
  check('stipend: ＋ Amount adds a row you can see and fill in', await pg.evaluate("id => !!$('#mnSetPane [data-mst=\"' + id + '\"][data-k=amount]')", sid))
  await pg.fill(f'#mnSetPane [data-mst="{sid}"][data-k=from]', '2026-09-01'); await pg.fill(f'#mnSetPane [data-mst="{sid}"][data-k=amount]', '2400')
  await pg.click('#mnSetPane [data-msdo=stip]'); await pg.wait_for_timeout(200)
  sid2 = await pg.evaluate("stipRows().find(x => !x.amount).id")
  await pg.fill(f'#mnSetPane [data-mst="{sid2}"][data-k=amount]', '2210'); await pg.fill(f'#mnSetPane [data-mst="{sid2}"][data-k=from]', '2027-03-01')
  r = await pg.evaluate("[stipExpected('2026-08'), stipExpected('2026-11'), stipExpected('2027-02'), stipExpected('2027-03'), stipRows().map(x => x.from).join()]")
  check('…the from-dates and amounts stick: $2,400 from Sept, $2,210 from March', r == [None, 2400, 2400, 2210, '2026-09-01,2027-03-01'], r)
  await pg.fill(f'#mnSetPane [data-mst="{sid}"][data-k=from]', '2026-10-01')
  check('…changing the first date changes that row only', await pg.evaluate("[stipExpected('2026-09'), stipExpected('2026-10'), stipRows().map(x => x.amount).join()]") == [None, 2400, '2400,2210'])
  await pg.click(f'#mnSetPane [data-mstdel="{sid2}"]'); await pg.wait_for_timeout(150)
  check('…and ✕ removes the right one', await pg.evaluate("stipRows().map(x => x.amount).join()") == '2400')
  await pg.click(f'#mnSetPane [data-mnweeks="{pid}"]'); await pg.wait_for_timeout(400)
  check('…“Leave weeks” opens the week grid on top of Settings', await pg.evaluate("$('#m2sheet').classList.contains('on') && MF?.kind === 'weeks' && !!$('#m2sheetBody [data-mfwk]')"))
  await pg.click('#m2sheetBody [data-mfwk="2026-11-22"]'); await pg.wait_for_timeout(150)
  await pg.go_back(); await pg.wait_for_timeout(400)
  check('…Back closes the week grid first; Settings stays open on Money, with the count updated', await pg.evaluate("!$('#m2sheet').classList.contains('on') && $('#mSettings').classList.contains('on') && SET_OPEN && /Leave weeks \\(1\\)/.test($('#mnSetPane').textContent)"))
  await pg.evaluate("$('#mSettings .mbody').scrollTop = 400"); await pg.wait_for_timeout(100)
  await pg.go_back(); await pg.wait_for_timeout(400)
  r = await pg.evaluate("[$('#mSettings').classList.contains('on'), SET_OPEN, Math.round($('#setNav button[data-p=money]').getBoundingClientRect().top - $('#mSettings .mbody').getBoundingClientRect().top)]")
  check('Back in Settings folds the open section and keeps its row at the top', r[0] and not r[1] and abs(r[2]) <= 2, r)
  await pg.go_back(); await pg.wait_for_timeout(400)
  check('…Back again closes Settings', not await pg.evaluate("$('#mSettings').classList.contains('on')"))
  await pg.evaluate("setView('money')"); await pg.wait_for_timeout(300)
  await pg.tap('[data-mn=settings]'); await pg.wait_for_timeout(400)
  check('⚙ in Money opens Settings on the Money section', await pg.evaluate("$('#mSettings').classList.contains('on') && setPane === 'money' && SET_OPEN"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def adp_balance(b):
  print('3.10.0: ADP balance since the start, and the ADP report (date, item, price, receipt #)')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-10T12:00:00-05:00')
  await pg.evaluate("""(() => { S.money = { perDay: 5, since: '2026-10-03', places: [], parents: [] }; saveSettings();
    [['2026-10-12','toys','40','new','Stacking cups'],['2026-10-20','clothes','25','used','Snowsuit'],['2026-11-05','books','170','new','Board books'],['2026-12-02','toys','12.5','new','Rattle']].forEach(([d,t,a,w,n]) => moneyPut({ kind:'expense', date:d, type:t, amount:a, way:w, note:n }));
    moneyPut({ kind:'tfsa', date:'2026-11-02', for:'2026-10', amount:'60' }); UIM.m = '2026-12'; setView('money'); })()""")
  await pg.wait_for_timeout(400)
  r = await pg.evaluate("(g => [g.done.length, g.dep, g.spent, g.unspent, g.tfsa, g.notAside, g.now.m, g.now.spent])(adpLedger())")
  check('ledger: Oct ($145, $40 with receipts) + Nov ($150, overspent) → $105 not spent, $60 in the TFSA, $45 not set aside; December apart', r == [2, 295, 190, 105, 60, 45, '2026-12', 12.5], r)
  t = await pg.evaluate("$('.mn-adpbal')?.innerText || ''")
  check('…shown on the ADP card: received, spent, not spent, TFSA vs not set aside, this month so far', all(x in t for x in ['$295', '$190', '$105', '$60', '$45 not set aside yet', 'December so far']), t)
  await pg.click('[data-mn=adpreport]'); await pg.wait_for_timeout(300)
  t = await pg.inner_text('#claimDoc')
  check('ADP report: every receipted purchase numbered with date, item and price, by month, and the balance', all(x in t for x in ['Stacking cups', 'Board books', 'Rattle', '$170.00', '$12.50', 'Not spent', '$105.00', 'not set aside yet', '$45.00']) and 'Snowsuit' not in t, t[:600])
  await pg.click('[data-mnac=used]'); await pg.wait_for_timeout(200)
  check('…used items without a receipt can be listed, marked not counted', 'Snowsuit' in await pg.inner_text('#claimDoc'))
  await pg.click('[data-mnam="-1"]'); await pg.wait_for_timeout(200)
  t = await pg.inner_text('#claimDoc')
  check('…“Last month”: November only', 'Board books' in t and 'Stacking cups' not in t and 'Rattle' not in t, t[:400])
  await pg.evaluate("UIM.adp = { ...adpRange('all'), used: false }; renderMoney()")
  t = await pg.evaluate("adpText()")
  check('…Copy gives the same list with receipt numbers', '#1  2026-10-12  Stacking cups' in t and '#3  2026-12-02  Rattle' in t, t[:300])
  # 3.10.1: one receipt, several ADP types
  await pg.evaluate("UIM.adp = null; renderMoney(); mfOpen('expense')"); await pg.wait_for_timeout(300)
  for v in ('toys', 'books'): await pg.click(f'#m2sheetBody [data-mfset=type][data-v={v}]')
  t = await pg.evaluate("[MF.r.type, $$('#m2sheetBody [data-mfset=type].on').length]")
  check('expense form: tapping Toys then Books picks both', t == ['toys,books', 2], t)
  await pg.click('#m2sheetBody [data-mfset=type][data-v=parking]')
  check('…a non-ADP type (Parking) replaces them, alone', await pg.evaluate("MF.r.type") == 'parking')
  await pg.click('#m2sheetBody [data-mfset=type][data-v=toys]'); await pg.click('#m2sheetBody [data-mfset=type][data-v=books]')
  await pg.fill('#m2sheetBody [data-mfv=amount]', '30'); await pg.fill('#m2sheetBody [data-mfv=note]', 'Puzzle and book'); await pg.click('#m2sheetBody [data-mfdo=save]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("(e => [e.spent, Math.round(e.by.toys * 100) / 100, e.by.books])(enrichMonth('2026-12'))")
  check('…counts once ($30), split evenly in the by-type chips (toys $12.50 + $15, books $15)', r == [42.5, 27.5, 15], r)
  check('…listed as 🧸📚 Toys + Books', await pg.evaluate("expType('toys,books').n() === 'Toys + Books' && /🧸📚/.test($('#moneyRoot').textContent)"))
  await pg.evaluate("UIM.adp = { ...adpRange('all'), used: false }; renderMoney()"); await pg.wait_for_timeout(200)
  await pg.click('[data-mn=adpclose]'); await pg.wait_for_timeout(200)
  check('…and back to Money', await pg.evaluate("!UIM.adp && !!$('.mn-adpbal')"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def money_month_end(b):
  print('3.1.0: $5 a day: used / donated, month-end tally, TFSA, next stipend')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-11-30T12:00:00-05:00')
  await pg.evaluate("""(() => { S.money = { perDay: 5, since: '2026-10-03', stipend: [{ id: 's', from: '2026-10-01', amount: '2400' }], places: [], parents: [] }; saveSettings();
    [['2026-10-12','toys','40','new'],['2026-10-20','clothes','25','used'],['2026-10-22','books','30','donated']].forEach(([d,t,a,w]) => moneyPut({ kind:'expense', date:d, type:t, amount:a, way:w }));
    UIM.m = '2026-10'; setView('money'); })()""")
  await pg.wait_for_timeout(400)
  r = await pg.evaluate("(e => [e.target, e.spent, e.used, e.donated.length, e.left, e.settled])(enrichMonth('2026-10'))")
  check('ADP: Oct 3–31 target $145; only receipts count (used without one and donated are listed, not counted)', r == [145, 40, 25, 1, 105, False], r)
  check('…the month-end tally offers “Log missing” and “Put $105 in the TFSA”', await pg.evaluate("!!$('[data-mnmissing]') && /Put \\$105 in the TFSA/.test($('[data-mntfsa]').textContent)"))
  await pg.click('[data-mnmissing]'); await pg.wait_for_timeout(300)
  check('…“Log missing” opens an expense on the month’s last day, New by default, with Used and Donated', await pg.evaluate("MF.kind === 'expense' && MF.r.date === '2026-10-31' && expSrc(MF.r) === 'new' && $$('#m2sheetBody [data-mfset=way]').length === 3"))
  await pg.fill('#m2sheetBody [data-mfv=amount]', '20'); await pg.click('#m2sheetBody [data-mfset=way][data-v=used]'); await pg.click('#m2sheetBody [data-mfset=type][data-v=outings]')
  check('…no “claimable” box for well-being items', not await pg.evaluate("!!$('#m2sheetBody [data-mfchk=claim]')"))
  await pg.click('#m2sheetBody [data-mfdo=save]'); await pg.wait_for_timeout(300)
  await pg.evaluate("UIM.m = '2026-10'; renderMoney()"); await pg.wait_for_timeout(200)
  await pg.click('[data-mntfsa]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("(e => [e.spent, e.tfsa, e.settled, tfsaTotals().todo])(enrichMonth('2026-10'))")
  check('…a used item doesn’t change it; the rest ($105) goes to the TFSA and the month is settled', r == [40, 105, True, 105], r)
  check('…“accounted for” and “$105 to transfer”', await pg.evaluate("/October accounted for/.test($('#moneyRoot').textContent) && /\\$105 to transfer/.test($('#moneyRoot').textContent)"))
  await pg.click('[data-mntransfer]'); await pg.wait_for_timeout(200)
  check('…“Transferred” marks it done', await pg.evaluate("tfsaTotals().todo === 0 && /all transferred/.test($('#moneyRoot').textContent)"))
  check('…no more month-end alert for October', not await pg.evaluate("moneyAlerts().some(a => /October/.test(a[1]) && a[0] === '💝')"))
  await pg.evaluate("UIM.claim = { from: '2026-10-01', to: '2026-10-31', open: false, enrich: true }; renderMoney()"); await pg.wait_for_timeout(200)
  t = await pg.inner_text('#claimDoc')
  check('claim report: the ADP list has the receipts and the TFSA, total $145 (no used or donated items)', all(x in t for x in ['TFSA', 'Set aside for October 2026', '$145.00']) and 'used, no receipt' not in t, t[-500:])
  await pg.evaluate("UIM.claim = null; UIM.m = null; renderMoney()"); await pg.wait_for_timeout(200)
  t = await pg.evaluate("$('.mn-tile.next')?.textContent || ''")
  check('“Next stipend” tile: the amount and when (prorated months say how many days)', '$2,400' in t and 'Dec 15' in t and 'November' in t, t)
  # 3.10.2: two deposits: fixed fees on the 1st, the rest on the 15th
  await pg.evaluate("S.money.stipend = [{ id: 's', from: '2026-10-01', amount: '2400', fixed: '400' }]; S.money.since = '2026-10-01'; saveSettings(); renderMoney()"); await pg.wait_for_timeout(200)
  t = await pg.evaluate("$('.mn-tile.next')?.textContent || ''")
  check('split stipend: the next tile is the 1st’s fixed fees ($400, Dec 1)', '$400' in t and 'Dec 1' in t and 'fixed fees' in t, t)
  r = await pg.evaluate("stipMonth('2026-11').parts.map(p => [p.part, p.exp, isoOf(p.pay)])")
  check('…November: $400 on Dec 1, $2,000 on Dec 15', r == [['fixed', 400, '2026-12-01'], ['main', 2000, '2026-12-15']], r)
  await pg.click('[data-mnadd=stipend]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("[MF.r.for, MF.r.way, $('#m2sheetBody [data-mfv=amount]').value, $$('#m2sheetBody [data-mfset=way]').length]")
  check('…a new deposit: for October, the 1st’s part first, $400 filled in, both parts to pick from', r == ['2026-10', 'fixed', '400', 2], r)
  await pg.click('#m2sheetBody [data-mfset=way][data-v=main]'); await pg.wait_for_timeout(100)
  check('…picking “15th · the rest” fills $2,000', await pg.input_value('#m2sheetBody [data-mfv=amount]') == '2000')
  await pg.click('#m2sheetBody [data-mfset=way][data-v=fixed]'); await pg.click('#m2sheetBody [data-mfdo=save]'); await pg.wait_for_timeout(300)
  r = await pg.evaluate("(s => s.parts.map(p => p.got))(stipMonth('2026-10'))")
  check('…the 1st’s deposit fills that part only', r == [400, 0], r)
  await pg.evaluate("UIM.m = '2026-10'; renderMoney()"); await pg.wait_for_timeout(200)
  t = await pg.evaluate("$('.mn-parts')?.innerText || ''")
  check('…the card shows both parts: 1st ✓ received, 15th still to come', '✓ received' in t and '15th · the rest' in t and '$2,000' in t, t)
  r = await pg.evaluate("moneyAlerts().filter(a => a[0] === '🏛️' && /October/.test(a[1])).map(a => a[1])")
  check('…the alert names only the missing part (Oct’s rest, due Nov 16)', len(r) == 1 and '15th · the rest' in r[0] and '$2,000' in r[0], r)
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def money_auto_claims(b):
  print('3.2.0: visit trips logged automatically, claims by the 15th of the next month')
  ctx, pg, errs = await open_page(b, 'placement', 'en', PHONE, touch=True, at='2026-12-03T12:00:00-05:00')
  r = await pg.evaluate("""(() => { S.money = { perDay: 5, rate: '0.5', since: '2026-11-01', home: 'h', places: [{ id: 'h', name: 'Home', addr: '1 A St' }, { id: 'yc', name: 'Youth centre', addr: '2 B St' }], dist: { '1 a st|2 b st': 14.2 }, distV: 2, autoVisit: { on: true, to: 'yc', from: '2026-11-01' }, stipend: [], parents: [] }; saveSettings();
    const want = autoVisitDays(parseDate('2026-11-01'), todayIdx()).map(isoOf); setView('money');
    const got = moneyRows().filter(r => r.kind === 'trip' && r.type === 'auto').map(r => r.date).sort();
    return [want.length > 0, JSON.stringify(got) === JSON.stringify(want), moneyRows().filter(r => r.type === 'auto').every(r => r.km === '14.2' && String(r.way) === '2' && r.from === 'h' && r.to === 'yc' && r.id === 'auto-' + r.date)]; })()""")
  check('visit days get a Home → Youth centre round trip each, on their own', r == [True, True, True], r)
  r = await pg.evaluate("""(() => { const one = moneyRows().find(r => r.type === 'auto'); moneyDrop(one.id); const n0 = moneyRows().filter(r => r.type === 'auto').length; autoTrips(); renderMoney();
    return [moneyRows().filter(r => r.type === 'auto').length === n0, !moneyRows().some(r => r.id === one.id)]; })()""")
  check('…a deleted one isn’t added back', r == [True, True], r)
  check('…they show 🔁 in the mileage list', await pg.evaluate("UIM.m = '2026-11'; renderMoney(); /🔁/.test($('#moneyRoot').textContent)"))
  r = await pg.evaluate("[claimMonths().map(c => [c.m, isoOf(c.due)]), moneyAlerts().some(a => a[0] === '📄' && /November mileage and expenses .* to claim by Dec 15/.test(a[1]))]")
  check('claims: November is due Dec 15, and Money says so', r[0][0] == ['2026-11', '2026-12-15'] and r[1], r)
  await pg.evaluate("UIM.m = '2026-12'; renderMoney()"); await pg.wait_for_timeout(200)
  await pg.click('[data-mn=claim]'); await pg.wait_for_timeout(200)
  check('…the claim report opens on November (the month to claim), even from December', await pg.evaluate("UIM.claim.from === '2026-11-01' && UIM.claim.to === '2026-11-30'"))
  await pg.click('[data-mn=markclaimed]'); await pg.wait_for_timeout(200)
  check('…once marked as claimed, the reminder goes', not await pg.evaluate("moneyAlerts().some(a => a[0] === '📄')"))
  await pg.evaluate("UIM.claim = null; S.money.dist = {}; S.money.distV = 2; saveSettings(); renderMoney()")
  check('without the distance, Money asks for it instead of guessing', await pg.evaluate("autoTripsNeedKm() && moneyAlerts().some(a => a[0] === '🚗')"))
  await pg.evaluate("openSettings('money')"); await pg.wait_for_timeout(300)
  check('Settings: the visit-trip switch with where to and from when', await pg.evaluate("$('#mnSetPane [data-msauto=on]').checked && $('#mnSetPane [data-msauto=to]').value === 'yc' && $('#mnSetPane [data-msauto=from]').value === '2026-11-01'"))
  check('no page errors', not errs, errs[:3]); await ctx.close()

async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(**({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
    for t in (food_picker, huck_import, calendar_view, feed_flip, oral_card, sticky_header, bath_cadence, more_badges, books_stories, tomorrow_fold, today_green, filter_note, care_marks, welcome_first_run, coming_tomorrow, fun_stats, nap_future_end, feeding_extras, visit_presets, visit_flag, adp_balance, milk_windows, private_and_hold, search_all, chart_to_day, app_use, screen_time, plan_three, pumping_stash, end_from_start, grooming_potty, bath_nights, nap_nudge, theme_early, health_tabs, visit_people, growth_check, measure_swipe, money_auto_claims, money_month_end, settings_back_money, teeth_tap, money, story_book, tags_in_french, report_sidebar_questions, music_and_trend_baseline, day_summaries, catch_up, snack_edit_live, branding, family_tree, every_view, quick_log, score_weights, filters, tour, day_panel, swipes, templates_and_appointments, settling, doctor_report, redesign_home, redesign_sections, redesign_timeline, redesign_phase4, redesign_fold, translations, connect): await t(b)
    await b.close()
  bad = [r for r in results if not r[1]]
  print(f'\n{len(results) - len(bad)} / {len(results)} checks passed' + (f' · FAILED: {", ".join(r[0] for r in bad)}' if bad else ''))
  sys.exit(1 if bad else 0)

if __name__ == '__main__': asyncio.run(main())
