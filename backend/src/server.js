require('dotenv').config();
const path = require('path');
const { createDb } = require('./db');
const { createApp } = require('./app');

const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : path.join(__dirname, '..', 'data.sqlite');

const db = createDb(dbPath);
const app = createApp(db);
const port = process.env.PORT || 4000;

// Bind to localhost only: the API must only be reachable via the Nginx
// reverse proxy on the same machine. Binding 0.0.0.0 would let anyone hit
// the API directly, bypassing Nginx (and TLS) entirely, and since
// `trust proxy` is unconditionally on, a direct client could forge its own
// X-Forwarded-For and dodge rate limiting.
app.listen(port, '127.0.0.1', () => console.log(`API listening on ${port}`));
