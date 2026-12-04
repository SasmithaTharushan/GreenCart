import { test, before, after, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = 'test-only-secret';
delete process.env.CLIENT_URL;
// Pretend the database is connected; each test stubs the model calls it needs.
globalThis._greencartMongo = { conn: {}, promise: null };

const { default: app } = await import('../server/app.js');
const { default: User } = await import('../server/models/User.js');
const { default: Address } = await import('../server/models/Address.js');
const { default: Product } = await import('../server/models/Product.js');
const { default: Order } = await import('../server/models/Order.js');
const { signToken } = await import('../server/utils/auth.js');

let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
afterEach(() => mock.restoreAll());

const post = (path, body, headers = {}) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

const ID = 'a'.repeat(24);

test('health check responds with security headers', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
});

test('other origins get no CORS access by default', async () => {
  const res = await fetch(`${base}/api/health`, { headers: { origin: 'https://evil.example' } });
  assert.equal(res.headers.get('access-control-allow-origin'), null);
});

test('register rejects a short password', async () => {
  const res = await post('/api/user/register', { name: 'A', email: 'a@example.com', password: 'short' });
  assert.equal(res.status, 400);
});

test('ordering requires a login', async () => {
  assert.equal((await post('/api/order/cod', { items: [] })).status, 401);
});

test('order totals use database prices, not prices sent by the browser', async () => {
  let saved;
  mock.method(Address, 'findOne', () => ({ lean: async () => ({ _id: ID, city: 'Horana' }) }));
  mock.method(Product, 'find', () => ({
    lean: async () => [{ _id: ID, name: 'Rice', image: ['x.png'], category: 'Grains', offerPrice: 100, inStock: true }],
  }));
  mock.method(Order, 'create', async (doc) => (saved = doc));
  mock.method(User, 'findByIdAndUpdate', async () => {});

  const res = await post(
    '/api/order/cod',
    { addressId: ID, items: [{ product: ID, quantity: 3, price: 1 }] },
    { cookie: `token=${signToken({ id: ID })}` }
  );

  assert.ok(res.ok);
  assert.equal(saved.subtotal, 300);
  assert.equal(saved.tax, 6);
  assert.equal(saved.amount, 306);
});

test('repeated logins are rate limited', async () => {
  const statuses = [];
  for (let i = 0; i < 11; i += 1) statuses.push((await post('/api/user/login', {})).status);
  assert.equal(statuses[0], 400);
  assert.equal(statuses[10], 429);
});

test('wishlist keeps only unique, valid product ids', async () => {
  let saved;
  mock.method(User, 'findByIdAndUpdate', async (id, update) => (saved = update.wishlist));
  const res = await post(
    '/api/wishlist/update',
    { wishlist: [ID, ID, 'nonsense', 42] },
    { cookie: `token=${signToken({ id: ID })}` }
  );
  assert.equal(res.status, 200);
  assert.deepEqual(saved, [ID]);
});

test('changing an order status records when it happened', async () => {
  process.env.SELLER_EMAIL = 'seller@example.com';
  let change;
  mock.method(Order, 'findByIdAndUpdate', async (id, update) => (change = update));
  const cookie = `sellerToken=${signToken({ role: 'seller', email: process.env.SELLER_EMAIL })}`;
  const res = await post('/api/order/status', { orderId: ID, status: 'Packing' }, { cookie });
  assert.equal(res.status, 200);
  assert.equal(change.$set.status, 'Packing');
  assert.equal(change.$push.statusHistory.status, 'Packing');
});

test('order timeline marks the steps reached so far', async () => {
  const { timelineSteps } = await import('../src/lib/timeline.js');
  const steps = timelineSteps({ status: 'Packing', createdAt: '2026-01-01', statusHistory: [] });
  assert.deepEqual(steps.map((s) => s.done), [true, true, false, false]);
  assert.equal(steps[0].at, '2026-01-01');
  assert.equal(steps[1].at, null);
});

test('discount codes come only from the server setting', async () => {
  process.env.COUPONS = 'WELCOME10:10, BAD:200';
  const ok = await post('/api/order/coupon', { code: 'welcome10' });
  assert.deepEqual(await ok.json(), { success: true, code: 'WELCOME10', percent: 10 });
  assert.equal((await post('/api/order/coupon', { code: 'BAD' })).status, 404);
  delete process.env.COUPONS;
  assert.equal((await post('/api/order/coupon', { code: 'WELCOME10' })).status, 404);
});

test('reviews need a delivered order', async () => {
  mock.method(Order, 'exists', async () => null);
  const cookie = { cookie: `token=${signToken({ id: ID })}` };
  const res = await post('/api/review/add', { productId: ID, rating: 5 }, cookie);
  assert.equal(res.status, 403);
  assert.equal((await post('/api/review/add', { productId: ID, rating: 9 }, cookie)).status, 400);
});
