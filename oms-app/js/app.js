/* ============================================================
   app.js  —  Application logic
   ------------------------------------------------------------
   Sections in this file:
     1.  Helpers and shared state
     2.  Login / logout
     3.  Sidebar and navigation
     4.  Page renderers (dashboard, customers, products, orders,
         billing, reports)
     5.  Modals and forms (add / edit / delete)
     6.  Order creation and status updates
     7.  Invoices and printing
     8.  Reports
   ============================================================ */

/* ============================================================
   1. HELPERS AND SHARED STATE
   ============================================================ */

const CURRENCY = '₹';               // change to '$' if you prefer dollars
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'admin123';

const $ = function (selector, root) { return (root || document).querySelector(selector); };
const $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };

// Format a number as money, e.g. 1250 -> ₹1,250.00
function money(value) {
  const number = Number(value || 0);
  return CURRENCY + number.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Escape text before putting it inside HTML (stops broken markup)
function esc(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
function formatDateTime(iso) {
  return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
function isoDaysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}
function initials(name) {
  return String(name || '?').split(' ').filter(Boolean).slice(0, 2)
    .map(function (part) { return part[0].toUpperCase(); }).join('');
}

// Small UI state that must survive re-renders (search boxes, filters)
const ui = {
  route: 'dashboard',
  customerSearch: '',
  productSearch: '',
  productCategory: 'all',
  orderSearch: '',
  orderStatus: 'all',
  billingSearch: '',
  reportTab: 'orders',
  reportGroup: 'daily',
  reportFrom: isoDaysAgo(30),
  reportTo: isoDaysAgo(0)
};

const view = $('#view');
const pageTitle = $('#pageTitle');
const pageSub = $('#pageSub');

const PAGES = {
  dashboard: { title: 'Dashboard', sub: 'Overview of your store performance' },
  customers: { title: 'Customers', sub: 'Add, edit and search customer records' },
  products: { title: 'Products', sub: 'Manage catalogue, price and stock' },
  orders: { title: 'Orders', sub: 'Create orders and track their status' },
  billing: { title: 'Billing', sub: 'Generate and print invoices' },
  reports: { title: 'Reports', sub: 'Daily, monthly, sales and stock reports' }
};

/* ---------- Lookup helpers ---------- */
function customerById(id) {
  return Store.getCustomers().find(function (c) { return c.id === id; });
}
function productById(id) {
  return Store.getProducts().find(function (p) { return p.id === id; });
}
function orderById(id) {
  return Store.getOrders().find(function (o) { return o.id === id; });
}
function customerName(id) {
  const customer = customerById(id);
  return customer ? customer.name : 'Deleted customer';
}
function customerOrderCount(id) {
  return Store.getOrders().filter(function (o) { return o.customerId === id; }).length;
}

/* ---------- Badges ---------- */
function statusBadge(status) {
  const key = String(status).toLowerCase();
  return '<span class="badge badge-' + key + '"><i></i>' + esc(status) + '</span>';
}
function stockBadge(qty) {
  if (qty <= 0) return '<span class="badge badge-danger">Out of stock</span>';
  if (qty <= 5) return '<span class="badge badge-warning">Low · ' + qty + '</span>';
  return '<span class="badge badge-success">In stock · ' + qty + '</span>';
}

/* ---------- Toast messages ---------- */
function toast(message, type) {
  const host = $('#toasts');
  const item = document.createElement('div');
  item.className = 'toast toast-' + (type || 'success');
  item.textContent = message;
  host.appendChild(item);
  setTimeout(function () { item.classList.add('is-out'); }, 2600);
  setTimeout(function () { item.remove(); }, 3000);
}

/* ---------- Modal helpers ---------- */
function openModal(options) {
  $('#modalTitle').textContent = options.title || '';
  $('#modalBody').innerHTML = options.body || '';
  $('#modalFoot').innerHTML = options.foot || '';
  const modal = $('.modal');
  modal.classList.toggle('modal-lg', options.size === 'lg');
  $('#modalBackdrop').hidden = false;
  document.body.classList.add('modal-open');
}
function closeModal() {
  $('#modalBackdrop').hidden = true;
  $('#modalBody').innerHTML = '';
  $('#modalFoot').innerHTML = '';
  document.body.classList.remove('modal-open');
}

// A yes/no dialog. Runs onConfirm when the user presses Confirm.
function confirmDialog(title, message, confirmLabel, onConfirm) {
  openModal({
    title: title,
    body: '<p class="confirm-text">' + esc(message) + '</p>',
    foot: '<button class="btn btn-ghost" data-modal-close>Cancel</button>' +
          '<button class="btn btn-danger" id="confirmYes">' + esc(confirmLabel) + '</button>'
  });
  $('#confirmYes').addEventListener('click', function () {
    closeModal();
    onConfirm();
  });
}

/* ---------- Form error helper ---------- */
function showFormError(message) {
  const box = $('#formError');
  if (!box) return;
  box.textContent = message || '';
  box.hidden = !message;
}

/* ============================================================
   2. LOGIN / LOGOUT
   ============================================================ */

function startApp() {
  $('#loginScreen').hidden = true;
  $('#appShell').hidden = false;

  // Remember the page from the URL hash, otherwise open the dashboard
  const hashRoute = (location.hash || '').replace('#/', '');
  ui.route = PAGES[hashRoute] ? hashRoute : 'dashboard';
  render();
}

function showLogin() {
  $('#loginScreen').hidden = false;
  $('#appShell').hidden = true;
}

function initLogin() {
  const form = $('#loginForm');
  const passwordInput = $('#password');

  // Show / hide password
  $('#togglePassword').addEventListener('click', function () {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';
    this.textContent = isPassword ? 'Hide' : 'Show';
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    const username = $('#username').value.trim();
    const password = passwordInput.value;
    const errorBox = $('#loginError');

    if (!username || !password) {
      errorBox.textContent = 'Please enter both username and password.';
      errorBox.hidden = false;
      return;
    }
    if (username.toLowerCase() !== ADMIN_USER || password !== ADMIN_PASS) {
      errorBox.textContent = 'Invalid username or password. Try admin / admin123.';
      errorBox.hidden = false;
      return;
    }

    errorBox.hidden = true;
    Store.setSession({ username: ADMIN_USER, loginAt: new Date().toISOString() });
    form.reset();
    startApp();
    toast('Welcome back, Administrator');
  });
}

function logout() {
  Store.clearSession();
  closeModal();
  closeProfileMenu();
  showLogin();
  location.hash = '';
  toast('You have been logged out', 'info');
}

/* ============================================================
   3. SIDEBAR AND NAVIGATION
   ============================================================ */

function navigate(route) {
  if (!PAGES[route]) route = 'dashboard';
  closeProfileMenu();
  ui.route = route;
  location.hash = '#/' + route;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- Profile menu (top-right "AD" button) ---------- */
function closeProfileMenu() {
  $('#profileDrop').hidden = true;
  $('#profileBtn').setAttribute('aria-expanded', 'false');
}

function toggleProfileMenu() {
  const drop = $('#profileDrop');
  const willOpen = drop.hidden;
  drop.hidden = !willOpen;
  $('#profileBtn').setAttribute('aria-expanded', String(willOpen));

  if (willOpen) {
    const session = Store.getSession();
    $('#profileLoginAt').textContent = session && session.loginAt
      ? formatDateTime(session.loginAt)
      : '—';
  }
}

function initProfileMenu() {
  const btn = $('#profileBtn');
  const drop = $('#profileDrop');

  btn.addEventListener('click', function (event) {
    event.stopPropagation();
    toggleProfileMenu();
  });

  // Clicking anywhere outside the menu closes it
  document.addEventListener('click', function (event) {
    if (!drop.hidden && !event.target.closest('.profile-wrap')) closeProfileMenu();
  });

  // Escape closes it too
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !drop.hidden) closeProfileMenu();
  });

  // The dropdown reuses the existing reset + logout actions
  $('#profileResetBtn').addEventListener('click', function () {
    closeProfileMenu();
    $('#resetDataBtn').click();
  });
  $('#profileLogoutBtn').addEventListener('click', function () {
    closeProfileMenu();
    logout();
  });
}

function render() {
  const page = PAGES[ui.route];
  pageTitle.textContent = page.title;
  pageSub.textContent = page.sub;

  $$('.sidebar-nav a').forEach(function (link) {
    link.classList.toggle('active', link.dataset.route === ui.route);
  });

  const renderer = {
    dashboard: renderDashboard,
    customers: renderCustomers,
    products: renderProducts,
    orders: renderOrders,
    billing: renderBilling,
    reports: renderReports
  }[ui.route];

  view.innerHTML = renderer();
  bindCurrentView();
}

