import mongoose from 'mongoose';
import User from '../models/User.js';

const MAX_ITEMS = 100;

// POST /api/wishlist/update  { wishlist: [productId] }
export async function updateWishlist(req, res) {
  const raw = req.body?.wishlist;
  if (!Array.isArray(raw)) return res.status(400).json({ success: false, message: 'Invalid wishlist' });
  const wishlist = [...new Set(raw.filter((id) => typeof id === 'string' && mongoose.isValidObjectId(id)))].slice(0, MAX_ITEMS);
  await User.findByIdAndUpdate(req.userId, { wishlist });
  res.json({ success: true, wishlist });
}
