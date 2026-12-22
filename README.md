# Local User API

Express REST API with JWT bearer authentication and a local SQLite database. User passwords are stored as bcrypt hashes; password hashes are never included in API responses. Authenticated user routes only allow access to the account identified by the token.

The Express app also serves a browser interface at `/` for login, registration, and looking up the authenticated user's record by ID.

## Run

Requires Node.js 20. Install dependencies and start the server:

```sh
npm install
JWT_SECRET="replace-with-a-random-secret-at-least-32-characters" npm start
```

The database is created at `data/users.sqlite`. Set `DATABASE_PATH` to choose another path and `PORT` to change the default port (`3000`). Keep `JWT_SECRET` private and stable across restarts; tokens expire after one hour.

Run the API and UI Jest tests with `npm test`.

## Endpoints

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Create an account and return a JWT |
| POST | `/api/auth/login` | Public | Verify credentials and return a JWT |
| GET | `/api/users` | Bearer token | List the authenticated user's account |
| GET | `/api/users/:id` | Bearer token | Read the authenticated user's account |
| PUT | `/api/users/:id` | Bearer token | Replace the authenticated user's name and email |
| DELETE | `/api/users/:id` | Bearer token | Delete the authenticated user's account |

Register and login accept JSON with `email` and `password`; registration also requires `name`. Passwords must be 8-72 UTF-8 bytes. Send the returned token as `Authorization: Bearer <token>` to user routes. Responses never include password hashes.