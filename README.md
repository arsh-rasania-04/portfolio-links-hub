# LinkHub

A React bookmark dashboard with an Express API and MongoDB storage. Users register, sign in, create folders and manage their own bookmarks. Each folder groups links in a single pass through the loaded list.

![Dashboard](screenshots/dashboard.png)

## Run locally

Use Node.js 24 and npm. Run MongoDB locally for the API, tests and benchmark. No Atlas account is required. The React client builds independently.

From server/ run npm ci. Keep any existing server/.env private. For a fresh local setup create server/.env with MONGO_URI=mongodb://127.0.0.1:27017/linkhub and JWT_SECRET set to a long random value. Generate one with openssl rand -hex 32. Run npm start. The server waits for the database and indexes before listening on port 5001.

From client/ run npm ci followed by npm run dev. Open http://localhost:5173. For another origin set CLIENT_ORIGIN on the server and VITE_API_URL in client/.env to the API origin without a trailing slash. Run npm run lint and npm run build for frontend checks.

## API

POST /api/auth/register and POST /api/auth/login return a one-hour JWT. Pass it in x-auth-token for GET and POST /api/links and PUT and DELETE /api/links/:id. Each write uses the signed-in owner. PUT supports partial edits. Bookmark URLs must use HTTP or HTTPS.

## Verification

Run npm test and npm run benchmark from server/ with a local MongoDB instance. These scripts create and remove separate randomly named test databases. They ignore MONGO_URI and use localhost only. Set TEST_MONGO_URI to mongodb://127.0.0.1:27110 if using port 27110.

The 15 API cases cover two accounts, login, registration, validation, CRUD and ownership. The benchmark uses 10,000 synthetic bookmarks distributed evenly across 100 accounts. On MongoDB 7.0.14 the same user query returned 100 records before and after adding the userId index. MongoDB explain reported 10,000 documents examined before indexing and 100 afterward. This measures documents examined on synthetic data. It does not measure production latency.

The browser stores the token in localStorage. Each account loads its complete list. Consider pagination and reviewing session storage before public deployment.
