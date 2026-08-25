const express = require('express');
const mongoProductRoutes = require('./routes/mongoProductRoutes');
const sqlProductRoutes = require('./routes/sqlProductRoutes');
const globalErrorHandler = require('./middleware/errorHandler');
const AppError = require('./utils/AppError');

/**
 * Builds the app without connecting to either database — the caller
 * (server.js, or a test) is responsible for that, and hands the SQL pool
 * in here since Express has no equivalent of Mongoose's implicit global
 * connection for a non-ODM driver.
 *
 * Both controllers are mounted side by side under their own prefix
 * (rather than each owning the bare `/products` path, which the brief's
 * route table shows per-controller) so the two implementations can be
 * compared against the same running server, on the same product shape,
 * request for request.
 */
function createApp({ sqlPool } = {}) {
  const app = express();

  app.use(express.json());
  app.locals.sqlPool = sqlPool;

  app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

  app.use('/mongo/products', mongoProductRoutes);
  app.use('/mysql/products', sqlProductRoutes);

  // No path given: this catches anything not matched above. A bare '*'
  // wildcard route (valid in Express 4) throws under Express 5's router
  // (path-to-regexp v7 requires a named wildcard segment) — omitting the
  // path entirely sidesteps that and is simpler besides.
  app.use((req, res, next) => {
    next(new AppError(`Route ${req.originalUrl} not found.`, 404));
  });

  app.use(globalErrorHandler);

  return app;
}

module.exports = createApp;
