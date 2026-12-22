const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');
const path = require('node:path');

function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.created_at,
    };
}

function validEmail(email) {
    return typeof email === 'string'
        && email.length <= 254
        && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validName(name) {
    return typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 100;
}

function validPassword(password) {
    return typeof password === 'string'
        && Buffer.byteLength(password, 'utf8') >= 8
        && Buffer.byteLength(password, 'utf8') <= 72;
}

function createApp({ database, jwtSecret = process.env.JWT_SECRET } = {}) {
    if (!database) {
        throw new Error('A SQLite database connection is required.');
    }
    if (!jwtSecret || jwtSecret.length < 32) {
        throw new Error('JWT_SECRET must be set to a value with at least 32 characters.');
    }

    const app = express();
    app.use(express.json({ limit: '10kb' }));
    app.use(express.static(path.join(__dirname, 'public')));

    const findUserById = database.prepare('SELECT * FROM users WHERE id = ?');
    const findUserByEmail = database.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE');
    const createUser = database.prepare(
        'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)'
    );

    function issueToken(user) {
        return jwt.sign({}, jwtSecret, { subject: String(user.id), expiresIn: '1h' });
    }

    function authenticate(req, res, next) {
        const authorization = req.get('authorization') || '';
        const match = authorization.match(/^Bearer\s+(.+)$/i);
        if (!match) {
            return res.status(401).json({ error: 'A bearer token is required.' });
        }

        try {
            const payload = jwt.verify(match[1], jwtSecret);
            const user = findUserById.get(Number(payload.sub));
            if (!user) {
                return res.status(401).json({ error: 'Invalid or expired token.' });
            }
            req.user = user;
            return next();
        } catch {
            return res.status(401).json({ error: 'Invalid or expired token.' });
        }
    }

    function ownsUser(req, res, next) {
        if (!/^\d+$/.test(req.params.id) || Number(req.params.id) !== req.user.id) {
            return res.status(404).json({ error: 'User not found.' });
        }
        return next();
    }

    app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

    app.post('/api/auth/register', async (req, res, next) => {
        const { name, email, password } = req.body || {};
        if (!validName(name) || !validEmail(email) || !validPassword(password)) {
            return res.status(400).json({
                error: 'Provide a name (1-100 characters), valid email, and password (8-72 UTF-8 bytes).',
            });
        }

        try {
            const normalizedEmail = email.trim().toLowerCase();
            const passwordHash = await bcrypt.hash(password, 12);
            const result = createUser.run(name.trim(), normalizedEmail, passwordHash);
            const user = findUserById.get(result.lastInsertRowid);
            return res.status(201).json({ user: publicUser(user), token: issueToken(user) });
        } catch (error) {
            if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
                return res.status(409).json({ error: 'An account with that email already exists.' });
            }
            return next(error);
        }
    });

    app.post('/api/auth/login', async (req, res) => {
        const { email, password } = req.body || {};
        if (!validEmail(email) || typeof password !== 'string') {
            return res.status(400).json({ error: 'Provide a valid email and password.' });
        }

        const user = findUserByEmail.get(email.trim());
        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }
        return res.json({ user: publicUser(user), token: issueToken(user) });
    });

    app.get('/api/users', authenticate, (req, res) => {
        const users = database.prepare('SELECT * FROM users WHERE id = ?').all(req.user.id);
        return res.json({ users: users.map(publicUser) });
    });

    app.get('/api/users/:id', authenticate, ownsUser, (req, res) => {
        return res.json({ user: publicUser(req.user) });
    });

    app.put('/api/users/:id', authenticate, ownsUser, (req, res) => {
        const { name, email } = req.body || {};
        if (!validName(name) || !validEmail(email)) {
            return res.status(400).json({ error: 'Provide a name (1-100 characters) and valid email.' });
        }

        try {
            database.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?')
                .run(name.trim(), email.trim().toLowerCase(), req.user.id);
            return res.json({ user: publicUser(findUserById.get(req.user.id)) });
        } catch (error) {
            if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
                return res.status(409).json({ error: 'An account with that email already exists.' });
            }
            throw error;
        }
    });

    app.delete('/api/users/:id', authenticate, ownsUser, (req, res) => {
        database.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
        return res.status(204).end();
    });

    app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
    app.use((error, req, res, next) => {
        if (res.headersSent) {
            return next(error);
        }
        if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
            return res.status(400).json({ error: 'Request body must be valid JSON.' });
        }
        console.error(error);
        return res.status(500).json({ error: 'Internal server error.' });
    });

    return app;
}

module.exports = { createApp };