function createApiClient(fetchImpl = (...args) => fetch(...args)) {
    async function request(url, options = {}) {
        const response = await fetchImpl(url, options);
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(payload.error || `Request failed (${response.status}).`);
        }
        return payload;
    }

    function sendCredentials(path, credentials) {
        return request(path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(credentials),
        });
    }

    return {
        login: credentials => sendCredentials('/api/auth/login', credentials),
        register: credentials => sendCredentials('/api/auth/register', credentials),
        getUser: (id, token) => request(`/api/users/${encodeURIComponent(id)}`, {
            headers: { Authorization: `Bearer ${token}` },
        }),
    };
}

function initApp({ documentRef = document, storage = window.sessionStorage, api = createApiClient() } = {}) {
    const authForm = documentRef.querySelector('#auth-form');
    if (!authForm) return;

    const authView = documentRef.querySelector('#auth-view');
    const sessionView = documentRef.querySelector('#session-view');
    const nameField = documentRef.querySelector('#name-field');
    const nameInput = documentRef.querySelector('#name');
    const emailInput = documentRef.querySelector('#email');
    const passwordInput = documentRef.querySelector('#password');
    const authSubmit = documentRef.querySelector('#auth-submit');
    const authMessage = documentRef.querySelector('#auth-message');
    const lookupForm = documentRef.querySelector('#lookup-form');
    const lookupInput = documentRef.querySelector('#user-id');
    const lookupSubmit = documentRef.querySelector('#lookup-submit');
    const lookupMessage = documentRef.querySelector('#lookup-message');
    const recordResult = documentRef.querySelector('#record-result');
    const recordEmpty = documentRef.querySelector('#record-empty');
    const accessBadge = documentRef.querySelector('#access-badge');
    const modeButtons = [...documentRef.querySelectorAll('[data-mode]')];
    let mode = 'login';
    let session = readSession(storage);

    function setMessage(element, message, state = '') {
        element.textContent = message;
        if (state) element.dataset.state = state;
        else delete element.dataset.state;
    }

    function showSession() {
        const signedIn = Boolean(session?.token && session?.user);
        authView.hidden = signedIn;
        sessionView.hidden = !signedIn;
        lookupInput.disabled = !signedIn;
        lookupSubmit.disabled = !signedIn;
        accessBadge.textContent = signedIn ? 'ACTIVE' : 'LOCKED';
        if (signedIn) {
            accessBadge.dataset.state = 'active';
            documentRef.querySelector('#session-heading').textContent = session.user.name;
            documentRef.querySelector('#session-email').textContent = session.user.email;
            documentRef.querySelector('#session-id').textContent = session.user.id;
            lookupInput.value = String(session.user.id);
            setMessage(lookupMessage, 'Session verified.');
        } else {
            delete accessBadge.dataset.state;
            lookupInput.value = '';
            setMessage(lookupMessage, 'Sign in to query your account.');
        }
    }

    function switchMode(nextMode) {
        mode = nextMode;
        const isRegister = mode === 'register';
        nameField.hidden = !isRegister;
        nameInput.required = isRegister;
        passwordInput.autocomplete = isRegister ? 'new-password' : 'current-password';
        documentRef.querySelector('#access-title').textContent = isRegister ? 'Create your account' : 'Welcome back';
        authSubmit.querySelector('span:first-child').textContent = isRegister ? 'Create account' : 'Sign in';
        modeButtons.forEach(button => {
            const active = button.dataset.mode === mode;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        setMessage(authMessage, '');
    }

    modeButtons.forEach(button => button.addEventListener('click', () => switchMode(button.dataset.mode)));

    authForm.addEventListener('submit', async event => {
        event.preventDefault();
        setMessage(authMessage, '');
        const credentials = { email: emailInput.value.trim(), password: passwordInput.value };
        if (mode === 'register') credentials.name = nameInput.value.trim();
        authSubmit.disabled = true;
        authSubmit.querySelector('span:first-child').textContent = mode === 'register' ? 'Creating…' : 'Signing in…';

        try {
            session = mode === 'register'
                ? await api.register(credentials)
                : await api.login(credentials);
            storage.setItem('local-api-session', JSON.stringify(session));
            passwordInput.value = '';
            showSession();
        } catch (error) {
            setMessage(authMessage, error.message || 'Unable to authenticate.', 'error');
        } finally {
            authSubmit.disabled = false;
            authSubmit.querySelector('span:first-child').textContent = mode === 'register' ? 'Create account' : 'Sign in';
        }
    });

    lookupForm.addEventListener('submit', async event => {
        event.preventDefault();
        const id = lookupInput.value.trim();
        recordResult.hidden = true;
        recordEmpty.hidden = false;
        setMessage(lookupMessage, '');
        if (!/^\d+$/.test(id)) {
            setMessage(lookupMessage, 'Enter a numeric user ID.', 'error');
            return;
        }

        lookupSubmit.disabled = true;
        try {
            const { user } = await api.getUser(id, session.token);
            documentRef.querySelector('#record-name').textContent = user.name;
            documentRef.querySelector('#record-email').textContent = user.email;
            documentRef.querySelector('#record-id').textContent = user.id;
            documentRef.querySelector('#record-created').textContent = user.createdAt;
            recordResult.hidden = false;
            recordEmpty.hidden = true;
            setMessage(lookupMessage, 'Record returned.', 'success');
        } catch (error) {
            setMessage(lookupMessage, error.message || 'Unable to look up that user.', 'error');
        } finally {
            lookupSubmit.disabled = false;
        }
    });

    documentRef.querySelector('#sign-out').addEventListener('click', () => {
        storage.removeItem('local-api-session');
        session = null;
        recordResult.hidden = true;
        recordEmpty.hidden = false;
        setMessage(authMessage, '');
        showSession();
    });

    function readSession(sessionStorage) {
        try {
            const value = JSON.parse(sessionStorage.getItem('local-api-session'));
            return value?.token && value?.user ? value : null;
        } catch {
            return null;
        }
    }

    showSession();
}

if (typeof window !== 'undefined') window.UserPortal = { createApiClient, initApp };
if (typeof module !== 'undefined') module.exports = { createApiClient, initApp };