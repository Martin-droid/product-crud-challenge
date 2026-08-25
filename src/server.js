require('dotenv').config();
const mongoose = require('mongoose');
const createApp = require('./app');
const { createPool, ensureSchema } = require('./config/mysql');

const PORT = process.env.PORT || 5000;

async function start() {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not set. Copy .env.example to .env and fill it in.');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const sqlPool = createPool({
    ...(process.env.MYSQL_SOCKET_PATH
      ? { socketPath: process.env.MYSQL_SOCKET_PATH }
      : { host: process.env.MYSQL_HOST || 'localhost', port: process.env.MYSQL_PORT || 3306 }),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'product_crud',
  });
  await ensureSchema(sqlPool);
  console.log('Connected to MySQL and verified the products table exists');

  const app = createApp({ sqlPool });
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`  Mongo-backed:  http://localhost:${PORT}/mongo/products`);
    console.log(`  MySQL-backed:  http://localhost:${PORT}/mysql/products`);
  });
}

start();
