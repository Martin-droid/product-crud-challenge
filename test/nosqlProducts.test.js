const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { setupMongoEnv, teardownMongoEnv } = require('./testUtils');
const Product = require('../src/models/mongoProduct');

let app;
let mongod;

before(async () => {
  ({ app, mongod } = await setupMongoEnv());
});

after(async () => {
  await teardownMongoEnv({ mongod });
});

beforeEach(async () => {
  await Product.deleteMany({});
});

test('POST /mongo/products creates a product with the default inStock', async () => {
  const res = await request(app).post('/mongo/products').send({ name: 'Keyboard', price: 49.99, category: 'Electronics' });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.product.name, 'Keyboard');
  assert.equal(res.body.data.product.inStock, true);
});

test('POST /mongo/products rejects a missing price', async () => {
  const res = await request(app).post('/mongo/products').send({ name: 'Mouse' });
  assert.equal(res.status, 400);
});

test('GET /mongo/products lists all products', async () => {
  await request(app).post('/mongo/products').send({ name: 'A', price: 1 });
  await request(app).post('/mongo/products').send({ name: 'B', price: 2 });
  const res = await request(app).get('/mongo/products');
  assert.equal(res.status, 200);
  assert.equal(res.body.results, 2);
});

test('GET /mongo/products/:id returns one product', async () => {
  const created = await request(app).post('/mongo/products').send({ name: 'Chair', price: 89 });
  const res = await request(app).get(`/mongo/products/${created.body.data.product._id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.product.name, 'Chair');
});

test('GET /mongo/products/:id returns 404 for an unknown (but validly formatted) id', async () => {
  const res = await request(app).get('/mongo/products/507f1f77bcf86cd799439011');
  assert.equal(res.status, 404);
});

test('GET /mongo/products/:id returns 400 for a malformed id, not a 500', async () => {
  const res = await request(app).get('/mongo/products/not-a-valid-id');
  assert.equal(res.status, 400);
});

test('PUT /mongo/products/:id updates only the fields provided', async () => {
  const created = await request(app).post('/mongo/products').send({ name: 'Desk', price: 150, category: 'Furniture' });
  const id = created.body.data.product._id;

  const res = await request(app).put(`/mongo/products/${id}`).send({ inStock: false });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.product.inStock, false);
  assert.equal(res.body.data.product.name, 'Desk');
  assert.equal(res.body.data.product.price, 150);
});

test('PUT /mongo/products/:id returns 404 for an unknown id', async () => {
  const res = await request(app).put('/mongo/products/507f1f77bcf86cd799439011').send({ price: 10 });
  assert.equal(res.status, 404);
});

test('DELETE /mongo/products/:id removes the product, returning 204 with no body', async () => {
  const created = await request(app).post('/mongo/products').send({ name: 'Lamp', price: 20 });
  const id = created.body.data.product._id;

  const res = await request(app).delete(`/mongo/products/${id}`);
  assert.equal(res.status, 204);
  assert.equal(res.text, '');

  const listRes = await request(app).get('/mongo/products');
  assert.equal(listRes.body.results, 0);
});

test('DELETE /mongo/products/:id returns 404 for an unknown id', async () => {
  const res = await request(app).delete('/mongo/products/507f1f77bcf86cd799439011');
  assert.equal(res.status, 404);
});
