/* The link between a preview story and the app. build-stories.mjs puts it first in both pages of every story (the story and its
   last page, which sits in an iframe). In a normal browser it does nothing. In the app it sends the close and buy taps to the app
   instead of leaving the page, and shows the store's own price. It never charges anything: the app opens its own purchase sheet. */
(() => {
  const top_ = window.top, app = top_.ReactNativeWebView;
  if (!app) return;
  const send = (type, more) => app.postMessage(JSON.stringify({ type, ...more }));
  const q = new URLSearchParams(top_.location.search), inner = window !== top_;
  /* before the story's own handlers, which would load the page again */
  addEventListener('click', e => {
    const b = e.target.closest?.('.buy,.no,.x,#x');
    if (!b) return;
    e.stopImmediatePropagation(); e.preventDefault();
    send(b.matches('.buy') ? 'buy' : b.matches('.no') ? 'later' : 'close', { end: inner });
  }, true);
  /* The app tells the phone's edges: Android's web view may not know them, and an iPhone does not give them to an iframe (the last page) */
  const edges = () => { for (const k of ['top', 'bottom']) { const v = parseFloat(q.get(k)); if (v >= 0) document.documentElement.style.setProperty('--edge-' + k, v + 'px'); } };
  edges();
  addEventListener('error', e => { if (e.message) send('error', { message: String(e.message).slice(0, 200) }); });
  if (inner) {
    addEventListener('DOMContentLoaded', () => {
      const b = document.querySelector('.buy'), price = q.get('price');
      if (b) b.textContent = b.textContent.replace(/,?\s*₹[\d,]+\s*$/, '') + (price ? `, ${price}` : '');
      send('end');
    });
    return;
  }
  const t = setInterval(() => { try { if (typeof step !== 'undefined' && step) { clearInterval(t); send('ready'); } } catch { /* not yet */ } }, 60);
})();
