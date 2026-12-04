import { useAppContext } from '../context/AppContext';
import ProductGrid from '../components/ProductGrid';
import Seo from '../components/Seo';

const Wishlist = () => {
  const { products, productsLoading, wishlist, navigate } = useAppContext();
  const saved = products.filter((p) => wishlist.includes(p._id));

  return (
    <div className="mt-16 pb-16 flex flex-col">
      <Seo title="Wishlist" noindex />
      <div className="flex flex-col items-end w-max">
        <p className="text-2xl font-medium uppercase">Wishlist</p>
        <div className="w-16 h-0.5 bg-primary rounded-full"></div>
      </div>
      <ProductGrid products={saved} loading={productsLoading} empty="Nothing saved yet. Tap the heart on any product." />
      {!productsLoading && !saved.length && (
        <button onClick={() => navigate('/products')} className="self-center text-primary hover:underline cursor-pointer">
          Browse products
        </button>
      )}
    </div>
  );
};

export default Wishlist;
