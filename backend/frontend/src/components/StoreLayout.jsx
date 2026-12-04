import { Outlet, useLocation } from 'react-router-dom';
import Footer from './Footer';
import Navbar from './Navbar';

export default function StoreLayout() {
  const { pathname } = useLocation();
  return <><Navbar /><div className="store-content"><div key={pathname} className="page-transition"><Outlet /></div></div><Footer /></>;
}
