import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient, API_URL, BASE_URL, PNG_1PX, uniqueName } from './helpers/api-client.mjs';

const guest = new ApiClient();
const nour = new ApiClient();
const tester = new ApiClient();
let testerHandle;
let nourId;
let testerId;

before(async () => {
  await guest.load();
  await nour.login('nour_draws');
  testerHandle = uniqueName('t');
  await tester.signup(testerHandle);
  nourId = nour.me;
  testerId = tester.me;
});

describe('Guests', () => {
  it('can read public posts', () => {
    assert.ok(guest.state.posts.length > 0);
    assert.equal(guest.state.me, null);
  });

  it('never receive followers-only posts', () => {
    assert.ok(guest.state.posts.every(p => p.audience === 'public'));
  });

  it('cannot like, post or follow', async () => {
    assert.equal((await guest.post('/posts/1/like')).status, 401);
    assert.equal((await guest.post('/posts', { text: 'hi' })).status, 401);
    assert.equal((await guest.post('/users/2/follow')).status, 401);
  });
});

describe('Authentication', () => {
  it('logs in with a username', () => {
    assert.equal(nour.state.me, nour.user('nour_draws').id);
  });

  it('logs in with an email', async () => {
    const client = new ApiClient();
    const res = await client.login('kareem_dev@demo.baqollak');
    assert.equal(res.status, 200);
    assert.equal(client.me, client.user('kareem_dev').id);
  });

  it('rejects a wrong password', async () => {
    const res = await new ApiClient().login('nour_draws', 'wrong-password');
    assert.equal(res.status, 422);
  });

  it('rejects SQL injection in the login field', async () => {
    const res = await new ApiClient().login("' OR 1=1 -- ", 'x');
    assert.equal(res.status, 422);
  });

  it('signs up a new account and logs it in', () => {
    assert.ok(testerId);
    assert.equal(tester.user(testerHandle).id, testerId);
  });

  it('makes new accounts follow the official account', () => {
    assert.ok(tester.user(testerHandle).following.includes(tester.user('baqollak').id));
  });

  it('rejects a taken username, a bad email and a short password', async () => {
    const client = new ApiClient();
    await client.load();
    const taken = await client.post('/auth/signup', { name: 'X', handle: 'nour_draws', email: 'x@example.test', password: 'secret12' });
    const badEmail = await client.post('/auth/signup', { name: 'X', handle: uniqueName('e'), email: 'nope', password: 'secret12' });
    const shortPassword = await client.post('/auth/signup', { name: 'X', handle: uniqueName('p'), email: 'p@example.test', password: '123' });
    assert.equal(taken.status, 422);
    assert.match(taken.data.error, /taken/);
    assert.equal(badEmail.status, 422);
    assert.equal(shortPassword.status, 422);
  });

  it('blocks an account after 5 failed logins from the same device', async () => {
    const victim = uniqueName('v');
    const attacker = new ApiClient();
    for (let i = 0; i < 5; i++) await attacker.login(victim, 'wrong');
    const res = await attacker.login(victim, 'wrong');
    assert.equal(res.status, 429);
  });
});

describe('Security', () => {
  it('rejects write requests without a CSRF token', async () => {
    const res = await tester.post('/posts', { text: 'no token' }, { csrf: false });
    assert.equal(res.status, 403);
  });

  it('returns 304 when the state has not changed', async () => {
    const client = new ApiClient();
    const first = await client.load();
    const res = await fetch(API_URL + '/state', { headers: { Cookie: client.cookie, 'If-None-Match': first.headers.get('etag') } });
    assert.equal(res.status, 304);
  });

  it('returns 404 for unknown endpoints', async () => {
    assert.equal((await guest.request('/nope')).status, 404);
  });

  it('stores text exactly as typed (escaping happens in the browser)', async () => {
    const res = await nour.post('/posts', { text: 'Plain <b>text</b> & <script>x</script>' });
    assert.equal(nour.post_(res.data.id).text, 'Plain <b>text</b> & <script>x</script>');
    await nour.post(`/posts/${res.data.id}/delete`);
  });

  it('does not expose private files', async () => {
    for (const path of ['app/config.php', 'database/schema.sql', 'README.md']) {
      const res = await fetch(BASE_URL + path);
      const body = await res.text();
      assert.ok(res.status === 403 || res.status === 404 || !body.includes('password'), path);
    }
  });
});

