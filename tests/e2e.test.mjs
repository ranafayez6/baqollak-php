import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Browser, findBrowser } from './helpers/browser.mjs';
import { BASE_URL, uniqueName } from './helpers/api-client.mjs';

const skip = findBrowser() ? false : 'No Chrome/Edge installed (set BROWSER_PATH)';
const VIEWPORTS = [
  { name: 'phone', width: 360, height: 740, mobile: true },
  { name: 'large phone', width: 430, height: 932, mobile: true },
  { name: 'tablet', width: 768, height: 1024, mobile: true },
  { name: 'laptop', width: 1366, height: 860, mobile: false },
  { name: 'desktop', width: 1920, height: 1080, mobile: false },
];
const PUBLIC_PAGES = ['#/login', '#/signup', '#/home', '#/explore', '#/explore?q=%23art', '#/u/nour_draws', '#/u/nour_draws/followers', '#/post/2', '#/post/2/likes'];
const PRIVATE_PAGES = ['#/home?tab=following', '#/notifications', '#/bookmarks', '#/settings'];

const LAYOUT_PROBE = `(() => {
  const vw = document.documentElement.clientWidth;
  const overflow = document.documentElement.scrollWidth - vw;
  const tooWide = [...document.querySelectorAll('body *')]
    .filter(el => !el.closest('.ticker, [hidden]') && el.getBoundingClientRect().right > vw + 1 && getComputedStyle(el).position !== 'fixed')
    .map(el => el.className || el.tagName).slice(0, 3);
  const smallInputs = vw < 700 ? [...document.querySelectorAll('input:not([type=file]):not([type=radio]), textarea, select')]
    .filter(el => el.offsetParent && parseFloat(getComputedStyle(el).fontSize) < 16).map(el => el.name) : [];
  return { overflow, tooWide, smallInputs, rendered: !!document.querySelector('#main, .auth') };
})()`;

let browser;

async function loginThroughForm(login, password) {
  await browser.open(BASE_URL + '#/login');
  await browser.waitFor(`!!document.querySelector('form[data-form=login]')`);
  await browser.type('form[data-form=login] input[name=login]', login);
  await browser.type('form[data-form=login] input[name=password]', password);
  await browser.click('form[data-form=login] button[type=submit]');
  await browser.waitFor(`location.hash === '#/home' && !!document.querySelector('.feed')`);
}

async function logoutThroughUi() {
  await browser.eval(`(async () => { const S = await import('./assets/js/core/api.js'); if (S.me()) await S.logout(); sessionStorage.removeItem('bk_guest'); })()`);
}

