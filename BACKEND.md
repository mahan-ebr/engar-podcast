# Local backend setup

The project contains a Node.js API, PostgreSQL database, secure admin sessions,
and local file storage. No production credentials are committed to the repo.

## 1. Environment

Copy `.env.example` to `.env` and replace `SESSION_SECRET`, `ADMIN_USERNAME`,
and `ADMIN_PASSWORD`. The password must contain at least 12 characters. Never
commit `.env`.

## 2. Start PostgreSQL

```bash
npm run db:up
```

Docker must be running and the current OS user must be allowed to use it.

## 3. Create/reset the admin account

```bash
npm run db:seed
```

Running this command again changes the selected admin account password.

## 4. Run the app

Use two terminals:

```bash
npm run dev:server
npm run dev
```

Open `http://localhost:5173/admin`. Vite proxies `/api` and `/uploads` to the
backend on port 3000.

## Production notes

- Use a managed PostgreSQL database or a backed-up PostgreSQL instance.
- Set `NODE_ENV=production`, a strong `SESSION_SECRET`, and the real HTTPS
  origin in `APP_ORIGIN`.
- Put the API behind HTTPS and a reverse proxy such as Nginx.
- Replace local upload storage with S3-compatible object storage before serving
  significant podcast traffic.
- Back up the database and object storage independently.
