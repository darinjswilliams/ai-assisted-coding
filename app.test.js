const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('./app');
const { createDatabase } = require('./database');

const database = createDatabase(':memory:');
const app = createApp({ database, jwtSecret: 'test-secret-with-at-least-32-characters' });
let user;
let token;

after(() => database.close());

test('registers a user and returns a JWT without exposing the password hash', async () => {
    const response = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' });

    assert.equal(response.status, 201);
    assert.equal(response.body.user.name, 'Ada Lovelace');
    assert.equal(response.body.user.email, 'ada@example.com');
    assert.ok(response.body.token);
    assert.equal('password_hash' in response.body.user, false);
    user = response.body.user;
    token = response.body.token;
});

test('rejects duplicate registration and invalid credentials', async () => {
    const duplicate = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Another Ada', email: 'ADA@example.com', password: 'correct-horse' });
    const invalid = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ada@example.com', password: 'wrong-password' });

    assert.equal(duplicate.status, 409);
    assert.equal(invalid.status, 401);
});

test('requires a valid JWT and limits user CRUD to the token owner', async () => {
    const unauthorized = await request(app).get('/api/users');
    const users = await request(app).get('/api/users').set('Authorization', `Bearer ${token}`);
    const forbidden = await request(app).get('/api/users/999').set('Authorization', `Bearer ${token}`);
    const updated = await request(app)
        .put(`/api/users/${user.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Ada Byron', email: 'ada@example.com' });

    assert.equal(unauthorized.status, 401);
    assert.equal(users.status, 200);
    assert.equal(users.body.users.length, 1);
    assert.equal(forbidden.status, 404);
    assert.equal(updated.body.user.name, 'Ada Byron');
});

test('logs in and deletes the authenticated user', async () => {
    const login = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ada@example.com', password: 'correct-horse' });
    assert.equal(login.status, 200);

    const deleted = await request(app)
        .delete(`/api/users/${user.id}`)
        .set('Authorization', `Bearer ${login.body.token}`);
    const staleToken = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${login.body.token}`);

    assert.equal(deleted.status, 204);
    assert.equal(staleToken.status, 401);
});

test('rejects invalid registration data', async () => {
    const response = await request(app)
        .post('/api/auth/register')
        .send({ name: '', email: 'not-an-email', password: 'short' });
    assert.equal(response.status, 400);
});