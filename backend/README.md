# Pralax backend setup

## Local development

1. Copy `.env.example` to `.env` and fill in the Atlas connection string, a private random `JWT_SECRET`, and the initial admin email/password. Keep `.env` private; it is ignored by Git.
2. In Atlas, create a database user and allow the backend machine's IP in Network Access.
3. Run `npm install` once, then `npm start` from this folder.
4. Run the React app from `../frontend-react`. Its API defaults to `http://localhost:3000`.

Passwords are hashed before they are saved. Login uses a seven-day HttpOnly session cookie. Signed-in likes and playlists are stored on the MongoDB user record; guest likes/playlists remain in browser local storage.

## API routes

- `GET /api/songs` and `GET /api/cover/:filename` serve the existing local music catalog.
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, and `POST /api/auth/logout` handle accounts.
- `GET /api/library` and `PUT /api/library/:kind/:filename` store signed-in likes and playlist items.
- `GET /api/admin/stats` is restricted to admin users.

An initial admin is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD` when the backend connects to MongoDB. Set the admin password to a unique value of at least 12 characters.

## Deployment status

The app is deployment-ready at the code/configuration level, but publishing needs a hosting provider and a working Atlas URI. Set `FRONTEND_ORIGIN`, `PUBLIC_API_URL`, `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the backend host. Set `VITE_API_URL` to the backend's public HTTPS URL when building the frontend.

The repository ignores `music/*.mp3`, and cloud hosts do not automatically receive files from the local music folder. Upload/serve the production catalog from durable object storage or include licensed audio files in the deployment before expecting hosted playback.
