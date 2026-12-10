import * as S from '../core/api.js';
import { I } from '../lib/icons.js';
import { esc, num, timeAgo, fullDate, avatar } from '../lib/ui.js';
import { pageHeader, tabs, roleBadge } from '../components/common.js';

const PERMISSIONS = [
  ['dashboard.view', 'Open the dashboard'],
  ['posts.moderate', 'Delete any post'],
  ['users.suspend', 'Suspend and restore accounts'],
  ['users.roles', 'Change user roles'],
  ['users.delete', 'Delete accounts'],
];

let filter = '';
export const setAdminFilter = value => { filter = value.trim().toLowerCase(); };
export const matchesFilter = text => !filter || text.includes(filter);

function statTile(icon, label, value, note = '') {
  return `<div class="stat-tile">${icon}<div><b>${num(value)}</b><span>${label}</span>${note ? `<small>${note}</small>` : ''}</div></div>`;
}

function stats(s) {
  return `<div class="stat-grid">
    ${statTile(I.user, 'Users', s.users, `${num(s.admins)} admin · ${num(s.moderators)} mod`)}
    ${statTile(I.reply, 'Posts', s.posts, `${num(s.postsToday)} in the last 24h`)}
    ${statTile(I.heart, 'Likes', s.likes)}
    ${statTile(I.image, 'Uploads', s.uploads)}
    ${statTile(I.block, 'Suspended', s.suspended)}
  </div>`;
}

function roleCell(u, meU, roles) {
  const editable = S.can('users.roles', meU) && u.id !== meU.id && S.outranks(meU, u);
  if (!editable) return roleBadge(u) || '<span class="role-badge role-user">User</span>';
  return `<select class="role-select" data-role-select data-uid="${u.id}" aria-label="Role of @${esc(u.handle)}">
    ${roles.map(r => `<option value="${r.value}" ${r.value === u.role ? 'selected' : ''}>${r.label}</option>`).join('')}
  </select>`;
}

function userActions(u, meU) {
  if (u.id === meU.id) return '<span class="muted small">You</span>';
  if (!S.outranks(meU, u)) return '<span class="muted small">—</span>';
  const out = [];
  if (S.can('users.suspend', meU)) {
    out.push(u.suspended
      ? `<button class="btn btn-ghost btn-sm btn-icon" data-act="adminUnsuspend" data-uid="${u.id}" title="Restore account" aria-label="Restore @${esc(u.handle)}">${I.check}</button>`
      : `<button class="btn btn-ghost btn-sm btn-icon" data-act="adminSuspend" data-uid="${u.id}" title="Suspend account" aria-label="Suspend @${esc(u.handle)}">${I.block}</button>`);
  }
  if (S.can('users.delete', meU)) {
    out.push(`<button class="btn btn-danger btn-sm btn-icon" data-act="adminDeleteUser" data-uid="${u.id}" title="Delete account" aria-label="Delete @${esc(u.handle)}">${I.trash}</button>`);
  }
  return out.join('') || '<span class="muted small">—</span>';
}

function usersTable(ov, meU) {
  const rows = ov.users.map(u => {
    const key = `${u.name} ${u.handle} ${u.email} ${u.role}`.toLowerCase();
    return `<tr data-filter="${esc(key)}" ${matchesFilter(key) ? '' : 'hidden'} class="${u.suspended ? 'is-suspended' : ''}">
      <td><a class="admin-user" href="#/u/${esc(u.handle)}">${avatar(u, 'sm', false)}<span><b dir="auto">${esc(u.name)}</b><small>@${esc(u.handle)}${u.suspended ? ' <span class="status status-off">Suspended</span>' : ''}</small><small class="mono">${esc(u.email)}</small></span></a></td>
      <td>${roleCell(u, meU, ov.roles)}</td>
      <td class="num hide-sm" title="${num(u.followerCount)} followers">${num(u.postCount)}</td>
      <td class="row-actions">${userActions(u, meU)}</td>
    </tr>`;
  }).join('');
  return `<section class="card admin-card">
    <div class="admin-card-head"><h3>${I.user} Accounts</h3>
      <label class="admin-search">${I.search}<input data-admin-filter type="search" placeholder="Filter by name, email or role" value="${esc(filter)}" aria-label="Filter accounts"></label>
    </div>
    <div class="table-wrap"><table class="admin-table">
      <thead><tr><th>Account</th><th>Role</th><th class="num hide-sm">Posts</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
  </section>`;
}

