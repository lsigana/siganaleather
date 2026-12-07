(function () {
"use strict";
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var APP = $("#app");
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function money(n) { return "KES " + Number(n || 0).toLocaleString("en-US"); }
function when(s) { var d = new Date(String(s).replace(" ", "T") + "Z"); return isNaN(d) ? s : d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
function waPhone(p) { var d = String(p || "").replace(/\D/g, ""); if (d.indexOf("0") === 0) d = "254" + d.slice(1); return d; }
var tt;
function toast(m, bad) { var t = $("#toast"); t.textContent = m; t.className = "toast on" + (bad ? " bad" : ""); clearTimeout(tt); tt = setTimeout(function () { t.className = "toast"; }, 3200); }

function api(method, path, body, isForm) {
  var o = { method: method, headers: { "X-Requested-With": "sigana" }, credentials: "same-origin" };
  if (isForm) o.body = body;
  else if (body !== undefined) { o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(body); }
  return fetch("/api/admin" + path, o).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (d) {
      if (r.status === 401 && path !== "/login") { showLogin(); throw new Error(d.error || "Please sign in."); }
      if (!r.ok) throw new Error(d.error || "Something went wrong.");
      return d;
    });
  });
}
function fail(e) { toast(e.message, true); }

/* ---------- login ---------- */
function showLogin(msg) {
  APP.innerHTML = '<div class="login"><form class="logincard" id="lf"><div class="logo">Sigana<small>Admin</small></div><p class="muted" style="margin:0">Sign in to manage products, orders and messages.</p><label class="f">Email<input id="le" type="email" autocomplete="username" required></label><label class="f">Password<input id="lp" type="password" autocomplete="current-password" required></label><p class="err" id="lerr" role="alert">' + esc(msg || "") + '</p><button class="btn alt" type="submit">Sign in</button></form></div>';
  $("#lf").addEventListener("submit", function (e) {
    e.preventDefault();
    var b = $("#lf button"); b.disabled = true;
    api("POST", "/login", { email: $("#le").value, password: $("#lp").value }).then(function (d) { me = d.email; start(); })
      .catch(function (err) { b.disabled = false; $("#lerr").textContent = err.message; });
  });
}

/* ---------- shell ---------- */
var me = "", counts = { orders: 0, messages: 0 };
var NAV = [["overview", "Overview"], ["products", "Products"], ["orders", "Orders"], ["messages", "Messages"], ["subscribers", "Subscribers"], ["categories", "Categories"], ["settings", "Settings"]];
function shell() {
  APP.innerHTML = '<div class="shell"><aside class="side"><div class="logo">Sigana<small>Admin</small></div>' +
    NAV.map(function (n) { return '<a class="nav" href="#' + n[0] + '" data-n="' + n[0] + '">' + n[1] + '<span class="pill hide" id="pill-' + n[0] + '"></span></a>'; }).join("") +
    '<div class="grow"></div><a class="nav" href="/" target="_blank" rel="noopener">View shop ↗</a><div class="who">' + esc(me) + '</div><button class="link" id="logout">Sign out</button></aside><main id="main"></main></div>';
  $("#logout").addEventListener("click", function () { api("POST", "/logout", {}).then(function () { showLogin(); }); });
}
function pills() {
  api("GET", "/reports").then(function (r) {
    setPill("orders", r.counts.new); setPill("messages", r.newMessages);
  }).catch(function () {});
}
function setPill(k, n) { var p = $("#pill-" + k); if (!p) return; p.textContent = n; p.classList.toggle("hide", !n); }

var cats = [], colls = [];
function loadTaxonomy() {
  return Promise.all([api("GET", "/categories"), api("GET", "/collections")]).then(function (r) { cats = r[0]; colls = r[1]; });
}

