const API = 'api/index.php?r=';
const POLL_MS = 6000;

export const MAX_LEN = 280;
export const COLORS = ['#FF5B3A', '#7B5CFF', '#D4F53C', '#5CE1E6', '#FF8FC7', '#FFB938'];

const db = { users: {}, posts: {}, notifications: [], priv: { mutes: [], bookmarks: [] } };
let uid = null;
let email = '';
let csrf = '';
let lastSnapshot = '';

const changeFns = [];
let errorFn = e => console.error(e);
export const onChange = fn => changeFns.push(fn);
export const onError = fn => { errorFn = fn; };
let emitT = null;
const emit = () => { clearTimeout(emitT); emitT = setTimeout(() => changeFns.forEach(f => f()), 30); };

function apply(state) {
  const snapshot = JSON.stringify(state);
  csrf = state.csrf || csrf;
  if (snapshot === lastSnapshot) return;
  lastSnapshot = snapshot;
  uid = state.me;
  email = state.email || '';
  db.users = {};
  for (const u of state.users) db.users[u.id] = u;
  db.posts = {};
  for (const p of state.posts) {
    if (p.replyDeleted) p.replyTo = 'deleted';
    if (p.quoteDeleted) p.quoteOf = 'deleted';
    p.reposts = p.reposts || {};
    db.posts[p.id] = p;
  }
  db.notifications = state.notifications.map(n => ({ ...n }));
  db.priv = { mutes: state.priv.mutes, bookmarks: state.priv.bookmarks };
  emit();
}

async function parse(res) {
  let data = null;
  try { data = await res.json(); } catch { }
  if (!res.ok) throw new Error(data?.error || (res.status === 0 ? "You're offline." : 'Something went wrong on the server.'));
  return data;
}

async function call(path, body = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("You're offline. Check your connection.");
  }
  const data = await parse(res);
  if (data?.state) apply(data.state);
  return data;
}

export async function refresh() {
  const res = await fetch(API + '/state', { credentials: 'same-origin', cache: 'no-cache' });
  apply(await parse(res));
}

const write = p => p.catch(e => { errorFn(e); refresh().catch(() => { }); });

let readyResolve;
const readyP = new Promise(r => (readyResolve = r));
export const whenReady = () => readyP;
refresh().catch(e => errorFn(e)).finally(() => readyResolve());
setInterval(() => { if (!document.hidden) refresh().catch(() => { }); }, POLL_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh().catch(() => { }); });

export const meId = () => (uid && db.users[uid] ? uid : null);
export const me = () => db.users[meId()] || null;
export const signedInNoProfile = () => false;

export const ROLE_PERMISSIONS = {
  user: [],
  moderator: ['dashboard.view', 'posts.moderate', 'users.suspend'],
  admin: ['dashboard.view', 'posts.moderate', 'users.suspend', 'users.roles', 'users.delete'],
};
export const ROLE_RANK = { user: 1, moderator: 2, admin: 3 };
export const can = (permission, u = me()) => !!u && !u.suspended && (ROLE_PERMISSIONS[u.role] || []).includes(permission);
export const outranks = (a, b) => !!a && !!b && (ROLE_RANK[a.role] || 0) > (ROLE_RANK[b.role] || 0);
export const authEmail = () => email;

export async function signup({ name, handle, email: mail, password }) {
  await call('/auth/signup', { name: name.trim(), handle: handle.trim(), email: mail.trim(), password });
}
export async function login(loginValue, password) {
  await call('/auth/login', { login: loginValue.trim(), password });
}
export async function logout() {
  await call('/auth/logout');
}
export async function changePassword(current, next) {
  await call('/account/password', { current, password: next });
}
export async function deleteAccount(password) {
  await call('/account/delete', { password });
}

export const getUser = id => db.users[id] || null;
export const userByHandle = h => Object.values(db.users).find(u => u.handleLower === String(h).toLowerCase()) || null;
export const allUsers = () => Object.values(db.users);

