import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addOrderToCart } from '../src/lib/reorder.js';

const products = [{ _id: 'milk', inStock: true }, { _id: 'bread', inStock: false }];

test('reorder adds to what is already in the cart', () => {
  const result = addOrderToCart({ milk: 1 }, [{ product: 'milk', quantity: 2 }], products);
  assert.deepEqual(result, { cart: { milk: 3 }, added: 1, skipped: 0 });
});

test('reorder leaves out items that are gone or out of stock', () => {
  const items = [{ product: 'bread', quantity: 1 }, { product: { _id: 'gone' }, quantity: 1 }];
  assert.deepEqual(addOrderToCart({}, items, products), { cart: {}, added: 0, skipped: 2 });
});
