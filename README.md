# YourTube: Advanced Multilingual Commenting System

A YouTube clone built with the MERN stack (MongoDB, Express, React/Next.js, Node.js).
This project extends the training project with an advanced commenting system.

## Live Demo

- Live URL: _to be added after deployment_
- Demo video: _to be added_

## Tech Stack

- Frontend: Next.js (Pages Router), React, TypeScript, Tailwind CSS, Axios, Firebase Auth
- Backend: Node.js, Express, MongoDB (Mongoose)

## Project Structure

```
you_tube2.0/
  server/     Express API (controllers, Modals, routes, middleware, utils, tests)
  yourtube/   Next.js frontend
```

## Features

### Implemented (backend, verified with API tests)

- **Comment management:** username, profile picture, location, timestamp, "edited" status; edit and delete limited to the comment owner within 15 minutes
- **Interactions:** like and dislike (one reaction per user), threaded replies, @mentions
- **Sorting:** newest, oldest, most liked, most relevant
- **Moderation:** profanity filter, spam and repeated-character detection, excessive-emoji check, malicious-link blocking, duplicate-comment detection
- **Abuse control:** rate limiting and a math CAPTCHA after repeated posting
- **Reporting:** predefined reasons (spam, harassment, offensive), duplicate reports blocked, comments are flagged for admin review (never auto-deleted from dislikes)
- **Admin moderation:** review reported comments, dismiss or remove, persistent moderation logs
- **Edge cases:** deleted parent comments keep their replies (soft delete), concurrent edit conflict detection

### In Progress (frontend)

- Replies and mentions UI, CAPTCHA prompt, report button, admin page, translation

## Setup

### Backend

```bash
cd server
npm install
```

Create `server/.env`:

```
PORT=5000
DB_URL=<your MongoDB connection string>
ADMIN_EMAILS=<admin email, comma separated>
```

```bash
npm start
```

### Frontend

```bash
cd yourtube
npm install
```

Create `yourtube/.env.local`:

```
BACKEND_URL=http://localhost:5000
```

```bash
npm run dev
```

Open http://localhost:3000

## Testing

An automated API test script is included in `server/tests/`. It covers reporting,
admin access control, moderation actions, soft deletion, and edit-conflict handling.

With the backend running:

```bash
cd server
node tests/test-chunk2.mjs <ADMIN_USER_ID>
```

Each check prints PASS or FAIL. Wait about one minute between runs (rate limit window).

## Admin Access

Set the admin's email in `ADMIN_EMAILS` in `server/.env`. That user can access the
admin moderation endpoints and page.

## Known Limitations

- Authentication relies on Firebase on the client; the API identifies users by id.
  JWT-based API authentication is a planned improvement.
- Rate limit and CAPTCHA state is kept in server memory and resets on restart.