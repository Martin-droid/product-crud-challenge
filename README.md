# Product CRUD Challenge: SQL & NoSQL Edition

The same Product CRUD implemented twice against two different database systems —
[`NoSQLcontroller.js`](src/controllers/NoSQLcontroller.js) via Mongoose against
MongoDB, [`SQLcontroller.js`](src/controllers/SQLcontroller.js) via `mysql2` with
parameterized queries against MySQL/MariaDB — mounted side by side behind a matching
JSON shape, so the same request against either one returns a comparable response.

## Run it

```bash
npm install
cp .env.example .env   # fill in MONGO_URI, MYSQL_* — see "MySQL connection" below
npm start                # http://localhost:5000
npm test                  # 20 tests: 10 against a real ephemeral MongoDB, 10 against a real MySQL/MariaDB
```

```
POST   /mongo/products        POST   /mysql/products
GET    /mongo/products         GET    /mysql/products
GET    /mongo/products/:id      GET    /mysql/products/:id
PUT    /mongo/products/:id       PUT    /mysql/products/:id
DELETE /mongo/products/:id        DELETE /mysql/products/:id
```

Both controllers are mounted under their own prefix on the *same* running server —
the brief's route table shows each at the bare `/products`, but mounting them side
by side is what actually lets the two implementations be compared request for
request, rather than requiring two separate servers.

## The product shape

Both APIs return the same fields for the same conceptual product:

```json
{ "id": 1, "name": "Wireless Mouse", "price": 24.99, "category": "Electronics", "inStock": true }
```

Mongo's version also carries `_id` (not `id`) and Mongoose's `__v` — inherent to
each system, not something worth papering over. Everything else matches, because
MySQL's own storage convention doesn't: the table
([`sql/schema.sql`](sql/schema.sql)) uses `in_stock` (SQL's snake_case convention),
and [`SQLcontroller.js`](src/controllers/SQLcontroller.js) normalizes it to `inStock`
on the way out — mysql2 also returns `DECIMAL` columns as strings and
`BOOLEAN`/`TINYINT` as `0`/`1`, both coerced back to a real number and boolean in
the same normalization step, so a client can treat both APIs identically without
knowing which database is behind either one.

## MySQL connection

`.env.example` documents two ways to connect:

- **`MYSQL_HOST`/`MYSQL_PORT`** — a normal TCP connection, what you'd use for a real
  remote server (a managed MySQL instance, a Docker container, etc.).
- **`MYSQL_SOCKET_PATH`** — connects over a Unix socket instead, and takes priority
  over host/port when set.

**Why the socket option exists, concretely:** a local Homebrew MySQL/MariaDB
install commonly allows the installing OS user to connect with *zero* password
purely because the `mysql` CLI silently substitutes a Unix socket for a
`"localhost"` host (a convention baked into the C client library `mysql` links
against). Node's `mysql2` driver has no such special case — asking it to connect to
`host: "localhost"` makes a real TCP connection, which hits real password
authentication and fails with "Access denied" even though the CLI "just works" with
no configuration at all. `MYSQL_SOCKET_PATH=/tmp/mysql.sock npm test` (adjust the
path — find yours with `mysql -u your_user -e "SHOW VARIABLES LIKE 'socket';"`) is
what actually let this be tested against a real local database without setting up a
password. Found by hitting the actual error, not anticipated in advance.

## Testing performed

- **`npm test`** — 20 tests, 10 per controller, run in parallel:
  - Mongo: `mongodb-memory-server` boots a real, disposable MongoDB — no external
    server required at all.
  - MySQL: connects to a real, reachable MySQL/MariaDB server and creates its own
    disposable database there (dropped again at teardown, never touching anything
    else on that server) — there's no equally mature "boots its own ephemeral MySQL"
    package the way Mongo has one (the closest candidate,
    `mysql-memory-server`, tried to shell out to the system's `mysqld` binary here
    and failed, because that binary turned out to be MariaDB, which doesn't support
    the `--initialize-insecure` flag that package's system-binary path assumes).
    Worth knowing as a real, current gap in the two ecosystems' tooling, not
    something to paper over.
  - Both suites cover create/validate, list, get-one (404 on unknown, 400 on a
    malformed id — not a 500), partial update, and delete (204, no body). The SQL
    suite adds one more: a parameterized-query injection attempt (`name` containing
    `Robert'); DROP TABLE products; --`) is stored as inert literal text, not
    executed — the table is still there and queryable afterward.
- **A live end-to-end run** through the actual entry point (`node src/server.js`,
  not the test harness), against a real ephemeral MongoDB and a real scratch MySQL
  database: created an equivalent product on both backends, confirmed the response
  shapes line up field for field, updated and deleted both, confirmed both return
  404 afterward, and re-ran the injection attempt through a live `curl` request
  against the running server.

## Three real bugs found and fixed while testing this — not assumed correct

1. **`app.all('*', ...)` throws under Express 5.** This project installs Express 5
   (unlike a sibling checkpoint that pinned Express 4 for unrelated reasons); a bare
   `'*'` wildcard route — valid in Express 4 — throws `Missing parameter name at
   index 1: *` at startup, because Express 5's router (`path-to-regexp` v7) requires
   a *named* wildcard segment. This wasn't a subtle behavioral difference — it broke
   every route in the app, every test, immediately. Fixed by dropping the path
   argument entirely: a path-less `app.use(...)` mounted last already catches
   anything unmatched, without touching wildcard syntax at all. See
   [`src/app.js`](src/app.js).
2. **A deprecation warning on every update.** Mongoose's `findByIdAndUpdate(..., {
   new: true })` — the option that returns the document *after* the update instead
   of before — logs a deprecation warning on this Mongoose version; `{
   returnDocument: 'after' }` is what it wants instead. See
   [`src/controllers/NoSQLcontroller.js`](src/controllers/NoSQLcontroller.js).
3. **The MySQL socket/TCP auth gap above.** Not a code bug exactly, but a real
   environment mismatch between "the tool I used to verify this by hand" (`mysql`
   CLI) and "the driver the application actually uses" (`mysql2`) that would have
   made the SQL half of this checkpoint untestable without tracking down.

## Structure

```
sql/schema.sql                 # CREATE TABLE products (id, name, price, category, in_stock)
src/
├── app.js                       # createApp({ sqlPool }) — mounts both controllers, doesn't connect to either DB
├── server.js                      # entry point: connects Mongo + MySQL, ensures the SQL schema, then listens
├── config/mysql.js                 # pool factory (host/port or socketPath) + schema initialization
├── models/mongoProduct.js           # Mongoose schema
├── controllers/NoSQLcontroller.js, SQLcontroller.js
├── routes/mongoProductRoutes.js, sqlProductRoutes.js
├── middleware/errorHandler.js
└── utils/AppError.js, catchAsync.js
test/
├── testUtils.js                  # setupMongoEnv/setupMysqlEnv — deliberately separate, see comments in the file
├── nosqlProducts.test.js
└── sqlProducts.test.js
```

Requires Node.js ≥ 18, plus a reachable MySQL/MariaDB server for `npm start` and for
`sqlProducts.test.js` (Mongo's half needs nothing beyond `npm install`).
