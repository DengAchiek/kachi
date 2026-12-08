import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
export default function NotFound() {
  return <div className="wrap py-24 text-center"><Seo title="Page not found | KACHI" description="This page could not be found." /><h1 className="text-3xl font-extrabold">We couldn't find that page</h1><p className="my-4 text-slate">The link may be old or the product may be unavailable.</p><Link to="/shop" className="btn">Back to the shop</Link></div>;
}
