// 1. Our products (later these will come from a database)
let products = [];
let cart = [];

// 2. Find the elements on the page
const productSelect = document.getElementById("product");
const quantityInput = document.getElementById("quantity");
const cartBody = document.getElementById("cart");
const totalText = document.getElementById("total");

// 3. Fill the dropdown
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

// 4. Show the current sale
function showCart() {
  cartBody.innerHTML = "";
  let total = 0;
  cart.forEach(function (item) {
    const amount = item.product.price * item.quantity;
    total = total + amount;
    const row = cartBody.insertRow();
    row.insertCell().textContent = item.product.name;
    row.insertCell().textContent = item.quantity;
    row.insertCell().textContent = amount;
  });
  totalText.textContent = total;
}

// 5. Add to sale
document.getElementById("addButton").addEventListener("click", function () {
  const product = products[productSelect.selectedIndex];
  const quantity = Number(quantityInput.value);
  const item = cart.find(function (i) { return i.product === product; });
  const alreadyInCart = item ? item.quantity : 0;

  if (!Number.isInteger(quantity) || quantity < 1) {
    alert("Enter a whole number, 1 or more");
  } else if (alreadyInCart + quantity > product.stock) {
    alert("Not enough stock");
  } else if (item) {
    item.quantity = item.quantity + quantity;
    showCart();
  } else {
    cart.push({ product: product, quantity: quantity });
    showCart();
  }
});

// 6. Get products from the server
async function loadProducts() {
  const response = await fetch("/api/products");
  products = await response.json();
  showProducts();
}

// 7. Send the sale to the server
document.getElementById("sellButton").addEventListener("click", async function () {
  if (cart.length === 0) {
    alert("Add a product first");
    return;
  }
  const items = cart.map(function (i) {
    return { id: i.product.id, quantity: i.quantity };
  });
  const response = await fetch("/api/sales", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: items })
  });
  const result = await response.json();
  alert(result.message);
  cart = [];
  showCart();
  loadProducts();
});

loadProducts();
fetch("/api/me").then(function (response) {
  if (!response.ok) window.location.href = "login.html";
});
document.getElementById("homeLink").addEventListener("click", async function (event) {
  event.preventDefault();
  await fetch("/api/logout", { method: "POST" });
  window.location.href = "index.html";
});