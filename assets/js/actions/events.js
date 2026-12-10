import * as S from '../core/api.js';
import { go, render, setAuthBusy, stopGuestBrowsing } from '../core/router.js';
import { toast, closeMenu, closeModal, modalOpen, readImage } from '../lib/ui.js';
import { openComposer, updateComposer, submitCompose, showComposerImage } from '../components/composer.js';
import { setAdminFilter, matchesFilter } from '../views/admin.js';
import { ACTIONS } from './actions.js';

const waitFor = (check, ms = 8000) => new Promise(resolve => {
  const start = Date.now();
  (function poll() { if (check() || Date.now() - start > ms) resolve(); else setTimeout(poll, 80); })();
});

function onClick(e) {
  if (!e.target.closest('.popover')) closeMenu();
  if (e.target.matches('[data-backdrop]')) return closeModal();
  const action = e.target.closest('[data-act]');
  if (action && !action.disabled) {
    e.preventDefault();
    e.stopPropagation();
    return ACTIONS[action.dataset.act]?.(action, e);
  }
  const card = e.target.closest('[data-open]');
  if (card && !e.target.closest('a, button, input, textarea, label, select, .poll')) {
    if (getSelection()?.toString()) return;
    if (modalOpen()) closeModal();
    go(card.dataset.open);
  }
}

function onKeydown(e) {
  if (e.key === 'Escape') { closeMenu(); if (modalOpen()) closeModal(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    const form = e.target.closest?.('form[data-form=compose]');
    if (form && !form.querySelector('[type=submit]').disabled) submitCompose(form);
  }
  if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.target.closest('input, textarea, select') && !modalOpen() && S.me()) {
    e.preventDefault();
    openComposer({});
  }
}

function onInput(e) {
  const form = e.target.closest('form[data-form=compose]');
  if (form) updateComposer(form);
  if (e.target.matches('[data-edit-text]')) {
    const left = S.MAX_LEN - [...e.target.value].length;
    const count = e.target.form.querySelector('.edit-count');
    count.textContent = `${left} characters left`;
    count.classList.toggle('over', left < 0);
  }
  if (e.target.matches('[data-admin-filter]')) {
    setAdminFilter(e.target.value);
    document.querySelectorAll('.admin-table tr[data-filter]').forEach(row => { row.hidden = !matchesFilter(row.dataset.filter); });
  }
}

async function onChange(e) {
  const input = e.target;
  if (input.matches('[data-img]') && input.files[0]) {
    try { showComposerImage(input.closest('form'), await readImage(input.files[0])); }
    catch (err) { toast(err.message, 'err'); }
    input.value = '';
  }
  if (input.matches('[data-avatar]') && input.files[0]) {
    try { await S.uploadAvatar(await readImage(input.files[0], 320)); toast('Photo updated 📸'); }
    catch (err) { toast(err.message, 'err'); }
    input.value = '';
  }
  if (input.matches('[data-role-select]')) {
    const u = S.getUser(input.dataset.uid);
    input.disabled = true;
    try { await S.setRole(input.dataset.uid, input.value); toast(`@${u.handle} is now ${input.value === 'user' ? 'a user' : 'a ' + input.value}`, 'ok'); }
    catch (err) { toast(err.message, 'err'); render(true); }
  }
}

async function saveProfile(form) {
  const d = Object.fromEntries(new FormData(form));
  if (!d.name.trim()) return toast('Name can’t be empty', 'err');
  document.activeElement?.blur();
  try {
    await S.updateProfile({ name: d.name.trim(), bio: d.bio.trim(), location: d.location.trim(), website: d.website.trim(), color: d.color });
    toast('Saved ✅', 'ok');
  } catch (err) { toast(err.message, 'err'); }
}

async function withFormErrors(form, task) {
  const error = form.querySelector('.form-err');
  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  error.textContent = '';
  try { await task(Object.fromEntries(new FormData(form))); }
  catch (err) { error.textContent = err.message; }
  finally { button.disabled = false; }
}

async function authenticate(form, kind) {
  setAuthBusy(true);
  try {
    await withFormErrors(form, async d => {
      if (kind === 'signup') await S.signup(d); else await S.login(d.login, d.password);
      stopGuestBrowsing();
      await waitFor(() => S.me());
      toast(kind === 'login' ? `Welcome back, ${S.me().name} 👋` : `Welcome, ${S.me().name} 🎉`, 'ok');
      document.activeElement?.blur();
      go('#/home');
      render();
      if (kind === 'signup') setTimeout(() => openComposer({}), 500);
    });
  } finally {
    setAuthBusy(false);
  }
}

const SUBMITS = {
  compose: form => submitCompose(form),
  editPost: form => withFormErrors(form, async d => {
    await S.editPost(form.dataset.id, d.text);
    closeModal();
    toast('Post updated ✏️', 'ok');
  }),
  search: form => { const q = form.q.value.trim(); if (q) go('#/explore?q=' + encodeURIComponent(q)); },
  profile: form => saveProfile(form),
  login: form => authenticate(form, 'login'),
  signup: form => authenticate(form, 'signup'),
  password: form => withFormErrors(form, async d => {
    await S.changePassword(d.current, d.password);
    form.reset();
    toast('Password changed 🔒', 'ok');
  }),
  deleteAccount: form => withFormErrors(form, async d => {
    await S.deleteAccount(d.password);
    closeModal();
    stopGuestBrowsing();
    toast('Your account was deleted. Goodbye 👋');
    go('#/login');
    render();
  }),
};

function onSubmit(e) {
  const form = e.target;
  const handler = SUBMITS[form.dataset.form];
  if (!handler) return;
  e.preventDefault();
  handler(form);
}

export function bindEvents() {
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeydown);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('submit', onSubmit);
}