export function updateProfile(patch) {
  return call('/profile', patch);
}

function dataUrlToBlob(dataUrl) {
  const [head, body] = dataUrl.split(',');
  const bytes = atob(body);
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = bytes.charCodeAt(i);
  return new Blob([out], { type: head.match(/:(.*?);/)[1] });
}

export async function uploadAvatar(dataUrl) {
  const form = new FormData();
  form.append('avatar', dataUrlToBlob(dataUrl), 'avatar.jpg');
  let res;
  try {
    res = await fetch(API + '/profile/avatar', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf }, body: form });
  } catch {
    throw new Error("You're offline. Check your connection.");
  }
  const data = await parse(res);
  if (data?.state) apply(data.state);
  return data;
}

export const isFollowing = (a, b) => !!a && (db.users[a]?.following || []).includes(b);
export const followingOf = id => (db.users[id]?.following || []).filter(x => db.users[x]);
export const followersOf = id => Object.values(db.users).filter(u => (u.following || []).includes(id)).map(u => u.id);
export const hasBlocked = (a, b) => !!a && !!b && (db.users[a]?.blocks || []).includes(b);
export const hasMuted = (a, b) => !!a && a === uid && db.priv.mutes.includes(b);
export const blockedList = id => (db.users[id]?.blocks || []).filter(x => db.users[x]);
export const mutedList = () => db.priv.mutes.filter(x => db.users[x]);

export function follow(b) {
  if (!uid || b === uid || isFollowing(uid, b)) return;
  write(call(`/users/${b}/follow`));
}
export const unfollow = b => write(call(`/users/${b}/unfollow`));
export const removeFollower = other => write(call(`/users/${other}/remove-follower`));
export const block = b => write(call(`/users/${b}/block`));
export const unblock = b => write(call(`/users/${b}/unblock`));
export const mute = b => write(call(`/users/${b}/mute`));
export const unmute = b => write(call(`/users/${b}/unmute`));

export function canView(p, viewer) {
  if (!p || !db.users[p.author]) return false;
  if (viewer && (hasBlocked(p.author, viewer) || hasBlocked(viewer, p.author))) return false;
  if (p.audience === 'followers' && viewer !== p.author && !isFollowing(viewer, p.author)) return false;
  return true;
}
const hiddenFor = (author, viewer) =>
  !!viewer && author !== viewer && (hasMuted(viewer, author) || hasBlocked(viewer, author) || hasBlocked(author, viewer));

export const getPost = id => db.posts[id] || null;
const TAG_RE = /#([\p{L}\p{N}_]+)/gu;

export async function createPost({ text = '', image = null, audience = 'public', replyTo = null, quoteOf = null, poll = null }) {
  text = text.trim();
  if (!text && !image && !poll && !quoteOf) throw new Error('Your post is empty!');
  if ([...text].length > MAX_LEN) throw new Error('Over 280 characters');
  const data = await call('/posts', { text, image, audience, replyTo, quoteOf, poll });
  return db.posts[data.id] || { id: data.id, replyTo };
}

export async function editPost(id, text) {
  text = text.trim();
  if ([...text].length > MAX_LEN) throw new Error('Over 280 characters');
  await call(`/posts/${id}/update`, { text });
}

export function deletePost(id) {
  delete db.posts[id];
  emit();
  return write(call(`/posts/${id}/delete`));
}

export function togglePin(pid) {
  const on = me().pinned !== pid;
  me().pinned = on ? pid : null;
  emit();
  write(call(`/posts/${pid}/pin`));
  return on;
}

export const hasLiked = (pid, u) => !!u && (db.posts[pid]?.likes || []).includes(u);
export const hasReposted = (pid, u) => !!u && !!(db.posts[pid]?.reposts || {})[u];
export const hasBookmarked = (pid, u) => !!u && u === uid && db.priv.bookmarks.includes(pid);

