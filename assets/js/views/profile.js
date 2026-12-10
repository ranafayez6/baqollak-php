import * as S from '../core/api.js';
import { I } from '../lib/icons.js';
import { esc, num, monthYear, richText, avatar } from '../lib/ui.js';
import { pageHeader, tabs, feedList, plural, notFound, userExists, roleBadge } from '../components/common.js';
import { userRow } from '../components/user-row.js';

function profileButtons(u, vid) {
  if (vid === u.id) return `<a class="btn btn-ghost" href="#/settings">${I.pen} Edit profile</a>`;
  if (!vid) return `<a class="btn btn-ink" href="#/login">Follow</a>`;
  const more = `<button class="icon-btn bordered" data-act="userMenu" data-uid="${u.id}" aria-label="More options">${I.more}</button>`;
  if (S.hasBlocked(vid, u.id)) return more + `<button class="btn btn-danger" data-act="unblock" data-uid="${u.id}">Unblock</button>`;
  if (S.hasBlocked(u.id, vid)) return more;
  return more + (S.isFollowing(vid, u.id)
    ? `<button class="btn btn-ghost following" data-act="unfollow" data-uid="${u.id}"><span class="t1">Following</span><span class="t2">Unfollow</span></button>`
    : `<button class="btn btn-ink" data-act="follow" data-uid="${u.id}">${I.userPlus} Follow</button>`);
}

function profileBody(u, tab, meU) {
  const vid = meU?.id || null;
  if (S.hasBlocked(u.id, vid)) return `<div class="empty">${I.block}<br>@${esc(u.handle)} blocked you. You can’t see their posts.</div>`;
  if (S.hasBlocked(vid, u.id)) return `<div class="empty">${I.block}<br>You blocked @${esc(u.handle)}.<br><small>Unblock to see their posts.</small></div>`;
  const items = S.userFeed(u.id, tab, vid);
  const h = esc(u.handle);
  const tabBar = tabs([['posts', 'Posts', `#/u/${h}`], ['replies', 'Replies', `#/u/${h}?tab=replies`], ['media', 'Media', `#/u/${h}?tab=media`], ['likes', 'Likes', `#/u/${h}?tab=likes`]], tab);
  if (tab === 'media' && items.length) {
    return tabBar + `<div class="media-grid">${items.map(it => `<a href="#/post/${it.post.id}"><img src="${esc(it.post.image)}" alt="" loading="lazy"></a>`).join('')}</div>`;
  }
  return tabBar + feedList(items, meU, vid === u.id ? 'Nothing here yet ✨' : 'Nothing to see here yet');
}

function followList(u, which, meU) {
  const vid = meU?.id;
  const ids = which === 'followers' ? S.followersOf(u.id) : S.followingOf(u.id);
  const ownFollowers = vid === u.id && which === 'followers';
  document.title = `${which === 'followers' ? 'Followers' : 'Following'} · ${u.name} · بقولك ايه`;
  const rows = ids.map(id => userRow(S.getUser(id), meU, ownFollowers
    ? `<button class="btn btn-ghost btn-sm" data-act="removeFollower" data-uid="${id}" title="Remove this follower">${I.userMinus} Remove</button>`
    : '')).join('');
  return `${pageHeader(esc(u.name), '@' + esc(u.handle), true)}
    ${tabs([['followers', 'Followers', `#/u/${u.handle}/followers`], ['following', 'Following', `#/u/${u.handle}/following`]], which)}
    ${rows || `<div class="empty">${which === 'followers' ? 'No followers yet' : 'Not following anyone yet'}</div>`}`;
}

export function profileView(r, meU) {
  const u = S.userByHandle(r.parts[1] || '');
  if (!u) return notFound('This account doesn’t exist');
  const sub = r.parts[2];
  if (sub === 'followers' || sub === 'following') return followList(u, sub, meU);

  const vid = meU?.id || null;
  const tab = ['replies', 'media', 'likes'].includes(r.q.get('tab')) ? r.q.get('tab') : 'posts';
  const followers = S.followersOf(u.id).length;
  const following = S.followingOf(u.id).length;
  const postCount = S.userFeed(u.id, 'posts', vid).filter(i => i.kind !== 'repost').length;
  const followsMe = vid && vid !== u.id && S.isFollowing(u.id, vid);
  const website = u.website ? (/^https?:/.test(u.website) ? u.website : 'https://' + u.website) : '';
  document.title = `${u.name} (@${u.handle}) · بقولك ايه`;

  return `${pageHeader(esc(u.name), plural(postCount, 'post'), true)}
    <section class="profile" style="--vibe:${esc(u.color)}">
      <div class="banner"><span class="b1"></span><span class="b2"></span><span class="b3"></span></div>
      <div class="profile-top">${avatar(u, 'xl', false)}<div class="row">${profileButtons(u, vid)}</div></div>
      <h1 class="pname-big" dir="auto">${esc(u.name)} ${u.verified ? I.verified : ''}${roleBadge(u)}</h1>
      <div class="phandle">@${esc(u.handle)} ${followsMe ? '<span class="chip">Follows you</span>' : ''} ${S.hasMuted(vid, u.id) ? '<span class="chip warn">Muted</span>' : ''} ${u.suspended ? '<span class="chip danger">Suspended</span>' : ''}</div>
      ${u.bio ? `<p class="bio" dir="auto">${richText(u.bio, userExists)}</p>` : ''}
      <div class="meta">
        ${u.location ? `<span dir="auto">${I.location}${esc(u.location)}</span>` : ''}
        ${website ? `<a href="${esc(website)}" target="_blank" rel="noopener noreferrer">${I.link}${esc(u.website.replace(/^https?:\/\//, ''))}</a>` : ''}
        <span>${I.calendar}Joined ${monthYear(u.joined)}</span>
      </div>
      <div class="counts">
        <a href="#/u/${esc(u.handle)}/following"><b>${num(following)}</b> Following</a>
        <a href="#/u/${esc(u.handle)}/followers"><b>${num(followers)}</b> ${followers === 1 ? 'Follower' : 'Followers'}</a>
      </div>
    </section>
    ${profileBody(u, tab, meU)}`;
}
