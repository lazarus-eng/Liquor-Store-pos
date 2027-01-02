const monthSelect = document.getElementById("month");
let sales = [];

function monthTotal(month) {
  return sales
    .filter(function (s) { return s.time.startsWith(month) && !s.voided; })
    .reduce(function (total, s) { return total + s.amount; }, 0);
}

function lastSixMonths() {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const list = [];
  for (let back = 5; back >= 0; back--) {
    const d = new Date(Date.UTC(year, month - 1 - back, 1));
    list.push(d.toISOString().slice(0, 7));
  }
  return list;
}

function showChart(months) {
  const chart = document.getElementById("chart");
  chart.innerHTML = "";
  const biggest = Math.max(1, ...months.map(monthTotal));
  months.forEach(function (month) {
    const total = monthTotal(month);
    const column = document.createElement("div");
    column.className = "column";
    const value = document.createElement("div");
    value.textContent = total;
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.height = (total / biggest * 160) + "px";
    const label = document.createElement("div");
    label.textContent = month;
    column.append(value, bar, label);
    chart.appendChild(column);
  });
}

function showMonth() {
  const rows = document.getElementById("rows");
  rows.innerHTML = "";
  sales.filter(function (s) { return s.time.startsWith(monthSelect.value); }).forEach(function (s) {
    const row = rows.insertRow();
    [s.time.slice(0, 10), s.name, s.quantity, s.voided ? "VOIDED" : s.amount, s.employee, s.payment]
      .forEach(function (value) { row.insertCell().textContent = value; });
    const button = document.createElement("button");
    button.textContent = "Erase";
    button.addEventListener("click", function () {
      erase("/api/history/sale/" + s.id, "Erase this sale? Stock will NOT change.");
    });
    row.insertCell().appendChild(button);
  });
  document.getElementById("monthTotal").textContent = monthTotal(monthSelect.value);
}

async function load() {
  const response = await fetch("/api/history");
  if (!response.ok) {
    window.location.href = "owner.html";
    return;
  }
  sales = await response.json();
  const months = lastSixMonths();
  const chosen = monthSelect.value || months[5];
  monthSelect.innerHTML = "";
  months.slice().reverse().forEach(function (month) {
    monthSelect.add(new Option(month, month));
  });
  monthSelect.value = chosen;
  showChart(months);
  showMonth();
}

async function erase(url, question) {
  if (!confirm(question)) return;
  const response = await fetch(url, { method: "DELETE" });
  const result = await response.json();
  alert(result.message);
  load();
}

monthSelect.addEventListener("change", showMonth);
document.getElementById("eraseMonth").addEventListener("click", function () {
  erase("/api/history/month/" + monthSelect.value, "Erase ALL sales for " + monthSelect.value + "?");
});
load();