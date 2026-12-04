import { createContext, useState, useContext, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { addOrderToCart } from '../lib/reorder';
import { site } from '../config';
import { track, toItem } from '../lib/analytics';

export const AppContext = createContext();

const CART_KEY = 'gc_cart';

const WISH_KEY = 'gc_wishlist';

const loadLocalWishlist = () => {
  try {
    const w = JSON.parse(localStorage.getItem(WISH_KEY) || '[]');
    return Array.isArray(w) ? w : [];
  } catch {
    return [];
  }
};

const loadLocalCart = () => {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
    return c && typeof c === 'object' ? c : {};
  } catch {
    return {};
  }
};

export const AppContextProvider = ({ children }) => {
  const currency = site.currency;
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isSeller, setIsSeller] = useState(false);
  const [sellerChecked, setSellerChecked] = useState(false);
  const [showUserLogin, setShowUserLogin] = useState(false);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [cartItems, setCartItems] = useState(loadLocalCart);
  const [searchQuery, setSearchQuery] = useState('');
  const [wishlist, setWishlist] = useState(loadLocalWishlist);
  const wishlistRef = useRef(wishlist);
  const userRef = useRef(null);

  // Guests keep the list in this browser; logged-in users keep it on their account.
  const saveWishlist = useCallback((next) => {
    wishlistRef.current = next;
    setWishlist(next);
    try {
      if (userRef.current) localStorage.removeItem(WISH_KEY);
      else localStorage.setItem(WISH_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    if (userRef.current) {
      api('/wishlist/update', { method: 'POST', body: { wishlist: next } }).then((data) => {
        if (!data.success) toast.error(data.message);
      });
    }
  }, []);

  // Skip the server sync that would otherwise fire right after we load the cart from the server.
  const skipNextSync = useRef(false);

  const fetchProducts = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setProductsLoading(true);
    const data = await api('/product/list');
    if (data.success) setProducts(data.products);
    else toast.error(data.message);
    setProductsLoading(false);
  }, []);

  // Merge a guest cart into the account cart after login.
  const applyUser = useCallback((u) => {
    setUser(u);
    userRef.current = u;
    if (!u) return;
    // Add anything saved as a guest to the account's wishlist.
    const saved = u.wishlist || [];
    const guest = loadLocalWishlist();
    const mergedList = [...new Set([...saved, ...guest])];
    if (mergedList.length > saved.length) saveWishlist(mergedList);
    else {
      wishlistRef.current = saved;
      setWishlist(saved);
      try {
        localStorage.removeItem(WISH_KEY);
      } catch {
        /* ignore */
      }
    }
    setCartItems((local) => {
      const merged = { ...(u.cartItems || {}) };
      for (const [id, qty] of Object.entries(local)) merged[id] = Math.max(merged[id] || 0, qty);
      const sameAsServer = JSON.stringify(merged) === JSON.stringify(u.cartItems || {});
      skipNextSync.current = sameAsServer;
      return merged;
    });
  }, [saveWishlist]);

  const fetchUser = useCallback(async () => {
    const data = await api('/user/is-auth');
    if (data.success) applyUser(data.user);
    setAuthChecked(true);
  }, [applyUser]);

  const fetchSeller = useCallback(async () => {
    const data = await api('/seller/is-auth');
    setIsSeller(Boolean(data.success));
    setSellerChecked(true);
  }, []);

  const logout = async () => {
    await api('/user/logout');
    setUser(null);
    userRef.current = null;
    saveWishlist([]);
    setCartItems({});
    toast.success('Logged out');
    navigate('/');
  };

  useEffect(() => {
    fetchProducts();
    fetchUser();
    fetchSeller();
  }, [fetchProducts, fetchUser, fetchSeller]);

  // Persist cart locally, and to the account when logged in (debounced).
  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cartItems));
    } catch {
      /* ignore */
    }
    if (!user) return;
    if (skipNextSync.current) {
      skipNextSync.current = false;
      return;
    }
    const t = setTimeout(() => {
      api('/cart/update', { method: 'POST', body: { cartItems } });
    }, 500);
    return () => clearTimeout(t);
  }, [cartItems, user]);

  // Drop cart entries for products that no longer exist.
  useEffect(() => {
    if (productsLoading || !products.length) return;
    setCartItems((prev) => {
      const ids = new Set(products.map((p) => p._id));
      const stale = Object.keys(prev).filter((id) => !ids.has(id));
      if (!stale.length) return prev;
      const next = { ...prev };
      stale.forEach((id) => delete next[id]);
      return next;
    });
  }, [products, productsLoading]);

  const findProduct = (id) => products.find((p) => p._id === id);

  const addToCart = (itemId) => {
    setCartItems((prev) => ({ ...prev, [itemId]: (prev[itemId] || 0) + 1 }));
    toast.success('Added to cart');
    const p = findProduct(itemId);
    if (p) track('add_to_cart', { currency: site.currencyCode, value: p.offerPrice, items: [toItem(p)] });
  };

  const updateCartItem = (itemId, quantity) => {
    setCartItems((prev) => ({ ...prev, [itemId]: quantity }));
    toast.success('Cart updated');
  };

  const removeFromCart = (itemId) => {
    setCartItems((prev) => {
      const next = { ...prev };
      if (next[itemId]) {
        next[itemId] -= 1;
        if (next[itemId] <= 0) delete next[itemId];
      }
      return next;
    });
    toast.success('Removed from cart');
  };

  const clearCart = () => setCartItems({});

  // Returns how many order lines went into the cart.
  const reorder = (order) => {
    const { cart, added, skipped } = addOrderToCart(cartItems, order.items, products);
    if (!added) {
      toast.error('None of those items are available right now');
      return 0;
    }
    setCartItems(cart);
    toast.success(skipped ? `Added to cart. ${skipped} unavailable item(s) left out` : 'Added to cart');
    return added;
  };

  const toggleWishlist = (itemId) => {
    const saved = wishlistRef.current.includes(itemId);
    saveWishlist(saved ? wishlistRef.current.filter((id) => id !== itemId) : [...wishlistRef.current, itemId]);
    toast.success(saved ? 'Removed from wishlist' : 'Saved to wishlist');
  };

  const getCartCount = () => Object.values(cartItems).reduce((s, q) => s + q, 0);

  const getCartAmount = () => {
    let total = 0;
    for (const id in cartItems) {
      const p = findProduct(id);
      if (p && cartItems[id] > 0) total += p.offerPrice * cartItems[id];
    }
    return Math.round(total * 100) / 100;
  };

  const value = {
    navigate,
    user,
    setUser: applyUser,
    authChecked,
    logout,
    isSeller,
    setIsSeller,
    sellerChecked,
    showUserLogin,
    setShowUserLogin,
    products,
    productsLoading,
    fetchProducts,
    currency,
    addToCart,
    updateCartItem,
    removeFromCart,
    clearCart,
    reorder,
    cartItems,
    searchQuery,
    setSearchQuery,
    getCartAmount,
    getCartCount,
    wishlist,
    toggleWishlist,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAppContext = () => useContext(AppContext);