export function toggleLike(pid) {
  const p = db.posts[pid]; const on = !hasLiked(pid, uid);
  p.likes = on ? [...p.likes, uid] : p.likes.filter(x => x !== uid);
  write(call(`/posts/${pid}/like`));
  return on;
}
export function toggleRepost(pid) {
  const p = db.posts[pid]; const on = !hasReposted(pid, uid);
  p.reposts = { ...p.reposts }; if (on) p.reposts[uid] = Date.now(); else delete p.reposts[uid];
  write(call(`/posts/${pid}/repost`));
  return on;
}
export function toggleBookmark(pid) {
  const on = !hasBookmarked(pid, uid);
  db.priv.bookmarks = on ? [pid, ...db.priv.bookmarks] : db.priv.bookmarks.filter(x => x !== pid);
  write(call(`/posts/${pid}/bookmark`));
  return on;
}
export function vote(pid, idx) {
  const p = db.posts[pid];
  if (!p?.poll || Date.now() > p.poll.endsAt || uid in (p.poll.votes || {})) return;
  p.poll = { ...p.poll, votes: { ...p.poll.votes, [uid]: idx } };
  write(call(`/posts/${pid}/vote`, { option: idx }));
}
export function pollTally(p) {
  const counts = p.poll.options.map(() => 0);
  for (const i of Object.values(p.poll.votes || {})) if (counts[i] !== undefined) counts[i]++;
  return counts;
}

export function counts(pid, viewer) {
  const posts = Object.values(db.posts);
  const p = db.posts[pid] || {};
  return {
    replies: posts.filter(x => x.replyTo === pid && canView(x, viewer)).length,
    quotes: posts.filter(x => x.quoteOf === pid && canView(x, viewer)).length,
    reposts: Object.keys(p.reposts || {}).filter(u => db.users[u]).length,
    likes: (p.likes || []).filter(u => db.users[u]).length,
  };
}
export const likersOf = pid => (db.posts[pid]?.likes || []).filter(u => db.users[u]);
export const repostersOf = pid => Object.keys(db.posts[pid]?.reposts || {}).filter(u => db.users[u]);

function dedupeSort(items) {
  items.sort((a, b) => b.at - a.at);
  const seen = new Set();
  return items.filter(it => (seen.has(it.post.id) ? false : seen.add(it.post.id)));
}

export function timeline(viewer, mode = 'all') {
  const fol = new Set([...(viewer ? followingOf(viewer) : []), viewer]);
  const items = [];
  for (const p of Object.values(db.posts)) {
    if (!canView(p, viewer) || hiddenFor(p.author, viewer)) continue;
    if (!p.replyTo && (mode !== 'following' || fol.has(p.author))) items.push({ kind: 'post', post: p, at: p.createdAt });
    for (const [r, at] of Object.entries(p.reposts || {})) {
      if (r === p.author || !db.users[r] || hiddenFor(r, viewer)) continue;
      if (mode === 'following' && !fol.has(r)) continue;
      items.push({ kind: 'repost', post: p, by: r, at });
    }
  }
  return dedupeSort(items);
}

export function userFeed(id, tab, viewer) {
  const all = Object.values(db.posts);
  const mine = all.filter(p => p.author === id && canView(p, viewer));
  const byNew = (a, b) => b.createdAt - a.createdAt;
  if (tab === 'replies') return mine.filter(p => p.replyTo).sort(byNew).map(post => ({ kind: 'post', post }));
  if (tab === 'media') return mine.filter(p => p.image).sort(byNew).map(post => ({ kind: 'post', post }));
  if (tab === 'likes') return all.filter(p => (p.likes || []).includes(id) && canView(p, viewer)).sort(byNew).map(post => ({ kind: 'post', post }));
  const items = mine.filter(p => !p.replyTo).map(p => ({ kind: 'post', post: p, at: p.createdAt }));
  for (const p of all) {
    const at = (p.reposts || {})[id];
    if (at && p.author !== id && canView(p, viewer)) items.push({ kind: 'repost', post: p, by: id, at });
  }
  const out = dedupeSort(items);
  const pin = db.users[id]?.pinned && db.posts[db.users[id].pinned];
  if (pin && canView(pin, viewer)) return [{ kind: 'pinned', post: pin }, ...out.filter(i => i.post.id !== pin.id)];
  return out;
}