function closeSidebar() {
  $('#sidebar').classList.remove('open');
  $('#sidebarOverlay').hidden = true;
}

function initNavigation() {
  window.addEventListener('hashchange', function () {
    if (!Store.getSession()) return;
    const route = (location.hash || '').replace('#/', '');
    if (PAGES[route] && route !== ui.route) {
      ui.route = route;
      render();
    }
  });

  // Mobile menu
  $('#menuBtn').addEventListener('click', function () {
    $('#sidebar').classList.add('open');
    $('#sidebarOverlay').hidden = false;
  });
  $('#sidebarOverlay').addEventListener('click', closeSidebar);

  $$('.sidebar-nav a').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      closeSidebar();
      // navigate() sets the route, updates the URL and redraws the page
      navigate(link.dataset.route);
    });
  });

  // Logout
  $('#logoutBtn').addEventListener('click', logout);

  // Reset sample data (handy before a demonstration)
  $('#resetDataBtn').addEventListener('click', function () {
    confirmDialog(
      'Reset demo data',
      'This will delete all current customers, products and orders and load the original sample data. Continue?',
      'Reset data',
      function () {
        Store.reset();
        ui.customerSearch = '';
        ui.productSearch = '';
        ui.productCategory = 'all';
        ui.orderSearch = '';
        ui.orderStatus = 'all';
        ui.billingSearch = '';
        render();
        toast('Sample data has been restored');
      }
    );
  });

  // Modal close buttons / backdrop
  $('#modalClose').addEventListener('click', closeModal);
  $('#modalBackdrop').addEventListener('click', function (event) {
    if (event.target === this) closeModal();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !$('#modalBackdrop').hidden) closeModal();
  });

  // Clicks coming from inside the modal (e.g. "Print invoice")
  $('#modalBody').addEventListener('click', handleAction);
  $('#modalFoot').addEventListener('click', function (event) {
    if (event.target.closest('[data-modal-close]')) closeModal();
    handleAction(event);
  });
}

/* ============================================================
   4. PAGE RENDERERS
   ============================================================ */

/* ---------------------- 4.1 Dashboard ---------------------- */
function renderDashboard() {
  const orders = Store.getOrders();
  const customers = Store.getCustomers();
  const products = Store.getProducts();

  const totalOrders = orders.length;
  const pending = orders.filter(function (o) { return o.status === 'Pending'; }).length;
  const processing = orders.filter(function (o) { return o.status === 'Processing'; }).length;
  const completed = orders.filter(function (o) { return o.status === 'Completed'; }).length;
  const cancelled = orders.filter(function (o) { return o.status === 'Cancelled'; }).length;
  const revenue = orders
    .filter(function (o) { return o.status !== 'Cancelled'; })
    .reduce(function (sum, o) { return sum + o.total; }, 0);

  const recent = orders.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).slice(0, 6);
  const lowStock = products.filter(function (p) { return p.qty <= 5; })
    .sort(function (a, b) { return a.qty - b.qty; }).slice(0, 5);

  // ---- Last 7 days sales chart ----
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - i);
    const key = date.toISOString().slice(0, 10);
    const dayTotal = orders
      .filter(function (o) { return o.status !== 'Cancelled' && String(o.date).slice(0, 10) === key; })
      .reduce(function (sum, o) { return sum + o.total; }, 0);
    days.push({
      key: key,
      label: date.toLocaleDateString('en-IN', { weekday: 'short' }),
      total: dayTotal
    });
  }
  const maxDay = Math.max.apply(null, days.map(function (d) { return d.total; }).concat([1]));

  const chart = days.map(function (day) {
    const height = Math.max(4, Math.round((day.total / maxDay) * 100));
    return '' +
      '<div class="chart-col" title="' + esc(formatDate(day.key)) + ' — ' + money(day.total) + '">' +
        '<span class="chart-value">' + money(day.total) + '</span>' +
        '<div class="chart-track"><span class="chart-bar" style="height:' + height + '%"></span></div>' +
        '<span class="chart-label">' + day.label + '</span>' +
      '</div>';
  }).join('');

  const statusRows = [
    { label: 'Pending', count: pending, cls: 'pending' },
    { label: 'Processing', count: processing, cls: 'processing' },
    { label: 'Completed', count: completed, cls: 'completed' },
    { label: 'Cancelled', count: cancelled, cls: 'cancelled' }
  ].map(function (row) {
    const percent = totalOrders ? Math.round((row.count / totalOrders) * 100) : 0;
    return '' +
      '<li>' +
        '<div class="status-line"><span>' + row.label + '</span><strong>' + row.count + '</strong></div>' +
        '<div class="progress progress-' + row.cls + '"><span style="width:' + percent + '%"></span></div>' +
      '</li>';
  }).join('');

  return '' +
    '<section class="stat-grid">' +
      statCard('Total Orders', totalOrders, 'All orders recorded', 'blue', 'cart', 'orders') +
      statCard('Total Customers', customers.length, 'Registered customers', 'indigo', 'users', 'customers') +
      statCard('Total Products', products.length, 'Items in catalogue', 'teal', 'box', 'products') +
      statCard('Pending Orders', pending, 'Waiting to be processed', 'amber', 'clock', 'orders') +
      statCard('Completed Orders', completed, 'Successfully delivered', 'green', 'check', 'orders') +
      statCard('Total Sales', money(revenue), 'Excluding cancelled orders', 'navy', 'money', 'billing') +
    '</section>' +

    '<section class="dash-grid">' +
      '<article class="panel">' +
        '<div class="panel-head">' +
          '<div><h2>Sales summary</h2><p>Revenue collected over the last 7 days</p></div>' +
          '<span class="chip">7 days</span>' +
        '</div>' +
        '<div class="chart">' + chart + '</div>' +
      '</article>' +

      '<article class="panel">' +
        '<div class="panel-head"><div><h2>Order status</h2><p>' + totalOrders + ' orders in total</p></div></div>' +
        '<ul class="status-breakdown">' + statusRows + '</ul>' +
      '</article>' +
    '</section>' +

    '<section class="dash-grid dash-grid-2">' +
      '<article class="panel">' +
        '<div class="panel-head">' +
          '<div><h2>Recent orders</h2><p>Latest activity in your store</p></div>' +
          '<a class="link-btn" href="#/orders">View all</a>' +
        '</div>' +
        '<div class="table-wrap">' +
          '<table class="table">' +
            '<thead><tr><th>Order</th><th>Customer</th><th>Date</th><th class="num">Total</th><th>Status</th></tr></thead>' +
            '<tbody>' +
              (recent.length ? recent.map(function (order) {
                return '<tr>' +
                  '<td><button class="link-strong" data-action="view-order" data-id="' + order.id + '">' + order.id + '</button></td>' +
                  '<td>' + esc(customerName(order.customerId)) + '</td>' +
                  '<td class="muted">' + formatDate(order.date) + '</td>' +
                  '<td class="num">' + money(order.total) + '</td>' +
                  '<td>' + statusBadge(order.status) + '</td>' +
                '</tr>';
              }).join('') : emptyRow(5, 'No orders yet. Create your first order.')) +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</article>' +

      '<article class="panel">' +
        '<div class="panel-head"><div><h2>Low stock alert</h2><p>Products that need restocking</p></div></div>' +
        (lowStock.length ? '<ul class="stock-list">' + lowStock.map(function (product) {
          return '<li>' +
            '<div><strong>' + esc(product.name) + '</strong><small>' + esc(product.category) + ' · ' + product.id + '</small></div>' +
            '<span class="badge ' + (product.qty === 0 ? 'badge-danger' : 'badge-warning') + '">' + product.qty + ' left</span>' +
          '</li>';
        }).join('') + '</ul>' : '<p class="muted pad">All products have healthy stock levels.</p>') +
        '<a class="link-btn block" href="#/products">Manage products</a>' +
      '</article>' +
    '</section>';
}

