# Project Guidelines

## Architecture
- The API is a CommonJS Express app. Keep app creation in `app.js`, SQLite setup in `database.js`, and listening/shutdown behavior in `server.js`.
- `createApp` accepts an injected database and JWT secret; preserve this boundary so API tests can use an in-memory SQLite database.
- For endpoint details and environment configuration, see [README.md](README.md).

## Build and Test
- Install dependencies with `npm install`; run the API with `JWT_SECRET="<random secret of at least 32 characters>" npm start`.
- Run tests with `npm test` (Jest). Jest is configured for the API suite and account UI tests, not the unrelated React sample test.
- If `better-sqlite3` reports a missing native binding after install, run `npm rebuild better-sqlite3`.

## Conventions
- Add or update API behavior tests in `app.test.js`, using Jest, Supertest, and an in-memory database. Add browser interaction tests in `ui.test.js` using Jest's jsdom environment.
- Keep password hashes out of responses and user routes scoped to the authenticated token owner.