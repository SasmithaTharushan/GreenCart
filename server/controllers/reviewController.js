import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Order from '../models/Order.js';
import User from '../models/User.js';

// GET /api/review/:productId
export async function productReviews(req, res) {
  const { productId } = req.params;
  if (!mongoose.isValidObjectId(productId)) return res.status(404).json({ success: false, message: 'Product not found' });
  const reviews = await Review.find({ productId }).sort({ updatedAt: -1 }).limit(50).select('name rating comment updatedAt -_id').lean();
  res.json({ success: true, reviews });
}

// POST /api/review/add  { productId, rating, comment }
export async function addReview(req, res) {
  const { productId, comment } = req.body || {};
  const rating = Number(req.body?.rating);
  if (!mongoose.isValidObjectId(productId) || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ success: false, message: 'Choose a rating from 1 to 5 stars' });
  }
  const bought = await Order.exists({ userId: req.userId, status: 'Delivered', 'items.product': productId });
  if (!bought) return res.status(403).json({ success: false, message: 'You can review a product after an order with it is delivered' });
  const user = await User.findById(req.userId).select('name').lean();
  await Review.findOneAndUpdate(
    { productId, userId: req.userId },
    { $set: { rating, comment: String(comment || '').trim().slice(0, 500), name: String(user?.name || 'Shopper').split(' ')[0] } },
    { upsert: true }
  );
  res.status(201).json({ success: true, message: 'Thanks for your review' });
}

export async function ratingsByProduct() {
  const rows = await Review.aggregate([{ $group: { _id: '$productId', rating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } }]);
  return new Map(rows.map((r) => [String(r._id), { rating: Math.round(r.rating * 10) / 10, reviewCount: r.reviewCount }]));
}
