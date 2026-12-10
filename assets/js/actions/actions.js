import * as S from '../core/api.js';
import { route, go, render, refresh, startGuestBrowsing, stopGuestBrowsing } from '../core/router.js';
import { setTheme } from '../core/theme.js';
import { promptInstall } from '../core/pwa.js';
import { I } from '../lib/icons.js';
import { $$, esc, toast, openModal, closeModal, confirmBox, menu } from '../lib/ui.js';
import { updatePostButtons } from '../components/post-card.js';
import { openComposer, requireLogin, updateComposer, clearComposerImage } from '../components/composer.js';

const baseURL = () => location.href.split('#')[0];
const postURL = pid => baseURL() + '#/post/' + pid;

async function shareLink(url, title = 'بقولك ايه') {
  if (navigator.share) {
    try { await navigator.share({ title, url }); } catch { }
    return;
  }
  copyLink(url);
}

async function copyLink(url) {
  try { await navigator.clipboard.writeText(url); toast('Link copied 🔗'); } catch { toast(url); }
}

async function removeFollower(uid) {
  const u = S.getUser(uid);
  if (await confirmBox({ title: `Remove @${u.handle}?`, body: 'They won’t be notified, and they can follow you again later.', ok: 'Remove' })) {
    S.removeFollower(u.id);
    toast('Follower removed');
  }
}

async function block(u) {
  if (await confirmBox({ title: `Block @${u.handle}?`, body: 'They won’t be able to see your posts or follow you, and you’ll unfollow each other.', ok: 'Block', danger: true })) {
    S.block(u.id);
    toast(`Blocked @${u.handle} 🚫`);
  }
}

function userMenuItems(u) {
  const vid = S.meId();
  if (!vid || !u || u.id === vid) return [];
  const items = [];
  if (S.isFollowing(u.id, vid)) {
    items.push({ icon: I.userMinus, label: `Remove @${u.handle} as follower`, fn: () => removeFollower(u.id) });
  }
  items.push(S.hasMuted(vid, u.id)
    ? { icon: I.mute, label: `Unmute @${u.handle}`, fn: () => { S.unmute(u.id); toast('Unmuted 🔊'); } }
    : { icon: I.mute, label: `Mute @${u.handle}`, fn: () => { S.mute(u.id); toast(`Muted @${u.handle} 🔇`); } });
  items.push(S.hasBlocked(vid, u.id)
    ? { icon: I.block, label: `Unblock @${u.handle}`, fn: () => { S.unblock(u.id); toast('Unblocked'); } }
    : { icon: I.block, label: `Block @${u.handle}`, danger: true, fn: () => block(u) });
  return items;
}

function openEditPost(pid) {
  const p = S.getPost(pid);
  openModal(`<div class="confirm edit-post">
    <h3>${I.pen} Edit post</h3>
    <form data-form="editPost" data-id="${p.id}" class="stack" novalidate>
      <label class="field"><span class="sr-only">Post text</span><textarea name="text" rows="5" dir="auto" data-edit-text>${esc(p.text)}</textarea></label>
      <p class="form-err" role="alert"></p>
      <div class="row-end"><small class="muted edit-count" aria-live="polite">${S.MAX_LEN - [...p.text].length} characters left</small>
        <button type="button" class="btn btn-ghost" data-act="closeModal">Cancel</button>
        <button class="btn btn-primary" type="submit">Save</button></div>
    </form>
  </div>`);
}

async function moderatePost(pid, afterDelete) {
  if (!await confirmBox({ title: 'Remove this post?', body: 'You are removing someone else’s post as a moderator. It will disappear for everyone.', ok: 'Remove', danger: true })) return;
  try {
    await S.moderatePost(pid);
    toast('Post removed 🛡️');
    afterDelete?.();
  } catch (e) { toast(e.message, 'err'); }
}

function postMenuItems(pid) {
  const p = S.getPost(pid);
  const vid = S.meId();
  const items = [{ icon: I.link, label: 'Copy link', fn: () => copyLink(postURL(pid)) }];
  if (vid && vid === p.author) {
    items.push({ icon: I.pen, label: 'Edit post', fn: () => openEditPost(pid) });
    if (!p.replyTo) {
      items.unshift({
        icon: I.pin,
        label: S.me().pinned === pid ? 'Unpin from profile' : 'Pin to profile',
        fn: () => toast(S.togglePin(pid) ? 'Pinned 📌' : 'Unpinned'),
      });
    }
    items.push({
      icon: I.trash, label: 'Delete post', danger: true, fn: async () => {
        if (!await confirmBox({ title: 'Delete post?', body: 'This can’t be undone, and it’ll disappear for everyone.', ok: 'Delete', danger: true })) return;
        S.deletePost(pid);
        toast('Deleted 🗑️');
        const r = route();
        if (r.parts[0] === 'post' && r.parts[1] === pid) go('#/home'); else refresh();
      },
    });
  } else if (vid) {
    items.push(...userMenuItems(S.getUser(p.author)));
    if (S.can('posts.moderate')) {
      items.push({
        icon: I.shield, label: 'Remove post (moderator)', danger: true, fn: () => moderatePost(pid, () => {
          const r = route();
          if (r.parts[0] === 'post' && r.parts[1] === pid) go('#/home'); else refresh();
        }),
      });
    }
  }
  return items;
}

async function logout() {
  await S.logout().catch(e => toast(e.message, 'err'));
  stopGuestBrowsing();
  toast('See you soon 👋');
  go('#/login');
  render();
}

