import { NavLink } from 'react-router-dom';
import { ClipboardList, UserRound } from 'lucide-react';

export default function AccountTabs() {
  return (
    <nav className="account-tabs" aria-label="Mi cuenta">
      <NavLink to="/mi-perfil"><UserRound size={16} /> Mi perfil</NavLink>
      <NavLink to="/mis-pedidos"><ClipboardList size={16} /> Mis pedidos</NavLink>
    </nav>
  );
}
