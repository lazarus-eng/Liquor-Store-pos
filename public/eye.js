document.querySelectorAll('input[type="password"]').forEach(function (input) {
  const label = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.style.cssText = "display: inline; width: auto; margin-right: 6px";
  box.addEventListener("change", function () {
    input.type = box.checked ? "text" : "password";
  });
  label.append(box, "Show password");
  label.style.marginBottom = "12px";
  input.after(label);
});