// A summary card. Pass a route (e.g. 'orders') to make the whole card a link
// to that page; leave it out for cards that are just information.
function statCard(label, value, hint, color, icon, route) {
  const icons = {
    cart: '<path d="M3 4h2.2l2.3 11.2A1.8 1.8 0 0 0 9.3 17h8.4a1.8 1.8 0 0 0 1.8-1.4L21 8H6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M17 5.2a3 3 0 0 1 0 5.6M18.5 20a5.6 5.6 0 0 0-2.2-4.4"/>',
    box: '<path d="M21 8.2v7.6a1.8 1.8 0 0 1-.9 1.6l-7.2 4a1.8 1.8 0 0 1-1.8 0l-7.2-4a1.8 1.8 0 0 1-.9-1.6V8.2a1.8 1.8 0 0 1 .9-1.6l7.2-4a1.8 1.8 0 0 1 1.8 0l7.2 4a1.8 1.8 0 0 1 .9 1.6Z"/><path d="m3.3 7.3 8.7 4.8 8.7-4.8M12 21.2v-9.1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.5 2.5L16 9.5"/>',
    money: '<rect x="2.8" y="6" width="18.4" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>'
  };

  const inner =
    '<div class="stat-top"><span class="stat-label">' + esc(label) + '</span>' +
      '<span class="stat-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">' + icons[icon] + '</svg></span>' +
    '</div>' +
    '<p class="stat-value">' + value + '</p>' +
    '<p class="stat-hint">' + esc(hint) + '</p>';

  if (route) {
    return '<a class="stat-card stat-' + color + ' stat-link" href="#/' + route + '" title="Open ' + esc(route) + '">' + inner + '</a>';
  }
  return '<article class="stat-card stat-' + color + '">' + inner + '</article>';
}

function emptyRow(columns, message) {
  return '<tr><td colspan="' + columns + '" class="empty">' + esc(message) + '</td></tr>';
}

/* ---------------------- 4.2 Customers ---------------------- */
function filteredCustomers() {
  const term = ui.customerSearch.trim().toLowerCase();
  return Store.getCustomers().filter(function (c) {
    if (!term) return true;
    return [c.id, c.name, c.email, c.phone, c.address].join(' ').toLowerCase().indexOf(term) !== -1;
  });
}

function customerRows() {
  const list = filteredCustomers();
  if (!list.length) return emptyRow(6, 'No customers match your search.');

  return list.map(function (customer) {
    return '<tr>' +
      '<td><div class="person"><span class="avatar avatar-soft">' + initials(customer.name) + '</span>' +
        '<div><strong>' + esc(customer.name) + '</strong><small>' + customer.id + '</small></div></div></td>' +
      '<td><div class="stacked"><span>' + esc(customer.email) + '</span><small>' + esc(customer.phone) + '</small></div></td>' +
      '<td class="muted">' + esc(customer.address) + '</td>' +
      '<td class="center"><span class="chip chip-sm">' + customerOrderCount(customer.id) + '</span></td>' +
      '<td class="muted">' + formatDate(customer.joinedAt) + '</td>' +
      '<td><div class="row-actions">' +
        '<button class="btn-icon" title="View" data-action="view-customer" data-id="' + customer.id + '">View</button>' +
        '<button class="btn-icon" title="Edit" data-action="edit-customer" data-id="' + customer.id + '">Edit</button>' +
        '<button class="btn-icon danger" title="Delete" data-action="delete-customer" data-id="' + customer.id + '">Delete</button>' +
      '</div></td>' +
    '</tr>';
  }).join('');
}

function renderCustomers() {
  return '' +
    '<section class="panel">' +
      '<div class="toolbar">' +
        '<div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
          '<input type="search" id="customerSearch" placeholder="Search by name, email, phone or ID" value="' + esc(ui.customerSearch) + '" data-search="customers" />' +
        '</div>' +
        '<div class="toolbar-right">' +
          '<span class="chip" id="customerCount">' + filteredCustomers().length + ' customers</span>' +
          '<button class="btn btn-primary" data-action="add-customer">+ Add customer</button>' +
        '</div>' +
      '</div>' +
      '<div class="table-wrap">' +
        '<table class="table">' +
          '<thead><tr><th>Customer</th><th>Contact</th><th>Address</th><th class="center">Orders</th><th>Joined</th><th>Actions</th></tr></thead>' +
          '<tbody id="customersBody">' + customerRows() + '</tbody>' +
        '</table>' +
      '</div>' +
    '</section>';
}

/* ---------------------- 4.3 Products ---------------------- */
function filteredProducts() {
  const term = ui.productSearch.trim().toLowerCase();
  return Store.getProducts().filter(function (p) {
    const matchesTerm = !term || [p.id, p.name, p.category].join(' ').toLowerCase().indexOf(term) !== -1;
    const matchesCategory = ui.productCategory === 'all' || p.category === ui.productCategory;
    return matchesTerm && matchesCategory;
  });
}

function productRows() {
  const list = filteredProducts();
  if (!list.length) return emptyRow(7, 'No products match your search.');

  return list.map(function (product) {
    return '<tr>' +
      '<td class="mono">' + product.id + '</td>' +
      '<td><strong>' + esc(product.name) + '</strong></td>' +
      '<td><span class="tag">' + esc(product.category) + '</span></td>' +
      '<td class="num">' + money(product.price) + '</td>' +
      '<td class="center"><strong>' + product.qty + '</strong></td>' +
      '<td>' + stockBadge(product.qty) + '</td>' +
      '<td><div class="row-actions">' +
        '<button class="btn-icon" data-action="edit-product" data-id="' + product.id + '">Edit</button>' +
        '<button class="btn-icon danger" data-action="delete-product" data-id="' + product.id + '">Delete</button>' +
      '</div></td>' +
    '</tr>';
  }).join('');
}

function renderProducts() {
  const products = Store.getProducts();
  const categories = Array.from(new Set(products.map(function (p) { return p.category; }))).sort();
  const stockValue = products.reduce(function (sum, p) { return sum + p.price * p.qty; }, 0);

  return '' +
    '<section class="stat-grid stat-grid-4">' +
      statCard('Products', products.length, 'Items in catalogue', 'blue', 'box') +
      statCard('Units in stock', products.reduce(function (s, p) { return s + p.qty; }, 0), 'Total available quantity', 'teal', 'box') +
      statCard('Stock value', money(stockValue), 'Price × quantity', 'navy', 'money') +
      statCard('Low / out of stock', products.filter(function (p) { return p.qty <= 5; }).length, 'Needs restocking', 'amber', 'clock') +
    '</section>' +

    '<section class="panel">' +
      '<div class="toolbar">' +
        '<div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
          '<input type="search" id="productSearch" placeholder="Search products by name, ID or category" value="' + esc(ui.productSearch) + '" data-search="products" />' +
        '</div>' +
        '<div class="toolbar-right">' +
          '<select class="select" id="productCategory" data-action="product-category-filter">' +
            '<option value="all">All categories</option>' +
            categories.map(function (category) {
              return '<option value="' + esc(category) + '"' + (ui.productCategory === category ? ' selected' : '') + '>' + esc(category) + '</option>';
            }).join('') +
          '</select>' +
          '<span class="chip" id="productCount">' + filteredProducts().length + ' products</span>' +
          '<button class="btn btn-primary" data-action="add-product">+ Add product</button>' +
        '</div>' +
      '</div>' +
      '<div class="table-wrap">' +
        '<table class="table">' +
          '<thead><tr><th>Product ID</th><th>Name</th><th>Category</th><th class="num">Price</th><th class="center">Qty</th><th>Availability</th><th>Actions</th></tr></thead>' +
          '<tbody id="productsBody">' + productRows() + '</tbody>' +
        '</table>' +
      '</div>' +
    '</section>';
}

/* ---------------------- 4.4 Orders ---------------------- */
function filteredOrders() {
  const term = ui.orderSearch.trim().toLowerCase();
  return Store.getOrders()
    .filter(function (o) {
      const matchesTerm = !term ||
        o.id.toLowerCase().indexOf(term) !== -1 ||
        customerName(o.customerId).toLowerCase().indexOf(term) !== -1;
      const matchesStatus = ui.orderStatus === 'all' || o.status === ui.orderStatus;
      return matchesTerm && matchesStatus;
    })
    .sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
}

function orderRows() {
  const list = filteredOrders();
  if (!list.length) return emptyRow(7, 'No orders match your search.');

  return list.map(function (order) {
    return '<tr>' +
      '<td><button class="link-strong" data-action="view-order" data-id="' + order.id + '">' + order.id + '</button></td>' +
      '<td><div class="stacked"><span>' + esc(customerName(order.customerId)) + '</span><small>' + order.customerId + '</small></div></td>' +
      '<td class="muted">' + formatDate(order.date) + '</td>' +
      '<td class="center">' + order.items.reduce(function (s, i) { return s + i.qty; }, 0) + '</td>' +
      '<td class="num"><strong>' + money(order.total) + '</strong></td>' +
      '<td>' + statusBadge(order.status) + '</td>' +
      '<td><div class="row-actions">' +
        '<select class="select select-sm" data-action="order-status" data-id="' + order.id + '" aria-label="Change status">' +
          ['Pending', 'Processing', 'Completed', 'Cancelled'].map(function (status) {
            return '<option value="' + status + '"' + (order.status === status ? ' selected' : '') + '>' + status + '</option>';
          }).join('') +
        '</select>' +
        '<button class="btn-icon" data-action="order-invoice" data-id="' + order.id + '">Invoice</button>' +
        (order.status === 'Cancelled' ? '' : '<button class="btn-icon danger" data-action="cancel-order" data-id="' + order.id + '">Cancel</button>') +
      '</div></td>' +
    '</tr>';
  }).join('');
}