/* ---------- router ---------- */
function route() {
  var h = (location.hash || "#overview").slice(1);
  var main = $("#main"); if (!main) return;
  var base = h.split("-")[0];
  $$(".side a.nav").forEach(function (a) { a.classList.toggle("on", a.dataset.n === (base === "product" ? "products" : base)); });
  main.innerHTML = '<p class="muted">Loading…</p>';
  window.scrollTo(0, 0);
  var p;
  if (h === "overview") p = vOverview(main);
  else if (h === "products") p = vProducts(main);
  else if (h === "product-new") p = loadTaxonomy().then(function () { return vProduct(main, null); });
  else if (h.indexOf("product-") === 0) p = loadTaxonomy().then(function () { return vProduct(main, Number(h.slice(8))); });
  else if (h === "orders") p = vOrders(main);
  else if (h === "messages") p = vMessages(main);
  else if (h === "subscribers") p = vSubs(main);
  else if (h === "categories") p = vTax(main);
  else if (h === "settings") p = vSettings(main);
  else p = vOverview(main);
  p.then(pills).catch(function (e) { if (e.message !== "Please sign in.") main.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
}
window.addEventListener("hashchange", function () { if (me) route(); });

function start() { shell(); route(); }

/* ---------- overview ---------- */
function vOverview(main) {
  return api("GET", "/reports").then(function (r) {
    var max = Math.max.apply(null, r.months.map(function (m) { return m.t; }).concat([1]));
    main.innerHTML = '<div class="head"><div><h1>Overview</h1><p class="muted">How the shop is doing.</p></div><a class="btn alt" href="#product-new">Add a product</a></div>' +
      '<div class="stats">' +
      '<a class="stat" href="#orders"><span>New orders</span><b>' + r.counts.new + '</b></a>' +
      '<div class="stat"><span>Revenue (paid)</span><b>' + money(r.revenue) + '</b></div>' +
      '<div class="stat"><span>Awaiting payment</span><b>' + money(r.pipeline) + '</b></div>' +
      '<a class="stat" href="#messages"><span>New messages</span><b>' + r.newMessages + '</b></a>' +
      '<a class="stat" href="#subscribers"><span>Subscribers</span><b>' + r.subscribers + '</b></a>' +
      '<a class="stat" href="#products"><span>Products</span><b>' + r.products + '</b></a></div>' +
      '<div class="card"><h3>Revenue by month</h3>' + (r.months.length ? '<div class="bars">' + r.months.map(function (m) {
        return '<div class="bar"><em>' + money(m.t) + '</em><i style="height:' + Math.max(2, Math.round(m.t / max * 120)) + 'px"></i><small>' + esc(m.m) + '</small></div>';
      }).join("") + '</div>' : '<p class="muted">Nothing here yet. Revenue counts orders you mark as <b>paid</b> or <b>delivered</b>.</p>') + '</div>' +
      '<div class="grid2"><div class="card"><h3>Best sellers</h3>' + (r.top.length ? '<div class="tw"><table><thead><tr><th>Product</th><th class="num">Units</th><th class="num">Revenue</th></tr></thead><tbody>' + r.top.map(function (t) { return '<tr><td>' + esc(t.name) + '</td><td class="num">' + t.units + '</td><td class="num">' + money(t.revenue) + '</td></tr>'; }).join("") + '</tbody></table></div>' : '<p class="muted">No paid orders yet.</p>') + '</div>' +
      '<div class="card"><h3>Low or sold-out colours</h3>' + (r.low.length ? '<div class="tw"><table><thead><tr><th>Product</th><th>Colour</th><th class="num">Stock</th></tr></thead><tbody>' + r.low.map(function (l) { return '<tr><td>' + esc(l.product) + '</td><td>' + esc(l.colour) + '</td><td class="num"><span class="badge ' + (l.stock ? "low" : "out") + '">' + (l.stock ? l.stock + " left" : "sold out") + '</span></td></tr>'; }).join("") + '</tbody></table></div>' : '<p class="muted">Everything is well stocked.</p>') + '</div></div>';
  });
}

/* ---------- products ---------- */
var allProducts = [], pfilter = "all", pq = "";
function stockOf(p) { return p.variants.reduce(function (a, v) { return a + v.stock; }, 0); }
function vProducts(main) {
  return api("GET", "/products").then(function (list) {
    allProducts = list;
    main.innerHTML = '<div class="head"><div><h1>Products</h1><p class="muted">Add, edit, hide and restock your bags.</p></div><a class="btn alt" href="#product-new">Add a product</a></div>' +
      '<div class="toolbar"><input id="pq" type="search" placeholder="Search products" aria-label="Search products" value="' + esc(pq) + '"></div>' +
      '<div class="chips" id="pchips"></div><div id="plist"></div>';
    $("#pq").addEventListener("input", function (e) { pq = e.target.value; drawProducts(); });
    drawProducts();
  });
}
function drawProducts() {
  var chips = [["all", "All"], ["live", "Live"], ["hidden", "Hidden"], ["low", "Low stock"]];
  $("#pchips").innerHTML = chips.map(function (c) { return '<button class="chip ' + (pfilter === c[0] ? "on" : "") + '" data-f="' + c[0] + '">' + c[1] + '</button>'; }).join("");
  $$("#pchips .chip").forEach(function (b) { b.addEventListener("click", function () { pfilter = b.dataset.f; drawProducts(); }); });
  var q = pq.trim().toLowerCase();
  var rows = allProducts.filter(function (p) {
    if (pfilter === "live" && !p.published) return false;
    if (pfilter === "hidden" && p.published) return false;
    if (pfilter === "low" && !p.variants.some(function (v) { return v.stock <= 3; })) return false;
    return !q || (p.name + " " + p.category + " " + p.collection).toLowerCase().indexOf(q) > -1;
  });
  $("#plist").innerHTML = rows.length ? '<div class="tw"><table><thead><tr><th></th><th>Product</th><th>Category</th><th class="num">Price</th><th class="num">Stock</th><th>Status</th><th></th></tr></thead><tbody>' + rows.map(function (p) {
    var st = stockOf(p);
    return '<tr class="click" data-id="' + p.id + '"><td>' + (p.images[0] ? '<img class="thumb" src="' + esc(p.images[0].url) + '" alt="">' : '<span class="thumb" style="display:block"></span>') + '</td><td><b>' + esc(p.name) + '</b><br><span class="small muted">' + p.variants.map(function (v) { return '<i class="dot" style="background:' + esc(v.hex) + '"></i>'; }).join("") + (p.featured ? " · featured" : "") + '</span></td><td>' + esc(p.category) + '</td><td class="num">' + money(p.price) + '</td><td class="num">' + (st ? st : '<span class="badge out">out</span>') + '</td><td><span class="badge ' + (p.published ? "live" : "hidden") + '">' + (p.published ? "Live" : "Hidden") + '</span></td><td><a class="btn ghost sm" href="#product-' + p.id + '">Edit</a></td></tr>';
  }).join("") + '</tbody></table></div>' : '<div class="card"><p class="muted">No products match. <a href="#product-new">Add one</a>.</p></div>';
  $$("#plist tr.click").forEach(function (tr) { tr.addEventListener("click", function (e) { if (e.target.closest("a")) return; location.hash = "product-" + tr.dataset.id; }); });
}

var cur = null; // product being edited
function opts(list, val, blank) {
  var o = blank ? '<option value="">' + blank + '</option>' : "";
  var seen = false;
  list.forEach(function (x) { if (x.name === val) seen = true; o += '<option ' + (x.name === val ? "selected" : "") + '>' + esc(x.name) + '</option>'; });
  if (val && !seen) o += '<option selected>' + esc(val) + '</option>';
  return o;
}
function vrow(v) {
  return '<div class="vrow" data-id="' + (v.id || "") + '"><input class="v-name" placeholder="Colour name, e.g. Tan" value="' + esc(v.name) + '" aria-label="Colour name"><input class="v-hex" type="color" value="' + esc(v.hex || "#8a4a22") + '" aria-label="Colour swatch"><input class="v-stock" type="number" min="0" step="1" value="' + (v.stock == null ? 0 : v.stock) + '" aria-label="Stock"><button class="btn danger sm" type="button" data-rm>Remove</button></div>';
}
function vProduct(main, id) {
  var load = id ? api("GET", "/products").then(function (l) { return l.filter(function (p) { return p.id === id; })[0]; }) : Promise.resolve(null);
  return load.then(function (p) {
    if (id && !p) { main.innerHTML = '<p class="err">Product not found. <a href="#products">Back to products</a></p>'; return; }
    cur = p;
    var d = p || { name: "", category: cats[0] ? cats[0].name : "", collection: "", material: "Full-grain leather", description: "", price: 0, badge: "", dimensions: "", weight: "", featured: false, published: true, variants: [{ name: "", hex: "#8a4a22", stock: 0 }], images: [] };
    main.innerHTML = '<div class="head"><div><p class="small"><a href="#products">← All products</a></p><h1>' + (p ? esc(p.name) : "New product") + '</h1></div>' + (p ? '<div class="row"><a class="btn ghost" href="/#product-' + esc(p.slug) + '" target="_blank" rel="noopener">View on shop ↗</a><button class="btn danger" id="pdel" type="button">Delete</button></div>' : "") + '</div>' +
      '<form id="pf"><div class="card"><h3>Details</h3><div class="stack">' +
      '<label class="f">Name<input id="p-name" required maxlength="80" value="' + esc(d.name) + '"></label>' +
      '<div class="grid2"><label class="f">Category<select id="p-cat">' + opts(cats, d.category) + '</select></label><label class="f">Collection<select id="p-coll">' + opts(colls, d.collection, "None") + '</select></label></div>' +
      '<div class="grid3"><label class="f">Price (KES)<input id="p-price" type="number" min="0" step="50" required value="' + d.price + '"></label><label class="f">Material<input id="p-mat" list="mats" value="' + esc(d.material) + '"><datalist id="mats"><option>Full-grain leather</option><option>Premium suede</option></datalist></label><label class="f">Badge<input id="p-badge" maxlength="24" placeholder="Optional, e.g. New" value="' + esc(d.badge) + '"></label></div>' +
      '<div class="grid2"><label class="f">Dimensions<input id="p-dim" placeholder="W 30 × H 22 × D 10 cm" value="' + esc(d.dimensions) + '"></label><label class="f">Weight<input id="p-wt" placeholder="About 0.6 kg" value="' + esc(d.weight) + '"></label></div>' +
      '<label class="f">Description<textarea id="p-desc" maxlength="2000">' + esc(d.description) + '</textarea></label>' +
      '<div class="row"><label class="chk"><input id="p-pub" type="checkbox" ' + (d.published ? "checked" : "") + '> Show on the shop</label><label class="chk"><input id="p-feat" type="checkbox" ' + (d.featured ? "checked" : "") + '> Feature on the homepage</label></div></div></div>' +
      '<div class="card"><h3>Colours and stock</h3><p class="muted small" style="margin-top:-8px">Each colour has its own stock. A colour at 0 shows as sold out. Stock also goes down when you confirm an order.</p><div id="vrows">' + d.variants.map(vrow).join("") + '</div><button class="btn ghost sm" type="button" id="vadd">Add a colour</button></div>' +
      '<div class="row"><button class="btn alt" type="submit" id="psave">' + (p ? "Save changes" : "Create product") + '</button><span class="err" id="perr" role="alert"></span></div></form>' +
      (p ? '<div class="card" style="margin-top:22px"><h3>Photos</h3><p class="muted small" style="margin-top:-8px">Upload JPG, PNG or WebP, up to 8 MB each. The first photo is the main image on the shop. Link a photo to a colour and it shows when a shopper picks that colour.</p><div class="drop"><div class="grid2"><label class="f">Choose photos<input id="up-files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><label class="f">These photos show for<select id="up-var"><option value="">All colours</option>' + p.variants.map(function (v) { return '<option value="' + v.id + '">' + esc(v.name) + '</option>'; }).join("") + '</select></label></div><div class="row"><button class="btn" type="button" id="up-go">Upload photos</button><span class="small muted" id="up-msg"></span></div></div><div class="photos" id="photos"></div></div>' : '<div class="note" style="margin-top:20px">Save the product first. Then you can upload photos.</div>');
    wireProduct(p);
    if (p) drawPhotos();
  });
}
function readForm() {
  var variants = $$("#vrows .vrow").map(function (r) { return { id: r.dataset.id ? Number(r.dataset.id) : undefined, name: $(".v-name", r).value.trim(), hex: $(".v-hex", r).value, stock: Number($(".v-stock", r).value || 0) }; });
  return {
    name: $("#p-name").value, category: $("#p-cat").value, collection: $("#p-coll").value, material: $("#p-mat").value,
    description: $("#p-desc").value, price: Number($("#p-price").value), badge: $("#p-badge").value, dimensions: $("#p-dim").value, weight: $("#p-wt").value,
    featured: $("#p-feat").checked, published: $("#p-pub").checked, variants: variants.filter(function (v) { return v.name; })
  };
}
function wireProduct(p) {
  $("#vadd").addEventListener("click", function () { $("#vrows").insertAdjacentHTML("beforeend", vrow({ name: "", hex: "#8a4a22", stock: 0 })); });
  $("#vrows").addEventListener("click", function (e) { if (e.target.closest("[data-rm]")) e.target.closest(".vrow").remove(); });
  $("#pf").addEventListener("submit", function (e) {
    e.preventDefault();
    var b = $("#psave"), er = $("#perr"); er.textContent = ""; b.disabled = true;
    var body = readForm();
    if (!body.variants.length) { er.textContent = "Add at least one colour with a name, so shoppers can order it."; b.disabled = false; return; }
    api(p ? "PUT" : "POST", p ? "/products/" + p.id : "/products", body).then(function (saved) {
      toast(p ? "Saved" : "Product created. Now add photos.");
      if (!p) location.hash = "product-" + saved.id; else { route(); }
    }).catch(function (err) { er.textContent = err.message; b.disabled = false; });
  });
  if (!p) return;
  $("#pdel").addEventListener("click", function () {
    var b = $("#pdel");
    if (b.dataset.sure) { api("DELETE", "/products/" + p.id).then(function () { toast("Deleted"); location.hash = "products"; }).catch(fail); }
    else { b.dataset.sure = 1; b.textContent = "Click again to delete for good"; setTimeout(function () { delete b.dataset.sure; b.textContent = "Delete"; }, 4000); }
  });
  $("#up-go").addEventListener("click", function () {
    var files = $("#up-files").files, msg = $("#up-msg");
    if (!files.length) { msg.textContent = "Choose one or more photos first."; return; }
    var fd = new FormData(); fd.append("variant_id", $("#up-var").value);
    Array.prototype.forEach.call(files, function (f) { fd.append("images", f); });
    var b = $("#up-go"); b.disabled = true; msg.textContent = "Uploading…";
    api("POST", "/products/" + p.id + "/images", fd, true).then(function () { toast("Photos uploaded"); route(); })
      .catch(function (err) { b.disabled = false; msg.textContent = err.message; });
  });
}
function drawPhotos() {
  var p = cur, box = $("#photos"); if (!box) return;
  if (!p.images.length) { box.innerHTML = '<p class="muted">No photos yet. Until you add some, the shop shows a drawn placeholder.</p>'; return; }
  box.innerHTML = p.images.map(function (im, i) {
    return '<div class="ph" data-id="' + im.id + '"><img src="' + esc(im.url) + '" alt="Product photo ' + (i + 1) + '"><div class="pc"><select data-var aria-label="Colour for this photo"><option value="">All colours</option>' + p.variants.map(function (v) { return '<option value="' + v.id + '" ' + (im.variant_id === v.id ? "selected" : "") + '>' + esc(v.name) + '</option>'; }).join("") + '</select><div class="row"><button class="btn ghost sm" type="button" data-mv="-1" ' + (i === 0 ? "disabled" : "") + ' aria-label="Move earlier">←</button><button class="btn ghost sm" type="button" data-mv="1" ' + (i === p.images.length - 1 ? "disabled" : "") + ' aria-label="Move later">→</button><button class="btn danger sm" type="button" data-del>Delete</button></div></div></div>';
  }).join("");
  $$("#photos .ph").forEach(function (el) {
    var id = Number(el.dataset.id);
    $("[data-var]", el).addEventListener("change", function (e) { api("PUT", "/images/" + id, { variant_id: e.target.value || null }).then(function () { toast("Updated"); var im = p.images.filter(function (x) { return x.id === id; })[0]; im.variant_id = e.target.value ? Number(e.target.value) : null; }).catch(fail); });
    $$("[data-mv]", el).forEach(function (b) { b.addEventListener("click", function () {
      var i = p.images.findIndex(function (x) { return x.id === id; }), j = i + Number(b.dataset.mv);
      var t = p.images[i]; p.images[i] = p.images[j]; p.images[j] = t;
      api("PUT", "/products/" + p.id + "/images/order", { ids: p.images.map(function (x) { return x.id; }) }).then(drawPhotos).catch(fail);
    }); });
    $("[data-del]", el).addEventListener("click", function () { api("DELETE", "/images/" + id).then(function () { p.images = p.images.filter(function (x) { return x.id !== id; }); toast("Photo deleted"); drawPhotos(); }).catch(fail); });
  });
}

/* ---------- orders ---------- */
var ofilter = "all", orders = [], openIds = {};
var STAT = ["new", "confirmed", "paid", "delivered", "cancelled"];
function vOrders(main) {
  return api("GET", "/orders").then(function (list) {
    orders = list; openIds = {}; list.forEach(function (o) { if (o.status === "new") openIds[o.id] = true; });
    main.innerHTML = '<div class="head"><div><h1>Orders</h1><p class="muted">Enquiries from the shop. Customers pay you by M-Pesa; record it here.</p></div></div>' +
      '<div class="note" style="margin-bottom:16px">Stock comes off when you move an order past <b>New</b> (to Confirmed, Paid or Delivered), and goes back if you cancel it.</div><div class="chips" id="ochips"></div><div id="olist"></div>';
    drawOrders();
  });
}
function drawOrders() {
  var cnt = {}; orders.forEach(function (o) { cnt[o.status] = (cnt[o.status] || 0) + 1; });
  $("#ochips").innerHTML = ['all'].concat(STAT).map(function (s) { return '<button class="chip ' + (ofilter === s ? "on" : "") + '" data-f="' + s + '">' + (s === "all" ? "All (" + orders.length + ")" : s[0].toUpperCase() + s.slice(1) + " (" + (cnt[s] || 0) + ")") + '</button>'; }).join("");
  $$("#ochips .chip").forEach(function (b) { b.addEventListener("click", function () { ofilter = b.dataset.f; drawOrders(); }); });
  var list = orders.filter(function (o) { return ofilter === "all" || o.status === ofilter; });
  $("#olist").innerHTML = list.length ? list.map(function (o) {
    var phone = waPhone(o.phone);
    return '<details class="ocard" data-id="' + o.id + '"' + (openIds[o.id] ? " open" : "") + '><summary><span><b>' + esc(o.code) + '</b> · ' + esc(o.customer_name || "No name") + ' <span class="muted small">' + when(o.created_at) + '</span></span><span class="row"><b>' + money(o.total) + '</b><span class="badge ' + o.status + '">' + o.status + '</span></span></summary><div class="body">' +
      '<ul class="items">' + o.items.map(function (i) { return '<li>' + i.qty + ' × ' + esc(i.name) + ' (' + esc(i.colour) + ') — ' + money(i.price * i.qty) + '</li>'; }).join("") + '</ul>' +
      '<div class="row small">' + (o.phone ? 'Phone: <b>' + esc(o.phone) + '</b>' : '<span class="muted">No phone given</span>') + (phone ? ' <a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/' + phone + '?text=' + encodeURIComponent("Hello " + (o.customer_name || "") + ", this is Sigana about your order " + o.code + ".") + '">WhatsApp customer</a>' : '') + '</div>' +
      '<div class="grid3"><label class="f">Status<select data-k="status">' + STAT.map(function (s) { return '<option ' + (s === o.status ? "selected" : "") + '>' + s + '</option>'; }).join("") + '</select></label><label class="f">M-Pesa code<input data-k="payment_ref" maxlength="40" value="' + esc(o.payment_ref) + '" placeholder="e.g. SJK3L9XXXX"></label><label class="f">Your note<input data-k="admin_note" maxlength="1000" value="' + esc(o.admin_note) + '" placeholder="Delivery details, etc."></label></div>' +
      '<div class="row"><button class="btn alt sm" data-save>Save order</button></div></div></details>';
  }).join("") : '<div class="card"><p class="muted">No orders here yet.</p></div>';
  $$("#olist .ocard").forEach(function (el) {
    el.addEventListener("toggle", function () { openIds[el.dataset.id] = el.open; });
    $("[data-save]", el).addEventListener("click", function () {
      var id = Number(el.dataset.id), body = {};
      $$("[data-k]", el).forEach(function (f) { body[f.dataset.k] = f.value; });
      api("PUT", "/orders/" + id, body).then(function (o) { orders = orders.map(function (x) { return x.id === id ? o : x; }); toast("Order saved"); drawOrders(); pills(); }).catch(fail);
    });
  });
}

/* ---------- messages ---------- */
function vMessages(main) {
  return api("GET", "/messages").then(function (list) {
    main.innerHTML = '<div class="head"><div><h1>Messages</h1><p class="muted">From the contact form.</p></div></div>' + (list.length ? list.map(function (m) {
      return '<div class="card" data-id="' + m.id + '"><div class="row" style="justify-content:space-between"><div><b>' + esc(m.subject) + '</b><br><span class="small muted">' + esc(m.name) + ' · ' + esc(m.email) + ' · ' + when(m.created_at) + '</span></div><span class="badge ' + (m.status === "new" ? "new" : m.status === "replied" ? "replied" : "") + '">' + m.status + '</span></div><div class="msg" style="margin:12px 0">' + esc(m.message) + '</div><div class="row"><a class="btn alt sm" href="mailto:' + esc(m.email) + '?subject=' + encodeURIComponent("Re: " + m.subject) + '" data-st="replied">Reply by email</a><button class="btn ghost sm" data-st="read">Mark read</button><button class="btn ghost sm" data-st="replied">Mark replied</button><button class="btn danger sm" data-del>Delete</button></div></div>';
    }).join("") : '<div class="card"><p class="muted">No messages yet.</p></div>');
    $$("[data-id]", main).forEach(function (el) {
      var id = el.dataset.id;
      $$("[data-st]", el).forEach(function (b) { b.addEventListener("click", function () { api("PUT", "/messages/" + id, { status: b.dataset.st }).then(function () { if (b.tagName === "BUTTON") { toast("Updated"); route(); } }).catch(fail); }); });
      $("[data-del]", el).addEventListener("click", function (e) { var b = e.target; if (b.dataset.sure) api("DELETE", "/messages/" + id).then(function () { toast("Deleted"); route(); }).catch(fail); else { b.dataset.sure = 1; b.textContent = "Click again to delete"; } });
    });
  });
}

/* ---------- subscribers ---------- */
function vSubs(main) {
  return api("GET", "/subscribers").then(function (list) {
    main.innerHTML = '<div class="head"><div><h1>Subscribers</h1><p class="muted">' + list.length + ' people on the newsletter list.</p></div><a class="btn alt" href="/api/admin/subscribers.csv">Download CSV</a></div>' +
      (list.length ? '<div class="tw"><table><thead><tr><th>Email</th><th>Joined</th><th></th></tr></thead><tbody>' + list.map(function (s) { return '<tr data-id="' + s.id + '"><td>' + esc(s.email) + '</td><td>' + when(s.created_at) + '</td><td class="num"><button class="btn danger sm" data-del>Remove</button></td></tr>'; }).join("") + '</tbody></table></div>' : '<div class="card"><p class="muted">No subscribers yet. The signup form is in the shop footer.</p></div>');
    $$("[data-del]", main).forEach(function (b) { b.addEventListener("click", function () { api("DELETE", "/subscribers/" + b.closest("tr").dataset.id).then(function () { toast("Removed"); route(); }).catch(fail); }); });
  });
}

/* ---------- categories and collections ---------- */
function vTax(main) {
  return loadTaxonomy().then(function () {
    function block(type, title, list, withBlurb) {
      return '<div class="card" data-type="' + type + '"><h3>' + title + '</h3><div class="stack">' + list.map(function (c) {
        return '<div class="row" data-id="' + c.id + '" style="align-items:end"><label class="f" style="flex:1;min-width:160px">Name<input class="t-name" maxlength="60" value="' + esc(c.name) + '"></label>' + (withBlurb ? '<label class="f" style="flex:2;min-width:200px">Short description<input class="t-blurb" maxlength="160" value="' + esc(c.blurb) + '"></label>' : "") + '<span class="small muted" style="padding-bottom:12px">' + c.products + ' product' + (c.products === 1 ? "" : "s") + '</span><button class="btn ghost sm" data-save>Save</button><button class="btn danger sm" data-del>Delete</button></div>';
      }).join("") + '<div class="row" style="align-items:end;border-top:1px solid var(--line);padding-top:14px"><label class="f" style="flex:1;min-width:160px">New name<input class="n-name" maxlength="60"></label>' + (withBlurb ? '<label class="f" style="flex:2;min-width:200px">Short description<input class="n-blurb" maxlength="160"></label>' : "") + '<button class="btn alt sm" data-add>Add</button></div></div></div>';
    }
    main.innerHTML = '<div class="head"><div><h1>Categories</h1><p class="muted">Categories are the bag types. Collections group pieces by theme. Both appear as shop filters.</p></div></div>' + block("categories", "Categories", cats, false) + block("collections", "Collections", colls, true);
    $$(".card[data-type]", main).forEach(function (card) {
      var type = card.dataset.type;
      function done(list) { if (type === "categories") cats = list; else colls = list; toast("Saved"); vTax(main); }
      $$("[data-save]", card).forEach(function (b) { b.addEventListener("click", function () { var r = b.closest("[data-id]"); api("PUT", "/" + type + "/" + r.dataset.id, { name: $(".t-name", r).value, blurb: $(".t-blurb", r) ? $(".t-blurb", r).value : "" }).then(done).catch(fail); }); });
      $$("[data-del]", card).forEach(function (b) { b.addEventListener("click", function () { var r = b.closest("[data-id]"); api("DELETE", "/" + type + "/" + r.dataset.id).then(done).catch(fail); }); });
      $("[data-add]", card).addEventListener("click", function () { var n = $(".n-name", card).value; if (!n.trim()) return toast("Enter a name first.", true); api("POST", "/" + type, { name: n, blurb: $(".n-blurb", card) ? $(".n-blurb", card).value : "" }).then(done).catch(fail); });
    });
  });
}

/* ---------- settings ---------- */
function vSettings(main) {
  return api("GET", "/settings").then(function (s) {
    main.innerHTML = '<div class="head"><div><h1>Settings</h1><p class="muted">Shown across the shop.</p></div></div>' +
      '<form class="card" id="sf"><h3>Shop details</h3><div class="stack"><label class="f">Banner message<input data-k="announcement" maxlength="200" value="' + esc(s.announcement) + '"></label>' +
      '<div class="grid2"><label class="f">WhatsApp number <span class="hint">(with country code, digits only)</span><input data-k="whatsapp" value="' + esc(s.whatsapp) + '"></label><label class="f">Phone shown on the site<input data-k="phone" value="' + esc(s.phone) + '"></label></div>' +
      '<div class="grid2"><label class="f">Email<input data-k="email" type="email" value="' + esc(s.email) + '"></label><label class="f">Instagram link<input data-k="instagram" value="' + esc(s.instagram) + '"></label></div>' +
      '<label class="f">Address<input data-k="address" value="' + esc(s.address) + '"></label>' +
      '<div class="grid2"><label class="f">Free delivery over (KES)<input data-k="free_delivery_over" type="number" min="0" value="' + esc(s.free_delivery_over) + '"></label><label class="f">Return window (days)<input data-k="return_days" type="number" min="0" value="' + esc(s.return_days) + '"></label></div>' +
      '<div class="row"><button class="btn alt" type="submit">Save settings</button><span class="err" id="serr" role="alert"></span></div></div></form>' +
      '<form class="card" id="pw"><h3>Change password</h3><div class="stack"><label class="f">Current password<input id="pw-cur" type="password" autocomplete="current-password" required></label><label class="f">New password <span class="hint">(at least 10 characters)</span><input id="pw-new" type="password" autocomplete="new-password" minlength="10" required></label><div class="row"><button class="btn" type="submit">Update password</button><span class="err" id="pwerr" role="alert"></span></div></div></form>';
    $("#sf").addEventListener("submit", function (e) {
      e.preventDefault(); var body = {}; $$("[data-k]", e.target).forEach(function (f) { body[f.dataset.k] = f.value; });
      api("PUT", "/settings", body).then(function () { $("#serr").textContent = ""; toast("Settings saved"); }).catch(function (err) { $("#serr").textContent = err.message; });
    });
    $("#pw").addEventListener("submit", function (e) {
      e.preventDefault();
      api("PUT", "/password", { current: $("#pw-cur").value, next: $("#pw-new").value }).then(function () { $("#pwerr").textContent = ""; e.target.reset(); toast("Password updated"); }).catch(function (err) { $("#pwerr").textContent = err.message; });
    });
  });
}

/* ---------- boot ---------- */
api("GET", "/me").then(function (d) { me = d.email; start(); }).catch(function () { showLogin(); });
})();
