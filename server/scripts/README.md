# AttendEase development demo data

Run `npm run seed` from the repository root. The script loads `server/.env`, and refuses to connect unless `MONGODB_URI` points to a loopback host and `NODE_ENV` is not `production`. It reuses the existing administrator and only creates or updates the stable `example.edu` demo accounts and `DEMO-*` subjects.

The first successful run creates `server/scripts/demo-credentials.local.json` with a cryptographically generated password for the seeded faculty and student accounts. That file is ignored by Git. It also records the existing administrator email and explains that the administrator password remains the value already configured in `server/.env`; the seed never changes it.

Delete the local credentials file only if you intend to generate a new demo password. Rerunning the seed is otherwise safe and does not duplicate sessions, attendance rows, notifications, or activity events.
