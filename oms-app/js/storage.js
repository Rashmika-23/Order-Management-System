/* ============================================================
   storage.js  —  Data layer
   ------------------------------------------------------------
   Everything in this project is stored in the browser's
   localStorage, so the data is still there after a refresh.

   Each collection is saved as a JSON string under its own key:
     oms_customers, oms_products, oms_orders, oms_counters
   ============================================================ */

const KEYS = {
  customers: 'oms_customers',
  products: 'oms_products',
  orders: 'oms_orders',
  counters: 'oms_counters',
  session: 'oms_session'
};

/* ---------- Small helpers ---------- */

// Read a value from localStorage and parse it from JSON
function readData(key, fallback) {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.warn('Could not read', key, error);
    return fallback;
  }
}

// Save any value to localStorage as JSON
function writeData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// Date helper used by the sample data (n days before today)
function daysAgo(n, hour) {
  const date = new Date();
  date.setDate(date.getDate() - n);
  date.setHours(hour === undefined ? 10 : hour, 30, 0, 0);
  return date.toISOString();
}

/* ---------- Bill calculation (used by orders and invoices) ---------- */
// subtotal = sum of (price x quantity)
// tax      = 5% GST
// shipping = free above 5000, otherwise 100
function calcTotals(items) {
  const subtotal = items.reduce(function (sum, item) {
    return sum + item.price * item.qty;
  }, 0);
  const tax = Math.round(subtotal * 0.05 * 100) / 100;
  const shipping = subtotal === 0 || subtotal >= 5000 ? 0 : 100;
  const total = Math.round((subtotal + tax + shipping) * 100) / 100;
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    tax: tax,
    shipping: shipping,
    total: total
  };
}

/* ============================================================
   The Store object — one place for all data operations
   ============================================================ */
