import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Collection from './pages/Collection';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import NotFound from './pages/NotFound';
import Admin from './pages/Admin';
import Account from './pages/Account';
import CheckoutPage, { CheckoutReturnPage } from './pages/CheckoutPage';
import WishlistPage from './pages/WishlistPage';
import ComparePage from './pages/ComparePage';
import HelpPage from './pages/HelpPage';
export default function App() {
  return (
    <Routes>
      <Route path="admin" element={<Admin />} />
      <Route path="account" element={<Account />} />
      <Route path="register" element={<Account initialMode="register" />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Collection />} />
        <Route path="collections/:slug" element={<Collection />} />
        <Route path="product/:slug" element={<ProductPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="checkout/complete" element={<CheckoutReturnPage />} />
        <Route path="checkout/cancelled" element={<CheckoutReturnPage cancelled />} />
        <Route path="wishlist" element={<WishlistPage />} />
        <Route path="compare" element={<ComparePage />} />
        <Route path="help/:topic" element={<HelpPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
