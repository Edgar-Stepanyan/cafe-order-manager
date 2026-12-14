import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { EmptyState, ErrorState, LoadingState } from '../components/StateMessage.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { filterOrders, formatDate, formatPrice } from '../utils/orderUtils.js';

export default function OrdersPage() {
  const { data: orders, loading, error, refetch } = useApi('/api/orders');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const visibleOrders = useMemo(() => filterOrders(orders || [], { status, search }), [orders, status, search]);

  return (
    <section className="orders-page">
      <div className="page-intro">
        <div><span className="eyebrow">ՊԱՏՎԵՐՆԵՐԻ ԿԱՌԱՎԱՐՈՒՄ</span><h1>Պատվերների ցանկ</h1><p>Դիտեք պատվերները և հետևեք դրանց ընթացքին։</p></div>
        {!loading && !error && <div className="orders-count"><strong>{orders?.length || 0}</strong><span>ընդհանուր պատվեր</span></div>}
      </div>
      <div className="orders-toolbar">
        <div className="search-field"><Search size={17} /><label className="visually-hidden" htmlFor="orders-search">Որոնել պատվեր</label><input id="orders-search" type="search" placeholder="Համար կամ հաճախորդի անուն" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <div className="filter-control"><label htmlFor="status-filter">Կարգավիճակ</label><select id="status-filter" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">Բոլորը</option><option value="new">Նոր պատվեր</option><option value="preparing">Պատրաստվում է</option><option value="ready">Պատրաստ է</option><option value="cancelled">Չեղարկված</option></select></div>
      </div>
      {loading && <LoadingState label="Պատվերները բեռնվում են…" />}
      {!loading && error && <ErrorState message={error} onRetry={refetch} />}
      {!loading && !error && orders?.length === 0 && <EmptyState title="Դեռ պատվերներ չկան" description="Բացեք «Ճաշացանկ» էջը, ընտրեք ուտեստներ և հաստատեք առաջին պատվերը։" />}
      {!loading && !error && orders?.length > 0 && visibleOrders.length === 0 && <EmptyState title="Համապատասխան պատվեր չկա" description="Փորձեք փոխել որոնման տեքստը կամ կարգավիճակի զտիչը։" />}
      {!loading && !error && visibleOrders.length > 0 && (
        <div className="orders-table-wrap">
          <table className="orders-table">
            <thead><tr><th>Պատվեր</th><th>Հաճախորդ</th><th>Ստեղծվել է</th><th>Ուտեստներ</th><th>Գումար</th><th>Կարգավիճակ</th><th><span className="visually-hidden">Մանրամասներ</span></th></tr></thead>
            <tbody>{visibleOrders.map((order) => <tr key={order.id}>
              <td><strong className="order-number">#{order.orderNumber}</strong></td>
              <td>{order.customerName}</td>
              <td className="date-cell">{formatDate(order.createdAt)}</td>
              <td>{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
              <td className="money-cell">{formatPrice(order.total)}</td>
              <td><StatusBadge status={order.status} /></td>
              <td><Link className="table-link" to={`/orders/${order.id}`} aria-label={`Բացել ${order.orderNumber} պատվերի մանրամասները`}><ArrowRight size={18} /></Link></td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
