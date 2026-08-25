const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mysql = require('mysql2/promise');
const createApp = require('../src/app');
const { createPool, ensureSchema } = require('../src/config/mysql');

const SQL_TEST_DB = process.env.MYSQL_TEST_DATABASE || 'product_crud_test';
const SQL_CONFIG = {
  ...(process.env.MYSQL_SOCKET_PATH
    ? { socketPath: process.env.MYSQL_SOCKET_PATH }
    : { host: process.env.MYSQL_HOST || 'localhost', port: process.env.MYSQL_PORT || 3306 }),
  user: process.env.MYSQL_USER || process.env.USER,
  password: process.env.MYSQL_PASSWORD || '',
};

/**
 * Mongo is fully hermetic — mongodb-memory-server boots a real, disposable
 * MongoDB with no external server required.
 */
async function setupMongoEnv() {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const app = createApp({});
  return { app, mongod };
}

async function teardownMongoEnv({ mongod }) {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await mongod.stop();
}

/**
 * MySQL has no equally mature hermetic-testing equivalent (see README), so
 * this connects to a real, reachable MySQL/MariaDB server and creates its
 * own disposable database there, dropped again in teardown — it never
 * touches any other database on that server.
 *
 * Kept entirely separate from setupMongoEnv() on purpose: node's test
 * runner executes test files in parallel by default, and two files both
 * calling a single combined setup would race to DROP/CREATE the same
 * MySQL database at the same time. Only the SQL test file calls this.
 */
async function setupMysqlEnv() {
  const admin = await mysql.createConnection(SQL_CONFIG);
  await admin.query(`DROP DATABASE IF EXISTS \`${SQL_TEST_DB}\``);
  await admin.query(`CREATE DATABASE \`${SQL_TEST_DB}\``);
  await admin.end();

  const sqlPool = createPool({ ...SQL_CONFIG, database: SQL_TEST_DB });
  await ensureSchema(sqlPool);

  const app = createApp({ sqlPool });
  return { app, sqlPool };
}

async function teardownMysqlEnv({ sqlPool }) {
  await sqlPool.query(`DROP DATABASE IF EXISTS \`${SQL_TEST_DB}\``);
  await sqlPool.end();
}

module.exports = { setupMongoEnv, teardownMongoEnv, setupMysqlEnv, teardownMysqlEnv };
