import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { CartProvider } from './store/cart';
import { CatalogProvider } from './store/catalog';
import { ShopperProvider } from './store/shopper';
import './index.css';
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><CatalogProvider><ShopperProvider><CartProvider><App /></CartProvider></ShopperProvider></CatalogProvider></BrowserRouter></React.StrictMode>
);