export const repliesTo = (pid, viewer) =>
  Object.values(db.posts).filter(p => p.replyTo === pid && canView(p, viewer) && !hiddenFor(p.author, viewer))
    .sort((a, b) => a.createdAt - b.createdAt);
export const quotesOf = (pid, viewer) =>
  Object.values(db.posts).filter(p => p.quoteOf === pid && canView(p, viewer) && !hiddenFor(p.author, viewer))
    .sort((a, b) => b.createdAt - a.createdAt);
export const bookmarksOf = () => db.priv.bookmarks.map(id => db.posts[id]).filter(p => canView(p, uid));

export function search(q, viewer) {
  q = q.trim().toLowerCase();
  if (!q) return { users: [], posts: [] };
  const users = allUsers().filter(u => !hasBlocked(u.id, viewer) &&
    (u.name.toLowerCase().includes(q) || u.handleLower.includes(q.replace(/^@/, '')) || (u.bio || '').toLowerCase().includes(q)));
  const posts = Object.values(db.posts).filter(p => canView(p, viewer) && !hiddenFor(p.author, viewer) && p.text.toLowerCase().includes(q))
    .sort((a, b) => b.createdAt - a.createdAt);
  return { users, posts };
}

export function trends(viewer, n = 8) {
  const c = new Map();
  const weekAgo = Date.now() - 7 * 864e5;
  for (const p of Object.values(db.posts)) {
    if (!canView(p, viewer) || p.createdAt < weekAgo) continue;
    for (const [, t] of p.text.matchAll(TAG_RE)) c.set(t, (c.get(t) || 0) + 1);
  }
  return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([tag, count]) => ({ tag, count }));
}

export function suggestions(viewer, n = 3) {
  return allUsers().filter(u => u.id !== viewer && !isFollowing(viewer, u.id) && !hasBlocked(viewer, u.id) && !hasBlocked(u.id, viewer))
    .sort((a, b) => followersOf(b.id).length - followersOf(a.id).length).slice(0, n);
}

export const notificationsOf = () => db.notifications.filter(n => db.users[n.from] && !hasBlocked(uid, n.from) && !hasMuted(uid, n.from));
export const unreadCount = () => notificationsOf().filter(n => !n.read).length;
export function markAllRead() {
  if (!db.notifications.some(n => !n.read)) return;
  db.notifications.forEach(n => (n.read = true));
  write(call('/notifications/read'));
}

let overview = null;
let overviewAt = 0;
let overviewLoading = false;
const OVERVIEW_TTL = 15000;

export const adminOverview = () => overview;

export async function loadOverview() {
  overviewLoading = true;
  try {
    const res = await fetch(API + '/admin/overview', { credentials: 'same-origin', cache: 'no-cache' });
    overview = (await parse(res)).overview;
    overviewAt = Date.now();
    emit();
  } finally {
    overviewLoading = false;
  }
}

export function ensureOverview() {
  if (!overviewLoading && Date.now() - overviewAt > OVERVIEW_TTL) loadOverview().catch(e => errorFn(e));
}

async function adminCall(path, body) {
  const data = await call(path, body);
  if (data?.overview) { overview = data.overview; overviewAt = Date.now(); }
  emit();
  return data;
}

export const setRole = (id, role) => adminCall(`/admin/users/${id}/role`, { role });
export const suspendUser = id => adminCall(`/admin/users/${id}/suspend`);
export const unsuspendUser = id => adminCall(`/admin/users/${id}/unsuspend`);
export const adminDeleteUser = id => adminCall(`/admin/users/${id}/delete`);
export async function moderatePost(id) {
  await call(`/posts/${id}/delete`);
  await loadOverview();
}
