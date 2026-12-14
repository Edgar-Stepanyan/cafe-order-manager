import { randomUUID } from 'node:crypto';

export function calculateOrderTotal(items) {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

/**
 * Գնի snapshot է ստեղծում հաստատման պահին։ Պատվերի մեջ պահվում է գնի
 * պատճենը, ոչ թե միայն ճաշացանկի ապրանքի հղումը։
 */
export function snapshotOrderItems(menu, requestedItems, previousItems = []) {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    throw new Error('Պատվերը պետք է պարունակի առնվազն մեկ ուտեստ։');
  }

  const result = [];
  const unique = new Set();

  for (const requested of requestedItems) {
    const menuItemId = String(requested.menuItemId ?? '');
    const quantity = Number(requested.quantity);

    if (!menuItemId || unique.has(menuItemId)) {
      throw new Error('Պատվերի ուտեստները սխալ են կամ կրկնվում են։');
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new Error('Յուրաքանչյուր ուտեստի քանակը պետք է լինի 1-ից 99 ամբողջ թիվ։');
    }

    const menuItem = menu.find((item) => item.id === menuItemId);
    if (!menuItem || !menuItem.available) {
      throw new Error(`Ուտեստը հասանելի չէ՝ ${menuItemId}`);
    }

    const previous = previousItems.find((item) => item.menuItemId === menuItemId);
    const unitPrice = previous ? previous.unitPrice : menuItem.price;

    result.push({
      id: previous?.id ?? randomUUID(),
      menuItemId,
      name: previous?.name ?? menuItem.name,
      quantity,
      unitPrice,
    });
    unique.add(menuItemId);
  }

  return result;
}