describe('End-to-end (browser)', { skip }, () => {
  before(async () => { browser = await Browser.launch(); });
  after(async () => { await browser?.close(); });

  for (const vp of VIEWPORTS) {
    it(`guest pages fit the screen on ${vp.name} (${vp.width}px)`, async () => {
      await browser.viewport(vp.width, vp.height, vp.mobile);
      await browser.open(BASE_URL + '#/login');
      await logoutThroughUi();
      await browser.eval(`sessionStorage.setItem('bk_guest', '1')`);
      for (const page of PUBLIC_PAGES) {
        browser.errors.length = 0;
        await browser.open(BASE_URL + page);
        const r = await browser.eval(LAYOUT_PROBE);
        assert.ok(r.rendered, `${page} did not render`);
        assert.equal(r.overflow, 0, `${page} scrolls sideways (${r.tooWide.join(', ')})`);
        assert.deepEqual(r.smallInputs, [], `${page} has inputs smaller than 16px`);
        assert.deepEqual(browser.errors.filter(e => !/service ?worker/i.test(e)), [], `${page} JS errors`);
      }
    });
  }

  it('logs in through the form', async () => {
    await browser.viewport(1366, 860);
    await loginThroughForm('nour_draws', '123456');
    assert.equal(await browser.eval(`document.querySelector('.me-chip b').textContent`), 'Nour');
  });

  for (const vp of VIEWPORTS) {
    it(`signed-in pages fit the screen on ${vp.name} (${vp.width}px)`, async () => {
      await browser.viewport(vp.width, vp.height, vp.mobile);
      for (const page of [...PUBLIC_PAGES.slice(2), ...PRIVATE_PAGES]) {
        browser.errors.length = 0;
        await browser.open(BASE_URL + page);
        const r = await browser.eval(LAYOUT_PROBE);
        assert.ok(r.rendered, `${page} did not render`);
        assert.equal(r.overflow, 0, `${page} scrolls sideways (${r.tooWide.join(', ')})`);
        assert.deepEqual(r.smallInputs, [], `${page} has inputs smaller than 16px`);
        assert.deepEqual(browser.errors.filter(e => !/service ?worker/i.test(e)), [], `${page} JS errors`);
      }
    });
  }

  it('posts from the composer and shows the post in the timeline', async () => {
    await browser.viewport(1366, 860);
    await browser.open(BASE_URL + '#/home');
    const text = 'E2E post ' + Date.now();
    await browser.type('.inline-composer textarea', text);
    await browser.waitFor(`!document.querySelector('.inline-composer [type=submit]').disabled`);
    await browser.click('.inline-composer [type=submit]');
    await browser.waitFor(`[...document.querySelectorAll('.post-text')].some(e => e.textContent === ${JSON.stringify(text)})`);
  });

  it('likes a post and updates the counter immediately', async () => {
    const before = await browser.eval(`document.querySelector('.feed .post [data-act=like]').classList.contains('on')`);
    await browser.click('.feed .post [data-act=like]');
    const after = await browser.eval(`document.querySelector('.feed .post [data-act=like]').classList.contains('on')`);
    assert.notEqual(before, after);
    await browser.click('.feed .post [data-act=like]');
  });

  it('shows separate counters on the post page', async () => {
    await browser.open(BASE_URL + '#/post/2');
    const labels = await browser.eval(`[...document.querySelectorAll('.post-stats a')].map(a => a.textContent.replace(/[0-9]/g, '').trim())`);
    assert.equal(labels.length, 4);
    [/^Reposts?$/, /^Quotes?$/, /^Likes?$/, /^Repl(y|ies)$/].forEach((pattern, i) => assert.match(labels[i], pattern));
  });

  it('opens menus as a bottom sheet and the composer full screen on phones', async () => {
    await browser.viewport(390, 844, true);
    await browser.open(BASE_URL + '#/home');
    await browser.click('.feed .post [data-act=postMenu]');
    const sheet = await browser.eval(`(() => { const r = document.querySelector('.popover').getBoundingClientRect(); return { bottomGap: innerHeight - r.bottom, width: r.width }; })()`);
    assert.ok(sheet.bottomGap < 40, 'menu should sit at the bottom');
    assert.ok(sheet.width > 350, 'menu should be full width');
    await browser.click('.pop-backdrop');
    await browser.click('.fab');
    const modal = await browser.eval(`(() => { const r = document.querySelector('.modal').getBoundingClientRect(); return { w: r.width, h: r.height }; })()`);
    assert.ok(modal.w >= 389 && modal.h >= 843, 'composer should cover the screen');
    await browser.click('[data-act=closeModal]');
    const nav = await browser.eval(`getComputedStyle(document.querySelector('.bottom-nav')).display`);
    assert.equal(nav, 'flex');
  });

  it('switches to dark mode from settings', async () => {
    await browser.viewport(1366, 860);
    await browser.open(BASE_URL + '#/settings');
    await browser.click('[data-act=theme][data-v=dark]');
    assert.equal(await browser.eval(`document.documentElement.dataset.theme`), 'dark');
    await browser.click('[data-act=theme][data-v=light]');
  });

  it('edits your own post from the post menu', async () => {
    await browser.viewport(1366, 860);
    await browser.open(BASE_URL + '#/home');
    const text = 'Typo postt ' + Date.now();
    await browser.type('.inline-composer textarea', text);
    await browser.waitFor(`!document.querySelector('.inline-composer [type=submit]').disabled`);
    await browser.click('.inline-composer [type=submit]');
    await browser.waitFor(`[...document.querySelectorAll('.post-text')].some(e => e.textContent === ${JSON.stringify(text)})`);
    const pid = await browser.eval(`[...document.querySelectorAll('.post')].find(p => p.querySelector('.post-text')?.textContent === ${JSON.stringify(text)}).dataset.pid`);
    await browser.click(`.post[data-pid="${pid}"] [data-act=postMenu]`);
    await browser.eval(`[...document.querySelectorAll('.pop-item')].find(b => b.textContent.includes('Edit post')).click()`);
    await browser.waitFor(`!!document.querySelector('form[data-form=editPost] textarea')`);
    await browser.eval(`document.querySelector('form[data-form=editPost] textarea').value = ''`);
    await browser.type('form[data-form=editPost] textarea', text.replace('postt', 'post'));
    await browser.click('form[data-form=editPost] [type=submit]');
    await browser.waitFor(`!!document.querySelector('.post[data-pid="${pid}"] .edited-tag') && document.querySelector('.post[data-pid="${pid}"] .post-text').textContent.startsWith('Typo post ')`);
  });

  it('hides the dashboard from regular users', async () => {
    await browser.open(BASE_URL + '#/admin');
    assert.equal(await browser.eval(`!!document.querySelector('.nav-item[href="#/admin"]')`), false);
    assert.match(await browser.eval(`document.querySelector('#main').textContent`), /don’t have access/);
  });

  it('opens the admin dashboard and it fits every screen', async () => {
    await logoutThroughUi();
    await browser.viewport(1366, 860);
    await loginThroughForm('baqollak', '123456');
    for (const vp of VIEWPORTS) {
      await browser.viewport(vp.width, vp.height, vp.mobile);
      for (const page of ['#/admin', '#/admin?tab=posts', '#/admin?tab=roles']) {
        browser.errors.length = 0;
        await browser.open(BASE_URL + page);
        await browser.waitFor(`!!document.querySelector('.stat-grid')`);
        const r = await browser.eval(LAYOUT_PROBE);
        assert.equal(r.overflow, 0, `${page} scrolls sideways on ${vp.name}`);
        assert.deepEqual(r.smallInputs, [], `${page} has inputs smaller than 16px on ${vp.name}`);
        assert.deepEqual(browser.errors.filter(e => !/service ?worker/i.test(e)), [], `${page} JS errors`);
      }
    }
    await browser.viewport(1366, 860);
    await browser.open(BASE_URL + '#/admin');
    await browser.waitFor(`!!document.querySelector('[data-role-select]')`);
    assert.ok(await browser.eval(`document.querySelectorAll('.admin-table tbody tr').length`) >= 6);
  });

  it('signs up, then deletes the account from settings', async () => {
    await logoutThroughUi();
    const handle = uniqueName('ui');
    await browser.open(BASE_URL + '#/signup');
    await browser.waitFor(`!!document.querySelector('form[data-form=signup]')`);
    await browser.type('form[data-form=signup] input[name=name]', 'UI Tester');
    await browser.type('form[data-form=signup] input[name=handle]', handle);
    await browser.type('form[data-form=signup] input[name=email]', handle + '@example.test');
    await browser.type('form[data-form=signup] input[name=password]', 'secret12');
    await browser.click('form[data-form=signup] button[type=submit]');
    await browser.waitFor(`location.hash.startsWith('#/home') && !!document.querySelector('.me-chip')`);
    await browser.eval(`document.querySelector('#modal-root').innerHTML = ''`);
    await browser.open(BASE_URL + '#/settings');
    await browser.click('[data-act=deleteAccount]');
    await browser.type('form[data-form=deleteAccount] input[name=password]', 'secret12');
    await browser.click('form[data-form=deleteAccount] button[type=submit]');
    await browser.waitFor(`!!document.querySelector('form[data-form=login]')`);
  });
});
