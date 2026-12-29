async function send(url, method, data) {
  const response = await fetch(url, {
    method: method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  const result = await response.json();
  return { ok: response.ok, message: result.message };
}

function numberBox(value) {
  const input = document.createElement("input");
  input.type = "number";
  input.value = value;
  return input;
}

async function loadStock() {
  const response = await fetch("/api/products");
  const products = await response.json();
  const rows = document.getElementById("stockRows");
  rows.innerHTML = "";

  products.forEach(function (p) {
    const row = rows.insertRow();
    const price = numberBox(p.price);
    const stock = numberBox(p.stock);
    const save = document.createElement("button");
    save.textContent = "Save";
    save.addEventListener("click", async function () {
      const result = await send("/api/products/" + p.id, "PUT", {
        price: Number(price.value),
        stock: Number(stock.value)
      });
      alert(result.message);
    });
    row.insertCell().textContent = p.name;
    row.insertCell().appendChild(price);
    row.insertCell().appendChild(stock);
    row.insertCell().appendChild(save);
  });
}

document.getElementById("loginButton").addEventListener("click", async function () {
  const password = document.getElementById("password").value;
  const result = await send("/api/login", "POST", { password: password });
  if (!result.ok) {
    alert(result.message);
    return;
  }
  document.getElementById("loginBox").hidden = true;
  document.getElementById("stockBox").hidden = false;
  loadStock();
    loadReport();
});
async function loadReport() {
  document.getElementById("extraBox").hidden = false;
  const response = await fetch("/api/sales");
  const sales = await response.json();
  const rows = document.getElementById("salesRows");
  rows.innerHTML = "";
  let total = 0;
  sales.forEach(function (s) {
    const row = rows.insertRow();
    row.insertCell().textContent = s.name;
    row.insertCell().textContent = s.quantity;
    row.insertCell().textContent = s.amount;
    row.insertCell().textContent = s.employee;
    row.insertCell().textContent = s.payment;
    total = total + s.amount;
  });
  document.getElementById("dayTotal").textContent = total;
    ["Cash", "M-Pesa"].forEach(function (method) {
    const sum = sales.filter(function (s) { return s.payment === method; })
      .reduce(function (t, s) { return t + s.amount; }, 0);
    document.getElementById(method === "Cash" ? "cashTotal" : "mpesaTotal").textContent = sum;
  });
}

document.getElementById("newButton").addEventListener("click", async function () {
  const result = await send("/api/products", "POST", {
    name: document.getElementById("newName").value.trim(),
    price: Number(document.getElementById("newPrice").value),
    stock: Number(document.getElementById("newStock").value)
  });
  alert(result.message);
  loadStock();
});
document.getElementById("empButton").addEventListener("click", async function () {
  const result = await send("/api/employees", "POST", {
    username: document.getElementById("empName").value.trim(),
    password: document.getElementById("empPassword").value
  });
  alert(result.message);
});