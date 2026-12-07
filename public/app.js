(function(){
"use strict";
/* ---------- Store data (loaded from the server) ---------- */
var WA="",EMAIL="",PHONE="",INSTAGRAM="",ADDRESS="",FREE_OVER=0,RETURN_DAYS=5;
var CATS=[],COLLS=[],COLL_BLURB={},P=[],ready=false;
var TINTS=["#ecc9ad","#e6d3a3","#d9b9a6","#cfc6a5"];
function typeFor(cat){var c=(cat||"").toLowerCase();return c.indexOf("cross")>-1?"crossbody":c.indexOf("bucket")>-1?"bucket":c.indexOf("clutch")>-1?"clutch":(c.indexOf("mini")>-1||c.indexOf("moon")>-1)?"moon":"tote"}
function normalize(p,i){
  var colors=p.variants.map(function(v){return {id:v.id,n:v.name,hex:v.hex,s:v.stock}});
  return {id:p.slug,name:p.name,cat:p.category,coll:p.collection,mat:p.material,desc:p.description,price:p.price,badge:p.badge,best:p.featured,pop:p.sold,n:p.id,dim:p.dimensions,wt:p.weight,colors:colors,images:p.images,type:typeFor(p.category),tint:TINTS[i%TINTS.length],total:colors.reduce(function(a,c){return a+c.s},0)};
}
function applyStore(d){
  var s=d.settings||{};
  WA=s.whatsapp||"";EMAIL=s.email||"";PHONE=s.phone||"";INSTAGRAM=s.instagram||"";ADDRESS=s.address||"";
  FREE_OVER=Number(s.free_delivery_over)||0;RETURN_DAYS=Number(s.return_days)||5;
  CATS=d.categories||[];COLLS=(d.collections||[]).map(function(c){return c.name});
  COLL_BLURB={};(d.collections||[]).forEach(function(c){COLL_BLURB[c.name]=c.blurb||""});
  P=(d.products||[]).map(normalize);
  var tb=$(".topbar .wrap");if(tb&&s.announcement)tb.textContent=s.announcement;
  $("#faddr").textContent=ADDRESS;$("#fcontact").textContent=PHONE+" · "+EMAIL;$("#figlink").href=INSTAGRAM||"#";
}
function api(url,method,body){
  return fetch(url,{method:method||"GET",headers:{"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined}).then(function(r){
    return r.json().catch(function(){return {}}).then(function(d){if(!r.ok)throw new Error(d.error||"Something went wrong. Please try again.");return d});
  });
}

/* ---------- helpers ---------- */
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function money(n){return "KES "+Number(n).toLocaleString("en-US")}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function T(s){return String(s).split("{{FREE}}").join(FREE_OVER?money(FREE_OVER):"your first order").split("{{DAYS}}").join(RETURN_DAYS).split("{{PHONE}}").join(esc(PHONE)).split("{{EMAIL}}").join(esc(EMAIL)).split("{{ADDR}}").join(esc(ADDRESS))}
function slug(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}
function prod(id){return P.filter(function(p){return p.id===id})[0]}
function mix(hex,t){var n=parseInt(hex.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255,k=t<0?0:255,a=Math.abs(t);r=Math.round(r+(k-r)*a);g=Math.round(g+(k-g)*a);b=Math.round(b+(k-b)*a);return "#"+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1)}
function lum(h){var n=parseInt(h.slice(1),16);return .299*(n>>16)+.587*((n>>8)&255)+.114*(n&255)}
function firstIn(p){for(var i=0;i<p.colors.length;i++){if(p.colors[i].s>0)return i}return 0}
function stockText(s){return s===0?"Sold out. Message us about restocks.":(s<=3?"Only "+s+" left":"In stock. Ships in 2–5 business days within Kenya.")}
function stockCls(s){return s===0?"none":(s<=3?"low":"")}
function waLink(t){return "https://wa.me/"+WA+"?text="+encodeURIComponent(t)}
var toastT;
function toast(m){var t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove("on")},2600)}
function copy(txt){
  try{navigator.clipboard.writeText(txt).then(function(){toast("Copied")},function(){toast("Copy is not available here. Please select the text.")})}
  catch(e){toast("Copy is not available here. Please select the text.")}
}

/* ---------- illustrations (stand-ins until product photography is added) ---------- */
function bagInner(type,hex){
  var base=hex,dark=mix(hex,-.3),lite=mix(hex,.32),soft=mix(hex,.1),hw=lum(hex)>140?"#682d15":"#d99201";
  var st='fill="none" stroke="'+lite+'" stroke-width="1.4" stroke-dasharray="3 3" stroke-linecap="round"';
  var sh='<ellipse cx="100" cy="182" rx="64" ry="6" fill="#2b170e" opacity=".16"/>';
  if(type==="crossbody")return sh+'<path d="M50 92C42 18 158 18 150 92" fill="none" stroke="'+dark+'" stroke-width="6" stroke-linecap="round"/><rect x="38" y="88" width="124" height="76" rx="12" fill="'+base+'"/><path d="M38 100Q38 88 50 88H150Q162 88 162 100V118Q100 142 38 118Z" fill="'+soft+'"/><path d="M47 112Q100 136 153 112" '+st+'/><circle cx="100" cy="125" r="7.5" fill="'+hw+'"/><circle cx="100" cy="125" r="2.6" fill="'+dark+'"/><path d="M46 150H154" '+st+'/>';
  if(type==="bucket")return sh+'<path d="M66 84C58 26 142 26 134 84" fill="none" stroke="'+dark+'" stroke-width="6.5" stroke-linecap="round"/><path d="M48 80Q100 94 152 80L142 168Q100 180 58 168Z" fill="'+base+'"/><ellipse cx="100" cy="80" rx="52" ry="10" fill="'+dark+'"/><ellipse cx="100" cy="81.5" rx="44" ry="6" fill="#1b0e07" opacity=".55"/><path d="M52 95Q100 110 148 95" fill="none" stroke="'+lite+'" stroke-width="3" stroke-linecap="round"/><path d="M100 108V132" stroke="'+hw+'" stroke-width="3"/><circle cx="100" cy="134" r="4.5" fill="'+hw+'"/>';
  if(type==="clutch")return sh+'<path d="M154 102C196 100 196 152 154 152" fill="none" stroke="'+dark+'" stroke-width="5" stroke-linecap="round"/><rect x="30" y="84" width="132" height="78" rx="14" fill="'+base+'"/><path d="M30 98Q30 84 44 84H148Q162 84 162 98V114L96 132L30 114Z" fill="'+soft+'"/><path d="M40 112L96 127L152 112" '+st+'/><rect x="86" y="120" width="20" height="12" rx="3" fill="'+hw+'"/><path d="M40 148H152" '+st+'/>';
  if(type==="moon")return sh+'<path d="M70 98C66 38 134 38 130 98" fill="none" stroke="'+dark+'" stroke-width="6" stroke-linecap="round"/><path d="M32 96H168A68 74 0 0 1 32 96Z" fill="'+base+'"/><path d="M32 96H168L165 108H35Z" fill="'+dark+'" opacity=".38"/><path d="M40 118H160" '+st+'/><circle cx="162" cy="102" r="5" fill="'+hw+'"/><path d="M60 150Q100 164 140 150" '+st+'/>';
  return sh+'<path d="M72 86C70 32 130 32 128 86" fill="none" stroke="'+dark+'" stroke-width="7" stroke-linecap="round"/><path d="M44 82H156L166 168Q167 177 158 177H42Q33 177 34 168Z" fill="'+base+'"/><path d="M44 82H156L157.5 98H42.5Z" fill="'+dark+'" opacity=".4"/><path d="M47 91H153" '+st+'/><rect x="64" y="120" width="72" height="42" rx="6" fill="'+dark+'" opacity=".3"/><path d="M68 127H132" '+st+'/><rect x="91" y="100" width="18" height="8" rx="2" fill="'+hw+'"/><circle cx="72" cy="86" r="3.5" fill="'+hw+'"/><circle cx="128" cy="86" r="3.5" fill="'+hw+'"/>';
}
var uid=0;
var CROP={tote:"36 40 128 104",crossbody:"40 56 120 100",bucket:"38 40 124 104",clutch:"32 66 136 100",moon:"32 38 136 104"};
var VIEWS=["front","angle","detail"];
function bagSVG(type,hex,view,label){
  var lab=esc(label||"Leather bag");
  if(view==="detail"){var id="gr"+(++uid);return '<svg viewBox="'+CROP[type]+'" role="img" aria-label="'+lab+', close-up of stitching and finish"><defs><pattern id="'+id+'" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".7" fill="#000" opacity=".16"/><circle cx="4.5" cy="4.5" r=".6" fill="#000" opacity=".1"/></pattern></defs>'+bagInner(type,hex)+'<rect width="200" height="200" fill="url(#'+id+')"/></svg>'}
  if(view==="angle")return '<svg viewBox="0 0 200 200" role="img" aria-label="'+lab+', angled view"><g transform="rotate(-8 100 130)">'+bagInner(type,hex)+'</g></svg>';
  return '<svg viewBox="0 0 200 200" role="img" aria-label="'+lab+'">'+bagInner(type,hex)+'</svg>';
}
function photos(p,ci){var c=p.colors[ci],own=[],sh=[];p.images.forEach(function(i){if(c&&i.variant_id===c.id)own.push(i);else if(!i.variant_id)sh.push(i)});return own.concat(sh)}
function media(p,ci,idx,alt){
  var ph=photos(p,ci);
  if(ph.length)return ph[idx]?'<img src="'+esc(ph[idx].url)+'" alt="'+esc(alt)+'" loading="lazy" decoding="async">':"";
  var c=p.colors[ci]||{hex:"#8a4a22"};return bagSVG(p.type,c.hex,VIEWS[idx%3],alt);
}
function gcount(p,ci){return photos(p,ci).length||3}
function heroArt(){
  return '<svg viewBox="0 0 400 500" role="img" aria-label="Three Sigana bags in rust, cream and blush"><path d="M16 500V205C16 96 96 16 200 16S384 96 384 205V500Z" fill="#d99201"/><circle cx="296" cy="128" r="46" fill="#f0e8db" opacity=".55"/><circle cx="90" cy="236" r="16" fill="#682d15" opacity=".18"/>'
   +'<g transform="translate(26,160) scale(1.9)">'+bagInner("tote","#8c3a1c")+'</g>'
   +'<g transform="translate(-14,332) scale(1.05)">'+bagInner("moon","#d98a6c")+'</g>'
   +'<g transform="translate(186,300) scale(1.2)">'+bagInner("crossbody","#efe0c6")+'</g></svg>';
}
function introArt(){
  return '<svg viewBox="0 0 400 500" role="img" aria-label="A suede bucket bag and a clutch"><path d="M16 500V205C16 96 96 16 200 16S384 96 384 205V500Z" fill="#682d15"/><circle cx="104" cy="120" r="38" fill="#d99201" opacity=".9"/>'
   +'<g transform="translate(40,150) scale(1.7)">'+bagInner("bucket","#c98a1a")+'</g>'
   +'<g transform="translate(150,330) scale(1.1)">'+bagInner("clutch","#d98a6c")+'</g></svg>';
}
function icon(n){
  var d={ship:'<path d="M2 7h11v9H2zM13 10h4l3 3v3h-7z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="16" cy="17.5" r="1.8"/>',
   hand:'<path d="M3 19L17 5M15 3a3 3 0 0 1 4 4"/><path d="M6 14l3 3M9 11l3 3"/>',
   ret:'<path d="M4 11a7 7 0 0 1 12-5l2 2M18 3v5h-5M18 11a7 7 0 0 1-12 5l-2-2M4 19v-5h5"/>',
   box:'<path d="M3 7l8-4 8 4v9l-8 4-8-4zM3 7l8 4 8-4M11 11v9"/>'}[n];
  return '<svg viewBox="0 0 22 22" aria-hidden="true">'+d+'</svg>';
}

/* ---------- cart (enquiry bag: no payment happens on this site) ---------- */
var cart=[];
try{cart=JSON.parse(localStorage.getItem("sigana-bag")||"[]")}catch(e){cart=[]}
function cleanCart(){cart=cart.filter(function(i){var p=prod(i.id);return p&&p.colors.some(function(c){return c.n===i.c&&c.s>0})});saveCart()}
function saveCart(){try{localStorage.setItem("sigana-bag",JSON.stringify(cart))}catch(e){}}
function cartTotal(){return cart.reduce(function(a,i){return a+prod(i.id).price*i.q},0)}
function cartCount(){return cart.reduce(function(a,i){return a+i.q},0)}
function addToCart(id,cn,q){
  sent=null;
  var p=prod(id),c=p.colors.filter(function(x){return x.n===cn})[0];if(!c||c.s<1)return;
  var it=cart.filter(function(i){return i.id===id&&i.c===cn})[0];
  if(it){it.q=Math.min(c.s,it.q+q)}else{cart.push({id:id,c:cn,q:Math.min(c.s,q)})}
  saveCart();renderCart();var b=$("#cnt");b.classList.remove("bump");void b.offsetWidth;b.classList.add("bump");
  closeAll(true);openOv("cart");
}
var sent=null,cust={name:"",phone:""};
function orderText(r,name){
  var l=["Hello Sigana, order enquiry "+r.code+":"];
  r.items.forEach(function(i){l.push("- "+i.qty+" × "+i.name+" ("+i.colour+") — "+money(i.price*i.qty))});
  l.push("Total: "+money(r.total));
  if(name)l.push("Name: "+name);
  l.push("Please confirm availability, delivery and payment details. Thank you!");
  return l.join("\n");
}
function renderCart(){
  var n=cartCount(),b=$("#cnt");b.textContent=n;b.dataset.n=n;
  var body=$("#cbody"),foot=$("#cfoot");
  if(sent){
    body.innerHTML='<div style="padding:18px 0"><p class="eyebrow">Enquiry saved</p><h2 style="font-size:44px">'+esc(sent.code)+'</h2><p>Thank you'+(sent.name?', '+esc(sent.name):'')+'. We have your enquiry. <b>One last step:</b> send it to us on WhatsApp or by email so we can reply with availability, delivery and payment details.</p><p class="note">Total: '+money(sent.total)+'. Nothing has been charged.</p></div>';
    foot.innerHTML='<a class="btn alt block" target="_blank" rel="noopener" href="'+waLink(sent.text)+'">Send on WhatsApp</a><a class="btn ghost block" href="mailto:'+esc(EMAIL)+'?subject='+encodeURIComponent("Order enquiry "+sent.code)+'&body='+encodeURIComponent(sent.text)+'">Send by email</a><p class="note">Email: <span class="sel">'+esc(EMAIL)+'</span> · WhatsApp: <span class="sel">'+esc(PHONE)+'</span></p><button class="btn ghost sm" data-a="copy" data-t="'+esc(sent.text)+'">Copy message</button><button class="btn ghost sm" data-a="bagdone">Done, back to the shop</button>';
    return;
  }
  if(!cart.length){body.innerHTML='<div class="empty"><p>Your bag is empty.</p><a class="btn" href="#shop" data-a="close">Browse the shop</a></div>';foot.innerHTML='';return}
  body.innerHTML=cart.map(function(i,k){var p=prod(i.id),ci=p.colors.findIndex(function(x){return x.n===i.c});
    return '<div class="ci"><a class="ph" href="#product-'+p.id+'" data-a="close" aria-label="'+esc(p.name)+'" style="background:'+p.tint+'"><span class="img a">'+media(p,ci,0,p.name)+'</span></a><div><b>'+esc(p.name)+'</b><small>'+esc(i.c)+' · '+money(p.price)+'</small><div class="qty"><button data-a="cq" data-k="'+k+'" data-d="-1" aria-label="Decrease quantity">−</button><output>'+i.q+'</output><button data-a="cq" data-k="'+k+'" data-d="1" aria-label="Increase quantity">+</button></div></div><div style="text-align:right"><b>'+money(p.price*i.q)+'</b><button class="rm" data-a="rm" data-k="'+k+'">Remove</button></div></div>'}).join("");
  var t=cartTotal(),hint=!FREE_OVER?"":(t>=FREE_OVER?"Free delivery applies to this bag. ":"Add "+money(FREE_OVER-t)+" more for free delivery. ");
  foot.innerHTML='<div class="tot"><span>Total</span><span>'+money(t)+'</span></div><p class="note">'+hint+'</p><label class="cf">Your name<input id="c-name" autocomplete="name" value="'+esc(cust.name)+'"></label><label class="cf">Phone (optional)<input id="c-phone" type="tel" autocomplete="tel" value="'+esc(cust.phone)+'"></label><p class="note cerr" id="cerr" role="alert"></p><button class="btn alt block" data-a="send">Send enquiry</button><p class="note">Nothing is charged here. We reply to confirm availability and share M-Pesa payment details.</p>';
}

/* ---------- overlays ---------- */
function openOv(id){
  var el=$("#"+id);if(!el)return;el.classList.add("open");
  if(id==="cart"||id==="menu")$("#scrim").classList.add("open");
  document.body.style.overflow="hidden";
  var f=$("[data-a='close']",el);if(f)setTimeout(function(){try{f.focus()}catch(e){}},60);
}
function closeAll(keep){
  $$(".drawer.open,.modal.open,.scrim.open").forEach(function(e){e.classList.remove("open")});
  if(!keep)document.body.style.overflow="";else document.body.style.overflow="hidden";
}

/* ---------- views ---------- */
var shop={q:"",cat:"all",coll:"all",sort:"featured"};
var sel={id:"",ci:0,q:1,v:0,where:"pdp"};
function cardHTML(p,i){
  var ci0=firstIn(p),b2=media(p,ci0,1,p.name);
  var badge=p.total===0?'<span class="badge out">Sold out</span>':(p.badge?'<span class="badge">'+p.badge+'</span>':(p.total<=3?'<span class="badge">Low stock</span>':''));
  return '<article class="card" data-rv style="transition-delay:'+((i%4)*60)+'ms"><div class="pw"><a class="ph" href="#product-'+p.id+'" style="background:'+p.tint+'" aria-label="'+esc(p.name)+'"><span class="img a">'+media(p,ci0,0,p.name)+'</span>'+(b2?'<span class="img b">'+b2+'</span>':'')+'</a>'+badge+'<button class="btn sm alt qv" data-a="qv" data-id="'+p.id+'">Quick view</button></div><div class="meta"><a class="pname" href="#product-'+p.id+'">'+esc(p.name)+'</a><span class="price">'+money(p.price)+'</span></div><div class="sub">'+esc(p.cat)+' · '+esc(p.mat)+'</div><div class="dots" aria-hidden="true">'+p.colors.map(function(c){return '<i style="--c:'+c.hex+'"></i>'}).join("")+'</div></article>';
}
function homeHTML(){
  var feat=P.filter(function(p){return p.best}).slice(0,4);if(!feat.length)feat=P.slice(0,4);
  return '<div class="wrap hero"><div><p class="eyebrow">Small batches · Handcrafted in Kenya</p><h1>Rooted in purpose. <em>Refined in detail.</em></h1><p class="lead">Thoughtfully designed leather and suede bags for people who value quality, style and intention. Made slowly, made to last.</p><div class="cta"><a class="btn" href="#shop">Shop the collection</a><a class="tlink" href="#about">Read our story</a></div></div><div class="hero-art">'+heroArt()+'</div></div>'
  +'<section class="sec wrap" style="padding-top:20px"><div class="sechead"><div><p class="eyebrow">Best sellers</p><h2>The pieces people <em>keep reaching for</em></h2></div><a class="tlink" href="#shop">View all bags</a></div><div class="grid">'+feat.map(cardHTML).join("")+'</div></section>'
  +'<section class="band sec"><div class="wrap split"><div class="art" data-rv>'+introArt()+'</div><div data-rv><p class="eyebrow">Sigana means story</p><h2>Made with respect for the <em>craft</em></h2><p class="lead" style="margin-top:20px">Every bag is cut from full-grain leather or premium suede and made in small batches in Kenya. Skilled machine-stitching and careful hand-finishing give each piece its shape, and the leather softens and darkens with you over time.</p><p class="pull">Timeless pieces that speak to who you are without saying too much.</p><p style="margin-top:28px"><a class="btn ghost" href="#about">About Sigana</a></p></div></div></section>'
  +'<section class="sec wrap"><div class="sechead"><div><p class="eyebrow">Collections</p><h2>Shop by <em>story</em></h2></div></div><div class="colls">'+COLLS.filter(function(c){return P.some(function(x){return x.coll===c})}).map(function(c){var p=P.filter(function(x){return x.coll===c})[0],k=firstIn(p);return '<a class="coll" href="#shop-'+slug(c)+'" data-rv><div class="ph" style="background:'+p.tint+'"><span class="img a">'+(photos(p,k).length?media(p,k,0,c):media(p,k,1,c))+'</span></div><h3>'+esc(c)+'</h3><p>'+esc(COLL_BLURB[c]||"")+'</p></a>'}).join("")+'</div></section>'
  +'<section class="band sec"><div class="wrap assure"><div class="as" data-rv><span class="ic">'+icon("ship")+'</span><b>Free delivery</b><span>On orders over {{FREE}} within Kenya.</span></div><div class="as" data-rv><span class="ic">'+icon("hand")+'</span><b>Handcrafted in Kenya</b><span>Small batches, hand-finished.</span></div><div class="as" data-rv><span class="ic">'+icon("ret")+'</span><b>{{DAYS}}-day returns</b><span>For unused pieces with tags and packaging.</span></div><div class="as" data-rv><span class="ic">'+icon("box")+'</span><b>Easy exchanges</b><span>Free return pickup within Kenya.</span></div></div></section>';
}
function filtered(){
  var q=shop.q.trim().toLowerCase();
  var r=P.filter(function(p){
    if(shop.cat!=="all"&&p.cat!==shop.cat)return false;
    if(shop.coll!=="all"&&p.coll!==shop.coll)return false;
    if(q){var h=(p.name+" "+p.cat+" "+p.coll+" "+p.mat+" "+p.colors.map(function(c){return c.n}).join(" ")).toLowerCase();if(h.indexOf(q)<0)return false}
    return true});
  var s=shop.sort;
  r.sort(function(a,b){return s==="price-asc"?a.price-b.price:s==="price-desc"?b.price-a.price:s==="newest"?b.n-a.n:s==="popular"?b.pop-a.pop:(b.best||0)-(a.best||0)||b.pop-a.pop});
  return r;
}
function gridHTML(){
  var r=filtered();
  if(!r.length)return '<div class="empty" style="grid-column:1/-1"><p>No bags match that search. Try another word or clear the filters.</p><button class="btn ghost" data-a="reset">Clear filters</button></div>';
  return r.map(cardHTML).join("");
}
function shopHTML(){
  return '<div class="wrap"><div class="pagehead"><p class="crumbs"><a href="#home">Home</a> / Shop</p><h1>All <em>bags</em></h1><p class="lead" style="margin-top:14px">Leather and suede pieces made in small batches. When a colour is gone, it is gone, so order the ones you love.</p></div>'
  +'<div class="tools2"><div class="chips" id="chips"></div><div class="ctl"><input id="q" type="search" placeholder="Search bags" aria-label="Search bags" value="'+esc(shop.q)+'"><select id="coll" aria-label="Collection"></select><select id="sort" aria-label="Sort by"><option value="featured">Featured</option><option value="newest">Newest</option><option value="popular">Most popular</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></div></div><p class="count" id="count"></p><div class="grid" id="grid"></div><div style="height:60px"></div></div>';
}
function updateShop(){
  $("#chips").innerHTML=['all'].concat(CATS).map(function(c){return '<button class="chip '+(shop.cat===c?'on':'')+'" data-a="cat" data-v="'+c+'" aria-pressed="'+(shop.cat===c)+'">'+(c==="all"?"All":c)+'</button>'}).join("");
  $("#coll").innerHTML='<option value="all">All collections</option>'+COLLS.map(function(c){return '<option '+(shop.coll===c?'selected':'')+'>'+c+'</option>'}).join("");
  $("#sort").value=shop.sort;
  var r=filtered();$("#count").textContent=r.length+(r.length===1?" piece":" pieces");
  $("#grid").innerHTML=gridHTML();initReveal();
}
function buyBox(p){
  var c=p.colors[sel.ci];if(!c)return '<p class="stock none">Currently unavailable.</p>';var s=c.s;
  return '<div class="field"><div class="lab">Colour: <b>'+esc(c.n)+'</b></div><div class="sw">'+p.colors.map(function(x,i){return '<button class="swb '+(i===sel.ci?'on':'')+'" style="--c:'+x.hex+'" data-a="pc" data-i="'+i+'" aria-label="'+esc(x.n)+(x.s?'':' (sold out)')+'" aria-pressed="'+(i===sel.ci)+'" '+(x.s?'':'disabled')+'></button>'}).join("")+'</div></div>'
  +'<p class="stock '+stockCls(s)+'">'+stockText(s)+'</p>'
  +(s>0?'<div class="buy"><div class="qty"><button data-a="pq" data-d="-1" aria-label="Decrease quantity">−</button><output>'+sel.q+'</output><button data-a="pq" data-d="1" aria-label="Increase quantity">+</button></div><button class="btn alt" data-a="add">Add to bag</button></div>':'<a class="btn" target="_blank" rel="noopener" href="'+waLink("Hello Sigana, is the "+p.name+" in "+c.n+" being restocked?")+'">Ask about restocks on WhatsApp</a>');
}
function pdpTop(p){
  var c=p.colors[sel.ci],n=gcount(p,sel.ci);if(sel.v>=n)sel.v=0;
  var thumbs="";for(var i=0;i<n;i++)thumbs+='<button class="th '+(i===sel.v?'on':'')+'" style="background:'+p.tint+'" data-a="pv" data-i="'+i+'" aria-label="Photo '+(i+1)+'" aria-pressed="'+(i===sel.v)+'">'+media(p,sel.ci,i,"")+'</button>';
  return '<div class="gal"><button class="gmain" data-a="lb" aria-label="Enlarge photo"><span class="ph" style="background:'+p.tint+'"><span class="img a">'+media(p,sel.ci,sel.v,p.name+(c?" in "+c.n:""))+'</span></span></button>'+(n>1?'<div class="thumbs">'+thumbs+'</div>':'')+'</div>'
  +'<div class="info"><p class="eyebrow">'+esc(p.cat)+(p.coll?' · '+esc(p.coll):'')+'</p><h1>'+esc(p.name)+'</h1><span class="price">'+money(p.price)+'</span><p class="tax">'+(FREE_OVER&&p.price>=FREE_OVER?"Free delivery within Kenya.":"Free delivery over {{FREE}}.")+' Prices in Kenyan shillings.</p><p>'+esc(blurb(p))+'</p>'+buyBox(p)+pdpAcc(p)+'</div>';
}
function blurb(p){if(p.desc)return p.desc;return p.name+" is a "+p.cat.toLowerCase().replace(/s$/,"")+" in "+p.mat.toLowerCase()+", made in a small batch and finished by hand."}
function pdpAcc(p){
  var care=p.mat.indexOf("suede")>-1?"Keep it smooth, keep it suede. Protect with suede spray, lift the nap with a suede brush, blot stains and never rub with water. Store in a dust bag, away from sun and heat.":"Wipe with a soft cloth, keep away from direct sun and heat, and condition every few months. Store in a dust bag. Your leather will soften and darken with time.";
  return '<div class="acc"><details open><summary>The story</summary><div class="ab"><p>'+esc(p.name)+' carries the Sigana idea of staples that last: simple lines, rich colour and careful construction. Skilled machine-stitching and hand-finishing, in a small batch, so no two runs are mass produced.</p></div></details>'
  +'<details><summary>Details</summary><div class="ab"><dl><dt>Material</dt><dd>'+esc(p.mat)+'</dd><dt>Colours</dt><dd>'+p.colors.map(function(c){return esc(c.n)}).join(", ")+'</dd><dt>Dimensions</dt><dd>'+esc(p.dim)+'</dd><dt>Weight</dt><dd>'+esc(p.wt)+'</dd><dt>Made in</dt><dd>Kenya</dd></dl></div></details>'
  +'<details><summary>Care</summary><div class="ab"><p>'+care+' <a class="tlink" href="#care">Full care guide</a></p></div></details>'
  +'<details><summary>Shipping &amp; returns</summary><div class="ab"><p>Ready pieces arrive in 2–5 business days within Kenya. Custom orders take 7–14 business days. You have {{DAYS}} days from delivery to return or exchange an unused piece with tags and packaging, with free return pickup within Kenya.</p></div></details></div>';
}
function productHTML(p){
  var rel=P.filter(function(x){return x.id!==p.id&&(x.cat===p.cat||x.coll===p.coll)}).slice(0,4);
  return '<div class="wrap"><p class="crumbs" style="padding-top:28px"><a href="#home">Home</a> / <a href="#shop">Shop</a> / <a href="#shop-'+slug(p.cat)+'">'+esc(p.cat)+'</a> / '+esc(p.name)+'</p><div class="pdp" id="pdp">'+pdpTop(p)+'</div>'
  +(rel.length?'<section class="sec" style="padding-top:20px"><h2>You may also <em>like</em></h2><div class="grid" style="margin-top:28px">'+rel.map(cardHTML).join("")+'</div></section>':'')+'</div>';
}
function qvBody(p){
  return '<div class="qvgrid"><div class="ph" style="background:'+p.tint+'"><span class="img a">'+media(p,sel.ci,0,p.name)+'</span></div><div class="info"><p class="eyebrow">'+esc(p.cat)+'</p><h2 style="font-size:44px">'+esc(p.name)+'</h2><span class="price" style="margin-top:8px">'+money(p.price)+'</span><p class="tax">Free delivery over {{FREE}}.</p><p>'+esc(blurb(p))+'</p>'+buyBox(p)+'<a class="tlink" href="#product-'+p.id+'" data-a="close">View full details</a></div></div>';
}
function aboutHTML(){
  return '<div class="wrap"><div class="pagehead"><p class="crumbs"><a href="#home">Home</a> / About</p><h1>Sigana means <em>story</em></h1></div>'
  +'<div class="split sec" style="padding-top:20px"><div class="art" data-rv>'+introArt()+'</div><div class="prose" data-rv><p class="lead">Sigana was born from a deep respect for craftsmanship, and an even deeper desire to make beautiful things that last.</p><p>We create thoughtfully designed staple pieces for people who value quality, style and intention. Our brand is rooted in craftsmanship and inspired by simplicity: timeless products that speak to who you are without saying too much.</p><p>Through our work, we honour the stories of where we come from, who we are, and what we choose to carry with us.</p><p class="pull">Rooted in purpose. Refined in detail.</p></div></div></div>'
  +'<section class="band sec"><div class="wrap"><p class="eyebrow">The process</p><h2 style="margin-bottom:36px">Doing things well, <em>not fast</em></h2><div class="assure"><div class="as" data-rv><b>Choose the material</b><span>Full-grain leather and premium suede, responsibly sourced, chosen for durability and texture.</span></div><div class="as" data-rv><b>Cut and shape</b><span>Every design is made in small batches so details get the attention they need.</span></div><div class="as" data-rv><b>Stitch</b><span>Skilled machine-stitching builds a strong, precise structure.</span></div><div class="as" data-rv><b>Finish by hand</b><span>Hand-finishing gives each piece its character. Never mass produced.</span></div></div></div></section>'
  +'<section class="sec wrap"><div class="split rev"><div class="prose" data-rv><p class="eyebrow">Our philosophy</p><h2>Functional as they are <em>beautiful</em></h2><p style="margin-top:18px">We believe in creating items that are as functional as they are beautiful, and in leather that grows more beautiful with time. It will soften, darken and carry your story. That is its magic.</p><p><a class="btn" href="#shop">Shop the collection</a></p></div><div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 14px">'+P.filter(function(p){return p.best}).slice(0,2).map(cardHTML).join("")+'</div></div></section>';
}
function contactHTML(){
  return '<div class="wrap"><div class="pagehead"><p class="crumbs"><a href="#home">Home</a> / Contact</p><h1>Say <em>hello</em></h1><p class="lead" style="margin-top:14px">Questions about a piece, a custom order or delivery? Send us a note and we will get back to you.</p></div><div class="contact"><div id="cform"><form class="form" id="form" novalidate><label for="f-name">Name<input id="f-name" name="name" autocomplete="name"><span class="err" id="e-name"></span></label><label for="f-email">Email<input id="f-email" name="email" type="email" autocomplete="email"><span class="err" id="e-email"></span></label><label for="f-subject">Subject<input id="f-subject" name="subject"><span class="err" id="e-subject"></span></label><label for="f-message">Message<textarea id="f-message" name="message"></textarea><span class="err" id="e-message"></span></label><label class="hp" aria-hidden="true">Website<input id="f-website" name="website" tabindex="-1" autocomplete="off"></label><div><button class="btn" type="submit">Send message</button></div></form></div>'
  +'<aside class="side"><h3>Reach us directly</h3><div><small>WhatsApp &amp; phone</small><p><span class="sel">'+PHONE+'</span></p><p style="margin-top:10px"><a class="btn alt sm" target="_blank" rel="noopener" href="'+waLink("Hello Sigana, I have a question.")+'">Chat on WhatsApp</a></p></div><div><small>Email</small><p><span class="sel">'+EMAIL+'</span></p><p style="margin-top:10px"><button class="btn ghost sm" data-a="copy" data-t="'+EMAIL+'">Copy email</button></p></div><div><small>Studio</small><p>{{ADDR}}</p></div><div><small>Social</small><p><a class="tlink" href="'+esc(INSTAGRAM)+'" target="_blank" rel="noopener">Instagram @sigana</a></p></div><div><small>Delivery enquiries</small><p>Ready pieces: 2–5 business days within Kenya. Custom orders: 7–14 business days.</p></div></aside></div></div>';
}
var INFO={
 care:{t:"Leather &amp; suede <em>care</em>",h:'<h2>Leather care tips</h2><p>Caring for leather is an act of love. Here is how to keep yours radiant for years.</p><ul><li>Use a soft cloth to wipe dust regularly.</li><li>Keep away from direct sunlight and heat.</li><li>Moisturise with leather conditioner every few months.</li></ul><p><b>For deeper care:</b> use pH-balanced cleaners and store in a dust bag when not in use.</p><p>Your leather will soften, darken and grow more beautiful with time. That is its magic.</p><h2>Suede care tips</h2><p><i>Keep it smooth, keep it suede.</i></p><ul><li>Spray with a suede protector to shield against water, stains and dirt.</li><li>Use a suede brush to lift the nap and remove dust, keeping the texture fresh.</li><li>Blot stains with a suede eraser or white cloth. Never rub with water.</li><li>Keep in a cool, dry place, in a dust bag away from sunlight and dust.</li><li>If suede gets wet, stuff with paper and let it air dry naturally, away from heat.</li></ul>'},
 faq:{t:"Frequently asked <em>questions</em>",h:null},
 order:{t:"How to <em>order</em>",h:'<p class="lead">There is no online checkout. You choose your pieces here, then we confirm everything with you personally.</p><ol class="steps"><li><div><b>Choose your piece</b>Browse the shop here, or see featured items on Instagram @sigana.</div></li><li><div><b>Check availability</b>Stock is shown on every product page. For custom or limited items, message us to confirm.</div></li><li><div><b>Add to your bag and review</b>Check colours and quantities in your bag.</div></li><li><div><b>Send your enquiry</b>Use the WhatsApp or email buttons in your bag. They carry your list with them.</div></li><li><div><b>Confirm and pay</b>We confirm availability, delivery details and the total, then share M-Pesa payment instructions.</div></li><li><div><b>Receive your confirmation</b>Once payment is received, you get an official order confirmation by email or DM.</div></li></ol><p style="margin-top:28px"><a class="btn" href="#shop">Start shopping</a></p>'},
 shipping:{t:"Shipping &amp; <em>delivery</em>",h:'<ul><li><b>Ready pieces:</b> delivery within Kenya typically takes 2–5 business days.</li><li><b>Custom orders:</b> allow 7–14 business days, depending on the design.</li><li><b>Free delivery</b> on orders over {{FREE}} within Kenya.</li><li><b>Exchanges:</b> shipping is complimentary on exchanges within Kenya.</li><li><b>International orders:</b> customers are responsible for any applicable taxes and duties.</li></ul><p>Please enter your delivery details carefully to avoid delays. Questions? <a class="tlink" href="#contact">Contact us</a>.</p>'},
 returns:{t:"Returns &amp; <em>exchanges</em>",h:'<p>If your purchase is not quite right, you have <b>{{DAYS}} days</b> from the date you receive your order to request an exchange or return.</p><ul><li>Items must be <b>unused</b>, with original packaging and tags still attached.</li><li>We offer <b>free return pickup within Kenya</b> from the original delivery address.</li><li>For international returns, customers cover return shipping costs and any customs charges.</li><li>Shipping is complimentary on all exchanges within Kenya.</li></ul><p>To keep communication clear, we ask that only the original purchaser contacts us about an order, by phone or email: {{PHONE}} · {{EMAIL}}.</p>'},
 privacy:{t:"Privacy <em>policy</em>",h:'<p>We keep this simple. We only use the details you share with us, such as your name, phone number, email and delivery address, to answer your enquiry, confirm and deliver your order, and handle returns.</p><ul><li>This website does not take payments and does not store your payment details.</li><li>Your bag is saved only in your own browser so it is still there when you return.</li><li>We do not sell your personal information.</li><li>Purchase information is handled with confidentiality. Only the original purchaser should contact us about an order.</li></ul><p>To ask about your information, email {{EMAIL}}.</p>'}
};
var FAQ=[["What materials do you use?","We craft our bags from full-grain leather and premium suede finishes, the highest quality materials known for their durability, rich texture and timeless character that only gets better with age."],["Are your products handmade?","Our products are crafted using a combination of skilled machine-stitching and hand-finishing. Each item is carefully constructed with attention to detail, precision and artistry, never mass produced."],["Where are your products made?","Each piece is handcrafted in Kenya using responsibly sourced leather and suede. We create in small batches to ensure meticulous attention to detail, lasting quality and a personal touch in every design."],["How long does shipping and delivery take?","For ready pieces, delivery within Kenya typically takes 2–5 business days. For custom orders, please allow 7–14 business days, depending on the design."],["What is your return and exchange policy?","You have {{DAYS}} days from delivery to return or exchange an item. Items must be unused, with original packaging and tags intact. We offer free return pickup within Kenya. For international returns, customers cover return shipping costs and any customs charges."],["Do you restock sold out items?","Our collections are made in small batches, so restocks are limited. If you love something, we recommend ordering before it is gone."],["How do I pay?","After you send your enquiry, we confirm availability and total, then share M-Pesa payment instructions. Once payment is received you get an official order confirmation."]];
function infoHTML(k){
  var d=INFO[k];
  var body=k==="faq"?'<div class="acc">'+FAQ.map(function(f,i){return '<details '+(i===0?'open':'')+'><summary>'+f[0]+'</summary><div class="ab"><p>'+f[1]+'</p></div></details>'}).join("")+'</div>':d.h;
  var tabs=[["care","Care"],["faq","FAQs"],["order","How to order"],["shipping","Shipping"],["returns","Returns"],["privacy","Privacy"]];
  return '<div class="wrap"><div class="pagehead"><p class="crumbs"><a href="#home">Home</a> / Customer information</p><h1>'+d.t+'</h1><div class="chips" style="margin-top:22px">'+tabs.map(function(t){return '<a class="chip '+(t[0]===k?'on':'')+'" href="#'+t[0]+'">'+t[1]+'</a>'}).join("")+'</div></div><div class="prose" style="padding-bottom:clamp(40px,6vw,80px)">'+body+'</div></div>';
}

/* ---------- router ---------- */
var VIEW=$("#view"),lastRoute="";
function route(){
  if(!ready)return;
  var h=(location.hash||"#home").slice(1)||"home",html="",key=h;
  closeAll();
  if(h==="home"){html=homeHTML()}
  else if(h==="shop"||h.indexOf("shop-")===0){
    var s=h.slice(5);shop.cat="all";shop.coll="all";
    if(s){CATS.forEach(function(c){if(slug(c)===s)shop.cat=c});COLLS.forEach(function(c){if(slug(c)===s)shop.coll=c})}
    html=shopHTML();key="shop";
  }
  else if(h.indexOf("product-")===0&&prod(h.slice(8))){var p=prod(h.slice(8));sel={id:p.id,ci:firstIn(p),q:1,v:0,where:"pdp"};html=productHTML(p);key="shop"}
  else if(h==="about"){html=aboutHTML()}
  else if(h==="contact"){html=contactHTML()}
  else if(INFO[h]){html=infoHTML(h);key=(h==="care"?"care":"")}
  else{html=homeHTML();key="home"}
  VIEW.innerHTML=T(html);
  if(h==="shop"||h.indexOf("shop-")===0)updateShop();
  $$(".links a.lk").forEach(function(a){a.classList.toggle("on",a.dataset.r===key)});
  window.scrollTo({top:0,behavior:"instant"});
  initReveal();
}
window.addEventListener("hashchange",route);

/* ---------- scroll reveal ---------- */
var io=null;
function initReveal(){
  if(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  if(!("IntersectionObserver" in window))return;
  if(!io)io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}})},{rootMargin:"0px 0px -6% 0px",threshold:.08});
  $$("[data-rv]",VIEW).forEach(function(el){
    if(el.classList.contains("rv"))return;
    var r=el.getBoundingClientRect();
    if(r.top<window.innerHeight*.95)return;
    el.classList.add("rv");io.observe(el);
  });
  setTimeout(function(){$$(".rv:not(.in)").forEach(function(e){e.classList.add("in")})},3500);
}

