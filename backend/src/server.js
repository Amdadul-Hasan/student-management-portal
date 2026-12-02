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

app.listen(port, () => console.log(`API listening on ${port}`));
