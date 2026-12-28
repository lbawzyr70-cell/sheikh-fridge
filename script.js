const SUPABASE_URL = 'https://tkvnkcxioufrmeobjsxn.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_MLlt485GPx0hImLsOLUFRg_CEX5ljAA';
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const ADMIN_EMAIL = 'lbawzyr70@gmail.com';

// ================= الإعدادات والبيانات =================
let products = [];
let offers = [];
let cart = [];
let currentCategory = 'الكل';
let whatsappNumber = '967771148996';
let isAuthenticated = false;

function applySettingsUI(settings) {
  if (!settings) return;
  if (settings.whatsapp_number) {
    whatsappNumber = settings.whatsapp_number;
    const phoneInput = document.getElementById('s-phone');
    if (phoneInput) phoneInput.value = whatsappNumber;
  }
  if (settings.logo_url) {
    const siteLogo = document.getElementById('site-logo');
    const footerLogo = document.getElementById('footer-logo');
    if (siteLogo) siteLogo.src = settings.logo_url;
    if (footerLogo) footerLogo.src = settings.logo_url;
  }
}

async function loadAllData() {
  try {
    const [settingsRes, productsRes, offersRes] = await Promise.all([
      sb.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      sb.from('products').select('*').order('id', { ascending: false }),
      sb.from('offers').select('*').order('id', { ascending: false })
    ]);

    if (settingsRes.data) applySettingsUI(settingsRes.data);
    products = productsRes.data || [];
    offers = offersRes.data || [];
  } catch (err) {
    console.error('خطأ في تحميل البيانات من Supabase:', err);
  }

  renderOffers();
  renderProducts();
  if (isAuthenticated) renderAdminLists();
}

// ================= التنقل بين الصفحات =================
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + pageId).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === pageId));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (pageId === 'shop') renderProducts();
  if (pageId === 'offers') renderOffers();
}

function openCategory(cat) {
  currentCategory = cat;
  showPage('shop');
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.textContent.trim() === cat);
  });
  renderProducts();
}

function filterCategory(cat, el) {
  currentCategory = cat;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  renderProducts();
}

// ================= عرض المنتجات =================
function renderProducts() {
  const grid = document.getElementById('products-grid');
  const query = (document.getElementById('search-input')?.value || '').trim().toLowerCase();
  const filtered = products.filter(p =>
    (currentCategory === 'الكل' || p.category === currentCategory) &&
    (p.name || '').toLowerCase().includes(query)
  );

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">لا توجد أصناف مضافة في هذا القسم حالياً — أضف أصنافك من لوحة الإدارة.</div>`;
    return;
  }

  grid.innerHTML = filtered.map(p => `
    <div class="product-card">
      <img src="${p.image_url || p.image || 'images/logo.png'}" alt="${p.name}" />
      <div class="card-body">
        <span class="card-cat">${p.category}</span>
        <h3>${p.name}</h3>
        <div class="card-price">${p.price} ريال / ${p.unit}</div>
        <button class="add-btn" onclick="addToCart(${p.id})">أضف للسلة +</button>
      </div>
    </div>
  `).join('');
}

// ================= عرض العروض والهاشتاجات =================
function renderOffers() {
  const stories = document.getElementById('stories-container');
  const grid = document.getElementById('offers-grid');

  if (offers.length === 0) {
    stories.innerHTML = `<p style="color:#6b7280;font-size:0.95rem;">لا توجد عروض سريعة حالياً.</p>`;
    grid.innerHTML = `<div class="empty-state">لا توجد عروض حصرية مضافة حالياً.</div>`;
    return;
  }

  stories.innerHTML = offers.map(o => `
    <div class="story-card" onclick="showPage('offers')">
      <img src="${o.image_url || o.image || 'images/logo.png'}" alt="${o.title}" />
      <span>${o.title}</span>
    </div>
  `).join('');

  grid.innerHTML = offers.map(o => `
    <div class="offer-card">
      <img src="${o.image_url || o.image || 'images/logo.png'}" alt="${o.title}" />
      <div class="card-body">
        <span class="card-cat">${o.days || 'عرض حصري'}</span>
        <h3>${o.title}</h3>
        <p>${o.description || o.desc || ''}</p>
      </div>
    </div>
  `).join('');
}

