import { Outlet } from 'react-router-dom';
import Footer from './Footer';
import Navbar from './Navbar';

export default function StoreLayout() {
  return <><Navbar /><div className="store-content"><Outlet /></div><Footer /></>;
}
