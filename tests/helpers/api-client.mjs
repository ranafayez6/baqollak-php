export const BASE_URL = (process.env.BASE_URL || 'http://localhost:8000/').replace(/\/?$/, '/');
export const API_URL = BASE_URL + 'api/index.php?r=';
export const DEMO_PASSWORD = '123456';

export const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export const uniqueName = prefix => `${prefix}${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 90 + 10)}`;

export class ApiClient {
  constructor() {
    this.cookie = '';
    this.csrf = '';
    this.state = null;
  }

  async request(path, body, { csrf = true } = {}) {
    const options = { headers: { Cookie: this.cookie } };
    if (body !== undefined) {
      options.method = 'POST';
      options.headers['Content-Type'] = 'application/json';
      if (csrf) options.headers['X-CSRF-Token'] = this.csrf;
      options.body = JSON.stringify(body);
    }
    const res = await fetch(API_URL + path, options);
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0];
    const data = res.status === 304 ? {} : await res.json().catch(() => ({}));
    const state = data.state || (data.users ? data : null);
    if (state) {
      this.state = state;
      this.csrf = state.csrf;
    }
    return { status: res.status, data, headers: res.headers };
  }

  load() {
    return this.request('/state');
  }

  post(path, body = {}, options) {
    return this.request(path, body, options);
  }

  async upload(path, field, blob, filename) {
    const form = new FormData();
    form.append(field, blob, filename);
    const res = await fetch(API_URL + path, { method: 'POST', headers: { Cookie: this.cookie, 'X-CSRF-Token': this.csrf }, body: form });
    const data = await res.json().catch(() => ({}));
    if (data.state) {
      this.state = data.state;
      this.csrf = data.state.csrf;
    }
    return { status: res.status, data };
  }

  async login(login, password = DEMO_PASSWORD) {
    if (!this.csrf) await this.load();
    return this.post('/auth/login', { login, password });
  }

  async signup(handle, password = 'secret12') {
    if (!this.csrf) await this.load();
    return this.post('/auth/signup', { name: 'Test ' + handle, handle, email: `${handle}@example.test`, password });
  }

  get me() {
    return this.state?.me ?? null;
  }

  user(handle) {
    return this.state.users.find(u => u.handle === handle);
  }

  post_(id) {
    return this.state.posts.find(p => p.id === id);
  }

  findPost(text) {
    return this.state.posts.find(p => p.text.includes(text));
  }
}
