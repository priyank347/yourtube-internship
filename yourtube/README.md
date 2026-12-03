# YourTube Frontend

Next.js (Pages Router) frontend. See the [main README](../README.md) for features, backend setup, testing and admin instructions.

Live: https://yourtube-internship.vercel.app

## Run locally

Create `.env.local`:

    BACKEND_URL=http://localhost:5000

Then:

    npm install
    npm run dev

Open http://localhost:3000

## Main pages

- `/` home, `/watch/[id]` player and comments
- `/subscription`, `/downloads`, `/security`, `/call`, `/admin`