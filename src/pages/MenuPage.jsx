import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, CirclePlus, Coffee, Edit3, ShoppingBasket, Trash2 } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { useCart } from '../context/CartContext.jsx';
import { createOrder, updateMenuItem } from '../utils/api.js';
import { formatPrice } from '../utils/orderUtils.js';
import { EmptyState, ErrorState, LoadingState } from '../components/StateMessage.jsx';

function MenuCard({ item, onPriceSaved }) {
  const { addItem } = useCart();
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String(item.price));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function handleSave(event) {
    event.preventDefault();
    const value = Number(price);
    if (!Number.isFinite(value) || value <= 0 || !Number.isInteger(value)) {
      setError('Մուտքագրեք դրական ամբողջ թիվ։');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await updateMenuItem(item.id, { price: value });
      setEditing(false);
      setSaved(true);
      onPriceSaved();
      window.setTimeout(() => setSaved(false), 1800);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="menu-card">
      <div className="dish-icon"><Coffee size={23} /></div>
      <div className="dish-content">
        <div className="dish-heading"><h3>{item.name}</h3><span className="dish-category">{item.category}</span></div>
        <p className="dish-description">{item.description}</p>
        <div className="dish-bottom">
          <div className="dish-price">{formatPrice(item.price)}</div>
          <div className="dish-actions">
            <button className="icon-button" type="button" onClick={() => { setEditing((value) => !value); setPrice(String(item.price)); setError(''); }} aria-label={`${item.name} ուտեստի գինը խմբագրել`} title="Փոխել գինը"><Edit3 size={16} /></button>
            <button className="button button-primary button-small" type="button" onClick={() => addItem(item)} disabled={!item.available}>
              <CirclePlus size={16} /> Ավելացնել
            </button>
          </div>
        </div>
        {!item.available && <span className="unavailable-label">Ժամանակավորապես անհասանելի</span>}
        {saved && <span className="inline-success"><Check size={14} /> Գինը պահպանվեց</span>}
        {editing && (
          <form className="price-editor" onSubmit={handleSave}>
            <label htmlFor={`price-${item.id}`}>Նոր գին (դրամ)</label>
            <div className="price-editor-row">
              <input id={`price-${item.id}`} type="number" min="1" step="1" required value={price} onChange={(event) => setPrice(event.target.value)} />
              <button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? 'Պահպանվում է…' : 'Պահպանել'}</button>
              <button className="button button-ghost button-small" type="button" onClick={() => setEditing(false)}>Չեղարկել</button>
            </div>
            {error && <p className="field-error" role="alert">{error}</p>}
          </form>
        )}
      </div>
    </article>
  );
}

