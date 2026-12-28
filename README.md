# Mini Social

A React and Express social feed backed by MongoDB. Members can share text, photos or both, toggle likes and comment on posts. MongoDB stores users and posts in two collections. Comments are embedded in posts and likes reference user IDs.

## Local setup

Use Node.js 22 and a running MongoDB database. Install dependencies with npm ci in both client and server.

Create server/.env using server/.env.example and set a random JWT_SECRET. Run npm start in server and npm run dev in client. Open the address printed by Vite. The API defaults to port 5000.

For a single local server, run npm run build in client before starting server. Open http://127.0.0.1:5000. Leave CLIENT_URL unset for local Vite development so Express does not reserve the Vite port.

## Deployment

1. Create a MongoDB Atlas database user and allow connections from the Render service's outbound IP addresses.
2. On Render create a Node web service rooted at server. Build with npm ci and start with npm start. Set MONGODB_URI to the Atlas connection string with the database name, JWT_SECRET to a private random value and NODE_ENV to production. Use /health as the health check.
3. Import client into Vercel as a Vite project. Set VITE_API_URL to the Render HTTPS origin without /api. Build with npm run build and publish dist.
4. Set CLIENT_URL on Render to the Vercel production origin. Verify signup, login, posting, likes and comments from the deployed site.

Keep database credentials and JWT_SECRET on the server. Only the public API origin belongs in the client environment.