// ================= السلة والواتساب =================
function toggleCart() {
  document.getElementById('cart-drawer').classList.toggle('open');
}

function addToCart(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;
  const existing = cart.find(item => item.id === id);
  if (existing) existing.qty++;
  else cart.push({ ...product, qty: 1 });
  updateCartUI();
}

function changeQty(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
  updateCartUI();
}

function updateCartUI() {
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  document.getElementById('cart-count').textContent = count;
  document.getElementById('cart-total').textContent = total;
  const container = document.getElementById('cart-items');
  container.innerHTML = cart.length === 0
    ? '<p style="text-align:center;color:#6b7280;">السلة فارغة</p>'
    : cart.map(i => `
      <div class="cart-item">
        <div>
          <strong>${i.name}</strong><br/>
          <small>${i.price * i.qty} ريال</small>
        </div>
        <div>
          <button onclick="changeQty(${i.id}, -1)">-</button>
          <span> ${i.qty} </span>
          <button onclick="changeQty(${i.id}, 1)">+</button>
        </div>
      </div>
    `).join('');
}

function sendToWhatsApp() {
  if (cart.length === 0) return alert('السلة فارغة!');
  const name = document.getElementById('customer-name').value || 'عميل';
  const address = document.getElementById('customer-address').value || 'لم يُحدد';
  let msg = `مرحباً ثلاجة الشيخ، طلب جديد:\nالاسم: ${name}\nالعنوان: ${address}\n\nالأصناف:\n`;
  let total = 0;
  cart.forEach(i => {
    const sub = i.price * i.qty;
    total += sub;
    msg += `- ${i.name} (${i.qty} ${i.unit}) = ${sub} ريال\n`;
  });
  msg += `\nالإجمالي: ${total} ريال`;
  window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(msg)}`, '_blank');
}

// ================= لوحة الإدارة ورفع الصور =================
async function openAdmin() {
  const { data: sessionData } = await sb.auth.getSession();
  if (sessionData?.session) {
    isAuthenticated = true;
    showPage('admin');
    renderAdminLists();
    return;
  }

  const password = prompt('أدخل كلمة مرور حساب المدير (' + ADMIN_EMAIL + '):');
  if (!password) return;

  const { error } = await sb.auth.signInWithPassword({
    email: ADMIN_EMAIL,
    password
  });

  if (error) {
    alert('تعذر تسجيل الدخول: ' + error.message);
    return;
  }

  isAuthenticated = true;
  showPage('admin');
  renderAdminLists();
}

function switchAdminTab(tab, el) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
}

async function uploadMedia(fileInput, folder) {
  const file = fileInput?.files?.[0];
  if (!file) return '';
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
  const path = `${folder}/${Date.now()}-${safeName}`;
  const { error } = await sb.storage.from('store-media').upload(path, file, { upsert: false });
  if (error) throw error;
  return sb.storage.from('store-media').getPublicUrl(path).data.publicUrl;
}

document.getElementById('product-form').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const imageUrl = await uploadMedia(document.getElementById('p-image'), 'products');
    const newProduct = {
      name: document.getElementById('p-name').value.trim(),
      category: document.getElementById('p-category').value,
      price: parseFloat(document.getElementById('p-price').value),
      unit: document.getElementById('p-unit').value.trim(),
      image_url: imageUrl || 'images/logo.png'
    };

    const { error } = await sb.from('products').insert([newProduct]);
    if (error) throw error;

    e.target.reset();
    await loadAllData();
    alert('تمت إضافة المنتج وحفظه في السحابة بنجاح');
  } catch (err) {
    alert('حدث خطأ أثناء إضافة المنتج: ' + err.message);
  }
});

document.getElementById('offer-form').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const imageUrl = await uploadMedia(document.getElementById('o-image'), 'offers');
    const newOffer = {
      title: document.getElementById('o-title').value.trim(),
      description: document.getElementById('o-desc').value.trim(),
      days: document.getElementById('o-days').value.trim(),
      image_url: imageUrl || 'images/logo.png'
    };

    const { error } = await sb.from('offers').insert([newOffer]);
    if (error) throw error;

    e.target.reset();
    await loadAllData();
    alert('تمت إضافة العرض وحفظه في السحابة بنجاح');
  } catch (err) {
    alert('حدث خطأ أثناء إضافة العرض: ' + err.message);
  }
});

document.getElementById('settings-form').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const phone = document.getElementById('s-phone').value.trim();
    const logoUrl = await uploadMedia(document.getElementById('s-logo'), 'logos');

    const payload = { id: 1, whatsapp_number: phone };
    if (logoUrl) payload.logo_url = logoUrl;

    const { error } = await sb.from('store_settings').upsert(payload);
    if (error) throw error;

    await loadAllData();
    alert('تم حفظ الإعدادات في السحابة بنجاح');
  } catch (err) {
    alert('حدث خطأ أثناء حفظ الإعدادات: ' + err.message);
  }
});

async function deleteProduct(id) {
  const { error } = await sb.from('products').delete().eq('id', id);
  if (error) return alert('تعذر حذف المنتج: ' + error.message);
  await loadAllData();
}

async function deleteOffer(id) {
  const { error } = await sb.from('offers').delete().eq('id', id);
  if (error) return alert('تعذر حذف العرض: ' + error.message);
  await loadAllData();
}

function renderAdminLists() {
  document.getElementById('admin-products-list').innerHTML = products.map(p => `
    <div class="admin-item">
      <span><strong>${p.name}</strong> — ${p.category} (${p.price} ريال / ${p.unit})</span>
      <button class="delete-btn" onclick="deleteProduct(${p.id})">حذف</button>
    </div>
  `).join('');

  document.getElementById('admin-offers-list').innerHTML = offers.map(o => `
    <div class="admin-item">
      <span><strong>${o.title}</strong> — ${o.description || o.desc || ''}</span>
      <button class="delete-btn" onclick="deleteOffer(${o.id})">حذف</button>
    </div>
  `).join('');
}

// تشغيل أولي عند فتح الموقع
loadAllData();
async function resolveLogoForInvoice() {
  const candidates = [
    document.getElementById("site-logo"),
    document.querySelector(".logo img"),
    document.querySelector("header img"),
    document.querySelector("img[alt*='شعار']"),
    document.querySelector("img[alt*='logo' i]")
  ].filter(Boolean);

  for (const el of candidates) {
    const rawSrc = el.currentSrc || el.getAttribute("src") || el.src || "";
    if (!rawSrc) continue;
    if (rawSrc.startsWith("data:image/")) return rawSrc;

    try {
      const absUrl = new URL(rawSrc, window.location.origin).href;
      const res = await fetch(absUrl, { cache: "no-store" });
      if (res.ok) {
        const blob = await res.blob();
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (typeof dataUrl === "string" && dataUrl.startsWith("data:image/")) {
          return dataUrl;
        }
      }
    } catch {}

    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = new URL(rawSrc, window.location.origin).href;
      await new Promise((resolve, reject) => {
        if (img.complete && img.naturalWidth > 0) return resolve();
        img.onload = resolve;
        img.onerror = reject;
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || 200;
      canvas.height = img.naturalHeight || 200;
      canvas.getContext("2d").drawImage(img, 0, 0);
      return canvas.toDataURL("image/png");
    } catch {}

    return new URL(rawSrc, window.location.origin).href;
  }

  // لو الشعار SVG داخل الهيدر
  const svgEl = document.querySelector("header svg, .logo svg");
  if (svgEl) {
    const xml = new XMLSerializer().serializeToString(svgEl);
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  }

  return "";
}