function renderOrders() {
  const orders = Store.getOrders();
  const revenue = orders.filter(function (o) { return o.status !== 'Cancelled'; })
    .reduce(function (s, o) { return s + o.total; }, 0);

  return '' +
    '<section class="stat-grid stat-grid-4">' +
      statCard('Total orders', orders.length, 'All time', 'blue', 'cart') +
      statCard('Pending', orders.filter(function (o) { return o.status === 'Pending'; }).length, 'Awaiting processing', 'amber', 'clock') +
      statCard('Completed', orders.filter(function (o) { return o.status === 'Completed'; }).length, 'Delivered orders', 'green', 'check') +
      statCard('Order value', money(revenue), 'Excluding cancelled', 'navy', 'money') +
    '</section>' +

    '<section class="panel">' +
      '<div class="toolbar">' +
        '<div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
          '<input type="search" id="orderSearch" placeholder="Search by Order ID or customer name" value="' + esc(ui.orderSearch) + '" data-search="orders" />' +
        '</div>' +
        '<div class="toolbar-right">' +
          '<select class="select" data-action="order-status-filter">' +
            '<option value="all">All statuses</option>' +
            ['Pending', 'Processing', 'Completed', 'Cancelled'].map(function (status) {
              return '<option value="' + status + '"' + (ui.orderStatus === status ? ' selected' : '') + '>' + status + '</option>';
            }).join('') +
          '</select>' +
          '<span class="chip" id="orderCount">' + filteredOrders().length + ' orders</span>' +
          '<button class="btn btn-primary" data-action="new-order">+ New order</button>' +
        '</div>' +
      '</div>' +
      '<div class="table-wrap">' +
        '<table class="table">' +
          '<thead><tr><th>Order ID</th><th>Customer</th><th>Date</th><th class="center">Items</th><th class="num">Total</th><th>Status</th><th>Actions</th></tr></thead>' +
          '<tbody id="ordersBody">' + orderRows() + '</tbody>' +
        '</table>' +
      '</div>' +
    '</section>';
}

/* ---------------------- 4.5 Billing ---------------------- */
function filteredBillingOrders() {
  const term = ui.billingSearch.trim().toLowerCase();
  return Store.getOrders()
    .filter(function (o) {
      if (!term) return true;
      return o.id.toLowerCase().indexOf(term) !== -1 ||
        customerName(o.customerId).toLowerCase().indexOf(term) !== -1;
    })
    .sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
}

function billingRows() {
  const list = filteredBillingOrders();
  if (!list.length) return emptyRow(6, 'No invoices match your search.');

  return list.map(function (order) {
    const customer = customerById(order.customerId);
    return '<tr>' +
      '<td class="mono">INV-' + order.id.replace('ORD-', '') + '</td>' +
      '<td><button class="link-strong" data-action="view-order" data-id="' + order.id + '">' + order.id + '</button></td>' +
      '<td><div class="stacked"><span>' + esc(customer ? customer.name : 'Deleted customer') + '</span><small>' + esc(customer ? customer.email : '') + '</small></div></td>' +
      '<td class="muted">' + formatDate(order.date) + '</td>' +
      '<td class="num">' + money(order.total) + '</td>' +
      '<td><div class="row-actions">' +
        '<button class="btn-icon" data-action="order-invoice" data-id="' + order.id + '">View invoice</button>' +
        '<button class="btn-icon" data-action="print-invoice" data-id="' + order.id + '">Print</button>' +
      '</div></td>' +
    '</tr>';
  }).join('');
}

function renderBilling() {
  const orders = Store.getOrders();
  const billed = orders.filter(function (o) { return o.status !== 'Cancelled'; })
    .reduce(function (s, o) { return s + o.total; }, 0);
  const avg = orders.length ? billed / orders.filter(function (o) { return o.status !== 'Cancelled'; }).length : 0;

  return '' +
    '<section class="stat-grid stat-grid-4">' +
      statCard('Invoices', orders.length, 'One per order', 'blue', 'money') +
      statCard('Billed amount', money(billed), 'Excluding cancelled orders', 'navy', 'money') +
      statCard('Average invoice', money(avg || 0), 'Per valid order', 'teal', 'cart') +
      statCard('Cancelled', orders.filter(function (o) { return o.status === 'Cancelled'; }).length, 'Not billed', 'amber', 'clock') +
    '</section>' +

    '<section class="panel">' +
      '<div class="toolbar">' +
        '<div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
          '<input type="search" id="billingSearch" placeholder="Search invoice or order ID, or customer name" value="' + esc(ui.billingSearch) + '" data-search="billing" />' +
        '</div>' +
        '<div class="toolbar-right"><span class="chip" id="billingCount">' + filteredBillingOrders().length + ' invoices</span></div>' +
      '</div>' +
      '<div class="table-wrap">' +
        '<table class="table">' +
          '<thead><tr><th>Invoice</th><th>Order</th><th>Customer</th><th>Date</th><th class="num">Total</th><th>Actions</th></tr></thead>' +
          '<tbody id="billingBody">' + billingRows() + '</tbody>' +
        '</table>' +
      '</div>' +
    '</section>';
}

/* ---------------------- 4.6 Reports ---------------------- */
function renderReports() {
  const tabs = [
    { key: 'orders', label: 'Order reports' },
    { key: 'sales', label: 'Sales report' },
    { key: 'customers', label: 'Customer report' },
    { key: 'stock', label: 'Stock report' }
  ];

  return '' +
    '<section class="panel">' +
      '<div class="report-tabs">' +
        tabs.map(function (tab) {
          return '<button class="report-tab' + (ui.reportTab === tab.key ? ' active' : '') + '" data-action="report-tab" data-tab="' + tab.key + '">' + tab.label + '</button>';
        }).join('') +
      '</div>' +
      '<div id="reportContent">' + reportContent() + '</div>' +
    '</section>';
}

// Orders inside the selected date range (inclusive)
function ordersInRange() {
  const from = new Date(ui.reportFrom + 'T00:00:00');
  const to = new Date(ui.reportTo + 'T23:59:59');
  return Store.getOrders().filter(function (o) {
    const date = new Date(o.date);
    return date >= from && date <= to;
  });
}

function reportContent() {
  if (ui.reportTab === 'sales') return salesReport();
  if (ui.reportTab === 'customers') return customerReport();
  if (ui.reportTab === 'stock') return stockReport();
  return orderReport();
}

function reportToolbar() {
  return '' +
    '<div class="report-toolbar">' +
      '<label class="field-inline"><span>From</span>' +
        '<input type="date" class="input" data-action="report-from" value="' + ui.reportFrom + '" max="' + todayISO() + '" />' +
      '</label>' +
      '<label class="field-inline"><span>To</span>' +
        '<input type="date" class="input" data-action="report-to" value="' + ui.reportTo + '" max="' + todayISO() + '" />' +
      '</label>' +
      '<button class="btn btn-ghost btn-sm" data-action="report-print">Print report</button>' +
    '</div>';
}

function orderReport() {
  const orders = ordersInRange();
  const valid = orders.filter(function (o) { return o.status !== 'Cancelled'; });
  const revenue = valid.reduce(function (s, o) { return s + o.total; }, 0);

  // Group by day or by month
  const groups = {};
  valid.forEach(function (order) {
    const date = new Date(order.date);
    const key = ui.reportGroup === 'monthly'
      ? date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
      : date.toISOString().slice(0, 10);
    if (!groups[key]) groups[key] = { orders: 0, items: 0, revenue: 0, sort: order.date };
    groups[key].orders += 1;
    groups[key].items += order.items.reduce(function (s, i) { return s + i.qty; }, 0);
    groups[key].revenue += order.total;
  });

  const rows = Object.keys(groups)
    .sort(function (a, b) { return new Date(groups[b].sort) - new Date(groups[a].sort); })
    .map(function (key) {
      const group = groups[key];
      return '<tr>' +
        '<td><strong>' + (ui.reportGroup === 'monthly' ? esc(key) : esc(formatDate(key))) + '</strong></td>' +
        '<td class="center">' + group.orders + '</td>' +
        '<td class="center">' + group.items + '</td>' +
        '<td class="num">' + money(group.revenue) + '</td>' +
      '</tr>';
    }).join('');

  return reportToolbar() +
    '<div class="report-summary">' +
      '<div><span>Orders</span><strong>' + valid.length + '</strong></div>' +
      '<div><span>Items sold</span><strong>' + valid.reduce(function (s, o) { return s + o.items.reduce(function (a, i) { return a + i.qty; }, 0); }, 0) + '</strong></div>' +
      '<div><span>Revenue</span><strong>' + money(revenue) + '</strong></div>' +
      '<div><span>Cancelled</span><strong>' + (orders.length - valid.length) + '</strong></div>' +
    '</div>' +
    '<div class="report-group-toggle">' +
      '<button class="chip chip-btn' + (ui.reportGroup === 'daily' ? ' active' : '') + '" data-action="report-group" data-group="daily">Daily</button>' +
      '<button class="chip chip-btn' + (ui.reportGroup === 'monthly' ? ' active' : '') + '" data-action="report-group" data-group="monthly">Monthly</button>' +
    '</div>' +
    '<div class="table-wrap">' +
      '<table class="table">' +
        '<thead><tr><th>Period</th><th class="center">Orders</th><th class="center">Items sold</th><th class="num">Revenue</th></tr></thead>' +
        '<tbody>' + (rows || emptyRow(4, 'No orders found in this date range.')) + '</tbody>' +
      '</table>' +
    '</div>' +
    '<p class="note">Cancelled orders are excluded from revenue. Range: ' + formatDate(ui.reportFrom) + ' to ' + formatDate(ui.reportTo) + '.</p>';
}

