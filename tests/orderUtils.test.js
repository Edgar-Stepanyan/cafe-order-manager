import { describe, expect, it } from 'vitest';
import { calculateTotal, filterOrders } from '../src/utils/orderUtils.js';
import { snapshotOrderItems, calculateOrderTotal } from '../server/orderService.js';

describe('պատվերի հաշվարկներ', () => {
  it('հաշվում է երկու 1 500 դրամանոց ուտեստի 3 000 դրամ ընդհանուր գումարը', () => {
    const items = [{ menuItemId: 'dish-1', name: 'Սենդվիչ', quantity: 2, unitPrice: 1500 }];
    expect(calculateTotal(items)).toBe(3000);
    expect(calculateOrderTotal(items)).toBe(3000);
  });

  it('հաստատված պատվերի գինը չի փոխվում ճաշացանկի գնի փոփոխությունից հետո', () => {
    const menu = [{ id: 'dish-1', name: 'Սենդվիչ', price: 1500, available: true }];
    const confirmedItems = snapshotOrderItems(menu, [{ menuItemId: 'dish-1', quantity: 2 }]);
    menu[0].price = 1700;
    expect(calculateOrderTotal(confirmedItems)).toBe(3000);
    expect(confirmedItems[0].unitPrice).toBe(1500);
  });

  it('մերժում է սխալ կամ զրոյական քանակը', () => {
    const menu = [{ id: 'dish-1', name: 'Սենդվիչ', price: 1500, available: true }];
    expect(() => snapshotOrderItems(menu, [{ menuItemId: 'dish-1', quantity: 0 }])).toThrow();
    expect(() => snapshotOrderItems(menu, [{ menuItemId: 'dish-1', quantity: 1.5 }])).toThrow();
  });

  it('զտում է պատվերներն ըստ կարգավիճակի և հաճախորդի անվան', () => {
    const orders = [
      { orderNumber: '123', customerName: 'Անի', status: 'new' },
      { orderNumber: '456', customerName: 'Արամ', status: 'ready' },
    ];
    expect(filterOrders(orders, { status: 'new' })).toHaveLength(1);
    expect(filterOrders(orders, { search: 'Արամ' })).toHaveLength(1);
    expect(filterOrders(orders, { status: 'cancelled' })).toHaveLength(0);
  });
});
