import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CartProvider } from '../src/context/CartContext.jsx';
import MenuPage from '../src/pages/MenuPage.jsx';

const sampleMenu = [{
  id: 'dish-1', name: 'Կապրեզե սենդվիչ', description: 'Թարմ սենդվիչ', category: 'Սենդվիչներ', price: 1500, available: true,
}];

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => data,
  };
}

function renderMenu() {
  return render(
    <MemoryRouter initialEntries={['/menu']}>
      <CartProvider>
        <Routes>
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/orders/:id" element={<p>Պատվերը ստեղծվեց</p>} />
        </Routes>
      </CartProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ճաշացանկի հիմնական գործողություններ', () => {
  it('ավելացնում է ուտեստը զամբյուղ և ուղարկում է պատվերի ստեղծման հարցում', async () => {
    const createdOrder = { id: 'order-1', orderNumber: '1234567' };
    global.fetch = vi.fn(async (url, options = {}) => {
      if (url === '/api/menu') return jsonResponse(sampleMenu);
      if (url === '/api/orders' && options.method === 'POST') return jsonResponse(createdOrder, 201);
      throw new Error(`Անսպասելի հարցում՝ ${url}`);
    });

    renderMenu();
    await screen.findByText('Կապրեզե սենդվիչ');
    fireEvent.click(screen.getByRole('button', { name: /Ավելացնել/ }));
    fireEvent.change(screen.getByLabelText(/Հաճախորդի անուն/), { target: { value: 'Անի' } });
    fireEvent.click(screen.getByRole('button', { name: 'Հաստատել պատվերը' }));

    await screen.findByText('Պատվերը ստեղծվեց');
    const createCall = global.fetch.mock.calls.find(([url, options]) => url === '/api/orders' && options.method === 'POST');
    expect(createCall).toBeTruthy();
    expect(JSON.parse(createCall[1].body)).toMatchObject({
      customerName: 'Անի',
      items: [{ menuItemId: 'dish-1', quantity: 1 }],
    });
  });

  it('ցուցադրում է դատարկ ճաշացանկի վիճակը', async () => {
    global.fetch = vi.fn(async () => jsonResponse([]));
    renderMenu();
    expect(await screen.findByText('Ճաշացանկը դատարկ է')).toBeInTheDocument();
  });

  it('ցուցադրում է API սխալի վիճակը', async () => {
    global.fetch = vi.fn(async () => { throw new Error('Ցանցի սխալ'); });
    renderMenu();
    expect(await screen.findByText('Ցանցի սխալ')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
