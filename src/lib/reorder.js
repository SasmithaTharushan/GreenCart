// Adds a past order's items to the cart, leaving out anything no longer sold or out of stock.
export function addOrderToCart(cartItems, orderItems, products) {
  const available = new Set(products.filter((p) => p.inStock !== false).map((p) => p._id));
  const cart = { ...cartItems };
  let added = 0;
  let skipped = 0;
  for (const item of orderItems) {
    const id = String(item.product?._id || item.product);
    if (!available.has(id)) {
      skipped += 1;
      continue;
    }
    cart[id] = (cart[id] || 0) + item.quantity;
    added += 1;
  }
  return { cart, added, skipped };
}
