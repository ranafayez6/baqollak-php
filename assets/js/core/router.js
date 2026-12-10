import * as S from './api.js';
import { $, $$, closeMenu, closeModal, modalOpen } from '../lib/ui.js';
import { shell } from '../components/shell.js';
import { notFound } from '../components/common.js';
import { markSeen } from '../components/post-card.js';
import { openComposer } from '../components/composer.js';
import { authView } from '../views/auth.js';
import { homeView } from '../views/home.js';
import { exploreView } from '../views/explore.js';
import { notificationsView } from '../views/notifications.js';
import { bookmarksView } from '../views/bookmarks.js';
import { profileView } from '../views/profile.js';
import { postView } from '../views/post.js';
import { settingsView } from '../views/settings.js';
import { adminView } from '../views/admin.js';

const GUEST_KEY = 'bk_guest';
const PRIVATE_PAGES = ['notifications', 'bookmarks', 'settings', 'admin'];
const VIEWS = {
  home: homeView,
  explore: exploreView,
  notifications: notificationsView,
  bookmarks: bookmarksView,
  u: profileView,
  post: postView,
  settings: settingsView,
  admin: adminView,
};

let booted = false;
let pending = false;
let authBusy = false;

export const isGuestBrowsing = () => sessionStorage.getItem(GUEST_KEY) === '1';
export const startGuestBrowsing = () => sessionStorage.setItem(GUEST_KEY, '1');
export const stopGuestBrowsing = () => sessionStorage.removeItem(GUEST_KEY);
export const setAuthBusy = value => { authBusy = value; };

export function route() {
  const raw = location.hash.slice(1) || '/home';
  const [path, qs] = raw.split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), q: new URLSearchParams(qs || '') };
}

export const go = hash => { location.hash = hash; };

export function render(keepScroll = false) {
  closeMenu();
  pending = false;
  const app = $('#app');
  const y = scrollY;
  const r = route();
  const meU = S.me();
  const page = r.parts[0] || 'home';

  if (page === 'login' || page === 'signup' || (!meU && !isGuestBrowsing() && page === 'home')) {
    if (meU) return go('#/home');
    app.innerHTML = authView(page === 'signup' ? 'signup' : 'login');
    document.title = 'بقولك ايه · Ba’ollak Eh';
    return;
  }
  if (!meU && PRIVATE_PAGES.includes(page)) return go('#/login');

  let view;
  try { view = VIEWS[page]?.(r, meU) ?? notFound(); }
  catch (err) { console.error(err); view = notFound('Something broke while opening this page'); }

  app.innerHTML = shell(page, meU, view);
  $$('.post[data-pid]').forEach(el => markSeen(el.dataset.pid));
  if (keepScroll) scrollTo(0, y); else scrollTo(0, 0);
  if (r.q.get('compose') === '1' && meU && !modalOpen()) openComposer({});
}

export const refresh = () => render(true);

function busy() {
  if (modalOpen() || $('.popover')) return true;
  const active = document.activeElement;
  if (active && active.matches('input, textarea, select')) return true;
  return $$('form[data-form=compose]').some(f => f.text.value.trim() || f._img || !f.querySelector('.composer-poll').hidden);
}

export function startRouter() {
  addEventListener('hashchange', () => { closeModal(); render(); });
  S.onChange(() => {
    if (!booted) return;
    if (authBusy || busy()) { pending = true; return; }
    refresh();
  });
  setInterval(() => { if (pending && !authBusy && !busy()) refresh(); }, 1200);
  const boot = () => { if (!booted) { booted = true; render(); } };
  S.whenReady().then(boot);
  setTimeout(boot, 6000);
}
