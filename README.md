# YourTube: Advanced Features on the MERN YouTube Clone

A YouTube clone built with the MERN stack, extended with an advanced commenting system, subscriptions, downloads, account security, a custom video player and real-time video calling. All work was done on the same project built during training.

## Live Demo

- Live URL: https://yourtube-internship.vercel.app
- Backend API: https://yourtube-internship-xo4u.onrender.com
- Demo video: https://drive.google.com/file/d/1HM5OtK7odNRu3fik4DSkB7eOnWoTQKOX/view?pli=1
- Repository: https://github.com/priyank347/yourtube-internship

Note: the backend is on a free plan and may take up to a minute to wake on the first request. Uploaded videos on free hosting may be lost after a restart.

## Tech Stack

- Frontend: Next.js (Pages Router), React, TypeScript, Tailwind CSS, Axios, Firebase Auth
- Backend: Node.js, Express, MongoDB (Mongoose), Socket.IO, Razorpay (test mode), Nodemailer/Brevo

## Project Structure

```
you_tube2.0/
  server/     Express API (controllers, Modals, routes, middleware, utils, tests)
  yourtube/   Next.js frontend
```

## Features

### Task 1: Advanced multilingual commenting
Username, picture, city, timestamp and edited status; 15-minute edit/delete window; like/dislike; threaded replies; @mentions; sorting (newest, oldest, most liked, most relevant); translation with language detection and failure handling (original preserved); profanity, spam, duplicate, repeated-character, emoji and malicious-link detection; rate limiting with a math CAPTCHA; reporting with predefined reasons; admin moderation page with logs and duplicate-report handling; soft deletion of parents with replies; edit-conflict protection.

### Task 2: Download management
Plan-based daily and monthly quotas, IST midnight reset, duplicate-download protection, interrupted/failed downloads not counted, per-user request lock, Downloads page with audit records (IP, browser, OS, device, plan).

### Task 3: Subscriptions
Free, Bronze, Silver, Gold plans (monthly, quarterly, yearly); Razorpay test payments with signature verification; failed, cancelled and duplicate payment handling; invoice email; billing history; upgrade, downgrade, renew, cancel; automatic downgrade to Free on expiry.

### Task 4: Theme and account security
IST-based theme (light 5 AM to 12 PM, otherwise dark) with manual override saved to the profile; login history with IP, browser, OS, device and approximate location; email OTP on new device or IP; trusted devices; account security page.

### Task 5: Custom video player
Custom controls, volume slider, speeds 0.5x to 2x, 10-second seek, theater mode, fullscreen, Picture-in-Picture, resume position, completion marking, autoplay countdown, keyboard shortcuts, auto-hiding controls.

### Task 6: Video calling
WebRTC calls for up to 6 participants via a room link: mute, camera, front/rear switch, screen share, participant list, raise hand, in-call chat with emojis and files, speaking indicator, connection quality, duration, host controls (mute, remove, lock, co-host, permissions), reconnection handling.

## Setup

### Backend

```bash
cd server
npm install
```

Create `server/.env`:

```
PORT=5000
DB_URL=<MongoDB connection string>
ADMIN_EMAILS=<admin email, comma separated>
MAIL_USER=<sender email>
MAIL_PASS=<Gmail app password>
BREVO_API_KEY=<optional, for hosted email>
RAZORPAY_KEY_ID=<test key id>
RAZORPAY_KEY_SECRET=<test key secret>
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

An automated API test script for reporting, admin access, moderation, soft deletion and edit conflicts is in `server/tests/`:

```bash
cd server
node tests/test-chunk2.mjs <ADMIN_USER_ID>
```

## Admin Access

Add the admin email to `ADMIN_EMAILS`. That user can open `/admin`.

## Test Payments

Razorpay test mode: card `4111 1111 1111 1111`, any future expiry, any CVV. No real money is charged.

## Known Limitations

- The API identifies users by id; JWT-based API authentication is a planned improvement.
- OTP is email only. Location is approximate and IP-based.
- Premium content gating, watch-time limits and ads are not fully enforced; auto-renew is a flag in test mode.
- The player shows a time tooltip on hover, not frame previews.
- Video calls use STUN only (no TURN), no recording, max 6 participants.
- Rate-limit and CAPTCHA state is kept in server memory.