function CartPanel({ menu }) {
  const navigate = useNavigate();
  const { items, setQuantity, removeItem, clearCart, itemCount, previewTotal } = useCart();
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [nameError, setNameError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanName = customerName.trim();
    if (cleanName.length < 2) {
      setNameError('Անունը պետք է պարունակի առնվազն 2 նիշ։');
      return;
    }
    if (items.length === 0) return;
    setNameError('');
    setSubmitError('');
    setSubmitting(true);
    try {
      const order = await createOrder({
        customerName: cleanName,
        notes,
        items: items.map(({ menuItemId, quantity }) => ({ menuItemId, quantity })),
      });
      clearCart();
      navigate(`/orders/${order.id}`);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  const menuById = useMemo(() => new Map((menu || []).map((item) => [item.id, item])), [menu]);

  return (
    <aside className="cart-panel" aria-labelledby="cart-title">
      <div className="cart-heading"><div><span className="eyebrow">ՆՈՐ ՊԱՏՎԵՐ</span><h2 id="cart-title">Զամբյուղ</h2></div><span className="cart-count">{itemCount}</span></div>
      {items.length === 0 ? (
        <div className="cart-empty"><ShoppingBasket size={28} /><p>Ընտրեք ուտեստներ ճաշացանկից՝ պատվեր կազմելու համար։</p></div>
      ) : (
        <>
          <div className="cart-items">
            {items.map((item) => {
              const currentItem = menuById.get(item.menuItemId);
              return <div className="cart-item" key={item.menuItemId}>
                <div className="cart-item-main"><strong>{currentItem?.name || item.name}</strong><small>{formatPrice(currentItem?.price ?? item.currentPrice)} / հատ</small></div>
                <div className="cart-item-controls">
                  <label className="visually-hidden" htmlFor={`qty-${item.menuItemId}`}>{item.name} քանակ</label>
                  <input id={`qty-${item.menuItemId}`} type="number" min="1" max="99" step="1" value={item.quantity} onChange={(event) => setQuantity(item.menuItemId, event.target.value)} />
                  <button className="icon-button danger-icon" type="button" aria-label={`${item.name} հեռացնել զամբյուղից`} onClick={() => removeItem(item.menuItemId)}><Trash2 size={15} /></button>
                </div>
              </div>;
            })}
          </div>
          <div className="cart-total"><span>Նախնական գումար</span><strong>{formatPrice(previewTotal)}</strong></div>
          <p className="help-note">Վերջնական գինը կհաստատվի պատվերը ստեղծելու պահին։</p>
          <form className="order-form" onSubmit={handleSubmit}>
            <div className="field-group">
              <label htmlFor="customer-name">Հաճախորդի անուն <span aria-hidden="true">*</span></label>
              <input id="customer-name" type="text" value={customerName} onChange={(event) => { setCustomerName(event.target.value); setNameError(''); }} minLength="2" maxLength="80" placeholder="Օրինակ՝ Անի" required aria-describedby={nameError ? 'customer-name-error' : undefined} />
              {nameError && <span id="customer-name-error" className="field-error" role="alert">{nameError}</span>}
            </div>
            <div className="field-group">
              <label htmlFor="order-notes">Նշումներ <span className="optional-label">(ըստ ցանկության)</span></label>
              <textarea id="order-notes" rows="2" maxLength="300" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Օրինակ՝ առանց սոխի" />
            </div>
            {submitError && <p className="field-error" role="alert">{submitError}</p>}
            <button className="button button-primary order-submit" type="submit" disabled={submitting || items.length === 0}>{submitting ? 'Պատվերը ստեղծվում է…' : 'Հաստատել պատվերը'}</button>
          </form>
        </>
      )}
    </aside>
  );
}

export default function MenuPage() {
  const { data: menu, loading, error, refetch } = useApi('/api/menu');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  const categories = useMemo(() => ['all', ...new Set((menu || []).map((item) => item.category))], [menu]);
  const visibleMenu = useMemo(() => (menu || []).filter((item) => {
    const matchesSearch = `${item.name} ${item.description}`.toLocaleLowerCase('hy-AM').includes(search.toLocaleLowerCase('hy-AM'));
    return matchesSearch && (category === 'all' || item.category === category);
  }), [menu, search, category]);

  return (
    <div className="page-grid">
      <section className="page-main">
        <div className="page-intro">
          <div><span className="eyebrow">ՄԵՐ ԱՌԱՋԱՐԿԸ</span><h1>Ճաշացանկ</h1><p>Ընտրեք ուտեստները և կազմեք նոր պատվեր։</p></div>
          <div className="menu-meta"><span className="live-dot" /> Ճաշացանկը թարմացվում է API-ից</div>
        </div>
        <div className="menu-toolbar">
          <div className="search-field"><span aria-hidden="true">⌕</span><label className="visually-hidden" htmlFor="menu-search">Որոնել ճաշացանկում</label><input id="menu-search" type="search" placeholder="Որոնել ուտեստ…" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
          <label className="visually-hidden" htmlFor="menu-category">Ընտրել կատեգորիան</label>
          <select id="menu-category" value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">Բոլոր կատեգորիաները</option>{categories.filter((item) => item !== 'all').map((item) => <option key={item} value={item}>{item}</option>)}</select>
        </div>
        {loading && <LoadingState label="Ճաշացանկը բեռնվում է…" />}
        {!loading && error && <ErrorState message={error} onRetry={refetch} />}
        {!loading && !error && menu?.length === 0 && <EmptyState title="Ճաշացանկը դատարկ է" description="Սերվերում դեռ գրանցված ուտեստներ չկան։" />}
        {!loading && !error && menu?.length > 0 && visibleMenu.length === 0 && <EmptyState title="Արդյունք չի գտնվել" description="Փոխեք որոնման բառը կամ ընտրեք այլ կատեգորիա։" />}
        {!loading && !error && visibleMenu.length > 0 && <div className="menu-list">{visibleMenu.map((item) => <MenuCard key={item.id} item={item} onPriceSaved={refetch} />)}</div>}
        <p className="admin-hint"><Edit3 size={14} /> Ճաշացանկի գինը կարող եք խմբագրել մատիտի կոճակով։ Գնի փոփոխությունը չի փոխում նախկին պատվերները։</p>
      </section>
      <CartPanel menu={menu || []} />
    </div>
  );
}
