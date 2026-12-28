# Mini Social

**[Open the live website](https://mini-social-app-gamma-livid.vercel.app/)** · [Check API health](https://mini-social-app-x0yt.onrender.com/health)

Mini Social is a full-stack social feed where members share updates and photos, like posts, and join conversations. To try it, open the website and select **New here? Create account**. Posts are visible to other signed-in members.

## Features

- **Accounts** — Sign up with a name, email, and password. Stay signed in across refreshes or log out from the feed.
- **Feed** — Browse the newest posts first, with each author's name and posting time.
- **Posts** — Share text, a photo, or both. Attach one JPEG, PNG, GIF, or WebP image up to 4 MB.
- **Likes** — Select the heart to like a post or remove your like. The count updates in the feed.
- **Comments** — Read replies under each post and add your own. Empty replies are disabled.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite, JavaScript, CSS |
| API | Node.js, Express 5, Multer for image uploads |
| Authentication | bcryptjs for password hashing and JSON Web Tokens for sessions |
| Database | MongoDB with Mongoose |
| Hosting | Vercel for the frontend, Render for the API, MongoDB Atlas for production data |

## Run locally

Install Git, Node.js 22 with npm, and MongoDB. Start MongoDB locally or use a separate Atlas development database.

### 1. Clone the repository and install dependencies

```sh
git clone https://github.com/AMRUTHAKAVYA33/mini-social-app.git
cd mini-social-app
npm ci --prefix server
npm ci --prefix client
```

### 2. Configure the API

Copy [`server/.env.example`](server/.env.example) to `server/.env`. Generate a private signing secret with Node.js.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Use the generated value for `JWT_SECRET` in `server/.env`. For local MongoDB, use these settings.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/mini_social
JWT_SECRET=replace_with_the_generated_value
PORT=5000
```

If you use Atlas, replace `MONGODB_URI` with your development connection string, include the database name, and allow your IP address in Atlas. Keep `server/.env` private.

### 3. Start the API and frontend

Run each command from the repository root in a separate terminal.

**Terminal 1 — API**

```sh
npm start --prefix server
```

Wait for the MongoDB connection message. [Local API health](http://127.0.0.1:5000/health) should return `OK`.

**Terminal 2 — frontend**

```sh
npm run dev --prefix client
```

Open the URL printed by Vite, usually [http://localhost:5173](http://localhost:5173). Leave `CLIENT_URL` and `VITE_API_URL` unset locally. [Vite](client/vite.config.js) proxies `/api` requests to port 5000.

To serve the production build locally, stop both processes, run `npm run build --prefix client`, then run `npm start --prefix server`. Open [http://127.0.0.1:5000](http://127.0.0.1:5000).

## Deploy your own instance

| Service | Root directory | Build command | Start command or output |
| --- | --- | --- | --- |
| Render web service | `server` | `npm ci` | `npm start` |
| Vercel Vite project | `client` | `npm run build` | `dist` |

1. **MongoDB Atlas** — Create a database user with read/write access to the app database. Add your Render service's outbound IP ranges to the Atlas IP access list.
2. **Render** — Set `MONGODB_URI` to the Atlas URI with the database name, set a new private `JWT_SECRET`, and set `NODE_ENV=production`. Use `/health` for the health check.
3. **Vercel** — Set `VITE_API_URL` to your Render HTTPS origin without `/api`. The client appends that path. Redeploy the frontend whenever this value changes.
4. **Render** — Set `CLIENT_URL` to your Vercel production origin, including `https://` and no path. Redeploy the API so it allows requests from that origin.

Keep database credentials and signing secrets on the server. Values prefixed with `VITE_` are included in the public frontend build.

## Verify the deployment

Check that `/health` returns HTTP 200. Create an account, log out, and sign back in. Publish a post, like it, and add a comment. Refresh the page to verify the post, like, and comment persist.
