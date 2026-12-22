/** @jest-environment jsdom */

const fs = require('node:fs');
const path = require('node:path');
const { createApiClient, initApp } = require('./public/ui');

const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');

function mountApp(api, session) {
    document.open();
    document.write(html);
    document.close();
    window.sessionStorage.clear();
    if (session) window.sessionStorage.setItem('local-api-session', JSON.stringify(session));
    initApp({ api });
}

function submit(element) {
    element.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

async function flushAsyncHandlers() {
    await new Promise(resolve => setTimeout(resolve, 0));
}

describe('account interface', () => {
    test('switches between sign-in and registration fields', () => {
        mountApp({});
        const registerButton = document.querySelector('[data-mode="register"]');
        registerButton.click();

        expect(document.querySelector('#name-field').hidden).toBe(false);
        expect(document.querySelector('#name').required).toBe(true);
        expect(registerButton.getAttribute('aria-pressed')).toBe('true');
        expect(document.querySelector('#auth-submit').textContent).toContain('Create account');
    });

    test('logs in, stores the session for this tab, and enables ID lookup', async () => {
        const session = { user: { id: 12, name: 'Ada Lovelace', email: 'ada@example.com' }, token: 'signed-token' };
        const api = { login: jest.fn().mockResolvedValue(session) };
        mountApp(api);
        document.querySelector('#email').value = 'ada@example.com';
        document.querySelector('#password').value = 'correct-horse';
        submit(document.querySelector('#auth-form'));
        await flushAsyncHandlers();

        expect(api.login).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'correct-horse' });
        expect(JSON.parse(window.sessionStorage.getItem('local-api-session'))).toEqual(session);
        expect(document.querySelector('#auth-view').hidden).toBe(true);
        expect(document.querySelector('#user-id').disabled).toBe(false);
        expect(document.querySelector('#session-heading').textContent).toBe('Ada Lovelace');
    });

    test('registers with the entered name and reports API errors accessibly', async () => {
        const api = { register: jest.fn().mockRejectedValue(new Error('Email already exists.')) };
        mountApp(api);
        document.querySelector('[data-mode="register"]').click();
        document.querySelector('#name').value = 'Ada Lovelace';
        document.querySelector('#email').value = 'ada@example.com';
        document.querySelector('#password').value = 'correct-horse';
        submit(document.querySelector('#auth-form'));
        await flushAsyncHandlers();

        expect(api.register).toHaveBeenCalledWith({
            name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse',
        });
        expect(document.querySelector('#auth-message').textContent).toBe('Email already exists.');
        expect(document.querySelector('#auth-message').dataset.state).toBe('error');
    });

    test('looks up a user by ID using the active JWT', async () => {
        const session = { user: { id: 12, name: 'Ada Lovelace', email: 'ada@example.com' }, token: 'signed-token' };
        const api = {
            getUser: jest.fn().mockResolvedValue({
                user: { ...session.user, createdAt: '2026-12-22 12:00:00' },
            }),
        };
        mountApp(api, session);
        document.querySelector('#user-id').value = '12';
        submit(document.querySelector('#lookup-form'));
        await flushAsyncHandlers();

        expect(api.getUser).toHaveBeenCalledWith('12', 'signed-token');
        expect(document.querySelector('#record-result').hidden).toBe(false);
        expect(document.querySelector('#record-name').textContent).toBe('Ada Lovelace');
        expect(document.querySelector('#record-id').textContent).toBe('12');
    });

    test('clears the session on sign out', async () => {
        const session = { user: { id: 12, name: 'Ada Lovelace', email: 'ada@example.com' }, token: 'signed-token' };
        mountApp({}, session);
        document.querySelector('#sign-out').click();

        expect(window.sessionStorage.getItem('local-api-session')).toBeNull();
        expect(document.querySelector('#auth-view').hidden).toBe(false);
        expect(document.querySelector('#user-id').disabled).toBe(true);
    });
});

describe('API client', () => {
    test('sends bearer token when requesting a user record', async () => {
        const fetchImpl = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ user: { id: 7 } }) });
        const api = createApiClient(fetchImpl);

        await api.getUser('7', 'jwt-value');

        expect(fetchImpl).toHaveBeenCalledWith('/api/users/7', {
            headers: { Authorization: 'Bearer jwt-value' },
        });
    });
});