const Store = {
  /* ---------- Customers ---------- */
  getCustomers: function () {
    return readData(KEYS.customers, []);
  },
  saveCustomers: function (list) {
    writeData(KEYS.customers, list);
  },

  /* ---------- Products ---------- */
  getProducts: function () {
    return readData(KEYS.products, []);
  },
  saveProducts: function (list) {
    writeData(KEYS.products, list);
  },

  /* ---------- Orders ---------- */
  getOrders: function () {
    return readData(KEYS.orders, []);
  },
  saveOrders: function (list) {
    writeData(KEYS.orders, list);
  },

  /* ---------- Auto-increment IDs ---------- */
  getCounters: function () {
    return readData(KEYS.counters, { customer: 8, product: 10, order: 1012 });
  },
  saveCounters: function (counters) {
    writeData(KEYS.counters, counters);
  },

  // Returns the next ID, e.g. "C009" / "P011" / "ORD-1013"
  nextId: function (type) {
    const counters = this.getCounters();
    counters[type] = (counters[type] || 0) + 1;
    this.saveCounters(counters);

    if (type === 'customer') return 'C' + String(counters.customer).padStart(3, '0');
    if (type === 'product') return 'P' + String(counters.product).padStart(3, '0');
    return 'ORD-' + counters.order;
  },

  /* ---------- Session ---------- */
  getSession: function () {
    return readData(KEYS.session, null);
  },
  setSession: function (user) {
    writeData(KEYS.session, user);
  },
  clearSession: function () {
    localStorage.removeItem(KEYS.session);
  },

  /* ============================================================
     Sample data
     Loaded only the first time the site is opened (or after a reset).
     ============================================================ */
  seed: function () {
    const customers = [
      { id: 'C001', name: 'Aarav Sharma', email: 'aarav.sharma@example.com', phone: '9876543210', address: '12 MG Road, Pune, Maharashtra', joinedAt: daysAgo(120, 9) },
      { id: 'C002', name: 'Priya Nair', email: 'priya.nair@example.com', phone: '9823456781', address: '48 Residency Road, Bengaluru, Karnataka', joinedAt: daysAgo(96, 11) },
      { id: 'C003', name: 'Rohan Verma', email: 'rohan.verma@example.com', phone: '9911223344', address: '7 Sector 18, Noida, Uttar Pradesh', joinedAt: daysAgo(74, 14) },
      { id: 'C004', name: 'Sneha Iyer', email: 'sneha.iyer@example.com', phone: '9765432180', address: '22 Anna Salai, Chennai, Tamil Nadu', joinedAt: daysAgo(58, 10) },
      { id: 'C005', name: 'Kabir Singh', email: 'kabir.singh@example.com', phone: '9898989898', address: '5 Park Street, Kolkata, West Bengal', joinedAt: daysAgo(41, 16) },
      { id: 'C006', name: 'Meera Joshi', email: 'meera.joshi@example.com', phone: '9700112233', address: '91 CG Road, Ahmedabad, Gujarat', joinedAt: daysAgo(27, 12) },
      { id: 'C007', name: 'Aditya Rao', email: 'aditya.rao@example.com', phone: '9633445566', address: '14 Banjara Hills, Hyderabad, Telangana', joinedAt: daysAgo(15, 13) },
      { id: 'C008', name: 'Ishita Gupta', email: 'ishita.gupta@example.com', phone: '9544556677', address: '33 Civil Lines, Jaipur, Rajasthan', joinedAt: daysAgo(5, 15) }
    ];

    const products = [
      { id: 'P001', name: 'Wireless Mouse', category: 'Electronics', price: 799, qty: 42 },
      { id: 'P002', name: 'Mechanical Keyboard', category: 'Electronics', price: 2499, qty: 18 },
      { id: 'P003', name: '27" LED Monitor', category: 'Electronics', price: 12999, qty: 7 },
      { id: 'P004', name: 'USB-C Hub', category: 'Accessories', price: 1899, qty: 25 },
      { id: 'P005', name: 'Laptop Backpack', category: 'Accessories', price: 1499, qty: 30 },
      { id: 'P006', name: 'Noise-Cancelling Headphones', category: 'Electronics', price: 5499, qty: 4 },
      { id: 'P007', name: 'Notebook Set (5 pcs)', category: 'Stationery', price: 249, qty: 120 },
      { id: 'P008', name: 'Gel Pen Pack', category: 'Stationery', price: 149, qty: 3 },
      { id: 'P009', name: 'Ergonomic Office Chair', category: 'Furniture', price: 8999, qty: 9 },
      { id: 'P010', name: 'Desk Lamp', category: 'Furniture', price: 1199, qty: 16 }
    ];

    // Each item keeps a snapshot of the product name and price,
    // so old invoices do not change when a product price is edited.
    function line(productId, qty) {
      const product = products.find(function (p) { return p.id === productId; });
      return { productId: product.id, name: product.name, price: product.price, qty: qty };
    }

    const rawOrders = [
      { customerId: 'C001', status: 'Completed', when: daysAgo(24, 11), items: [line('P002', 1), line('P001', 2)] },
      { customerId: 'C003', status: 'Completed', when: daysAgo(19, 14), items: [line('P003', 1)] },
      { customerId: 'C002', status: 'Completed', when: daysAgo(14, 10), items: [line('P005', 2), line('P007', 3)] },
      { customerId: 'C005', status: 'Processing', when: daysAgo(9, 16), items: [line('P009', 1)] },
      { customerId: 'C004', status: 'Completed', when: daysAgo(8, 12), items: [line('P004', 1), line('P001', 1)] },
      { customerId: 'C006', status: 'Cancelled', when: daysAgo(6, 15), items: [line('P006', 1)] },
      { customerId: 'C001', status: 'Completed', when: daysAgo(5, 9), items: [line('P010', 2), line('P008', 4)] },
      { customerId: 'C007', status: 'Processing', when: daysAgo(3, 13), items: [line('P002', 1), line('P004', 2)] },
      { customerId: 'C008', status: 'Pending', when: daysAgo(2, 17), items: [line('P005', 1)] },
      { customerId: 'C002', status: 'Pending', when: daysAgo(1, 10), items: [line('P003', 1), line('P007', 2)] },
      { customerId: 'C003', status: 'Completed', when: daysAgo(1, 15), items: [line('P001', 3)] },
      { customerId: 'C006', status: 'Pending', when: daysAgo(0, 9), items: [line('P010', 1), line('P007', 5)] }
    ];

    // Build final order objects with calculated totals
    const orders = rawOrders.map(function (order, index) {
      const totals = calcTotals(order.items);
      return {
        id: 'ORD-' + (1001 + index),
        customerId: order.customerId,
        items: order.items,
        subtotal: totals.subtotal,
        tax: totals.tax,
        shipping: totals.shipping,
        total: totals.total,
        status: order.status,
        date: order.when
      };
    });

    this.saveCustomers(customers);
    this.saveProducts(products);
    this.saveOrders(orders);
    this.saveCounters({ customer: customers.length, product: products.length, order: 1000 + orders.length });
  },

  /* Load sample data if the collections are empty */
  init: function () {
    if (!localStorage.getItem(KEYS.customers)) {
      this.seed();
    }
  },

  /* Clear everything and load the sample data again */
  reset: function () {
    localStorage.removeItem(KEYS.customers);
    localStorage.removeItem(KEYS.products);
    localStorage.removeItem(KEYS.orders);
    localStorage.removeItem(KEYS.counters);
    this.seed();
  }
};
