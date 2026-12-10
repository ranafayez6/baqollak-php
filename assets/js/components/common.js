import * as S from '../core/api.js';
import { I, LOGO } from '../lib/icons.js';
import { num } from '../lib/ui.js';
import { postCard } from './post-card.js';

export const userExists = handle => !!S.userByHandle(handle);

export const roleBadge = u =>
  u && (u.role === 'admin' || u.role === 'moderator')
    ? `<span class="role-badge role-${u.role}" title="${u.role === 'admin' ? 'Administrator' : 'Moderator'}">${u.role === 'admin' ? 'Admin' : 'Mod'}</span>`
    : '';

export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;

export const pageHeader = (title, sub = '', back = false) =>
  `<header class="page-head">${back ? `<button class="icon-btn" data-act="back" aria-label="Back">${I.back}</button>` : ''}<div><h2 dir="auto">${title}</h2>${sub ? `<small>${sub}</small>` : ''}</div></header>`;

export const tabs = (list, active) =>
  `<div class="tabs" role="tablist">${list.map(([key, label, href]) => `<a role="tab" href="${href}" class="${key === active ? 'on' : ''}" aria-selected="${key === active}">${label}</a>`).join('')}</div>`;

export const feedList = (items, meU, empty) =>
  items.length ? items.map(item => postCard(item, meU)).join('') : `<div class="empty">${empty}</div>`;

export const notFound = (message = 'This page doesn’t exist') =>
  `${pageHeader('Nothing here', '', true)}<div class="empty big-empty">${LOGO}<p>${message}</p><a class="btn btn-primary" href="#/home">Back home</a></div>`;
