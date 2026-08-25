const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { setupMysqlEnv, teardownMysqlEnv } = require('./testUtils');

let app;
let sqlPool;

before(async () => {
  ({ app, sqlPool } = await setupMysqlEnv());
});

after(async () => {
  await teardownMysqlEnv({ sqlPool });
});

beforeEach(async () => {
  await sqlPool.query('DELETE FROM products');
  await sqlPool.query('ALTER TABLE products AUTO_INCREMENT = 1');
});

test('POST /mysql/products creates a product with the default inStock', async () => {
  const res = await request(app).post('/mysql/products').send({ name: 'Keyboard', price: 49.99, category: 'Electronics' });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.product.name, 'Keyboard');
  assert.equal(res.body.data.product.price, 49.99);
  assert.equal(res.body.data.product.inStock, true);
});

test('POST /mysql/products rejects a missing price', async () => {
  const res = await request(app).post('/mysql/products').send({ name: 'Mouse' });
  assert.equal(res.status, 400);
});

test('GET /mysql/products lists all products', async () => {
  await request(app).post('/mysql/products').send({ name: 'A', price: 1 });
  await request(app).post('/mysql/products').send({ name: 'B', price: 2 });
  const res = await request(app).get('/mysql/products');
  assert.equal(res.status, 200);
  assert.equal(res.body.results, 2);
});

test('GET /mysql/products/:id returns one product', async () => {
  const created = await request(app).post('/mysql/products').send({ name: 'Chair', price: 89 });
  const res = await request(app).get(`/mysql/products/${created.body.data.product.id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.product.name, 'Chair');
});

test('GET /mysql/products/:id returns 404 for an unknown id', async () => {
  const res = await request(app).get('/mysql/products/999999');
  assert.equal(res.status, 404);
});

test('PUT /mysql/products/:id updates only the fields provided', async () => {
  const created = await request(app).post('/mysql/products').send({ name: 'Desk', price: 150, category: 'Furniture' });
  const id = created.body.data.product.id;

  const res = await request(app).put(`/mysql/products/${id}`).send({ inStock: false });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.product.inStock, false);
  assert.equal(res.body.data.product.name, 'Desk');
  assert.equal(res.body.data.product.price, 150);
});

test('PUT /mysql/products/:id returns 404 for an unknown id', async () => {
  const res = await request(app).put('/mysql/products/999999').send({ price: 10 });
  assert.equal(res.status, 404);
});

test('DELETE /mysql/products/:id removes the product, returning 204 with no body', async () => {
  const created = await request(app).post('/mysql/products').send({ name: 'Lamp', price: 20 });
  const id = created.body.data.product.id;

  const res = await request(app).delete(`/mysql/products/${id}`);
  assert.equal(res.status, 204);
  assert.equal(res.text, '');

  const listRes = await request(app).get('/mysql/products');
  assert.equal(listRes.body.results, 0);
});

test('DELETE /mysql/products/:id returns 404 for an unknown id', async () => {
  const res = await request(app).delete('/mysql/products/999999');
  assert.equal(res.status, 404);
});

test('parameterized queries store an injection attempt literally instead of executing it', async () => {
  const maliciousName = "Robert'); DROP TABLE products; --";
  const res = await request(app).post('/mysql/products').send({ name: maliciousName, price: 9.99 });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.product.name, maliciousName);

  // If the query weren't parameterized, this payload would have dropped
  // the table — confirm it's still there and queryable.
  const listRes = await request(app).get('/mysql/products');
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.results, 1);
});
