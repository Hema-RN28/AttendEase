# AttendEase

**Track Attendance. Predict Shortages. Stay Ahead.**

AttendEase is a full-stack attendance management app for students, faculty, and administrators. Attendance is stored in MongoDB and calculated per subject. Students can use the Gemini assistant for general questions and get attendance guidance grounded in their own verified records.

## Stack

- React 19, Vite, Tailwind CSS 4, React Router, Axios, Recharts, Lucide
- Node.js, Express 5, JWT, bcrypt, Zod, Swagger UI
- MongoDB Atlas, Mongoose
- Google GenAI JavaScript SDK (`@google/genai`)
- Vercel frontend and Render API configuration

## Run locally

Requirements: Node.js 20+ and a MongoDB Atlas connection string (or local MongoDB).

1. Copy `server/.env.example` to `server/.env`, then set `MONGODB_URI`, a long random `JWT_SECRET`, and the initial admin email/password. Add a Gemini API key to enable AI guidance.
2. In the repository root, run `npm install`.
3. Run `npm run dev` to start the API on port 5000 and Vite on port 5173.
4. Open `http://localhost:5300`. Sign in with the admin credentials configured in the server environment. Create subjects and assign faculty/students. Students and faculty can register through the app.

The API refuses to start without `JWT_SECRET` and connects to MongoDB before serving requests. If `GEMINI_API_KEY` is unset, core attendance features work and the assistant returns a setup message.

To make a real, independent Gemini API request using the server environment, run `npm run diagnose:gemini --workspace=server`. It sends a short fixed prompt, reports the configured model and sanitized provider errors, and never prints the API key.

## Roles and access

- **Admin:** bootstrapped from `ADMIN_EMAIL` and `ADMIN_PASSWORD`; manages users, subjects, thresholds, activity, and webhook subscriptions. Public registration cannot create admins.
- **Faculty:** register as faculty; an administrator assigns faculty to subjects. Assigned faculty can create and edit attendance sessions.
- **Student:** register as student; an administrator enrolls them in subjects. Students see their own attendance and notifications.

Each subject has its own threshold (default 75%, editable by an administrator). `leave` records do not count in the denominator. Shortage guidance calculates the minimum consecutive present classes needed; a 100% threshold is handled separately. The student AI assistant answers general questions and only loads personal attendance context for attendance-related questions.

## Environment variables

| Variable | Service | Description |
| --- | --- | --- |
| `PORT` | API | Port; defaults to 5000 |
| `MONGODB_URI` | API | MongoDB connection string |
| `JWT_SECRET` | API | Long, random signing secret |
| `CREDENTIAL_ENCRYPTION_KEY` | API | Independent secret used to encrypt integration credentials stored in MongoDB |
| `JWT_EXPIRES_IN` | API | Token lifetime; defaults to `7d` |
| `CLIENT_URL` | API | Allowed frontend origin(s), comma separated |
| `GEMINI_API_KEY` | API | Google AI Studio key; server-side only |
| `GEMINI_MODEL` | API | Model name; defaults to `gemini-3.1-flash-lite` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | API | First-run admin account |
| `VITE_API_URL` | Frontend | Render API origin or API base URL, e.g. `https://your-api.onrender.com` or `https://your-api.onrender.com/api` |

Never put Gemini keys or JWT secrets in frontend environment variables. Configure the bootstrap administrator credentials in the hosting provider's secret settings before deployment.

## Deployment

### Render

Use the included `render.yaml` as a blueprint or create a Node web service with root `server`, build `npm install`, start `npm start`, and health path `/api/health`. Set `MONGODB_URI`, `CLIENT_URL`, `GEMINI_API_KEY`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`; Render generates `JWT_SECRET` from the blueprint. `CLIENT_URL` accepts comma-separated frontend origins; the production Vercel origin and local Vite origins are also explicitly allowlisted by the API.

### Vercel

Import the repository. The included `vercel.json` builds the client workspace and serves `client/dist` with SPA rewrites. Set `VITE_API_URL` to the deployed Render API origin or its `/api` URL; the client normalizes either form to `/api`. Set the API's `CLIENT_URL` to the deployed Vercel origin. Redeploy the frontend after changing its environment variables because Vite embeds them at build time.

### MongoDB Atlas

Create a database user, add your API host to the network access list, and use the Atlas connection string as `MONGODB_URI`. Production deployments should restrict network access to the API host where your hosting plan supports stable outbound addresses.

## API

Swagger UI is available at `/api/docs`; health check at `/api/health`. Main endpoints include:

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/dashboard`, `GET/POST /api/subjects`, `PATCH /api/subjects/:id`
- `GET /api/attendance/students?subject=...`, `GET/POST /api/attendance/sessions`, `PATCH /api/attendance/sessions/:id`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`
- `POST /api/ai/guidance`
- Admin: `/api/admin/analytics`, `/api/admin/activity`, `/api/admin/webhooks`, `/api/admin/credentials`

All protected endpoints use `Authorization: Bearer <token>`. The attendance record has a unique `(session, student)` index and each subject/date pair is unique. Validation errors use HTTP 400, conflicts 409, and unauthorized actions 403.

## Attendance math

For each subject, `percentage = attended / counted classes * 100`. Present and absent are counted; leave is excluded. For `A` attended, `T` counted and threshold `R`, the minimum additional consecutive present classes is:

`max(0, ceil((R × T - 100 × A) / (100 - R)))`

No classes yet reports 0% and no shortage until an attendance record exists. With a 100% threshold, the answer is zero if already at 100%, and otherwise there is no finite number of additional classes that can guarantee reaching 100% after a prior absence.

## Notes

Webhook subscriptions can be registered by administrators and are stored with generated signing secrets. Deliveries include `X-AttendEase-Event` and an HMAC SHA-256 `X-AttendEase-Signature` header. The Gemini key can be configured by an administrator in the integrations page; stored keys are encrypted in MongoDB and never read back by the API. Review and provision production monitoring, backups, and institutional privacy requirements before handling real student records.
