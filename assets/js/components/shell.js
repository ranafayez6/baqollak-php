import * as S from '../core/api.js';
import { route } from '../core/router.js';
import { canInstall } from '../core/pwa.js';
import { I, LOGO } from '../lib/icons.js';
import { esc, num, avatar } from '../lib/ui.js';
import { plural } from './common.js';
import { userRow } from './user-row.js';

const NAV = [
  { key: 'home', href: '#/home', icon: I.home, label: 'Home', mobile: true },
  { key: 'explore', href: '#/explore', icon: I.search, label: 'Explore', mobile: true },
  { key: 'notifications', href: '#/notifications', icon: I.bell, label: 'Notifications', mobile: true, private: true },
  { key: 'bookmarks', href: '#/bookmarks', icon: I.bookmark, label: 'Bookmarks', private: true },
  { key: 'profile', href: null, icon: I.user, label: 'Profile', mobile: true, private: true },
  { key: 'settings', href: '#/settings', icon: I.settings, label: 'Settings', private: true },
  { key: 'admin', href: '#/admin', icon: I.shield, label: 'Dashboard', private: true, staff: true },
];

function navItem(item, page, meU, unread, mobile) {
  if (item.private && !meU) return '';
  if (item.staff && !S.can('dashboard.view', meU)) return '';
  if (mobile && !item.mobile) return '';
  const href = item.key === 'profile' ? `#/u/${meU.handle}` : item.href;
  const myProfile = item.key === 'profile' && page === 'u' && route().parts[1]?.toLowerCase() === meU.handleLower;
  const active = item.key === page || myProfile;
  const badge = item.key === 'notifications' && unread ? `<span class="badge">${num(unread)}</span>` : '';
  return `<a href="${href}" class="nav-item ${active ? 'active' : ''}" ${active ? 'aria-current="page"' : ''} aria-label="${item.label}">${item.icon}${badge}<span>${item.label}</span></a>`;
}

function sideNav(page, meU, unread) {
  return `
    <aside class="side-nav">
      <a href="#/home" class="brand" aria-label="Home">${LOGO}<span class="wordmark" lang="ar">بقولك ايه</span></a>
      <nav>${NAV.map(item => navItem(item, page, meU, unread, false)).join('')}</nav>
      ${meU
        ? `<button class="btn btn-primary btn-big compose-btn" data-act="compose">${I.pen}<span>Say something</span></button>`
        : `<a class="btn btn-primary btn-big" href="#/signup">${I.sparkle}<span>Join now</span></a>`}
      <button class="btn btn-ghost install-btn" data-act="install" ${canInstall() ? '' : 'hidden'}>${I.download}<span>Install app</span></button>
      ${meU ? `<button class="me-chip" data-act="meMenu">${avatar(meU, 'sm', false)}<span class="me-names"><b>${esc(meU.name)}</b><small>@${esc(meU.handle)}</small></span>${I.more}</button>` : ''}
    </aside>`;
}

function bottomNav(page, meU, unread) {
  const items = NAV.map(item => navItem(item, page, meU, unread, true)).join('');
  const login = meU ? '' : `<a href="#/login" class="nav-item" aria-label="Log in">${I.user}<span>Log in</span></a>`;
  return `<nav class="bottom-nav" aria-label="Main">${items}${login}</nav>`;
}

function extraColumn(meU) {
  const vid = meU?.id || null;
  const trends = S.trends(vid, 6);
  const suggestions = S.suggestions(vid);
  return `
    <aside class="side-extra">
      <form class="search-box" data-form="search" role="search"><span>${I.search}</span><input name="q" type="search" placeholder="Search people or posts…" aria-label="Search"></form>
      <section class="card trends-card"><h3>${I.sparkle} What people are saying</h3>
        ${trends.map((t, i) => `<a class="trend" href="#/explore?q=${encodeURIComponent('#' + t.tag)}"><small>${i + 1} · Trending</small><b dir="auto">#${esc(t.tag)}</b><small>${plural(t.count, 'post')}</small></a>`).join('') || '<p class="muted">No trends yet — start one with a #hashtag</p>'}
      </section>
      ${suggestions.length ? `<section class="card"><h3>${I.userPlus} Who to follow</h3>${suggestions.map(u => userRow(u, meU)).join('')}</section>` : ''}
      <footer class="foot"><span lang="ar">بقولك ايه</span> © ${new Date().getFullYear()} · “Ba’ollak Eh” is Egyptian for “hey, listen…”</footer>
    </aside>`;
}

const guestBar = () => `
  <div class="guest-bar">
    <span>${LOGO}<span><b>You're browsing as a guest.</b><span class="guest-more"> Join to post and interact.</span></span></span>
    <span class="row"><a class="btn btn-ghost" href="#/login">Log in</a><a class="btn btn-lime" href="#/signup">Sign up</a></span>
  </div>`;

export function shell(page, meU, view) {
  const unread = meU ? S.unreadCount() : 0;
  return `
  <div class="shell">
    ${sideNav(page, meU, unread)}
    <main id="main" class="main">${view}</main>
    ${extraColumn(meU)}
  </div>
  ${bottomNav(page, meU, unread)}
  ${meU ? `<button class="fab" data-act="compose" aria-label="Say something">${I.pen}</button>` : guestBar()}`;
}
