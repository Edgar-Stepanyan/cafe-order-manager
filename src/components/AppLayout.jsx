import { NavLink, Outlet } from 'react-router-dom';
import { ClipboardList, Coffee, Utensils } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';

export default function AppLayout() {
  const { itemCount } = useCart();
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/menu" className="brand" aria-label="Սրճարանի գլխավոր էջ">
            <span className="brand-mark"><Coffee size={21} /></span>
            <span><strong>Կանաչ բաժակ</strong><small>Սրճարանի կառավարում</small></span>
          </NavLink>
          <nav className="main-nav" aria-label="Գլխավոր նավարկում">
            <NavLink to="/menu" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}><Utensils size={17} /> Ճաշացանկ</NavLink>
            <NavLink to="/orders" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}><ClipboardList size={17} /> Պատվերներ {itemCount > 0 && <span className="nav-count">{itemCount}</span>}</NavLink>
          </nav>
        </div>
      </header>
      <main className="main-content"><Outlet /></main>
      <footer className="footer">Կանաչ բաժակ · Պատվերների կառավարման ուսումնական համակարգ</footer>
    </div>
  );
}