function openDeleteAccount() {
  openModal(`<div class="confirm">
    <h3>Delete your account?</h3>
    <p>Everything you posted will be removed for everyone. Type your password to confirm.</p>
    <form data-form="deleteAccount" class="stack" novalidate>
      <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
      <p class="form-err" role="alert"></p>
      <div class="row-end"><button type="button" class="btn btn-ghost" data-act="closeModal">Cancel</button><button class="btn btn-danger" type="submit">Delete forever</button></div>
    </form>
  </div>`, 'modal-sm');
}

export const ACTIONS = {
  compose: () => openComposer({}),
  closeModal: () => closeModal(),
  back: () => (history.length > 1 ? history.back() : go('#/home')),
  reply: el => openComposer({ replyTo: el.dataset.id }),
  like: el => {
    if (!requireLogin()) return;
    const on = S.toggleLike(el.dataset.id);
    updatePostButtons(el.dataset.id);
    if (on) $$(`[data-act=like][data-id="${el.dataset.id}"]`).forEach(b => b.classList.add('pop'));
  },
  bookmark: el => {
    if (!requireLogin()) return;
    const on = S.toggleBookmark(el.dataset.id);
    updatePostButtons(el.dataset.id);
    toast(on ? 'Saved to bookmarks 📌' : 'Removed from bookmarks');
  },
  repostMenu: el => {
    if (!requireLogin()) return;
    const pid = el.dataset.id;
    menu(el, [
      {
        icon: I.repost,
        label: S.hasReposted(pid, S.meId()) ? 'Undo repost' : 'Repost',
        fn: () => { const on = S.toggleRepost(pid); updatePostButtons(pid); toast(on ? 'Reposted 🔁' : 'Repost removed'); },
      },
      { icon: I.quote, label: 'Quote', fn: () => openComposer({ quoteOf: pid }) },
    ]);
  },
  share: el => (el.dataset.id ? shareLink(postURL(el.dataset.id)) : shareLink(baseURL(), 'Join me on بقولك ايه')),
  vote: el => { if (!requireLogin()) return; S.vote(el.dataset.id, +el.dataset.i); refresh(); },
  postMenu: el => menu(el, postMenuItems(el.dataset.id)),
  userMenu: el => menu(el, userMenuItems(S.getUser(el.dataset.uid))),
  follow: el => { if (!requireLogin()) return; S.follow(el.dataset.uid); toast(`Following ${S.getUser(el.dataset.uid).name} ✨`); },
  unfollow: el => S.unfollow(el.dataset.uid),
  unmute: el => { S.unmute(el.dataset.uid); toast('Unmuted 🔊'); },
  unblock: el => { S.unblock(el.dataset.uid); toast('Unblocked'); },
  removeFollower: el => removeFollower(el.dataset.uid),
  togglePoll: el => {
    const form = el.closest('form');
    const box = form.querySelector('.composer-poll');
    box.hidden = !box.hidden;
    el.classList.toggle('on', !box.hidden);
    if (!box.hidden) { clearComposerImage(form); box.querySelector('input').focus(); }
    updateComposer(form);
  },
  audience: el => {
    const form = el.closest('form');
    const toPublic = form.dataset.aud !== 'public';
    form.dataset.aud = toPublic ? 'public' : 'followers';
    el.innerHTML = toPublic ? `${I.globe}<span>Everyone</span>` : `${I.lock}<span>Followers only</span>`;
    el.classList.toggle('on', !toPublic);
  },
  removeImg: el => clearComposerImage(el.closest('form')),
  theme: el => { setTheme(el.dataset.v); refresh(); },
  install: () => promptInstall(),
  logout,
  deleteAccount: () => openDeleteAccount(),
  removeAvatar: () => S.updateProfile({ avatar: null }).catch(e => toast(e.message, 'err')),
  meMenu: el => menu(el, [
    { icon: I.user, label: 'Profile', fn: () => go('#/u/' + S.me().handle) },
    { icon: I.bookmark, label: 'Bookmarks', fn: () => go('#/bookmarks') },
    { icon: I.settings, label: 'Settings', fn: () => go('#/settings') },
    ...(S.can('dashboard.view') ? [{ icon: I.shield, label: 'Dashboard', fn: () => go('#/admin') }] : []),
    { icon: I.logout, label: `Log out @${S.me().handle}`, danger: true, fn: logout },
  ]),
  guest: () => { startGuestBrowsing(); go('#/home'); render(); },
  adminSuspend: async el => {
    const u = S.getUser(el.dataset.uid);
    if (!await confirmBox({ title: `Suspend @${u.handle}?`, body: 'They will be signed out, can’t log in, and their posts will be hidden until you restore the account.', ok: 'Suspend', danger: true })) return;
    S.suspendUser(u.id).then(() => toast(`@${u.handle} suspended`)).catch(e => toast(e.message, 'err'));
  },
  adminUnsuspend: el => {
    const u = S.getUser(el.dataset.uid);
    S.unsuspendUser(u.id).then(() => toast(`@${u.handle} restored ✅`, 'ok')).catch(e => toast(e.message, 'err'));
  },
  adminDeleteUser: async el => {
    const u = S.getUser(el.dataset.uid);
    if (!await confirmBox({ title: `Delete @${u.handle}?`, body: 'This permanently deletes the account with all of its posts, likes and followers. It can’t be undone.', ok: 'Delete account', danger: true })) return;
    S.adminDeleteUser(u.id).then(() => toast('Account deleted 🗑️')).catch(e => toast(e.message, 'err'));
  },
  adminDeletePost: el => moderatePost(el.dataset.id, () => refresh()),
};
