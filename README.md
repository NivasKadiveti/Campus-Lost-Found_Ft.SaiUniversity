# Campus Lost and Found Portal

Sai University - Web Technology and Internet Programming - individual full-stack project.

A responsive, database-driven web application where students report lost and found items, search and filter listings,
submit claims and track recovery. Administrators manage listings, claims and statuses and see basic statistics.

**Deployed URL:** https://campus-lost-found-ft-saiuniversity.onrender.com/
**GitHub repository:** https://github.com/NivasKadiveti/Campus-Lost-Found_Ft.SaiUniversity

## Features

- Responsive home page with recently reported items and search options
- Registration, login and logout (JWT, bcrypt-hashed passwords), protected pages and API routes
- Lost / found reports: item name, category, description, location, date, optional image (JPG/PNG/WebP, max 2 MB)
- Keyword search and filters by category, location and listing type, with pagination
- Claims: submit, review, approve or reject; claim status is separate from item status
- User dashboard: my listings (edit, resolve, delete), my claims, claims received on my items
- Admin dashboard: all listings and claims, change item status, delete, statistics
- Seed script with 12 demo items, 3 demo claims, 1 admin and 2 demo students
- Postman collection with 27 automated test cases
- **Custom feature (switch with `CUSTOM_FEATURE` in `.env`)** - use the one your instructor approved:
  - `date-sorting`: sort by recently reported / newest date / oldest date
  - `duplicate-alert`: warns on the report form when similar open listings exist (same category and location)
  - `building-filter`: location becomes a campus-building dropdown on the report and browse pages

## Technology

HTML5, CSS3, JavaScript ES6+ modules and Fetch API (frontend) - Node.js, Express.js, Mongoose (backend) - MongoDB -
Postman - Git/GitHub.

## Setup

Requirements: Node.js 18+ (20 or 22 recommended), npm, and MongoDB (local install or a free MongoDB Atlas cluster).

```bash
npm install
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```

Edit `.env` and set real values:

| Variable | Meaning |
| --- | --- |
| `PORT` | Port to listen on (default 3000) |
| `MONGODB_URI` | Local URI or MongoDB Atlas connection string |
| `JWT_SECRET` | Long random string. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `2d` |
| `CUSTOM_FEATURE` | `date-sorting`, `duplicate-alert` or `building-filter` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_PASSWORD` | Used only by the seed script to create demo accounts |

```bash
npm run seed      # adds demo data (only if no items exist)
npm start         # http://localhost:3000
npm run dev       # restart automatically on file changes
npm run seed:reset   # wipes ALL items and claims, then seeds again
```

Demo accounts created by the seed script (demo data only): the admin from `ADMIN_EMAIL`, plus
`anika@campus.test` and `rahul@campus.test` (password = `DEMO_PASSWORD`).

## Project structure

```
server.js            Express app: middleware, routes, static files, error handler
config/              database connection and shared constants
models/              User, Item, Claim (Mongoose schemas)
middleware/          auth (JWT + admin check), upload (multer), error handler
controllers/         business rules for auth, items, claims, admin
routes/              URL -> controller mapping
seed/seed.js         demo data
public/              frontend: HTML pages, css/styles.css, js/ (ES modules), uploads/
postman/             exported Postman collection
```

## REST API

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/api/auth/register` | public |
| POST | `/api/auth/login` | public |
| POST | `/api/auth/logout` | logged in |
| GET | `/api/auth/me` | logged in |
| GET | `/api/items?q=&category=&location=&type=&sort=&page=&limit=` | public |
| GET | `/api/items/mine` | logged in |
| GET | `/api/items/similar?category=&location=` | public |
| GET | `/api/items/:id` | public |
| POST | `/api/items` (JSON or multipart with `image`) | logged in |
| PATCH | `/api/items/:id` | owner or admin |
| DELETE | `/api/items/:id` | owner or admin |
| POST | `/api/items/:id/claims` | logged in, not the owner |
| GET | `/api/items/:id/claims` | owner or admin |
| GET | `/api/claims/my` | logged in |
| GET | `/api/claims/received` | logged in |
| PATCH | `/api/claims/:id/review` | owner or admin, never your own claim |
| GET | `/api/admin/stats` | admin |
| GET | `/api/admin/claims` | admin |

Send the token as `Authorization: Bearer <token>`.

## Testing with Postman

1. Import `postman/CampusLostFound.postman_collection.json`.
2. In the collection variables set `adminEmail` and `adminPassword` to the values in your `.env`.
3. Make sure the server is running, then run the collection with the Collection Runner (in order).
4. Save screenshots of the runner summary and of individual requests (method, URL, body, status, response) for the report.

## Security notes

- Passwords hashed with bcrypt; password hashes are never returned by the API
- JWT-protected routes; admin routes check the role on the server; owners/admins only for edit, delete and review
- Role is never accepted from the request body (nobody can register as admin)
- Server-side validation for every input; query values are type-checked and regex input is escaped
- Helmet security headers, login rate limiting, upload type and size limits, random upload file names
- Secrets live in `.env` (git-ignored); `.env.example` has placeholders only
- Frontend builds the page with `textContent` so user text cannot inject HTML

## Deployment (Render + MongoDB Atlas)

1. Atlas: create a free cluster, a database user, and allow network access (0.0.0.0/0 for Render's free tier). Copy the connection string and add a database name, e.g. `...mongodb.net/campus_lost_found?...`.
2. Push this project to GitHub.
3. Render: New > Web Service > connect the repository. Build command `npm install`, start command `npm start`.
4. Add environment variables: `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CUSTOM_FEATURE`, `NODE_ENV=production`.
5. Seed the hosted database once from your computer: put the Atlas URI in your local `.env` and run `npm run seed`.
6. Open the Render URL, test register/login/report/claim/admin, and add the URL at the top of this README.

## Known limitations

- Logout is client-side (JWT is stateless): the token is deleted from the browser.
- Uploaded images are stored on the server disk. Free hosting plans have temporary disks, so images may disappear after a redeploy. Use cloud image storage (for example Cloudinary) for permanent images.
- The admin listing table shows the latest 100 listings.

## AI assistance disclosure

_Write your own statement here following Sai University rules: which tool you used, what for, and what you changed or wrote yourself._
