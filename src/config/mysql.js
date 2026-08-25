const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

/**
 * `socketPath`, when given, takes priority over host/port. This matters
 * because Node's `mysql2` driver always makes a real TCP connection for a
 * host like "localhost" — unlike the `mysql` CLI (linked against a C
 * client library that transparently substitutes a Unix socket for
 * "localhost"), so a local server whose only passwordless auth is the
 * Unix-socket peer-credential plugin will reject mysql2's TCP attempt
 * with "Access denied" even though the CLI connects with zero
 * configuration. See README.md.
 */
function createPool(config) {
  const connection = config.socketPath
    ? { socketPath: config.socketPath }
    : { host: config.host, port: config.port };

  return mysql.createPool({
    ...connection,
    user: config.user,
    password: config.password,
    database: config.database,
    waitForConnections: true,
    connectionLimit: 10,
  });
}

async function ensureSchema(pool) {
  const schema = fs.readFileSync(path.join(__dirname, '..', '..', 'sql', 'schema.sql'), 'utf8');
  await pool.query(schema);
}

module.exports = { createPool, ensureSchema };