/* ---------- chrome content ---------- */
function buildChrome(){
  $("#ddp").innerHTML='<b>Categories</b><b>Collections</b><div>'+CATS.map(function(c){return '<a style="display:block" href="#shop-'+slug(c)+'">'+c+'</a>'}).join("")+'</div><div>'+COLLS.map(function(c){return '<a style="display:block" href="#shop-'+slug(c)+'">'+c+'</a>'}).join("")+'<a style="display:block;margin-top:8px;font-weight:500" href="#shop">All bags</a></div>';
  $("#mbody").innerHTML='<div class="mlinks"><a href="#home">Home</a><a href="#shop">Shop</a>'+CATS.map(function(c){return '<a class="s" href="#shop-'+slug(c)+'">'+c+'</a>'}).join("")+'<a href="#about">About</a><a href="#contact">Contact</a><a href="#care">Care &amp; FAQs</a><a href="#order">How to order</a></div>';
  $("#fshop").innerHTML=CATS.map(function(c){return '<a href="#shop-'+slug(c)+'">'+c+'</a>'}).join("")+'<a href="#shop">All bags</a>';
}

/* ---------- events ---------- */
function refreshSel(){
  var p=prod(sel.id);if(!p)return;
  if(sel.where==="pdp"){var el=$("#pdp");if(el)el.innerHTML=T(pdpTop(p))}else{$("#qvbody").innerHTML=T(qvBody(p))}
}
var lbv=0;
function lbDraw(){var p=prod(sel.id);$("#lbbody").innerHTML='<div class="ph" style="background:'+p.tint+'"><span class="img a">'+media(p,sel.ci,lbv,p.name)+'</span></div>'}
document.addEventListener("click",function(e){
  var lnk=e.target.closest("a[href^='#']");
  if(lnk&&(lnk.closest(".drawer")||lnk.closest(".modal"))){closeAll()}
  if(e.target.classList&&e.target.classList.contains("modal")){closeAll();return}
  var t=e.target.closest("[data-a]");if(!t)return;
  var a=t.dataset.a,p;
  if(a==="menu"){openOv("menu")}
  else if(a==="cart"){renderCart();openOv("cart")}
  else if(a==="close"){closeAll()}
  else if(a==="search"){if(location.hash.indexOf("#shop")!==0)location.hash="shop";setTimeout(function(){var q=$("#q");if(q){q.focus();q.scrollIntoView({block:"center"})}},80)}
  else if(a==="qv"){p=prod(t.dataset.id);sel={id:p.id,ci:firstIn(p),q:1,v:0,where:"qv"};$("#qvbody").innerHTML=T(qvBody(p));openOv("qvm")}
  else if(a==="pc"){sel.ci=+t.dataset.i;sel.q=1;sel.v=0;refreshSel()}
  else if(a==="pv"){sel.v=+t.dataset.i;refreshSel()}
  else if(a==="pq"){p=prod(sel.id);var s=p.colors[sel.ci].s;sel.q=Math.max(1,Math.min(s,sel.q+(+t.dataset.d)));refreshSel()}
  else if(a==="add"){p=prod(sel.id);addToCart(p.id,p.colors[sel.ci].n,sel.q)}
  else if(a==="lb"){lbv=sel.v;lbDraw();openOv("lbm")}
  else if(a==="lbn"){var gn=gcount(prod(sel.id),sel.ci);lbv=(lbv+(+t.dataset.d)+gn)%gn;lbDraw()}
  else if(a==="cq"){var it=cart[+t.dataset.k],pp=prod(it.id),cc=pp.colors.filter(function(x){return x.n===it.c})[0];it.q=Math.max(1,Math.min(cc.s,it.q+(+t.dataset.d)));saveCart();renderCart()}
  else if(a==="rm"){cart.splice(+t.dataset.k,1);saveCart();renderCart()}
  else if(a==="cat"){shop.cat=t.dataset.v;updateShop()}
  else if(a==="reset"){shop={q:"",cat:"all",coll:"all",sort:"featured"};var q=$("#q");if(q)q.value="";updateShop()}
  else if(a==="send"){
    var nm=$("#c-name").value.trim();cust.name=nm;cust.phone=($("#c-phone").value||"").trim();
    var er=$("#cerr");er.textContent="";
    if(!nm){er.textContent="Please enter your name.";$("#c-name").focus();return}
    t.disabled=true;t.textContent="Saving…";
    api("/api/orders","POST",{name:nm,phone:cust.phone,items:cart.map(function(i){return {slug:i.id,colour:i.c,qty:i.q}})}).then(function(r){
      sent={code:r.code,total:r.total,name:nm,text:orderText(r,nm)};cart=[];saveCart();renderCart();
    }).catch(function(err){t.disabled=false;t.textContent="Send enquiry";er.textContent=err.message});
  }
  else if(a==="bagdone"){sent=null;renderCart();closeAll()}
  else if(a==="copy"){copy(t.dataset.t)}
});
document.addEventListener("input",function(e){if(e.target.id==="q"){shop.q=e.target.value;var r=filtered();$("#grid").innerHTML=gridHTML();$("#count").textContent=r.length+(r.length===1?" piece":" pieces")}});
document.addEventListener("change",function(e){if(e.target.id==="coll"){shop.coll=e.target.value;updateShop()}if(e.target.id==="sort"){shop.sort=e.target.value;updateShop()}});
document.addEventListener("keydown",function(e){
  if(e.key==="Escape")closeAll();
  if($("#lbm").classList.contains("open")){var gn=gcount(prod(sel.id),sel.ci);if(e.key==="ArrowRight"){lbv=(lbv+1)%gn;lbDraw()}if(e.key==="ArrowLeft"){lbv=(lbv+gn-1)%gn;lbDraw()}}
});
/* swipe on the product gallery */
var tx=null;
document.addEventListener("touchstart",function(e){tx=e.target.closest(".gmain")?e.touches[0].clientX:null},{passive:true});
document.addEventListener("touchend",function(e){
  if(tx===null)return;var dx=e.changedTouches[0].clientX-tx;tx=null;
  if(Math.abs(dx)>45){var gn=gcount(prod(sel.id),sel.ci);sel.v=(sel.v+(dx<0?1:gn-1))%gn;refreshSel()}
},{passive:true});
/* contact form: validate, then hand the message to WhatsApp or email (nothing is sent by this page) */
document.addEventListener("submit",function(e){
  if(e.target.id!=="form")return;e.preventDefault();
  var f={name:$("#f-name").value.trim(),email:$("#f-email").value.trim(),subject:$("#f-subject").value.trim(),message:$("#f-message").value.trim()},ok=true;
  function bad(k,m){var el=$("#f-"+k);$("#e-"+k).textContent=m;el.setAttribute("aria-invalid","true");ok=false}
  ["name","email","subject","message"].forEach(function(k){$("#e-"+k).textContent="";$("#f-"+k).removeAttribute("aria-invalid")});
  if(!f.name)bad("name","Please enter your name.");
  if(!f.email)bad("email","Please enter your email address.");else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email))bad("email","That email address looks incomplete.");
  if(!f.subject)bad("subject","Please add a subject.");
  if(!f.message)bad("message","Please write a message.");
  if(!ok){var first=$("[aria-invalid='true']");if(first)first.focus();return}
  var btn=$("#form button[type=submit]");btn.disabled=true;btn.textContent="Sending…";
  var txt="Hello Sigana, my name is "+f.name+".\nSubject: "+f.subject+"\n\n"+f.message;
  api("/api/contact","POST",{name:f.name,email:f.email,subject:f.subject,message:f.message,website:($("#f-website")||{}).value||""}).then(function(){
    $("#cform").innerHTML='<div class="ok" role="status"><h3>Thank you, '+esc(f.name)+'</h3><p>We have your message and will reply to '+esc(f.email)+'. For anything urgent, message us on WhatsApp.</p><div class="row"><a class="btn alt" target="_blank" rel="noopener" href="'+waLink(txt)+'">Also message on WhatsApp</a><a class="btn ghost" href="#shop">Keep browsing</a></div></div>';
  }).catch(function(err){btn.disabled=false;btn.textContent="Send message";$("#e-message").textContent=err.message});
});

document.addEventListener("submit",function(e){
  if(e.target.id!=="nl")return;e.preventDefault();
  var em=$("#nl-email").value.trim(),m=$("#nlmsg");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){m.textContent="Please enter a valid email address.";return}
  api("/api/newsletter","POST",{email:em}).then(function(){m.textContent="Thank you. You are on the list.";$("#nl-email").value=""}).catch(function(err){m.textContent=err.message});
});
document.addEventListener("input",function(e){if(e.target.id==="c-name")cust.name=e.target.value;if(e.target.id==="c-phone")cust.phone=e.target.value});
api("/api/store").then(function(d){
  applyStore(d);ready=true;cleanCart();buildChrome();renderCart();route();
}).catch(function(){
  VIEW.innerHTML='<div class="wrap empty" style="padding-block:80px"><p>We could not load the shop just now. Please refresh, or message us on WhatsApp.</p></div>';
});
})();
