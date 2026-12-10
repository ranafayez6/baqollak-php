import * as S from '../core/api.js';
import { I } from '../lib/icons.js';
import { $$, esc, num, timeAgo, fullDate, richText, avatar } from '../lib/ui.js';
import { plural, userExists, roleBadge } from './common.js';

const seen = new Set();
export const markSeen = id => seen.add(id);

function context(item, vid) {
  if (item.kind === 'repost') {
    const by = S.getUser(item.by);
    return `<div class="post-ctx">${I.repost}<a href="#/u/${esc(by.handle)}">${by.id === vid ? 'You' : esc(by.name)}</a>&nbsp;reposted</div>`;
  }
  return item.kind === 'pinned' ? `<div class="post-ctx">${I.pin} Pinned</div>` : '';
}

function replyLine(p) {
  const parent = S.getPost(p.replyTo);
  const author = parent && S.getUser(parent.author);
  return `<div class="reply-line">Replying to ${author ? `<a href="#/u/${esc(author.handle)}">@${esc(author.handle)}</a>` : '<span>a deleted post</span>'}</div>`;
}

function actions(p, c, vid) {
  const liked = S.hasLiked(p.id, vid), reposted = S.hasReposted(p.id, vid), saved = S.hasBookmarked(p.id, vid);
  const followersOnly = p.audience === 'followers';
  return `
    <footer class="post-actions">
      <button class="act act-reply" data-act="reply" data-id="${p.id}" aria-label="Reply">${I.reply}<span>${c.replies ? num(c.replies) : ''}</span></button>
      <button class="act act-repost ${reposted ? 'on' : ''}" data-act="repostMenu" data-id="${p.id}" aria-label="Repost" ${followersOnly ? 'disabled title="Followers-only posts can’t be reposted"' : ''}>${I.repost}<span>${c.reposts + c.quotes ? num(c.reposts + c.quotes) : ''}</span></button>
      <button class="act act-like ${liked ? 'on' : ''}" data-act="like" data-id="${p.id}" aria-label="Like" aria-pressed="${liked}">${liked ? I.heartFill : I.heart}<span>${c.likes ? num(c.likes) : ''}</span></button>
      <button class="act act-bm ${saved ? 'on' : ''}" data-act="bookmark" data-id="${p.id}" aria-label="Bookmark">${saved ? I.bookmarkFill : I.bookmark}</button>
      <button class="act act-share" data-act="share" data-id="${p.id}" aria-label="Share">${I.share}</button>
    </footer>`;
}

function stats(p, c) {
  const word = (n, one, many) => (n === 1 ? one : many);
  return `
    <div class="post-time">${fullDate(p.createdAt)}${p.audience === 'followers' ? ` · ${I.lock} Followers only` : ''}${p.editedAt ? ` · ${I.pen} Edited ${fullDate(p.editedAt)}` : ''}</div>
    <div class="post-stats">
      <a href="#/post/${p.id}/reposts"><b>${num(c.reposts)}</b> ${word(c.reposts, 'Repost', 'Reposts')}</a>
      <a href="#/post/${p.id}/quotes"><b>${num(c.quotes)}</b> ${word(c.quotes, 'Quote', 'Quotes')}</a>
      <a href="#/post/${p.id}/likes"><b>${num(c.likes)}</b> ${word(c.likes, 'Like', 'Likes')}</a>
      <a href="#/post/${p.id}"><b>${num(c.replies)}</b> ${word(c.replies, 'Reply', 'Replies')}</a>
    </div>`;
}

export function quoteEmbed(qid, vid) {
  const q = S.getPost(qid);
  if (!q) return `<div class="quote-embed gone">This post was deleted 🫥</div>`;
  if (!S.canView(q, vid)) return `<div class="quote-embed gone">${I.lock} This post isn’t available to you</div>`;
  const a = S.getUser(q.author);
  return `<div class="quote-embed" data-open="#/post/${q.id}" style="--vibe:${esc(a.color)}">
    <div class="qe-head">${avatar(a, 'xs', false)}<b dir="auto">${esc(a.name)}</b><span class="phandle">@${esc(a.handle)}</span><span class="dot">·</span><span>${timeAgo(q.createdAt)}</span></div>
    ${q.text ? `<div class="post-text" dir="auto">${richText(q.text, userExists)}</div>` : ''}
    ${q.image ? `<div class="post-img sm"><img src="${esc(q.image)}" alt="" loading="lazy"></div>` : ''}
  </div>`;
}