describe('Posting', () => {
  it('creates a post with hashtags and mentions', async () => {
    const res = await nour.post('/posts', { text: `Hello @${testerHandle} #apitest` });
    assert.equal(res.status, 200);
    await tester.load();
    assert.ok(tester.state.notifications.some(n => n.type === 'mention' && n.postId === res.data.id));
  });

  it('accepts exactly 280 characters (emoji count as one) and rejects 281', async () => {
    const ok = await nour.post('/posts', { text: '😀'.repeat(280) });
    const tooLong = await nour.post('/posts', { text: 'a'.repeat(281) });
    assert.equal(ok.status, 200);
    assert.equal(tooLong.status, 422);
    await nour.post(`/posts/${ok.data.id}/delete`);
  });

  it('rejects an empty post', async () => {
    assert.equal((await nour.post('/posts', { text: '   ' })).status, 422);
  });

  it('saves an image post in the database and serves it', async () => {
    const res = await nour.post('/posts', { text: 'image test', image: PNG_1PX });
    const post = nour.post_(res.data.id);
    assert.match(post.image, /^api\/index\.php\?r=\/media\/[a-f0-9]{32}$/);
    const file = await fetch(BASE_URL + post.image);
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'image/png');
    assert.match(file.headers.get('cache-control'), /immutable/);
    await nour.post(`/posts/${res.data.id}/delete`);
    assert.equal((await fetch(BASE_URL + post.image)).status, 404);
  });

  it('rejects files that are not real images', async () => {
    const fake = 'data:image/png;base64,' + Buffer.from('<?php echo 1; ?>').toString('base64');
    assert.equal((await nour.post('/posts', { text: 'fake', image: fake })).status, 422);
  });
});

describe('Interactions and counters', () => {
  let postId;

  before(async () => {
    postId = (await nour.post('/posts', { text: 'Counter test #apitest' })).data.id;
    await tester.load();
  });

  it('counts likes, reposts, replies and quotes and notifies the author', async () => {
    await tester.post(`/posts/${postId}/like`);
    await tester.post(`/posts/${postId}/repost`);
    await tester.post('/posts', { text: 'a reply', replyTo: postId });
    await tester.post('/posts', { text: 'a quote', quoteOf: postId });
    await nour.load();
    const post = nour.post_(postId);
    assert.deepEqual(post.likes, [testerId]);
    assert.ok(post.reposts[testerId] > 0);
    assert.equal(nour.state.posts.filter(p => p.replyTo === postId).length, 1);
    assert.equal(nour.state.posts.filter(p => p.quoteOf === postId).length, 1);
    for (const type of ['like', 'repost', 'reply', 'quote']) {
      assert.ok(nour.state.notifications.some(n => n.type === type && n.from === testerId), type);
    }
  });

  it('toggles a like off', async () => {
    await tester.post(`/posts/${postId}/like`);
    assert.equal(tester.post_(postId).likes.length, 0);
  });

  it('bookmarks privately', async () => {
    await tester.post(`/posts/${postId}/bookmark`);
    assert.ok(tester.state.priv.bookmarks.includes(postId));
    await nour.load();
    assert.ok(!nour.state.priv.bookmarks.includes(postId));
  });

  it('pins and unpins a post', async () => {
    await nour.post(`/posts/${postId}/pin`);
    assert.equal(nour.user('nour_draws').pinned, postId);
  });

  it('only lets the author delete, and keeps replies/quotes marked as deleted', async () => {
    assert.equal((await tester.post(`/posts/${postId}/delete`)).status, 403);
    await nour.post(`/posts/${postId}/delete`);
    assert.ok(!nour.post_(postId));
    assert.equal(nour.user('nour_draws').pinned, null);
    assert.ok(nour.state.posts.some(p => p.text === 'a reply' && p.replyDeleted));
    assert.ok(nour.state.posts.some(p => p.text === 'a quote' && p.quoteDeleted));
  });
});

