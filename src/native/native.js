/* ════════════════════════════════════════════════════════════════════════════
   Native bridge (CribSheets app, Capacitor). Does nothing in a browser.

   Inside the Android / iOS app, Capacitor injects window.Capacitor. This file points the two browser APIs the app
   already uses at the phone's own features, so the feature code stays the same for the web and the app:
     • navigator.vibrate(ms)  → the Haptics plugin (Taptic Engine on iPhone, vibration motor on Android).
       The existing haptic(ms) helper (next/actions.js) and the S.haptics setting keep working unchanged.
     • new Notification(...) → the LocalNotifications plugin (a WebView has no Notification API of its own).
       Notification.permission / requestPermission() map to the plugin's permission.
     • window.print()        → Android's print dialog with Save as PDF (CribPrint, android/…/PrintPlugin.java).
     • navigator.share()     → the phone's share sheet (Share plugin).
     • <a download> files    → written to the app's cache, then offered in the share sheet (Filesystem + Share).
   nativeHaptic('success' | 'warning' | 'error') is there for moments that deserve a pattern, not a tap.
   ════════════════════════════════════════════════════════════════════════════ */
const IS_NATIVE = (() => { try { return !!window.Capacitor?.isNativePlatform?.(); } catch { return false; } })();
const NATIVE_PLATFORM = IS_NATIVE ? window.Capacitor.getPlatform() : 'web';
/** The notification id for a reminder key: the same key always gives the same id, so a reminder posted again replaces itself. */
const nativeNotifId = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 2000000000 + 1; };
const capPlugin = name => { const C = window.Capacitor; try { return C?.Plugins?.[name] || (C?.registerPlugin ? C.registerPlugin(name) : null); } catch { return null; } };

/** A success / warning / error pattern, respecting Settings → Haptics. Falls back to a short vibration in a browser. */
function nativeHaptic(type = 'success') {
  if (typeof S !== 'undefined' && S.haptics === false) return;
  const H = IS_NATIVE && capPlugin('Haptics');
  if (H) { H.notification({ type: String(type).toUpperCase() }).catch(() => {}); return; }
  try { navigator.vibrate?.(type === 'success' ? [10, 40, 10] : 30); } catch {}
}

