import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAppContext } from '../context/AppContext';
import { api } from '../lib/api';

const Reviews = ({ productId }) => {
  const { user, setShowUserLogin, fetchProducts } = useAppContext();
  const [reviews, setReviews] = useState(null);
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(() => {
    api(`/review/${productId}`).then((data) => setReviews(data.success ? data.reviews : []));
  }, [productId]);

  useEffect(() => {
    setReviews(null);
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    if (!user) return setShowUserLogin(true);
    setSending(true);
    const data = await api('/review/add', { method: 'POST', body: { productId, rating: Number(rating), comment } });
    setSending(false);
    if (!data.success) return toast.error(data.message);
    toast.success(data.message);
    setComment('');
    load();
    fetchProducts({ quiet: true });
  };

  return (
    <section className="mt-16 max-w-2xl text-sm" aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="text-2xl font-medium">Customer reviews</h2>
      {reviews === null ? (
        <p className="mt-3 text-gray-500">Loading reviews…</p>
      ) : reviews.length === 0 ? (
        <p className="mt-3 text-gray-500">No reviews yet. Shoppers can add one after delivery.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {reviews.map((r, i) => (
            <li key={r.updatedAt + i} className="border border-gray-500/20 rounded p-3">
              <p className="font-medium">{r.name} · {r.rating} out of 5</p>
              {r.comment && <p className="text-gray-600 mt-1">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
        <label className="flex items-center gap-2">
          Your rating
          <select value={rating} onChange={(e) => setRating(e.target.value)} className="border border-gray-300 rounded px-3 py-2">
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
          </select>
        </label>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} rows={3}
          aria-label="Review comment" placeholder="What did you think? (optional)" className="border border-gray-300 rounded px-3 py-2" />
        <button disabled={sending} className="self-start px-6 py-3 bg-primary text-white rounded cursor-pointer disabled:opacity-60">
          {sending ? 'Sending…' : user ? 'Post review' : 'Log in to review'}
        </button>
      </form>
    </section>
  );
};

export default Reviews;