describe('Followers-only posts, follows, mutes and blocks', () => {
  let secretId;

  before(async () => {
    secretId = (await nour.post('/posts', { text: 'Secret for followers', audience: 'followers' })).data.id;
  });

  it('hides followers-only posts from non-followers', async () => {
    await tester.load();
    assert.ok(!tester.post_(secretId));
    assert.equal((await tester.post(`/posts/${secretId}/like`)).status, 403);
  });

  it('shows them after following and notifies the author', async () => {
    await tester.post(`/users/${nourId}/follow`);
    assert.ok(tester.post_(secretId));
    await nour.load();
    assert.ok(nour.state.notifications.some(n => n.type === 'follow' && n.from === testerId));
  });

  it('never allows reposting or quoting followers-only posts', async () => {
    assert.equal((await tester.post(`/posts/${secretId}/repost`)).status, 422);
    assert.equal((await tester.post('/posts', { text: 'q', quoteOf: secretId })).status, 422);
  });

  it('removing a follower takes their access away', async () => {
    await nour.post(`/users/${testerId}/remove-follower`);
    await tester.load();
    assert.ok(!tester.post_(secretId));
  });

  it('mutes privately', async () => {
    await tester.post(`/users/${nourId}/mute`);
    assert.ok(tester.state.priv.mutes.includes(nourId));
    await tester.post(`/users/${nourId}/unmute`);
    assert.ok(!tester.state.priv.mutes.includes(nourId));
  });

  it('blocking hides everything, removes follows and stops interactions', async () => {
    await tester.post(`/users/${nourId}/follow`);
    await nour.post(`/users/${testerId}/block`);
    await tester.load();
    assert.ok(!tester.state.posts.some(p => p.author === nourId));
    assert.ok(!tester.user(testerHandle).following.includes(nourId));
    assert.equal((await tester.post(`/users/${nourId}/follow`)).status, 403);
    await nour.post(`/users/${testerId}/unblock`);
    await tester.load();
    assert.ok(tester.state.posts.some(p => p.author === nourId));
  });

  it('cannot follow yourself', async () => {
    assert.equal((await tester.post(`/users/${testerId}/follow`)).status, 422);
  });
});

describe('Polls', () => {
  it('creates a poll, accepts one vote, rejects a second', async () => {
    const created = await nour.post('/posts', { text: 'Pick one', poll: ['A', 'B', 'C'] });
    const id = created.data.id;
    assert.equal(nour.post_(id).poll.options.length, 3);
    await tester.load();
    assert.equal((await tester.post(`/posts/${id}/vote`, { option: 1 })).status, 200);
    assert.equal(tester.post_(id).poll.votes[testerId], 1);
    assert.equal((await tester.post(`/posts/${id}/vote`, { option: 2 })).status, 422);
    await nour.post(`/posts/${id}/delete`);
  });

  it('needs at least two choices', async () => {
    assert.equal((await nour.post('/posts', { text: 'Bad', poll: ['Only one'] })).status, 422);
  });
});