if (IS_NATIVE) {
  document.documentElement.classList.add('native', 'native-' + NATIVE_PLATFORM);

  /* iPhone: draw under the notch / Dynamic Island and the home bar, and let the CSS's env(safe-area-inset-*) padding keep
     things clear of them (the same as the web edition added to the Home Screen). Android keeps the page inside the bars. */
  if (NATIVE_PLATFORM === 'ios') {
    const vp = document.querySelector('meta[name=viewport]');
    if (vp && !/viewport-fit/.test(vp.content)) vp.content += ', viewport-fit=cover';
  }

  /* Test builds (0.x, before the 1.0 store release): a thin amber line at the very top that stays put while scrolling.
     (0.15: the "TEST APP" strip under it is gone, Mike's call.) Goes away by itself at 1.0.0. */
  addEventListener('DOMContentLoaded', () => {
    if (!/^0\./.test(typeof APP_VERSION === 'string' ? APP_VERSION : '')) return;
    const css = document.createElement('style');
    css.textContent = `html.native body::before{content:'';position:fixed;top:0;left:0;right:0;height:3px;background:#f59e0b;z-index:200;pointer-events:none}
      @media print{html.native body::before{display:none}}`;
    document.head.appendChild(css);
  });

  /* Haptics: the app passes a length in ms (5 = a selection tick … 25 = a firm tap). */
  const H = capPlugin('Haptics');
  if (H) {
    const style = ms => ms <= 10 ? 'LIGHT' : ms <= 20 ? 'MEDIUM' : 'HEAVY';
    try {
      Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value: pattern => {
        const ms = Array.isArray(pattern) ? (pattern[0] || 0) : (+pattern || 0);
        if (ms > 0) H.impact({ style: style(ms) }).catch(() => {});
        return true;
      } });
    } catch {}
  }

  /* Notifications: shown right away (the app's own timers decide when). Same tag = same notification id, so a
     repeated reminder replaces the earlier one instead of stacking. */
  const LN = capPlugin('LocalNotifications');
  if (LN) {
    const map = s => s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : 'default';
    let perm = 'default';
    const refresh = () => LN.checkPermissions().then(r => { perm = map(r.display); }).catch(() => {});
    refresh();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });   // changed in system settings
    class NativeNotification {
      constructor(title, opts = {}) {
        this.title = title; this.body = opts.body || ''; this.tag = opts.tag || '';
        if (this.tag && window.nativeIsScheduled?.(this.tag)) return;   // already handed to Android to deliver on time (native/schedule.js)
        this.id = nativeNotifId(this.tag || title + '|' + this.body + '|' + Date.now());
        LN.schedule({ notifications: [{ id: this.id, title: String(title), body: this.body,
          schedule: { at: new Date(Date.now() + 300), allowWhileIdle: true } }] }).catch(() => {});
      }
      close() { LN.cancel({ notifications: [{ id: this.id }] }).catch(() => {}); }
      static get permission() { return perm; }
      static async requestPermission() { try { perm = map((await LN.requestPermissions()).display); } catch {} return perm; }
    }
    try { window.Notification = NativeNotification; } catch {}
    /* Tapping a notification just opens the app (on Today); nothing else to do yet. */
  }

  /* Printing: the web view ignores window.print(). CribPrint opens the phone's print dialog
     (with Save as PDF) on the page as laid out for print, then the page gets its usual "afterprint". */
  const PR = capPlugin('CribPrint');
  if (PR) {   // Android: android/…/PrintPlugin.java · iPhone: ios/App/App/PrintPlugin.swift (Save to Files → PDF)
    window.print = () => {
      dispatchEvent(new Event('beforeprint'));
      PR.print({ name: (document.title || 'CribSheets').replace(/[^\w .-]+/g, ' ').trim() })
        .catch(() => { try { toast(L('Printing isn’t available on this phone.', 'L’impression n’est pas disponible sur ce téléphone.'), true); } catch {} })
        .finally(() => dispatchEvent(new Event('afterprint')));
    };
  }

  /* Share sheet: navigator.share → the phone's own share sheet. A cancelled share rejects with AbortError, as in a browser. */
  const SH = capPlugin('Share');
  if (SH) {
    const share = async (d = {}) => {
      try { await SH.share({ title: d.title, text: d.text, url: d.url, dialogTitle: d.title }); }
      catch { const e = new Error('Share cancelled'); e.name = 'AbortError'; throw e; }
    };
    try { Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: share }); } catch {}
    try { Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: () => true }); } catch {}
  }

  /* Downloads (CSV, reports, backups, family trees): a WebView drops <a download> files. Here the file is written to
     the app's cache and handed to the share sheet, where "Save to Drive", "Files", email or Messages all work. */
  const FS = capPlugin('Filesystem');
  if (FS && SH) {
    const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
    const saveAndShare = async (name, blob) => {
      const file = (String(name || '').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'cribsheets-export');
      const w = await FS.writeFile({ path: file, data: await toB64(blob), directory: 'CACHE' });
      try { await SH.share({ title: file, files: [w.uri], dialogTitle: L('Save or send', 'Enregistrer ou envoyer') }); } catch {}   // cancelled: nothing to do
    };
    const isFile = a => a.hasAttribute('download') && /^(blob:|data:)/.test(a.href || '');
    const handle = a => { const name = a.getAttribute('download');
      fetch(a.href).then(r => r.blob()).then(b => saveAndShare(name, b))
        .catch(() => { try { toast(L('Couldn’t save the file.', 'Impossible d’enregistrer le fichier.'), true); } catch {} }); };
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (isFile(this)) return handle(this); return click.call(this); };
    document.addEventListener('click', e => { const a = e.target.closest?.('a[download]'); if (a && isFile(a)) { e.preventDefault(); handle(a); } }, true);
  }
}