function salesReport() {
  const orders = ordersInRange().filter(function (o) { return o.status !== 'Cancelled'; });
  const products = Store.getProducts();

  // Total revenue per product
  const productSales = {};
  orders.forEach(function (order) {
    order.items.forEach(function (item) {
      if (!productSales[item.productId]) {
        productSales[item.productId] = { name: item.name, qty: 0, revenue: 0 };
      }
      productSales[item.productId].qty += item.qty;
      productSales[item.productId].revenue += item.qty * item.price;
    });
  });

  const topProducts = Object.keys(productSales)
    .map(function (id) {
      const product = products.find(function (p) { return p.id === id; });
      return {
        id: id,
        name: productSales[id].name,
        category: product ? product.category : '—',
        qty: productSales[id].qty,
        revenue: productSales[id].revenue
      };
    })
    .sort(function (a, b) { return b.revenue - a.revenue; });

  // Revenue per category
  const categories = {};
  topProducts.forEach(function (item) {
    categories[item.category] = (categories[item.category] || 0) + item.revenue;
  });
  const categoryTotal = Object.keys(categories).reduce(function (s, key) { return s + categories[key]; }, 0) || 1;
  const categoryRows = Object.keys(categories).sort(function (a, b) { return categories[b] - categories[a]; })
    .map(function (name) {
      const percent = Math.round((categories[name] / categoryTotal) * 100);
      return '<li>' +
        '<div class="status-line"><span>' + esc(name) + '</span><strong>' + money(categories[name]) + '</strong></div>' +
        '<div class="progress progress-blue"><span style="width:' + percent + '%"></span></div>' +
      '</li>';
    }).join('');

  const revenue = orders.reduce(function (s, o) { return s + o.total; }, 0);

  return reportToolbar() +
    '<div class="report-summary">' +
      '<div><span>Revenue</span><strong>' + money(revenue) + '</strong></div>' +
      '<div><span>Orders</span><strong>' + orders.length + '</strong></div>' +
      '<div><span>Average order</span><strong>' + money(orders.length ? revenue / orders.length : 0) + '</strong></div>' +
      '<div><span>Products sold</span><strong>' + topProducts.reduce(function (s, p) { return s + p.qty; }, 0) + '</strong></div>' +
    '</div>' +
    '<div class="report-columns">' +
      '<div>' +
        '<h3 class="sub-title">Top products</h3>' +
        '<div class="table-wrap"><table class="table">' +
          '<thead><tr><th>Product</th><th>Category</th><th class="center">Qty</th><th class="num">Revenue</th></tr></thead>' +
          '<tbody>' + (topProducts.slice(0, 8).map(function (item) {
            return '<tr><td><strong>' + esc(item.name) + '</strong><small class="muted block">' + item.id + '</small></td>' +
              '<td><span class="tag">' + esc(item.category) + '</span></td>' +
              '<td class="center">' + item.qty + '</td>' +
              '<td class="num">' + money(item.revenue) + '</td></tr>';
          }).join('') || emptyRow(4, 'No sales in this range.')) + '</tbody>' +
        '</table></div>' +
      '</div>' +
      '<div>' +
        '<h3 class="sub-title">Revenue by category</h3>' +
        (categoryRows ? '<ul class="status-breakdown">' + categoryRows + '</ul>' : '<p class="muted">No category data.</p>') +
      '</div>' +
    '</div>';
}

function customerReport() {
  const orders = ordersInRange();
  const customers = Store.getCustomers();

  const rows = customers.map(function (customer) {
    const own = orders.filter(function (o) { return o.customerId === customer.id && o.status !== 'Cancelled'; });
    const spent = own.reduce(function (s, o) { return s + o.total; }, 0);
    const last = own.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); })[0];
    return { customer: customer, orders: own.length, spent: spent, last: last ? last.date : null };
  }).sort(function (a, b) { return b.spent - a.spent; });

  const totalSpent = rows.reduce(function (s, r) { return s + r.spent; }, 0);

  return reportToolbar() +
    '<div class="report-summary">' +
      '<div><span>Customers</span><strong>' + customers.length + '</strong></div>' +
      '<div><span>Active in range</span><strong>' + rows.filter(function (r) { return r.orders > 0; }).length + '</strong></div>' +
      '<div><span>Total spent</span><strong>' + money(totalSpent) + '</strong></div>' +
      '<div><span>Average spend</span><strong>' + money(customers.length ? totalSpent / customers.length : 0) + '</strong></div>' +
    '</div>' +
    '<div class="table-wrap">' +
      '<table class="table">' +
        '<thead><tr><th>Customer</th><th>Contact</th><th class="center">Orders</th><th class="num">Total spent</th><th>Last order</th></tr></thead>' +
        '<tbody>' + rows.map(function (row) {
          return '<tr>' +
            '<td><div class="person"><span class="avatar avatar-soft">' + initials(row.customer.name) + '</span>' +
              '<div><strong>' + esc(row.customer.name) + '</strong><small>' + row.customer.id + '</small></div></div></td>' +
            '<td class="muted">' + esc(row.customer.email) + '</td>' +
            '<td class="center">' + row.orders + '</td>' +
            '<td class="num">' + money(row.spent) + '</td>' +
            '<td class="muted">' + (row.last ? formatDate(row.last) : '—') + '</td>' +
          '</tr>';
        }).join('') + '</tbody>' +
      '</table>' +
    '</div>';
}

function stockReport() {
  const products = Store.getProducts();
  const totalValue = products.reduce(function (s, p) { return s + p.price * p.qty; }, 0);

  return '' +
    '<div class="report-summary">' +
      '<div><span>Products</span><strong>' + products.length + '</strong></div>' +
      '<div><span>Units</span><strong>' + products.reduce(function (s, p) { return s + p.qty; }, 0) + '</strong></div>' +
      '<div><span>Stock value</span><strong>' + money(totalValue) + '</strong></div>' +
      '<div><span>Low stock</span><strong>' + products.filter(function (p) { return p.qty <= 5; }).length + '</strong></div>' +
    '</div>' +
    '<div class="table-wrap">' +
      '<table class="table">' +
        '<thead><tr><th>ID</th><th>Product</th><th>Category</th><th class="num">Unit price</th><th class="center">Qty</th><th class="num">Stock value</th><th>Status</th></tr></thead>' +
        '<tbody>' + products.map(function (product) {
          return '<tr>' +
            '<td class="mono">' + product.id + '</td>' +
            '<td><strong>' + esc(product.name) + '</strong></td>' +
            '<td><span class="tag">' + esc(product.category) + '</span></td>' +
            '<td class="num">' + money(product.price) + '</td>' +
            '<td class="center">' + product.qty + '</td>' +
            '<td class="num">' + money(product.price * product.qty) + '</td>' +
            '<td>' + stockBadge(product.qty) + '</td>' +
          '</tr>';
        }).join('') + '</tbody>' +
      '</table>' +
    '</div>' +
    '<p class="note">Stock value = unit price × quantity on hand.</p>';
}

/* ============================================================
   5. VIEW EVENTS (delegation)
   ============================================================ */

function bindCurrentView() {
  // Re-attaching the same handlers on a new #view element is not needed:
  // these listeners live on the view element itself, which is reused.
}

