import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import MenuPage from './pages/MenuPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import OrderDetailsPage from './pages/OrderDetailsPage.jsx';

function NotFoundPage() {
  return <div className="not-found"><h1>Էջը չի գտնվել</h1><p>Սխալ հասցե եք մուտքագրել կամ էջը տեղափոխվել է։</p><a className="button button-primary" href="/menu">Վերադառնալ ճաշացանկ</a></div>;
}

export default function App() {
  return <Routes>
    <Route element={<AppLayout />}>
      <Route index element={<Navigate to="/menu" replace />} />
      <Route path="/menu" element={<MenuPage />} />
      <Route path="/orders" element={<OrdersPage />} />
      <Route path="/orders/:id" element={<OrderDetailsPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>;
}
