const session = require("express-session");
const express = require("express");
const db = require("./database");
const app = express();

app.use(express.static("public"));

app.get("/api/products", function (req, res) {
  const products = db.prepare("SELECT * FROM products").all();
  res.json(products);
});
app.use(express.json());

app.post("/api/sales", function (req, res) {
  const find = db.prepare("SELECT * FROM products WHERE id = ?");
  const reduce = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
  const record = db.prepare(
    "INSERT INTO sales (product_id, quantity, amount) VALUES (?, ?, ?)"
  );

  db.exec("BEGIN");
  try {
    req.body.items.forEach(function (item) {
      const product = find.get(item.id);
      const q = item.quantity;
      if (!product || !Number.isInteger(q) || q < 1 || q > product.stock) {
        throw new Error("Invalid quantity or not enough stock");
      }
      reduce.run(q, product.id);
      record.run(product.id, q, q * product.price);
    });
    db.exec("COMMIT");
    res.json({ message: "Sale recorded" });
  } catch (error) {
    db.exec("ROLLBACK");
    res.status(400).json({ message: error.message });
  }
});
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { sameSite: "strict" }
}));

app.post("/api/login", function (req, res) {
  if (process.env.OWNER_PASSWORD && req.body.password === process.env.OWNER_PASSWORD) {
    req.session.isOwner = true;
    res.json({ message: "Logged in" });
  } else {
    res.status(401).json({ message: "Wrong password" });
  }
});

function ownerOnly(req, res, next) {
  if (req.session.isOwner) return next();
  res.status(401).json({ message: "Please log in" });
}

app.put("/api/products/:id", ownerOnly, function (req, res) {
  const { price, stock } = req.body;
  if (!Number.isInteger(price) || !Number.isInteger(stock) || price < 0 || stock < 0) {
    return res.status(400).json({ message: "Use whole numbers, 0 or more" });
  }
  db.prepare("UPDATE products SET price = ?, stock = ? WHERE id = ?")
    .run(price, stock, req.params.id);
  res.json({ message: "Saved" });
});
app.post("/api/products", ownerOnly, function (req, res) {
  const { name, price, stock } = req.body;
  if (!name || !Number.isInteger(price) || !Number.isInteger(stock) || price < 0 || stock < 0) {
    return res.status(400).json({ message: "Fill in all boxes correctly" });
  }
  try {
    db.prepare("INSERT INTO products (name, price, stock) VALUES (?, ?, ?)")
      .run(name, price, stock);
    res.json({ message: "Product added" });
  } catch (error) {
    res.status(400).json({ message: "That product already exists" });
  }
});

app.get("/api/sales", ownerOnly, function (req, res) {
  const sales = db.prepare(`
    SELECT products.name, sales.quantity, sales.amount
    FROM sales JOIN products ON products.id = sales.product_id
    WHERE date(sales.created_at, '+3 hours') = date('now', '+3 hours')
  `).all();
  res.json(sales);
});app.post("/api/products", ownerOnly, function (req, res) {
  const { name, price, stock } = req.body;
  if (!name || !Number.isInteger(price) || !Number.isInteger(stock) || price < 0 || stock < 0) {
    return res.status(400).json({ message: "Fill in all boxes correctly" });
  }
  try {
    db.prepare("INSERT INTO products (name, price, stock) VALUES (?, ?, ?)")
      .run(name, price, stock);
    res.json({ message: "Product added" });
  } catch (error) {
    res.status(400).json({ message: "That product already exists" });
  }
});

app.get("/api/sales", ownerOnly, function (req, res) {
  const sales = db.prepare(`
    SELECT products.name, sales.quantity, sales.amount
    FROM sales JOIN products ON products.id = sales.product_id
    WHERE date(sales.created_at, '+3 hours') = date('now', '+3 hours')
  `).all();
  res.json(sales);
});
app.post("/api/logout", function (req, res) {
  req.session.destroy(function () {
    res.json({ message: "Logged out" });
  });
});
app.listen(3000, function () {
  console.log("Server running at http://localhost:3000");
});