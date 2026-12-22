# Project Guidelines

## Architecture
- The API is a CommonJS Express app. Keep app creation in `app.js`, SQLite setup in `database.js`, and listening/shutdown behavior in `server.js`.
- `createApp` accepts an injected database and JWT secret; preserve this boundary so API tests can use an in-memory SQLite database.
- For endpoint details and environment configuration, see [README.md](README.md).

## Build and Test
- Install dependencies with `npm install`; run the API with `JWT_SECRET="<random secret of at least 32 characters>" npm start`.
- Run API integration tests with `npm test` (`node --test app.test.js`). The package test script intentionally targets the API suite, not the unrelated React sample test.
- If `better-sqlite3` reports a missing native binding after install, run `npm rebuild better-sqlite3`.

## Conventions
- Add or update API behavior tests in `app.test.js`, using Node's built-in test runner, strict assertions, Supertest, and an in-memory database.
- Keep password hashes out of responses and user routes scoped to the authenticated token owner.