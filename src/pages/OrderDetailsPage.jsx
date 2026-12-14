import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { deleteOrder, updateOrder } from '../utils/api.js';
import { calculateTotal, formatDate, formatPrice, STATUS_LABELS } from '../utils/orderUtils.js';
import { EmptyState, ErrorState, LoadingState } from '../components/StateMessage.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function OrderDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: order, loading, error, refetch } = useApi(`/api/orders/${id}`);
  const { data: menu } = useApi('/api/menu');
  const [draftItems, setDraftItems] = useState([]);
  const [newDishId, setNewDishId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (order) {
      setDraftItems(order.items.map((item) => ({ menuItemId: item.menuItemId, name: item.name, quantity: item.quantity, unitPrice: item.unitPrice })));
      setCustomerName(order.customerName);
      setNotes(order.notes || '');
    }
  }, [order]);

  const draftTotal = useMemo(() => calculateTotal(draftItems), [draftItems]);
  const availableDishes = useMemo(() => (menu || []).filter((dish) => dish.available && !draftItems.some((item) => item.menuItemId === dish.id)), [menu, draftItems]);

  function changeQuantity(menuItemId, quantity) {
    const value = quantity === '' ? '' : Number(quantity);
    setDraftItems((items) => items.map((item) => item.menuItemId === menuItemId ? { ...item, quantity: value } : item));
  }

  function addDish() {
    const dish = (menu || []).find((item) => item.id === newDishId);
    if (!dish) return;
    setDraftItems((items) => [...items, { menuItemId: dish.id, name: dish.name, quantity: 1, unitPrice: dish.price }]);
    setNewDishId('');
  }

  async function handleSave(event) {
    event.preventDefault();
    setActionError('');
    setMessage('');
    if (customerName.trim().length < 2) {
      setActionError('Հաճախորդի անունը պետք է պարունակի առնվազն 2 նիշ։');
      return;
    }
    if (draftItems.length === 0 || draftItems.some((item) => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 || Number(item.quantity) > 99)) {
      setActionError('Յուրաքանչյուր ուտեստի քանակը պետք է լինի 1-ից 99 ամբողջ թիվ։ Պատվերը չի կարող դատարկ լինել։');
      return;
    }
    setSaving(true);
    try {
      await updateOrder(id, {
        customerName: customerName.trim(),
        notes,
        items: draftItems.map(({ menuItemId, quantity }) => ({ menuItemId, quantity: Number(quantity) })),
      });
      setMessage('Պատվերի փոփոխությունները պահպանվեցին։');
      refetch();
    } catch (saveError) {
      setActionError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(event) {
    setActionError('');
    setMessage('');
    try {
      await updateOrder(id, { status: event.target.value });
      setMessage('Կարգավիճակը թարմացվեց։');
      refetch();
    } catch (statusError) {
      setActionError(statusError.message);
    }
  }

  async function handleDelete() {
    if (!window.confirm('Վստա՞հ եք, որ ցանկանում եք ջնջել այս պատվերը։')) return;
    try {
      await deleteOrder(id);
      navigate('/orders', { replace: true });
    } catch (deleteError) {
      setActionError(deleteError.message);
    }
  }

  if (loading) return <LoadingState label="Պատվերի մանրամասները բեռնվում են…" />;
  if (error) return <div className="details-page"><ErrorState message={error} onRetry={refetch} /><Link className="back-link" to="/orders"><ArrowLeft size={16} /> Վերադառնալ պատվերներին</Link></div>;
  if (!order) return <EmptyState title="Պատվերը չի գտնվել" description="Հնարավոր է՝ այն ջնջվել է։" />;

  return (
    <section className="details-page">
      <Link className="back-link" to="/orders"><ArrowLeft size={16} /> Բոլոր պատվերները</Link>
      <div className="details-header">
        <div><span className="eyebrow">ՊԱՏՎԵՐԻ ՄԱՆՐԱՄԱՍՆԵՐ</span><h1>Պատվեր #{order.orderNumber}</h1><p>Ստեղծվել է՝ {formatDate(order.createdAt)}</p></div>
        <StatusBadge status={order.status} />
      </div>
      {(message || actionError) && <div className={actionError ? 'notice notice-error' : 'notice notice-success'} role={actionError ? 'alert' : 'status'}>{actionError || message}</div>}

      <div className="details-grid">
        <form className="details-card edit-order-card" onSubmit={handleSave}>
          <div className="section-heading"><div><span className="eyebrow">ԽՄԲԱԳՐՈՒՄ</span><h2>Պատվերի կազմը</h2></div><span className="muted">Փոփոխությունները պահպանվում են սերվերում</span></div>
          <div className="field-group"><label htmlFor="edit-customer">Հաճախորդի անուն *</label><input id="edit-customer" value={customerName} onChange={(event) => setCustomerName(event.target.value)} minLength="2" maxLength="80" required /></div>
          <div className="field-group"><label htmlFor="edit-notes">Նշումներ</label><textarea id="edit-notes" rows="2" maxLength="300" value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
          <div className="detail-items-heading"><strong>Ուտեստներ</strong><span>Քանակ · Միավորի գին</span></div>
          <div className="detail-items">
            {draftItems.map((item) => <div className="detail-item" key={item.menuItemId}>
              <div className="detail-item-name"><strong>{item.name}</strong><small>{formatPrice(item.unitPrice)} / հատ</small></div>
              <label className="visually-hidden" htmlFor={`detail-qty-${item.menuItemId}`}>{item.name} քանակ</label>
              <input id={`detail-qty-${item.menuItemId}`} className="quantity-input" type="number" min="1" max="99" step="1" value={item.quantity} onChange={(event) => changeQuantity(item.menuItemId, event.target.value)} />
              <button className="icon-button danger-icon" type="button" aria-label={`${item.name} հեռացնել պատվերից`} onClick={() => setDraftItems((items) => items.filter((entry) => entry.menuItemId !== item.menuItemId))}><Trash2 size={16} /></button>
            </div>)}
          </div>
          {availableDishes.length > 0 && <div className="add-dish-row"><label className="visually-hidden" htmlFor="add-dish">Ավելացնել ուտեստ</label><select id="add-dish" value={newDishId} onChange={(event) => setNewDishId(event.target.value)}><option value="">Ավելացնել ուտեստ…</option>{availableDishes.map((dish) => <option key={dish.id} value={dish.id}>{dish.name} · {formatPrice(dish.price)}</option>)}</select><button className="button button-secondary button-small" type="button" onClick={addDish} disabled={!newDishId}><Plus size={15} /> Ավելացնել</button></div>}
          <div className="edit-total"><span>Նախնական ընդհանուր գումար</span><strong>{formatPrice(draftTotal)}</strong></div>
          <button className="button button-primary" type="submit" disabled={saving}><Save size={17} /> {saving ? 'Պահպանվում է…' : 'Պահպանել փոփոխությունները'}</button>
        </form>

        <aside className="details-side">
          <div className="details-card status-card"><span className="eyebrow">ԸՆԹԱՑՔ</span><h2>Կարգավիճակ</h2><label htmlFor="order-status">Փոխել կարգավիճակը</label><select id="order-status" value={order.status} onChange={changeStatus}>{Object.entries(STATUS_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select><p className="help-note">Կարգավիճակի փոփոխությունն անմիջապես պահպանվում է։</p></div>
          <div className="details-card total-card"><span className="eyebrow">ՎԵՐՋՆԱԿԱՆ ԳՈՒՄԱՐ</span><strong className="grand-total">{formatPrice(order.total)}</strong><p>Պատվերի հաստատման պահին ամրագրված գներով։</p><div className="snapshot-note">Գների snapshot-ը պահպանված է․ ճաշացանկի նոր գները չեն փոխում այս պատվերի գումարը։</div></div>
          <button className="button button-danger-outline delete-order" type="button" onClick={handleDelete}><Trash2 size={16} /> Ջնջել պատվերը</button>
        </aside>
      </div>
    </section>
  );
}
