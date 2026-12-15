# Order Management System (OMS)

A complete, working Order Management System built with **HTML, CSS and JavaScript**, using the browser's **localStorage** as the database. It was made for a second-year Computer Science Engineering project: the code is plain JavaScript (no frameworks, no build step) and every feature can be explained during a demonstration.

---

## 1. Demo login

| Field    | Value      |
|----------|------------|
| Username | `admin`    |
| Password | `admin123` |

The session is saved in localStorage, so refreshing the page keeps you logged in. Use **Logout** in the top bar to end the session.

---

## 2. Features

### Dashboard
- Total orders, customers and products
- Pending orders, completed orders and total sales
- Sales summary for the last 7 days (bar chart)
- Order status breakdown (progress bars)
- Recent orders table and low-stock alerts
- Every number is calculated from the stored data, so it updates automatically after any change

### Customer management
- Add, view, edit and delete customers
- Customer details page with full order history and lifetime spend
- Search by name, email, phone or customer ID

### Product management
- Add, edit and delete products (ID, name, category, price, quantity)
- Search by name, ID or category, plus a category filter
- Availability badges: In stock, Low stock (≤ 5) and Out of stock
- Stock value and total units summary

### Order management
- Create an order by selecting a customer and adding multiple products
- Quantity validation against available stock
- Automatic subtotal, 5% tax and shipping calculation
- Update order status: Pending → Processing → Completed / Cancelled
- Cancel an order (items are returned to stock automatically)
- View full order details and search orders by Order ID or customer name

### Billing
- Invoice for every order (INV-xxxx)
- Customer details, product list with quantities, subtotal, tax, shipping and grand total
- Print the invoice (uses the browser print dialog, with a print-only layout)

### Reports
- **Order reports** – daily or monthly grouping, date range filter, revenue summary
- **Sales report** – top products, revenue by category, average order value
- **Customer report** – orders placed and amount spent per customer
- **Stock report** – quantity, stock value and availability for every product
- Any report can be printed

---

## 3. Folder structure

```
oms-app/
├── index.html          # Page structure: login screen, sidebar, top bar, modal, print area
├── css/
│   └── style.css       # All styling (navy / white / light-blue theme, responsive, print styles)
├── js/
│   ├── storage.js      # localStorage layer: read/write, IDs, bill calculation, sample data
│   └── app.js          # App logic: login, navigation, CRUD, orders, invoices, reports
└── README.md
```

---

## 4. How to run the project

### Option A — VS Code with Live Server (recommended)

1. Open **VS Code** and choose **File → Open Folder…**, then select the `oms-app` folder.
2. Open the **Extensions** panel (`Ctrl+Shift+X`), search for **Live Server** (by Ritwick Dey) and install it.
3. Right-click `index.html` in the Explorer and choose **Open with Live Server**.
4. The site opens at `http://127.0.0.1:5500/index.html`.

### Option B — just open the file

Double-click `index.html`. The project works directly from the file system because it uses only plain script files (no modules, no server).

### Optional — Python server

```bash
cd oms-app
python -m http.server 8000
```
Then open `http://localhost:8000`.

---

## 5. How the data is stored

All data lives in the browser's `localStorage` under these keys:

| Key | Contents |
|-----|----------|
| `oms_customers` | Array of customer objects |
| `oms_products`  | Array of product objects |
| `oms_orders`    | Array of order objects (items, totals, status, date) |
| `oms_counters`  | Next ID numbers for customers, products and orders |
| `oms_session`   | Logged-in admin session |

Because it is localStorage, the data survives a page refresh but belongs to that browser only. It is not shared between browsers or computers.

**Reset data:** click **Reset demo data** at the bottom of the sidebar to delete everything and load the original sample data again. This is useful right before a demonstration.

**Clear data manually:** open DevTools (`F12`) → Application → Local Storage → delete the `oms_*` keys.

---

## 6. Sample data

The first time the site runs it loads:
- 8 customers
- 10 products across 4 categories (Electronics, Accessories, Stationery, Furniture)
- 12 orders spread across the last month, with all four statuses

---

## 7. Input validation

- Customer name, email, phone and address are required; email and phone format are checked
- Product price must be greater than zero; quantity must be a whole number of 0 or more
- An order needs a customer and at least one product
- Quantities must be whole numbers of 1 or more and cannot exceed available stock
- Duplicate product lines are combined when the stock is checked
- Login requires both fields and correct credentials

---

## 8. Business rules used

- **Tax** = 5% of the subtotal
- **Shipping** = ₹100 for orders below ₹5,000, free otherwise
- **Stock** is reduced when an order is created
- **Cancelling** an order adds the items back to stock
- Re-activating a cancelled order removes the stock again
- Order items store the product name and price at the time of purchase, so editing a product later does not change past invoices
- Cancelled orders are excluded from sales and revenue figures

---

## 9. Suggested demonstration flow

1. Log in with `admin` / `admin123` and explain the dashboard cards and sales chart.
2. Add a new customer and show that they appear in the list and search.
3. Add a new product, edit its price, then show the stock badge.
4. Create an order for the new customer with two products — point out the automatic total.
5. Change its status to **Processing** and then **Completed**.
6. Open the invoice and print it.
7. Cancel another order to show the stock being restored.
8. Open **Reports**, switch between daily and monthly, and print the sales report.
9. Do a final **Reset demo data** so the project starts clean for the next run.

---

## 10. Notes for the viva

- `storage.js` is the data layer. `Store.getCustomers()`, `Store.getProducts()` and `Store.getOrders()` read from localStorage and return JavaScript arrays. `Store.nextId(type)` creates the next C…, P… or ORD-… ID.
- `app.js` renders each page as an HTML string and inserts it into `<main id="view">`. Buttons use `data-action` attributes and one click listener decides what to do — this is called **event delegation**.
- Search boxes update only the table body, so the cursor stays in the input while typing.
- The modal is a single reusable dialog; its content is replaced for every form.
- Printing copies the invoice or report into a hidden `#printArea` and CSS shows only that element during printing.
- To change the currency symbol, edit `const CURRENCY = '₹';` at the top of `app.js`.