function initViewEvents() {
  view.addEventListener('click', handleAction);

  // Search boxes: update only the table body so the input keeps focus
  view.addEventListener('input', function (event) {
    const input = event.target;
    if (input.dataset.search === 'customers') {
      ui.customerSearch = input.value;
      $('#customersBody').innerHTML = customerRows();
      $('#customerCount').textContent = filteredCustomers().length + ' customers';
    }
    if (input.dataset.search === 'products') {
      ui.productSearch = input.value;
      $('#productsBody').innerHTML = productRows();
      $('#productCount').textContent = filteredProducts().length + ' products';
    }
    if (input.dataset.search === 'orders') {
      ui.orderSearch = input.value;
      $('#ordersBody').innerHTML = orderRows();
      $('#orderCount').textContent = filteredOrders().length + ' orders';
    }
    if (input.dataset.search === 'billing') {
      ui.billingSearch = input.value;
      $('#billingBody').innerHTML = billingRows();
      $('#billingCount').textContent = filteredBillingOrders().length + ' invoices';
    }
  });

  view.addEventListener('change', function (event) {
    const element = event.target;

    // Inline order status change
    if (element.dataset.action === 'order-status') {
      updateOrderStatus(element.dataset.id, element.value);
      return;
    }
    if (element.dataset.action === 'product-category-filter') {
      ui.productCategory = element.value;
      $('#productsBody').innerHTML = productRows();
      $('#productCount').textContent = filteredProducts().length + ' products';
      return;
    }
    if (element.dataset.action === 'order-status-filter') {
      ui.orderStatus = element.value;
      $('#ordersBody').innerHTML = orderRows();
      $('#orderCount').textContent = filteredOrders().length + ' orders';
      return;
    }
    if (element.dataset.action === 'report-from') {
      ui.reportFrom = element.value || isoDaysAgo(30);
      $('#reportContent').innerHTML = reportContent();
      return;
    }
    if (element.dataset.action === 'report-to') {
      ui.reportTo = element.value || todayISO();
      $('#reportContent').innerHTML = reportContent();
    }
  });
}

function handleAction(event) {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;
  const action = trigger.dataset.action;
  const id = trigger.dataset.id;

  switch (action) {
    case 'add-customer': openCustomerForm(); break;
    case 'edit-customer': openCustomerForm(id); break;
    case 'view-customer': openCustomerDetails(id); break;
    case 'delete-customer': deleteCustomer(id); break;

    case 'add-product': openProductForm(); break;
    case 'edit-product': openProductForm(id); break;
    case 'delete-product': deleteProduct(id); break;

    case 'new-order': openOrderForm(); break;
    case 'view-order': openOrderDetails(id); break;
    case 'cancel-order': cancelOrder(id); break;
    case 'order-invoice': openInvoice(id); break;
    case 'print-invoice': openInvoice(id, true); break;

    case 'report-tab':
      ui.reportTab = trigger.dataset.tab;
      render();
      break;
    case 'report-group':
      ui.reportGroup = trigger.dataset.group;
      $('#reportContent').innerHTML = reportContent();
      $$('.chip-btn').forEach(function (chip) {
        chip.classList.toggle('active', chip.dataset.group === ui.reportGroup);
      });
      break;
    case 'report-print':
      printHTML('Order Management System — Report', $('#reportContent').innerHTML);
      break;
  }
}

/* ============================================================
   6. CUSTOMER FORMS
   ============================================================ */

