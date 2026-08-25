const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// The pool is attached to the app (see app.js) rather than imported as a
// singleton, so tests can point the same controller at a disposable
// database instead of whatever's configured for the real server.
function getPool(req) {
  return req.app.locals.sqlPool;
}

/**
 * mysql2 returns DECIMAL columns as strings and BOOLEAN/TINYINT columns as
 * 0/1 — normalized here so the JSON response has the same shape
 * (camelCase, real number, real boolean) as the Mongo controller's.
 */
function rowToProduct(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    category: row.category,
    inStock: Boolean(row.in_stock),
  };
}

exports.createProduct = catchAsync(async (req, res, next) => {
  const { name, price, category = null, inStock = true } = req.body;

  if (typeof name !== 'string' || !name.trim() || typeof price !== 'number' || Number.isNaN(price)) {
    return next(new AppError('name (string) and price (number) are required.', 400));
  }

  const pool = getPool(req);
  const [result] = await pool.query(
    'INSERT INTO products (name, price, category, in_stock) VALUES (?, ?, ?, ?)',
    [name.trim(), price, category, Boolean(inStock)],
  );

  const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
  res.status(201).json({ status: 'success', data: { product: rowToProduct(rows[0]) } });
});

exports.getAllProducts = catchAsync(async (req, res) => {
  const pool = getPool(req);
  const [rows] = await pool.query('SELECT * FROM products');
  res.status(200).json({ status: 'success', results: rows.length, data: { products: rows.map(rowToProduct) } });
});

exports.getProduct = catchAsync(async (req, res, next) => {
  const pool = getPool(req);
  const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (rows.length === 0) return next(new AppError('No product found with that ID.', 404));
  res.status(200).json({ status: 'success', data: { product: rowToProduct(rows[0]) } });
});

exports.updateProduct = catchAsync(async (req, res, next) => {
  const pool = getPool(req);
  const [existingRows] = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (existingRows.length === 0) return next(new AppError('No product found with that ID.', 404));

  const existing = existingRows[0];
  const { name, price, category, inStock } = req.body;

  const updated = {
    name: name !== undefined ? name : existing.name,
    // existing.price is a string (mysql2's DECIMAL handling) — must be
    // coerced back to a number, or the unchanged-price case would fail
    // the typeof check below even though nothing invalid was sent.
    price: price !== undefined ? price : Number(existing.price),
    category: category !== undefined ? category : existing.category,
    inStock: inStock !== undefined ? Boolean(inStock) : Boolean(existing.in_stock),
  };

  if (typeof updated.name !== 'string' || !updated.name.trim()) {
    return next(new AppError('name must be a non-empty string.', 400));
  }
  if (typeof updated.price !== 'number' || Number.isNaN(updated.price)) {
    return next(new AppError('price must be a number.', 400));
  }

  await pool.query(
    'UPDATE products SET name = ?, price = ?, category = ?, in_stock = ? WHERE id = ?',
    [updated.name.trim(), updated.price, updated.category, updated.inStock, req.params.id],
  );

  const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
  res.status(200).json({ status: 'success', data: { product: rowToProduct(rows[0]) } });
});

exports.deleteProduct = catchAsync(async (req, res, next) => {
  const pool = getPool(req);
  const [result] = await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
  if (result.affectedRows === 0) return next(new AppError('No product found with that ID.', 404));
  res.status(204).end();
});
