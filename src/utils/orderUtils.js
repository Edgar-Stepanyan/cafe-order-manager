export const STATUS_LABELS = {
  new: 'Նոր պատվեր',
  preparing: 'Պատրաստվում է',
  ready: 'Պատրաստ է',
  cancelled: 'Չեղարկված',
};

export function calculateTotal(items = []) {
  return items.reduce((sum, item) => sum + Number(item.unitPrice) * (Number(item.quantity) || 0), 0);
}

export function filterOrders(orders, { status = 'all', search = '' } = {}) {
  const normalizedSearch = search.trim().toLocaleLowerCase('hy-AM');
  return orders.filter((order) => {
    const matchesStatus = status === 'all' || order.status === status;
    const searchable = `${order.orderNumber} ${order.customerName}`.toLocaleLowerCase('hy-AM');
    return matchesStatus && (!normalizedSearch || searchable.includes(normalizedSearch));
  });
}

export function formatPrice(amount) {
  return new Intl.NumberFormat('hy-AM').format(amount) + ' ֏';
}

export function formatDate(date) {
  return new Intl.DateTimeFormat('hy-AM', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(date));
}