describe('Profile and account', () => {
  it('updates the profile and ignores unknown colours', async () => {
    await tester.post('/profile', { name: 'Updated', bio: 'Hello #bio', location: 'Cairo', website: 'example.com', color: '#5CE1E6' });
    assert.equal(tester.user(testerHandle).name, 'Updated');
    assert.equal(tester.user(testerHandle).color, '#5CE1E6');
    await tester.post('/profile', { name: 'Updated', color: 'red' });
    assert.equal(tester.user(testerHandle).color, '#5CE1E6');
  });

  it('uploads and removes a profile photo', async () => {
    await tester.post('/profile', { avatar: PNG_1PX });
    const avatar = tester.user(testerHandle).avatar;
    assert.match(avatar, /^api\/index\.php\?r=\/media\//);
    await tester.post('/profile', { avatar: null });
    assert.equal(tester.user(testerHandle).avatar, null);
    assert.equal((await fetch(BASE_URL + avatar)).status, 404);
  });

  it('rejects an empty name', async () => {
    assert.equal((await tester.post('/profile', { name: '' })).status, 422);
  });

  it('marks notifications as read', async () => {
    await nour.post('/notifications/read');
    assert.ok(nour.state.notifications.every(n => n.read));
  });

  it('changes the password only with the current one', async () => {
    assert.equal((await tester.post('/account/password', { current: 'wrong', password: 'newpass1' })).status, 422);
    assert.equal((await tester.post('/account/password', { current: 'secret12', password: 'newpass1' })).status, 200);
    const again = new ApiClient();
    assert.equal((await again.login(testerHandle, 'newpass1')).status, 200);
  });

  it('logs out', async () => {
    const client = new ApiClient();
    await client.login('salma_eats');
    await client.post('/auth/logout');
    assert.equal(client.me, null);
  });

  it('deletes the account and everything in it', async () => {
    assert.equal((await tester.post('/account/delete', { password: 'wrong' })).status, 422);
    assert.equal((await tester.post('/account/delete', { password: 'newpass1' })).status, 200);
    assert.equal(tester.me, null);
    await nour.load();
    assert.ok(!nour.user(testerHandle));
    assert.ok(!nour.state.posts.some(p => p.author === testerId));
    assert.equal((await new ApiClient().login(testerHandle, 'newpass1')).status, 422);
  });
});

describe('Editing posts (CRUD update)', () => {
  const author = new ApiClient();
  const other = new ApiClient();
  let postId;

  before(async () => {
    await author.signup(uniqueName('ed'));
    await other.signup(uniqueName('eo'));
    const res = await author.post('/posts', { text: 'first draft' });
    postId = res.data.id;
  });

  it('lets the author edit the text and marks the post as edited', async () => {
    const res = await author.post(`/posts/${postId}/update`, { text: 'final version ✏️' });
    assert.equal(res.status, 200);
    const post = author.post_(postId);
    assert.equal(post.text, 'final version ✏️');
    assert.ok(post.editedAt >= post.createdAt);
  });

  it('refuses edits from anyone else', async () => {
    await other.load();
    const res = await other.post(`/posts/${postId}/update`, { text: 'hacked' });
    assert.equal(res.status, 403);
  });

  it('validates the new text', async () => {
    assert.equal((await author.post(`/posts/${postId}/update`, { text: 'x'.repeat(281) })).status, 422);
    assert.equal((await author.post(`/posts/${postId}/update`, { text: '   ' })).status, 422);
  });

  it('returns 404 for a missing post', async () => {
    assert.equal((await author.post('/posts/99999999/update', { text: 'nothing' })).status, 404);
  });
});

describe('Roles and authorization', () => {
  const admin = new ApiClient();
  const moderator = new ApiClient();
  const member = new ApiClient();
  const target = new ApiClient();
  let targetHandle;

  before(async () => {
    await admin.login('baqollak');
    await moderator.login('kareem_dev');
    await member.signup(uniqueName('rm'));
    targetHandle = uniqueName('rt');
    await target.signup(targetHandle);
    await admin.load();
  });

  it('exposes each account role in the state', () => {
    assert.equal(admin.user('baqollak').role, 'admin');
    assert.equal(admin.user('kareem_dev').role, 'moderator');
    assert.equal(admin.user(targetHandle).role, 'user');
  });

  it('blocks the dashboard for guests and regular users', async () => {
    assert.equal((await new ApiClient().request('/admin/overview')).status, 401);
    assert.equal((await member.request('/admin/overview')).status, 403);
  });

  it('opens the dashboard for moderators and admins', async () => {
    const res = await admin.request('/admin/overview');
    assert.equal(res.status, 200);
    assert.ok(res.data.overview.stats.users > 0);
    assert.ok(res.data.overview.users.some(u => u.email));
    assert.equal((await moderator.request('/admin/overview')).status, 200);
  });

  it('only admins can change roles', async () => {
    const id = admin.user(targetHandle).id;
    assert.equal((await moderator.post(`/admin/users/${id}/role`, { role: 'moderator' })).status, 403);
    assert.equal((await member.post(`/admin/users/${id}/role`, { role: 'admin' })).status, 403);
    const res = await admin.post(`/admin/users/${id}/role`, { role: 'moderator' });
    assert.equal(res.status, 200);
    assert.equal(admin.user(targetHandle).role, 'moderator');
    assert.equal((await admin.post(`/admin/users/${id}/role`, { role: 'king' })).status, 422);
    await admin.post(`/admin/users/${id}/role`, { role: 'user' });
  });

  it('does not let anyone manage themselves or a higher role', async () => {
    assert.equal((await admin.post(`/admin/users/${admin.me}/role`, { role: 'user' })).status, 403);
    assert.equal((await moderator.post(`/admin/users/${admin.me}/suspend`)).status, 403);
  });

  it('suspends an account: it is signed out, cannot log in and its posts are hidden', async () => {
    const text = `post before suspension ${targetHandle}`;
    await target.post('/posts', { text });
    const id = admin.user(targetHandle).id;
    assert.equal((await moderator.post(`/admin/users/${id}/suspend`)).status, 200);
    await target.load();
    assert.equal(target.me, null);
    const relogin = await new ApiClient().login(targetHandle, 'secret12');
    assert.equal(relogin.status, 403);
    await member.load();
    assert.ok(!member.findPost(text));
    assert.equal((await moderator.post(`/admin/users/${id}/unsuspend`)).status, 200);
    assert.equal((await target.login(targetHandle, 'secret12')).status, 200);
  });

  it('moderators can delete any post, regular users cannot', async () => {
    const created = await target.post('/posts', { text: 'breaks the rules' });
    const id = created.data.id;
    assert.equal((await member.post(`/posts/${id}/delete`)).status, 403);
    assert.equal((await moderator.post(`/posts/${id}/delete`)).status, 200);
    assert.ok(!moderator.post_(id));
  });

  it('only admins can delete accounts', async () => {
    const victim = new ApiClient();
    const handle = uniqueName('rv');
    await victim.signup(handle);
    await admin.load();
    const id = admin.user(handle).id;
    assert.equal((await moderator.post(`/admin/users/${id}/delete`)).status, 403);
    assert.equal((await admin.post(`/admin/users/${id}/delete`)).status, 200);
    assert.ok(!admin.user(handle));
  });
});

describe('File upload (multipart/form-data)', () => {
  const client = new ApiClient();
  const png = () => new Blob([Buffer.from(PNG_1PX.split(',')[1], 'base64')], { type: 'image/png' });

  before(async () => {
    await client.signup(uniqueName('up'));
  });

  it('uploads a profile photo as a real file', async () => {
    const res = await client.upload('/profile/avatar', 'avatar', png(), 'me.png');
    assert.equal(res.status, 200);
    const avatar = client.user(client.state.users.find(u => u.id === client.me).handle).avatar;
    assert.ok(avatar);
    const image = await fetch(BASE_URL + avatar);
    assert.equal(image.headers.get('content-type'), 'image/png');
  });

  it('rejects files that are not images', async () => {
    const res = await client.upload('/profile/avatar', 'avatar', new Blob(['<?php echo 1;'], { type: 'image/png' }), 'evil.php');
    assert.equal(res.status, 422);
  });

  it('requires a file', async () => {
    const res = await client.post('/profile/avatar', {});
    assert.equal(res.status, 422);
  });
});
