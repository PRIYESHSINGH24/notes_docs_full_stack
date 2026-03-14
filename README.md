# Assignment 3: Simple Notes App (React Native + Node.js)

This project includes:
- `mobile/`: React Native app (Expo)
- `server/`: Express API with JSON-file storage

## Features
- Signup
- Login
- Create note
- View notes
- Delete note
- View profile
- Logout

## Tech Stack
- React Native (Expo)
- Node.js + Express
- JWT auth
- bcrypt password hashing
- JSON file storage (`server/data.json`)

## 1) Run Backend

```bash
cd server
npm install
cp .env.example .env
```

Edit `.env` and set a secure secret:

```env
PORT=4000
JWT_SECRET=your_secure_secret_here
```

Start backend:

```bash
npm run dev
```

Backend runs at `http://localhost:4000`.

## 2) Run Mobile App

Open a second terminal:

```bash
cd mobile
npm install
npm run start
```

Scan the QR in Expo Go, or run iOS simulator.

## API URL for Real Device

If you test on a physical phone, `localhost` will not work.

Update `mobile/src/config.js` with your laptop IP, for example:

```js
export const API_BASE_URL = "http://192.168.1.10:4000";
```

## API Endpoints
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/profile` (Bearer token)
- `GET /api/notes` (Bearer token)
- `POST /api/notes` (Bearer token)
- `DELETE /api/notes/:id` (Bearer token)

## Notes
- This is intentionally simple for assignment use.
- Data persists in `server/data.json`.