export function pollView(p, vid) {
  const tally = S.pollTally(p);
  const total = tally.reduce((sum, n) => sum + n, 0);
  const myVote = vid ? (p.poll.votes || {})[vid] : undefined;
  const ended = Date.now() > p.poll.endsAt;
  const showResults = myVote !== undefined || ended || !vid || vid === p.author;
  const left = p.poll.endsAt - Date.now();
  const leftText = ended ? 'Final results' : left > 36e5 ? `${Math.ceil(left / 36e5)}h left` : `${Math.ceil(left / 6e4)}m left`;
  return `<div class="poll">${p.poll.options.map((text, i) => {
    const pct = total ? Math.round((tally[i] / total) * 100) : 0;
    const mine = myVote === i;
    return showResults
      ? `<div class="poll-res ${mine ? 'mine' : ''}"><span class="bar" style="width:${pct}%"></span><span class="lbl" dir="auto">${esc(text)} ${mine ? I.check : ''}</span><b>${pct}%</b></div>`
      : `<button class="poll-opt" data-act="vote" data-id="${p.id}" data-i="${i}" dir="auto">${esc(text)}</button>`;
  }).join('')}<small class="muted">${plural(total, 'vote')} · ${leftText}</small></div>`;
}

export function postCard(item, meU, opts = {}) {
  const p = item.post || item;
  const a = S.getUser(p.author);
  if (!a) return '';
  const vid = meU?.id || null;
  const c = S.counts(p.id, vid);
  const big = !!opts.big;
  const fresh = !seen.has(p.id) && !opts.noActions;
  const classes = ['post', big && 'post-big', opts.thread && 'in-thread', fresh && 'fresh'].filter(Boolean).join(' ');
  return `
  <article class="${classes}" style="--vibe:${esc(a.color)}" ${big ? '' : `data-open="#/post/${p.id}"`} data-pid="${p.id}">
    ${context(item, vid)}
    <div class="post-grid">
      <div class="post-av">${avatar(a)}${opts.thread ? '<span class="thread-line"></span>' : ''}</div>
      <div class="post-body">
        <header class="post-head">
          <a class="pname" href="#/u/${esc(a.handle)}" dir="auto">${esc(a.name)}</a>${a.verified ? I.verified : ''}${roleBadge(a)}
          <span class="phandle">@${esc(a.handle)}</span>
          ${big ? '' : `<span class="dot">·</span><time datetime="${new Date(p.createdAt).toISOString()}" title="${esc(fullDate(p.createdAt))}">${timeAgo(p.createdAt)}</time>`}
          ${p.editedAt && !big ? `<span class="edited-tag" title="Edited ${esc(fullDate(p.editedAt))}">· edited</span>` : ''}
          ${p.audience === 'followers' ? `<span class="aud-tag" title="Followers only">${I.lock}</span>` : ''}
          <button class="act more" data-act="postMenu" data-id="${p.id}" aria-label="More options">${I.more}</button>
        </header>
        ${p.replyTo && !opts.hideReplyLine ? replyLine(p) : ''}
        ${p.text ? `<div class="post-text" dir="auto">${richText(p.text, userExists)}</div>` : ''}
        ${p.image ? `<div class="post-img"><img src="${esc(p.image)}" alt="Attached image" loading="lazy"></div>` : ''}
        ${p.poll ? pollView(p, vid) : ''}
        ${p.quoteOf && !opts.noQuote ? quoteEmbed(p.quoteOf, vid) : ''}
        ${big ? stats(p, c) : ''}
        ${opts.noActions ? '' : actions(p, c, vid)}
      </div>
    </div>
  </article>`;
}

export function updatePostButtons(pid) {
  const vid = S.meId();
  const c = S.counts(pid, vid);
  const liked = S.hasLiked(pid, vid), reposted = S.hasReposted(pid, vid), saved = S.hasBookmarked(pid, vid);
  $$(`[data-act=like][data-id="${pid}"]`).forEach(b => {
    b.classList.toggle('on', liked);
    b.setAttribute('aria-pressed', liked);
    b.innerHTML = (liked ? I.heartFill : I.heart) + `<span>${c.likes ? num(c.likes) : ''}</span>`;
  });
  $$(`[data-act=repostMenu][data-id="${pid}"]`).forEach(b => {
    b.classList.toggle('on', reposted);
    b.querySelector('span').textContent = c.reposts + c.quotes ? num(c.reposts + c.quotes) : '';
  });
  $$(`[data-act=bookmark][data-id="${pid}"]`).forEach(b => {
    b.classList.toggle('on', saved);
    b.innerHTML = saved ? I.bookmarkFill : I.bookmark;
  });
}
