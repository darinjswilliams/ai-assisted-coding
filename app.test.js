const request = require('supertest');
const { createApp } = require('./app');
const { createDatabase } = require('./database');

const database = createDatabase(':memory:');
const app = createApp({ database, jwtSecret: 'test-secret-with-at-least-32-characters' });

beforeEach(() => database.exec('DELETE FROM users'));
afterAll(() => database.close());

test('serves the account interface at the root path', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(200);
    expect(response.text).toContain('Account access');
    expect(response.text).toContain('/ui.js');
});

test('registers a user and returns a JWT without exposing the password hash', async () => {
    const response = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' });

    expect(response.status).toBe(201);
    expect(response.body.user.name).toBe('Ada Lovelace');
    expect(response.body.user.email).toBe('ada@example.com');
    expect(response.body.token).toBeTruthy();
    expect(response.body.user).not.toHaveProperty('password_hash');
});

test('rejects duplicate registration and invalid credentials', async () => {
    await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' });
    const duplicate = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Another Ada', email: 'ADA@example.com', password: 'correct-horse' });
    const invalid = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ada@example.com', password: 'wrong-password' });

    expect(duplicate.status).toBe(409);
    expect(invalid.status).toBe(401);
});

test('requires a valid JWT and limits user CRUD to the token owner', async () => {
    const registration = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' });
    const { user, token } = registration.body;
    const unauthorized = await request(app).get('/api/users');
    const users = await request(app).get('/api/users').set('Authorization', `Bearer ${token}`);
    const forbidden = await request(app).get('/api/users/999').set('Authorization', `Bearer ${token}`);
    const updated = await request(app)
        .put(`/api/users/${user.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Ada Byron', email: 'ada@example.com' });

    expect(unauthorized.status).toBe(401);
    expect(users.status).toBe(200);
    expect(users.body.users).toHaveLength(1);
    expect(forbidden.status).toBe(404);
    expect(updated.body.user.name).toBe('Ada Byron');
});

test('logs in and deletes the authenticated user', async () => {
    const registration = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' });
    const login = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ada@example.com', password: 'correct-horse' });
    expect(login.status).toBe(200);

    const deleted = await request(app)
        .delete(`/api/users/${registration.body.user.id}`)
        .set('Authorization', `Bearer ${login.body.token}`);
    const staleToken = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${login.body.token}`);

    expect(deleted.status).toBe(204);
    expect(staleToken.status).toBe(401);
});

test('rejects invalid registration data', async () => {
    const response = await request(app)
        .post('/api/auth/register')
        .send({ name: '', email: 'not-an-email', password: 'short' });
    expect(response.status).toBe(400);
});

test('returns the authenticated user by ID', async () => {
    const registration = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' });
    const response = await request(app)
        .get(`/api/users/${registration.body.user.id}`)
        .set('Authorization', `Bearer ${registration.body.token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
        id: registration.body.user.id,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
    });
});