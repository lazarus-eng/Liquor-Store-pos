let products = [];
let cart = [];

const productSelect = document.getElementById("product");
const quantityInput = document.getElementById("quantity");
const cartBody = document.getElementById("cart");
const totalText = document.getElementById("total");

function showProducts() {
  const selected = productSelect.selectedIndex;
  productSelect.innerHTML = "";
  products.forEach(function (p) {
    const option = document.createElement("option");
    option.textContent = p.name + " - KSh " + p.price + " (" + p.stock + " left)";
    productSelect.appendChild(option);
  });
  productSelect.selectedIndex = Math.max(selected, 0);
}

function showCart() {
  cartBody.innerHTML = "";
  let total = 0;
  cart.forEach(function (item) {
    const amount = item.product.price * item.quantity;
    total += amount;
    const row = cartBody.insertRow();
    row.insertCell().textContent = item.product.name;
    row.insertCell().textContent = item.quantity;
    row.insertCell().textContent = amount;
  });
  totalText.textContent = total;
}

function showReceipt(r) {
  const body = document.getElementById("receiptBody");
  body.innerHTML = "";
  const lines = ["No: " + r.number, r.date, "Served by: " + r.employee];
  r.lines.forEach(function (l) {
    lines.push(l.quantity + " x " + l.name + " = KSh " + l.amount);
  });
  lines.push("TOTAL: KSh " + r.total, "Paid by: " + r.payment);
  lines.forEach(function (text) {
    const p = document.createElement("p");
    p.textContent = text;
    body.appendChild(p);
  });
  document.getElementById("receipt").hidden = false;
}

async function loadProducts() {
  const response = await fetch("/api/products");
  products = await response.json();
  showProducts();
}

document.getElementById("addButton").addEventListener("click", function () {
  const product = products[productSelect.selectedIndex];
  const quantity = Number(quantityInput.value);
  const item = cart.find(function (i) { return i.product === product; });
  const inCart = item ? item.quantity : 0;

  if (!Number.isInteger(quantity) || quantity < 1) {
    alert("Enter a whole number, 1 or more");
    return;
  }
  if (inCart + quantity > product.stock) {
    alert("Not enough stock");
    return;
  }
  if (item) item.quantity += quantity;
  else cart.push({ product: product, quantity: quantity });
  showCart();
});

document.getElementById("sellButton").addEventListener("click", async function () {
  if (cart.length === 0) {
    alert("Add a product first");
    return;
  }
  try {
    const items = cart.map(function (i) {
      return { id: i.product.id, quantity: i.quantity };
    });
    const response = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: items, payment: document.getElementById("payment").value })
    });
    const result = await response.json();
    alert(result.message);
    if (response.status === 401) window.location.href = "login.html";
    if (!response.ok) return;
    showReceipt(result.receipt);
    cart = [];
    showCart();
    loadProducts();
  } catch (error) {
    alert("Error: " + error.message);
  }
});

document.getElementById("homeLink").addEventListener("click", async function (event) {
  event.preventDefault();
  await fetch("/api/logout", { method: "POST" });
  window.location.href = "index.html";
});

fetch("/api/me").then(function (response) {
  if (!response.ok) window.location.href = "login.html";
});
loadProducts();