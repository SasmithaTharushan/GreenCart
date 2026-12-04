import { useAppContext } from '../context/AppContext';

const WishlistButton = ({ productId, className = '' }) => {
  const { wishlist, toggleWishlist } = useAppContext();
  const saved = wishlist.includes(productId);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        toggleWishlist(productId);
      }}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      className={`w-9 h-9 flex items-center justify-center rounded-full text-xl leading-none cursor-pointer hover:bg-primary/10 ${saved ? 'text-red-500' : 'text-gray-400'} ${className}`}
    >
      {saved ? '♥' : '♡'}
    </button>
  );
};

export default WishlistButton;