function openCustomerForm(id) {
  const editing = id ? customerById(id) : null;
  const customer = editing || { id: '', name: '', email: '', phone: '', address: '' };

  openModal({
    title: editing ? 'Edit customer' : 'Add new customer',
    body: '' +
      '<form id="customerForm" novalidate>' +
        '<div class="form-error" id="formError" hidden></div>' +
        '<div class="form-row">' +
          '<label class="field"><span>Full name *</span>' +
            '<input class="input" id="custName" value="' + esc(customer.name) + '" placeholder="e.g. Aarav Sharma" /></label>' +
          '<label class="field"><span>Email *</span>' +
            '<input class="input" id="custEmail" type="email" value="' + esc(customer.email) + '" placeholder="name@example.com" /></label>' +
        '</div>' +
        '<div class="form-row">' +
          '<label class="field"><span>Phone *</span>' +
            '<input class="input" id="custPhone" value="' + esc(customer.phone) + '" placeholder="10-digit mobile number" /></label>' +
          '<label class="field"><span>Customer ID</span>' +
            '<input class="input" value="' + (editing ? customer.id : 'Generated automatically') + '" disabled /></label>' +
        '</div>' +
        '<label class="field"><span>Address *</span>' +
          '<textarea class="input" id="custAddress" rows="3" placeholder="Street, city, state">' + esc(customer.address) + '</textarea></label>' +
      '</form>',
    foot: '<button class="btn btn-ghost" data-modal-close>Cancel</button>' +
          '<button class="btn btn-primary" id="saveCustomer">' + (editing ? 'Save changes' : 'Add customer') + '</button>'
  });

  $('#saveCustomer').addEventListener('click', function () {
    const name = $('#custName').value.trim();
    const email = $('#custEmail').value.trim();
    const phone = $('#custPhone').value.trim();
    const address = $('#custAddress').value.trim();

    // ---- Validation ----
    if (!name || !email || !phone || !address) return showFormError('All fields marked * are required.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return showFormError('Please enter a valid email address.');
    if (!/^[0-9+\-\s]{7,15}$/.test(phone)) return showFormError('Please enter a valid phone number (7 to 15 digits).');

    const customers = Store.getCustomers();

    if (editing) {
      const index = customers.findIndex(function (c) { return c.id === editing.id; });
      customers[index] = Object.assign({}, customers[index], { name: name, email: email, phone: phone, address: address });
      Store.saveCustomers(customers);
      closeModal();
      render();
      toast('Customer updated successfully');
      return;
    }

    const customerId = Store.nextId('customer');
    customers.unshift({
      id: customerId,
      name: name,
      email: email,
      phone: phone,
      address: address,
      joinedAt: new Date().toISOString()
    });
    Store.saveCustomers(customers);
    closeModal();
    render();
    toast('Customer ' + customerId + ' added');
  });
}

function openCustomerDetails(id) {
  const customer = customerById(id);
  if (!customer) return;

  const orders = Store.getOrders().filter(function (o) { return o.customerId === id; })
    .sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
  const spent = orders.filter(function (o) { return o.status !== 'Cancelled'; })
    .reduce(function (s, o) { return s + o.total; }, 0);

  openModal({
    title: 'Customer details',
    size: 'lg',
    body: '' +
      '<div class="detail-head">' +
        '<span class="avatar avatar-lg">' + initials(customer.name) + '</span>' +
        '<div><h3>' + esc(customer.name) + '</h3><p class="muted">' + customer.id + ' · Joined ' + formatDate(customer.joinedAt) + '</p></div>' +
      '</div>' +
      '<div class="detail-grid">' +
        '<div><span>Email</span><strong>' + esc(customer.email) + '</strong></div>' +
        '<div><span>Phone</span><strong>' + esc(customer.phone) + '</strong></div>' +
        '<div class="span-2"><span>Address</span><strong>' + esc(customer.address) + '</strong></div>' +
        '<div><span>Total orders</span><strong>' + orders.length + '</strong></div>' +
        '<div><span>Total spent</span><strong>' + money(spent) + '</strong></div>' +
      '</div>' +
      '<h4 class="sub-title">Order history</h4>' +
      '<div class="table-wrap"><table class="table">' +
        '<thead><tr><th>Order</th><th>Date</th><th class="center">Items</th><th class="num">Total</th><th>Status</th></tr></thead>' +
        '<tbody>' + (orders.length ? orders.map(function (order) {
          return '<tr><td class="mono">' + order.id + '</td><td class="muted">' + formatDate(order.date) + '</td>' +
            '<td class="center">' + order.items.reduce(function (s, i) { return s + i.qty; }, 0) + '</td>' +
            '<td class="num">' + money(order.total) + '</td><td>' + statusBadge(order.status) + '</td></tr>';
        }).join('') : emptyRow(5, 'This customer has not placed any orders yet.')) + '</tbody>' +
      '</table></div>',
    foot: '<button class="btn btn-ghost" data-modal-close>Close</button>' +
          '<button class="btn btn-primary" data-action="edit-customer" data-id="' + customer.id + '">Edit customer</button>'
  });
}

function deleteCustomer(id) {
  const customer = customerById(id);
  if (!customer) return;
  const orders = customerOrderCount(id);

  confirmDialog(
    'Delete customer',
    'Delete ' + customer.name + '?' + (orders ? ' This customer has ' + orders + ' order(s) that will remain in the system.' : ''),
    'Delete',
    function () {
      Store.saveCustomers(Store.getCustomers().filter(function (c) { return c.id !== id; }));
      render();
      toast('Customer deleted', 'info');
    }
  );
}

/* ============================================================
   7. PRODUCT FORMS
   ============================================================ */

function openProductForm(id) {
  const editing = id ? productById(id) : null;
  const product = editing || { id: '', name: '', category: '', price: '', qty: '' };
  const categories = Array.from(new Set(Store.getProducts().map(function (p) { return p.category; })));

  openModal({
    title: editing ? 'Edit product' : 'Add new product',
    body: '' +
      '<form id="productForm" novalidate>' +
        '<div class="form-error" id="formError" hidden></div>' +
        '<div class="form-row">' +
          '<label class="field"><span>Product name *</span>' +
            '<input class="input" id="prodName" value="' + esc(product.name) + '" placeholder="e.g. Wireless Mouse" /></label>' +
          '<label class="field"><span>Category *</span>' +
            '<input class="input" id="prodCategory" list="categoryList" value="' + esc(product.category) + '" placeholder="e.g. Electronics" />' +
            '<datalist id="categoryList">' + categories.map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join('') + '</datalist>' +
          '</label>' +
        '</div>' +
        '<div class="form-row">' +
          '<label class="field"><span>Unit price (' + CURRENCY + ') *</span>' +
            '<input class="input" id="prodPrice" type="number" min="1" step="0.01" value="' + esc(product.price) + '" placeholder="0.00" /></label>' +
          '<label class="field"><span>Quantity in stock *</span>' +
            '<input class="input" id="prodQty" type="number" min="0" step="1" value="' + esc(product.qty) + '" placeholder="0" /></label>' +
        '</div>' +
        '<div class="field"><span>Product ID</span>' +
          '<input class="input" value="' + (editing ? product.id : 'Generated automatically') + '" disabled /></div>' +
      '</form>',
    foot: '<button class="btn btn-ghost" data-modal-close>Cancel</button>' +
          '<button class="btn btn-primary" id="saveProduct">' + (editing ? 'Save changes' : 'Add product') + '</button>'
  });

  $('#saveProduct').addEventListener('click', function () {
    const name = $('#prodName').value.trim();
    const category = $('#prodCategory').value.trim();
    const price = Number($('#prodPrice').value);
    const qty = Number($('#prodQty').value);

    if (!name || !category) return showFormError('Product name and category are required.');
    if (!isFinite(price) || price <= 0) return showFormError('Unit price must be greater than zero.');
    if (!isFinite(qty) || qty < 0 || Math.floor(qty) !== qty) return showFormError('Quantity must be a whole number (0 or more).');

    const products = Store.getProducts();

    if (editing) {
      const index = products.findIndex(function (p) { return p.id === editing.id; });
      products[index] = Object.assign({}, products[index], { name: name, category: category, price: price, qty: qty });
      Store.saveProducts(products);
      closeModal();
      render();
      toast('Product updated successfully');
      return;
    }

    const productId = Store.nextId('product');
    products.unshift({ id: productId, name: name, category: category, price: price, qty: qty });
    Store.saveProducts(products);
    closeModal();
    render();
    toast('Product ' + productId + ' added');
  });
}

function deleteProduct(id) {
  const product = productById(id);
  if (!product) return;

  confirmDialog(
    'Delete product',
    'Delete "' + product.name + '" from the catalogue? Past orders keep their saved product details.',
    'Delete',
    function () {
      Store.saveProducts(Store.getProducts().filter(function (p) { return p.id !== id; }));
      render();
      toast('Product deleted', 'info');
    }
  );
}

/* ============================================================
   8. ORDER CREATION, STATUS AND DETAILS
   ============================================================ */

function openOrderForm() {
  const customers = Store.getCustomers();
  const products = Store.getProducts().filter(function (p) { return p.qty > 0; });

  if (!customers.length) {
    toast('Please add a customer before creating an order', 'error');
    return;
  }
  if (!products.length) {
    toast('Please add a product with stock before creating an order', 'error');
    return;
  }

  openModal({
    title: 'Create new order',
    size: 'lg',
    body: '' +
      '<form id="orderForm" novalidate>' +
        '<div class="form-error" id="formError" hidden></div>' +
        '<div class="form-row">' +
          '<label class="field"><span>Customer *</span>' +
            '<select class="input" id="orderCustomer">' +
              '<option value="">Select a customer</option>' +
              customers.map(function (c) {
                return '<option value="' + c.id + '">' + esc(c.name) + ' — ' + c.id + '</option>';
              }).join('') +
            '</select></label>' +
          '<label class="field"><span>Order date</span>' +
            '<input class="input" value="' + formatDate(new Date().toISOString()) + '" disabled /></label>' +
        '</div>' +

        '<div class="lines-head">' +
          '<h4>Products</h4>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="addLine">+ Add product</button>' +
        '</div>' +
        '<div class="order-lines" id="orderLines"></div>' +

        '<div class="order-total-box" id="orderTotals"></div>' +
      '</form>',
    foot: '<button class="btn btn-ghost" data-modal-close>Cancel</button>' +
          '<button class="btn btn-primary" id="saveOrder">Create order</button>'
  });

  const lines = $('#orderLines');

  function productOptions(selectedId) {
    return '<option value="">Select product</option>' + products.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === selectedId ? ' selected' : '') + '>' +
        esc(p.name) + ' — ' + money(p.price) + ' (' + p.qty + ' in stock)</option>';
    }).join('');
  }

  function addLine() {
    const row = document.createElement('div');
    row.className = 'order-line';
    row.innerHTML = '' +
      '<select class="input line-product">' + productOptions('') + '</select>' +
      '<input class="input line-qty" type="number" min="1" step="1" value="1" />' +
      '<span class="line-total">' + money(0) + '</span>' +
      '<button type="button" class="btn-icon danger line-remove" title="Remove">&times;</button>';
    lines.appendChild(row);
    refreshTotals();
  }

  // Read the current rows into a clean array
  function readLines() {
    return $$('.order-line', lines).map(function (row) {
      return {
        productId: row.querySelector('.line-product').value,
        qty: Number(row.querySelector('.line-qty').value)
      };
    });
  }

  function refreshTotals() {
    let subtotal = 0;
    $$('.order-line', lines).forEach(function (row) {
      const product = productById(row.querySelector('.line-product').value);
      const qty = Number(row.querySelector('.line-qty').value) || 0;
      const lineTotal = product ? product.price * qty : 0;
      row.querySelector('.line-total').textContent = money(lineTotal);
      subtotal += lineTotal;
    });

    const tax = Math.round(subtotal * 0.05 * 100) / 100;
    const shipping = subtotal === 0 || subtotal >= 5000 ? 0 : 100;
    $('#orderTotals').innerHTML = '' +
      '<div class="total-row"><span>Subtotal</span><strong>' + money(subtotal) + '</strong></div>' +
      '<div class="total-row"><span>Tax (5%)</span><strong>' + money(tax) + '</strong></div>' +
      '<div class="total-row"><span>Shipping</span><strong>' + (shipping === 0 && subtotal > 0 ? 'Free' : money(shipping)) + '</strong></div>' +
      '<div class="total-row total-grand"><span>Total payable</span><strong>' + money(subtotal + tax + shipping) + '</strong></div>';
  }

  addLine();

  $('#addLine').addEventListener('click', addLine);
  lines.addEventListener('input', refreshTotals);
  lines.addEventListener('change', refreshTotals);
  lines.addEventListener('click', function (event) {
    if (event.target.closest('.line-remove')) {
      event.target.closest('.order-line').remove();
      if (!$$('.order-line', lines).length) addLine();
      refreshTotals();
    }
  });

  $('#saveOrder').addEventListener('click', function () {
    const customerId = $('#orderCustomer').value;
    const chosen = readLines().filter(function (line) { return line.productId; });

    if (!customerId) return showFormError('Please select a customer.');
    if (!chosen.length) return showFormError('Please add at least one product to the order.');

    // Check quantity validity and stock availability
    const totalsPerProduct = {};
    for (let i = 0; i < chosen.length; i++) {
      const line = chosen[i];
      if (!isFinite(line.qty) || line.qty < 1 || Math.floor(line.qty) !== line.qty) {
        return showFormError('Each quantity must be a whole number of 1 or more.');
      }
      totalsPerProduct[line.productId] = (totalsPerProduct[line.productId] || 0) + line.qty;
    }

    const productIds = Object.keys(totalsPerProduct);
    for (let i = 0; i < productIds.length; i++) {
      const product = productById(productIds[i]);
      if (!product) return showFormError('One of the selected products no longer exists.');
      if (totalsPerProduct[productIds[i]] > product.qty) {
        return showFormError('Not enough stock for ' + product.name + '. Available: ' + product.qty + '.');
      }
    }

    // Build order items with a price snapshot
    const items = chosen.map(function (line) {
      const product = productById(line.productId);
      return { productId: product.id, name: product.name, price: product.price, qty: line.qty };
    });
    const totals = calcTotals(items);

    // Reduce stock
    const productsNow = Store.getProducts();
    productIds.forEach(function (id) {
      const product = productsNow.find(function (p) { return p.id === id; });
      product.qty = product.qty - totalsPerProduct[id];
    });
    Store.saveProducts(productsNow);

    // Save the order
    const orders = Store.getOrders();
    const order = {
      id: Store.nextId('order'),
      customerId: customerId,
      items: items,
      subtotal: totals.subtotal,
      tax: totals.tax,
      shipping: totals.shipping,
      total: totals.total,
      status: 'Pending',
      date: new Date().toISOString()
    };
    orders.push(order);
    Store.saveOrders(orders);

    closeModal();
    navigate('orders');
    toast('Order ' + order.id + ' created successfully');
  });
}

