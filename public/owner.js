function byId(id) {
  return document.getElementById(id);
}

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

function button(text, action) {
  const b = document.createElement("button");
  b.textContent = text;
  b.addEventListener("click", action);
  return b;
}

async function loadStock() {
  const response = await fetch("/api/products");
  const products = await response.json();
  const rows = byId("stockRows");
  rows.innerHTML = "";
  products.forEach(function (p) {
    const row = rows.insertRow();
    const price = numberBox(p.price);
    const stock = numberBox(p.stock);
    row.insertCell().textContent = p.name;
    row.insertCell().appendChild(price);
    row.insertCell().appendChild(stock);
    row.insertCell().appendChild(button("Save", async function () {
      const result = await send("/api/products/" + p.id, "PUT", {
        price: Number(price.value),
        stock: Number(stock.value)
      });
      alert(result.message);
    }));
  });
}

async function loadReport() {
  byId("extraBox").hidden = false;
  const response = await fetch("/api/sales");
  const sales = await response.json();
  const rows = byId("salesRows");
  rows.innerHTML = "";
  const totals = { "Cash": 0, "M-Pesa": 0 };
  let total = 0;

  sales.forEach(function (s) {
    const row = rows.insertRow();
    [s.name, s.quantity, s.amount, s.employee, s.payment].forEach(function (value) {
      row.insertCell().textContent = value;
    });
    const last = row.insertCell();
    if (s.voided) {
      last.textContent = "VOIDED";
      return; // voided sales don't count in the totals
    }
    total += s.amount;
    totals[s.payment] += s.amount;
    if (s.receipt) {
      last.appendChild(button("Void", async function () {
        if (!confirm("Void the whole receipt " + s.receipt + "?")) return;
        const result = await send("/api/void", "POST", { receipt: s.receipt });
        alert(result.message);
        loadStock();
        loadReport();
      }));
    }
  });

  byId("dayTotal").textContent = total;
  byId("cashTotal").textContent = totals["Cash"];
  byId("mpesaTotal").textContent = totals["M-Pesa"];
}

byId("loginButton").addEventListener("click", async function () {
  const result = await send("/api/login", "POST", { password: byId("password").value });
  if (!result.ok) {
    alert(result.message);
    return;
  }
  byId("loginBox").hidden = true;
  byId("stockBox").hidden = false;
  loadStock();
  loadReport();
});

byId("newButton").addEventListener("click", async function () {
  const result = await send("/api/products", "POST", {
    name: byId("newName").value.trim(),
    price: Number(byId("newPrice").value),
    stock: Number(byId("newStock").value)
  });
  alert(result.message);
  loadStock();
});

byId("empButton").addEventListener("click", async function () {
  const result = await send("/api/employees", "POST", {
    username: byId("empName").value.trim(),
    password: byId("empPassword").value
  });
  alert(result.message);
});

byId("homeLink").addEventListener("click", async function (event) {
  event.preventDefault();
  await send("/api/logout", "POST", {});
  window.location.href = "index.html";
});