function postsTable(ov, meU) {
  const canModerate = S.can('posts.moderate', meU);
  const rows = ov.posts.map(p => {
    const kind = p.replyTo ? 'Reply' : p.quoteOf ? 'Quote' : p.poll ? 'Poll' : 'Post';
    const text = p.text || (p.image ? '📷 Image' : p.poll ? '📊 Poll' : '—');
    return `<tr>
      <td><a href="#/u/${esc(p.authorHandle)}"><b dir="auto">${esc(p.authorName)}</b><small class="muted"> @${esc(p.authorHandle)}</small></a></td>
      <td class="post-cell"><a href="#/post/${p.id}" dir="auto">${esc(text.length > 90 ? text.slice(0, 90) + '…' : text)}</a>
        <small class="muted">${kind}${p.audience === 'followers' ? ' · Followers only' : ''}${p.image ? ' · Image' : ''}${p.editedAt ? ' · Edited' : ''}</small></td>
      <td class="hide-sm"><time title="${esc(fullDate(p.createdAt))}">${timeAgo(p.createdAt)}</time></td>
      <td class="num hide-sm">${num(p.likes.length)}</td>
      <td class="row-actions">${canModerate ? `<button class="btn btn-danger btn-sm btn-icon" data-act="adminDeletePost" data-id="${p.id}" title="Remove post" aria-label="Remove post">${I.trash}</button>` : ''}</td>
    </tr>`;
  }).join('');
  return `<section class="card admin-card">
    <div class="admin-card-head"><h3>${I.reply} Latest posts</h3><small class="muted">Moderators can remove any post that breaks the rules.</small></div>
    <div class="table-wrap"><table class="admin-table">
      <thead><tr><th>Author</th><th>Post</th><th class="hide-sm">When</th><th class="num hide-sm">Likes</th><th></th></tr></thead>
      <tbody>${rows || '<tr><td class="muted">No posts yet</td></tr>'}</tbody>
    </table></div>
  </section>`;
}

function rolesTable(meU) {
  const roles = ['user', 'moderator', 'admin'];
  const mark = on => (on ? `<span class="perm-yes">${I.check}</span>` : '<span class="perm-no">—</span>');
  return `<section class="card admin-card">
    <div class="admin-card-head"><h3>${I.shield} Roles &amp; permissions</h3>
      <small class="muted">You are signed in as <b>${esc(meU.role)}</b>. The server checks every permission again on each request.</small></div>
    <div class="table-wrap"><table class="admin-table perm-table">
      <thead><tr><th>Permission</th>${roles.map(r => `<th class="num">${r[0].toUpperCase() + r.slice(1)}</th>`).join('')}</tr></thead>
      <tbody>${PERMISSIONS.map(([key, label]) => `<tr><td>${label}<small class="muted mono"> ${key}</small></td>${roles.map(r => `<td class="num">${mark(S.ROLE_PERMISSIONS[r].includes(key))}</td>`).join('')}</tr>`).join('')}
        <tr><td>Post, reply, like, follow, edit own posts</td>${roles.map(() => `<td class="num">${mark(true)}</td>`).join('')}</tr>
      </tbody>
    </table></div>
  </section>`;
}

export function adminView(r, meU) {
  document.title = 'Dashboard · بقولك ايه';
  if (!S.can('dashboard.view', meU)) {
    return `${pageHeader('Dashboard', '', true)}<div class="empty">${I.lock}<br>You don’t have access to this page.<br><small>Only moderators and admins can open the dashboard.</small></div>`;
  }
  S.ensureOverview();
  const ov = S.adminOverview();
  const tab = ['posts', 'roles'].includes(r.q.get('tab')) ? r.q.get('tab') : 'users';
  const head = pageHeader(`${I.shield} Dashboard`, `Signed in as ${esc(meU.role)}`);
  if (!ov) return `${head}<div class="empty">Loading the dashboard…</div>`;
  const bar = tabs([['users', 'Users', '#/admin'], ['posts', 'Posts', '#/admin?tab=posts'], ['roles', 'Roles', '#/admin?tab=roles']], tab);
  const body = tab === 'posts' ? postsTable(ov, meU) : tab === 'roles' ? rolesTable(meU) : usersTable(ov, meU);
  return `${head}${stats(ov.stats)}${bar}${body}`;
}