function openOrderDetails(id) {
  const order = orderById(id);
  if (!order) return;
  const customer = customerById(order.customerId);

  openModal({
    title: 'Order ' + order.id,
    size: 'lg',
    body: '' +
      '<div class="detail-grid">' +
        '<div><span>Customer</span><strong>' + esc(customer ? customer.name : 'Deleted customer') + '</strong></div>' +
        '<div><span>Status</span><strong>' + statusBadge(order.status) + '</strong></div>' +
        '<div><span>Order date</span><strong>' + formatDateTime(order.date) + '</strong></div>' +
        '<div><span>Contact</span><strong>' + esc(customer ? customer.phone : '—') + '</strong></div>' +
      '</div>' +
      '<h4 class="sub-title">Items</h4>' +
      '<div class="table-wrap"><table class="table">' +
        '<thead><tr><th>Product</th><th class="num">Unit price</th><th class="center">Qty</th><th class="num">Line total</th></tr></thead>' +
        '<tbody>' + order.items.map(function (item) {
          return '<tr><td><strong>' + esc(item.name) + '</strong><small class="muted block">' + item.productId + '</small></td>' +
            '<td class="num">' + money(item.price) + '</td>' +
            '<td class="center">' + item.qty + '</td>' +
            '<td class="num">' + money(item.price * item.qty) + '</td></tr>';
        }).join('') + '</tbody>' +
      '</table></div>' +
      '<div class="order-total-box">' +
        '<div class="total-row"><span>Subtotal</span><strong>' + money(order.subtotal) + '</strong></div>' +
        '<div class="total-row"><span>Tax (5%)</span><strong>' + money(order.tax) + '</strong></div>' +
        '<div class="total-row"><span>Shipping</span><strong>' + (order.shipping === 0 ? 'Free' : money(order.shipping)) + '</strong></div>' +
        '<div class="total-row total-grand"><span>Total</span><strong>' + money(order.total) + '</strong></div>' +
      '</div>',
    foot: '<button class="btn btn-ghost" data-modal-close>Close</button>' +
          '<button class="btn btn-ghost" data-action="order-invoice" data-id="' + order.id + '">View invoice</button>' +
          (order.status === 'Cancelled' ? '' : '<button class="btn btn-danger" data-action="cancel-order" data-id="' + order.id + '">Cancel order</button>')
  });
}

function updateOrderStatus(id, status) {
  const orders = Store.getOrders();
  const order = orders.find(function (o) { return o.id === id; });
  if (!order || order.status === status) return;

  // If the order was cancelled and is now active again, take the stock back out
  if (order.status === 'Cancelled' && status !== 'Cancelled') {
    const products = Store.getProducts();
    order.items.forEach(function (item) {
      const product = products.find(function (p) { return p.id === item.productId; });
      if (product) product.qty = Math.max(0, product.qty - item.qty);
    });
    Store.saveProducts(products);
  }

  // Cancelling an order returns the items to stock
  if (status === 'Cancelled' && order.status !== 'Cancelled') {
    const products = Store.getProducts();
    order.items.forEach(function (item) {
      const product = products.find(function (p) { return p.id === item.productId; });
      if (product) product.qty = product.qty + item.qty;
    });
    Store.saveProducts(products);
  }

  order.status = status;
  Store.saveOrders(orders);
  render();
  toast('Order ' + id + ' marked as ' + status);
}

function cancelOrder(id) {
  const order = orderById(id);
  if (!order || order.status === 'Cancelled') return;

  confirmDialog(
    'Cancel order',
    'Cancel ' + order.id + '? The items will be returned to stock.',
    'Cancel order',
    function () {
      updateOrderStatus(id, 'Cancelled');
    }
  );
}

/* ============================================================
   9. INVOICES AND PRINTING
   ============================================================ */

function invoiceHTML(order) {
  const customer = customerById(order.customerId);
  const invoiceNo = 'INV-' + order.id.replace('ORD-', '');

  return '' +
    '<div class="invoice" id="invoiceDoc">' +
      '<header class="invoice-head">' +
        '<div>' +
          '<h2>OMS Store</h2>' +
          '<p>Order Management System<br />123 Market Road, Pune 411001<br />GSTIN: 27ABCDE1234F1Z5</p>' +
        '</div>' +
        '<div class="invoice-title">' +
          '<h3>INVOICE</h3>' +
          '<p><strong>' + invoiceNo + '</strong><br />Order: ' + order.id + '<br />Date: ' + formatDate(order.date) + '</p>' +
        '</div>' +
      '</header>' +

      '<div class="invoice-parties">' +
        '<div><span>Billed to</span>' +
          '<strong>' + esc(customer ? customer.name : 'Deleted customer') + '</strong>' +
          '<p>' + esc(customer ? customer.address : '') + '<br />' +
            (customer ? esc(customer.phone) + '<br />' + esc(customer.email) : '') + '</p>' +
        '</div>' +
        '<div><span>Payment status</span><strong>' + esc(order.status) + '</strong>' +
          '<p>Payment method: Cash / Card<br />Generated by Administrator</p></div>' +
      '</div>' +

      '<table class="invoice-table">' +
        '<thead><tr><th>#</th><th>Product</th><th class="num">Unit price</th><th class="center">Qty</th><th class="num">Amount</th></tr></thead>' +
        '<tbody>' + order.items.map(function (item, index) {
          return '<tr>' +
            '<td>' + (index + 1) + '</td>' +
            '<td>' + esc(item.name) + '<small> (' + item.productId + ')</small></td>' +
            '<td class="num">' + money(item.price) + '</td>' +
            '<td class="center">' + item.qty + '</td>' +
            '<td class="num">' + money(item.price * item.qty) + '</td>' +
          '</tr>';
        }).join('') + '</tbody>' +
      '</table>' +

      '<div class="invoice-totals">' +
        '<div class="total-row"><span>Subtotal</span><strong>' + money(order.subtotal) + '</strong></div>' +
        '<div class="total-row"><span>Tax (5% GST)</span><strong>' + money(order.tax) + '</strong></div>' +
        '<div class="total-row"><span>Shipping</span><strong>' + (order.shipping === 0 ? 'Free' : money(order.shipping)) + '</strong></div>' +
        '<div class="total-row total-grand"><span>Grand total</span><strong>' + money(order.total) + '</strong></div>' +
      '</div>' +

      '<footer class="invoice-foot">' +
        '<p>Thank you for shopping with OMS Store.</p>' +
        '<p class="muted">This is a computer-generated invoice for the college project demonstration.</p>' +
      '</footer>' +
    '</div>';
}

function openInvoice(id, printImmediately) {
  const order = orderById(id);
  if (!order) return;

  openModal({
    title: 'Invoice — ' + order.id,
    size: 'lg',
    body: invoiceHTML(order),
    foot: '<button class="btn btn-ghost" data-modal-close>Close</button>' +
          '<button class="btn btn-primary" id="printInvoiceBtn">Print invoice</button>'
  });

  $('#printInvoiceBtn').addEventListener('click', function () {
    printHTML('Invoice ' + order.id, invoiceHTML(order));
  });

  if (printImmediately) {
    setTimeout(function () {
      printHTML('Invoice ' + order.id, invoiceHTML(order));
    }, 250);
  }
}

// Put content into the hidden print container and open the print dialog
function printHTML(title, innerHTML) {
  $('#printArea').innerHTML = '' +
    '<div class="print-doc">' +
      '<header class="print-head"><h1>Order Management System</h1>' +
        '<p>' + esc(title) + ' · Generated on ' + formatDateTime(new Date().toISOString()) + '</p></header>' +
      innerHTML +
    '</div>';
  window.print();
}

/* ============================================================
   10. START THE APP
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {
  Store.init();
  initLogin();
  initNavigation();
  initProfileMenu();
  initViewEvents();

  if (Store.getSession()) {
    startApp();
  } else {
    showLogin();
  }
});
