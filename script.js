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
let latestAdminOrders = [];

const PAYMENT_LABELS = {
  cod: 'الدفع عند الاستلام',
  bank_transfer: 'تحويل بنكي'
};

function getSelectedPaymentMethod() {
  const select = document.getElementById('payment-method');
  const value = select?.value === 'bank_transfer' ? 'bank_transfer' : 'cod';
  return {
    paymentMethod: value,
    paymentLabel: PAYMENT_LABELS[value]
  };
}

function toggleBankTransferBox() {
  const select = document.getElementById('payment-method');
  const box = document.getElementById('bank-transfer-box');
  if (!select || !box) return;
  box.style.display = select.value === 'bank_transfer' ? 'block' : 'none';
}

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
  if (isAuthenticated) {
    renderAdminLists();
    await renderAdminOrders();
  }
}

// ================= التنقل بين الصفحات =================
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + pageId).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === pageId));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (pageId === 'shop') renderProducts();
  if (pageId === 'offers') renderOffers();
  if (pageId === 'admin' && isAuthenticated) renderAdminOrders();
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
      <img src="${p.image_url || p.image || './logo.png'}" alt="${p.name}" />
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
      <img src="${o.image_url || o.image || './logo.png'}" alt="${o.title}" />
      <span>${o.title}</span>
    </div>
  `).join('');

  grid.innerHTML = offers.map(o => `
    <div class="offer-card">
      <img src="${o.image_url || o.image || './logo.png'}" alt="${o.title}" />
      <div class="card-body">
        <span class="card-cat">${o.days || 'عرض حصري'}</span>
        <h3>${o.title}</h3>
        <p>${o.description || o.desc || ''}</p>
      </div>
    </div>
  `).join('');
}

// ================= السلة =================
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

// ================= لوحة الإدارة ورفع الصور =================
async function openAdmin() {
  const { data: sessionData } = await sb.auth.getSession();
  if (sessionData?.session) {
    isAuthenticated = true;
    showPage('admin');
    renderAdminLists();
    await renderAdminOrders();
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
  await renderAdminOrders();
}

function switchAdminTab(tab, el) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  if (tab === 'orders') renderAdminOrders();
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
      image_url: imageUrl || './logo.png'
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
      image_url: imageUrl || './logo.png'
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

/* ================= الفواتير والطلبات والواتساب (ثلاجة الشيخ) ================= */
const ORDERS_STORAGE_KEY = 'sheikh_orders_history_v1';

function getSavedOrders() {
  try {
    return JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveOrderToHistory(order) {
  const orders = getSavedOrders();
  orders.unshift(order);
  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
}

async function saveOrderEverywhere(order) {
  saveOrderToHistory(order);

  try {
    const { error } = await sb.from('orders').insert([
      {
        order_number: order.orderNumber,
        date_str: order.dateStr,
        time_str: order.timeStr,
        customer_name: order.customerName,
        customer_address: order.customerAddress,
        phone: order.phone || '',
        payment_method: order.paymentMethod || 'cod',
        payment_label: order.paymentLabel || PAYMENT_LABELS.cod,
        total: Number(order.total) || 0,
        items: Array.isArray(order.items) ? order.items : []
      }
    ]);
    if (error) {
      console.error('خطأ في حفظ الطلب في Supabase:', error);
    }
  } catch (err) {
    console.error('تعذر الاتصال بـ Supabase لحفظ الطلب:', err);
  }
}

async function fetchAdminOrders() {
  const localOrders = getSavedOrders();

  try {
    const { data, error } = await sb
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error || !Array.isArray(data)) {
      return localOrders;
    }

    return data.map(row => ({
      orderNumber: row.order_number,
      dateStr: row.date_str,
      timeStr: row.time_str,
      customerName: row.customer_name,
      customerAddress: row.customer_address,
      phone: row.phone,
      paymentMethod: row.payment_method || 'cod',
      paymentLabel:
        row.payment_label || PAYMENT_LABELS[row.payment_method] || PAYMENT_LABELS.cod,
      total: Number(row.total) || 0,
      items: Array.isArray(row.items) ? row.items : []
    }));
  } catch {
    return localOrders;
  }
}

function getLogoDataUrlFromDom() {
  const img =
    document.getElementById('site-logo') ||
    document.querySelector('.logo img') ||
    document.querySelector('header img') ||
    document.querySelector("img[alt*='شعار']") ||
    document.querySelector("img[alt*='logo' i]");

  if (img && img.complete && img.naturalWidth > 0) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL('image/png');
    } catch {
      const src = img.currentSrc || img.getAttribute('src') || img.src || '';
      if (src) return new URL(src, window.location.origin).href;
    }
  }

  const svgEl = document.querySelector('header svg, .logo svg');
  if (svgEl) {
    const xml = new XMLSerializer().serializeToString(svgEl);
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  }

  return '';
}

async function waitForInvoiceImages(container) {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map(img => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise(resolve => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 2500);
      });
    })
  );
}

async function downloadInvoicePDF(order) {
  if (!order || typeof html2pdf === 'undefined') return;

  const brandRed = '#c81e1e';
  const brandRedSoft = '#fef2f2';
  const siteUrl = window.location.hostname || 'sheikh-222.vercel.app';
  const storeName =
    document.getElementById('store-title')?.textContent.trim() || 'ثلاجة الشيخ';
  const logoSrc = getLogoDataUrlFromDom();
  const phone =
    order.phone || document.getElementById('s-phone')?.value.trim() || whatsappNumber;

  const paymentMethod = order.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'cod';
  const paymentLabel = order.paymentLabel || PAYMENT_LABELS[paymentMethod];

  const paymentNoteHtml =
    paymentMethod === 'bank_transfer'
      ? `<div style="margin-top:12px; padding:10px 12px; border:1px solid #fecaca; background:${brandRedSoft}; border-radius:8px; font-size:13px;">
           <strong style="color:${brandRed};">ملاحظة التحويل البنكي:</strong> يرجى إرفاق إشعار التحويل عبر واتساب لتأكيد الطلب.
         </div>`
      : `<div style="margin-top:12px; padding:10px 12px; border:1px solid #e5e7eb; background:#f9fafb; border-radius:8px; font-size:13px;">
           <strong>الدفع عند الاستلام:</strong> يُدفع المبلغ للمندوب عند تسليم الطلب.
         </div>`;

  const rowsHtml = (order.items || [])
    .map((item, idx) => {
      const qty = Number(item.qty || item.quantity || 1);
      const price = Number(item.price) || 0;
      const subtotal = qty * price;
      return `
        <tr>
          <td style="border:1px solid #e5c4c4;padding:8px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #e5c4c4;padding:8px;">${item.name}</td>
          <td style="border:1px solid #e5c4c4;padding:8px;text-align:center;">${qty}</td>
          <td style="border:1px solid #e5c4c4;padding:8px;text-align:center;">${price}</td>
          <td style="border:1px solid #e5c4c4;padding:8px;text-align:center;">${subtotal}</td>
        </tr>
      `;
    })
    .join('');

  const invoiceDiv = document.createElement('div');
  invoiceDiv.dir = 'rtl';
  invoiceDiv.style.fontFamily = "'Tajawal', sans-serif";
  invoiceDiv.style.padding = '20px';
  invoiceDiv.style.color = '#1f2937';
  invoiceDiv.style.background = '#fff';

  invoiceDiv.innerHTML = `
    <div style="text-align:center; border-bottom:3px solid ${brandRed}; padding-bottom:15px; margin-bottom:20px;">
      ${
        logoSrc
          ? `<img src="${logoSrc}" alt="شعار ${storeName}" style="height:82px; width:auto; max-width:190px; object-fit:contain; margin:0 auto 10px; display:block;">`
          : ''
      }
      <h2 style="margin:0; color:${brandRed}; font-size:24px;">${storeName} للتجارة والتبريد</h2>
      <div style="margin-top:6px; font-size:13px; color:${brandRed}; font-weight:700;">
        الموقع الإلكتروني: ${siteUrl}
      </div>
      <p style="margin:8px 0 0; font-size:14px; background:${brandRedSoft}; color:${brandRed}; border:1px solid #fecaca; display:inline-block; padding:4px 14px; border-radius:20px; font-weight:bold;">
        فاتورة طلب إلكتروني
      </p>
    </div>

    <div style="display:flex; justify-content:space-between; margin-bottom:20px; font-size:14px; line-height:1.8;">
      <div>
        <strong style="color:${brandRed};">رقم الطلب:</strong> ${order.orderNumber}<br>
        <strong style="color:${brandRed};">التاريخ:</strong> ${order.dateStr}<br>
        <strong style="color:${brandRed};">الوقت:</strong> ${order.timeStr}
      </div>
      <div>
        <strong style="color:${brandRed};">العميل:</strong> ${order.customerName}<br>
        <strong style="color:${brandRed};">العنوان:</strong> ${order.customerAddress}<br>
        <strong style="color:${brandRed};">طريقة الدفع:</strong> ${paymentLabel}<br>
        <strong style="color:${brandRed};">المصدر:</strong> ${siteUrl}
      </div>
    </div>

    <table style="width:100%; border-collapse:collapse; font-size:14px; margin-bottom:20px;">
      <thead>
        <tr style="background:${brandRed}; color:#fff;">
          <th style="border:1px solid ${brandRed};padding:8px;">#</th>
          <th style="border:1px solid ${brandRed};padding:8px;text-align:right;">الصنف</th>
          <th style="border:1px solid ${brandRed};padding:8px;">الكمية</th>
          <th style="border:1px solid ${brandRed};padding:8px;">السعر</th>
          <th style="border:1px solid ${brandRed};padding:8px;">الإجمالي</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="text-align:left; font-size:18px; font-weight:bold; color:${brandRed}; background:${brandRedSoft}; border:1px solid #fecaca; padding:10px 14px; border-radius:8px; margin-top:10px;">
      الإجمالي الكلي: ${order.total} ريال
    </div>

    ${paymentNoteHtml}

    <div style="text-align:center; margin-top:26px; font-size:12px; color:#555; border-top:1px dashed ${brandRed}; padding-top:10px;">
      شكراً لتسوقكم من ${storeName} للتجارة والتبريد (${siteUrl}) — للتواصل: ${phone}
    </div>
  `;

  document.body.appendChild(invoiceDiv);
  try {
    await waitForInvoiceImages(invoiceDiv);
    await html2pdf()
      .set({
        margin: 10,
        filename: `فاتورة_${order.orderNumber}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      })
      .from(invoiceDiv)
      .save();
  } finally {
    document.body.removeChild(invoiceDiv);
  }
}

async function renderAdminOrders() {
  const container = document.getElementById('admin-orders-list');
  if (!container) return;

  const orders = await fetchAdminOrders();
  latestAdminOrders = orders;

  if (!orders.length) {
    container.innerHTML = `<p>لا توجد طلبات محفوظة بعد.</p>`;
    return;
  }

  container.innerHTML = orders
    .map(
      o => `
      <div class="order-card">
        <div class="order-card-meta">
          <strong>رقم الطلب:</strong> ${o.orderNumber} | <strong>الإجمالي:</strong> ${o.total} ريال<br>
          <strong>العميل:</strong> ${o.customerName} — ${o.customerAddress}<br>
          <strong>طريقة الدفع:</strong> ${o.paymentLabel || PAYMENT_LABELS.cod}<br>
          <small>${o.dateStr || ''} - ${o.timeStr || ''}</small>
        </div>
        <div class="order-card-actions">
          <button type="button" class="btn-primary" onclick="reprintOrderInvoice('${o.orderNumber}')">📄 طباعة / PDF</button>
        </div>
      </div>
    `
    )
    .join('');
}

function reprintOrderInvoice(orderNumber) {
  const order =
    latestAdminOrders.find(o => o.orderNumber === orderNumber) ||
    getSavedOrders().find(o => o.orderNumber === orderNumber);
  if (order) downloadInvoicePDF(order);
}

async function sendToWhatsApp() {
  if (!Array.isArray(cart) || cart.length === 0) {
    alert('السلة فارغة! أضف منتجات أولاً.');
    return;
  }

  const customerName = document.getElementById('customer-name')?.value.trim() || 'عميل';
  const customerAddress = document.getElementById('customer-address')?.value.trim() || 'غير محدد';
  const phone = document.getElementById('s-phone')?.value.trim() || whatsappNumber;
  const siteUrl = window.location.hostname || 'sheikh-222.vercel.app';
  const { paymentMethod, paymentLabel } = getSelectedPaymentMethod();

  const now = new Date();
  const orderNumber =
    'SH-' +
    now.getFullYear().toString().slice(-2) +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') +
    '-' +
    Math.floor(1000 + Math.random() * 9000);

  const dateStr = now.toLocaleDateString('ar-YE');
  const timeStr = now.toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' });

  let total = 0;
  let whatsappItems = '';
  const itemsSnapshot = cart.map(item => {
    const qty = Number(item.qty || item.quantity || 1);
    const price = Number(item.price) || 0;
    const subtotal = qty * price;
    total += subtotal;
    whatsappItems += `- ${item.name} (${qty}) = ${subtotal} ريال%0A`;
    return { ...item, qty, price };
  });

  const orderRecord = {
    orderNumber,
    dateStr,
    timeStr,
    customerName,
    customerAddress,
    phone,
    paymentMethod,
    paymentLabel,
    total,
    items: itemsSnapshot
  };

  await saveOrderEverywhere(orderRecord);
  await downloadInvoicePDF(orderRecord);

  const msg =
    `*طلب إلكتروني جديد - ثلاجة الشيخ*%0A` +
    `الموقع: ${siteUrl}%0A` +
    `رقم الطلب: *${orderNumber}*%0A` +
    `التاريخ: ${dateStr} | الوقت: ${timeStr}%0A` +
    `----------------------%0A` +
    `الاسم: ${customerName}%0A` +
    `العنوان: ${customerAddress}%0A` +
    `طريقة الدفع: ${paymentLabel}%0A` +
    `----------------------%0A` +
    `${whatsappItems}` +
    `----------------------%0A` +
    `*الإجمالي: ${total} ريال*%0A` +
    `(تم تحميل الفاتورة PDF على الجهاز)`;

  window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
}

document.addEventListener('DOMContentLoaded', () => {
  const paymentSelect = document.getElementById('payment-method');
  if (paymentSelect) {
    paymentSelect.addEventListener('change', toggleBankTransferBox);
    toggleBankTransferBox();
  }
  renderAdminOrders();
});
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
let latestAdminOrders = [];

const PAYMENT_LABELS = {
  cod: 'الدفع عند الاستلام',
  bank_transfer: 'تحويل بنكي'
};

function getSelectedPaymentMethod() {
  const select = document.getElementById('payment-method');
  const value = select?.value === 'bank_transfer' ? 'bank_transfer' : 'cod';
  return {
    paymentMethod: value,
    paymentLabel: PAYMENT_LABELS[value]
  };
}

function toggleBankTransferBox() {
  const select = document.getElementById('payment-method');
  const box = document.getElementById('bank-transfer-box');
  if (!select || !box) return;
  box.style.display = select.value === 'bank_transfer' ? 'block' : 'none';
}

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
  if (isAuthenticated) {
    renderAdminLists();
    await renderAdminOrders();
  }
}

// ================= التنقل بين الصفحات =================
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + pageId).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === pageId));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (pageId === 'shop') renderProducts();
  if (pageId === 'offers') renderOffers();
  if (pageId === 'admin' && isAuthenticated) renderAdminOrders();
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
      <img src="${p.image_url || p.image || './logo.png'}" alt="${p.name}" />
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
      <img src="${o.image_url || o.image || './logo.png'}" alt="${o.title}" />
      <span>${o.title}</span>
    </div>
  `).join('');

  grid.innerHTML = offers.map(o => `
    <div class="offer-card">
      <img src="${o.image_url || o.image || './logo.png'}" alt="${o.title}" />
      <div class="card-body">
        <span class="card-cat">${o.days || 'عرض حصري'}</span>
        <h3>${o.title}</h3>
        <p>${o.description || o.desc || ''}</p>
      </div>
    </div>
  `).join('');
}

// ================= السلة =================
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

// ================= لوحة الإدارة ورفع الصور =================
async function openAdmin() {
  const { data: sessionData } = await sb.auth.getSession();
  if (sessionData?.session) {
    isAuthenticated = true;
    showPage('admin');
    renderAdminLists();
    await renderAdminOrders();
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
  await renderAdminOrders();
}

function switchAdminTab(tab, el) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  if (tab === 'orders') renderAdminOrders();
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
      image_url: imageUrl || './logo.png'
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
      image_url: imageUrl || './logo.png'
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

/* ================= الفواتير والطلبات والواتساب (ثلاجة الشيخ) ================= */
const ORDERS_STORAGE_KEY = 'sheikh_orders_history_v1';

function getSavedOrders() {
  try {
    return JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveOrderToHistory(order) {
  const orders = getSavedOrders();
  orders.unshift(order);
  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
}

async function saveOrderEverywhere(order) {
  saveOrderToHistory(order);

  try {
    const { error } = await sb.from('orders').insert([
      {
        order_number: order.orderNumber,
        date_str: order.dateStr,
        time_str: order.timeStr,
        customer_name: order.customerName,
        customer_address: order.customerAddress,
        phone: order.phone || '',
        payment_method: order.paymentMethod || 'cod',
        payment_label: order.paymentLabel || PAYMENT_LABELS.cod,
        total: Number(order.total) || 0,
        items: Array.isArray(order.items) ? order.items : []
      }
    ]);
    if (error) {
      console.error('خطأ في حفظ الطلب في Supabase:', error);
    }
  } catch (err) {
    console.error('تعذر الاتصال بـ Supabase لحفظ الطلب:', err);
  }
}

async function fetchAdminOrders() {
  const localOrders = getSavedOrders();

  try {
    const { data, error } = await sb
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error || !Array.isArray(data)) {
      return localOrders;
    }

    return data.map(row => ({
      orderNumber: row.order_number,
      dateStr: row.date_str,
      timeStr: row.time_str,
      customerName: row.customer_name,
      customerAddress: row.customer_address,
      phone: row.phone,
      paymentMethod: row.payment_method || 'cod',
      paymentLabel:
        row.payment_label || PAYMENT_LABELS[row.payment_method] || PAYMENT_LABELS.cod,
      total: Number(row.total) || 0,
      items: Array.isArray(row.items) ? row.items : []
    }));
  } catch {
    return localOrders;
  }
}

function getLogoDataUrlFromDom() {
  const img =
    document.getElementById('site-logo') ||
    document.querySelector('.logo img') ||
    document.querySelector('header img') ||
    document.querySelector("img[alt*='شعار']") ||
    document.querySelector("img[alt*='logo' i]");

  if (img && img.complete && img.naturalWidth > 0) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL('image/png');
    } catch {
      const src = img.currentSrc || img.getAttribute('src') || img.src || '';
      if (src) return new URL(src, window.location.origin).href;
    }
  }

  const svgEl = document.querySelector('header svg, .logo svg');
  if (svgEl) {
    const xml = new XMLSerializer().serializeToString(svgEl);
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  }

  return '';
}

async function waitForInvoiceImages(container) {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map(img => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise(resolve => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 2500);
      });
    })
  );
}

async function downloadInvoicePDF(order) {
  if (!order || typeof html2pdf === 'undefined') return;

  const brandRed = '#c81e1e';
  const brandRedSoft = '#fef2f2';
  const siteUrl = window.location.hostname || 'sheikh-222.vercel.app';
  const storeName =
    document.getElementById('store-title')?.textContent.trim() || 'ثلاجة الشيخ';
  const logoSrc = getLogoDataUrlFromDom();
  const phone =
    order.phone || document.getElementById('s-phone')?.value.trim() || whatsappNumber;

  const paymentMethod = order.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'cod';
  const paymentLabel = order.paymentLabel || PAYMENT_LABELS[paymentMethod];

  const paymentNoteHtml =
    paymentMethod === 'bank_transfer'
      ? `<div style="margin-top:12px; padding:10px 12px; border:1px solid #fecaca; background:${brandRedSoft}; border-radius:8px; font-size:13px;">
           <strong style="color:${brandRed};">ملاحظة التحويل البنكي:</strong> يرجى إرفاق إشعار التحويل عبر واتساب لتأكيد الطلب.
         </div>`
      : `<div style="margin-top:12px; padding:10px 12px; border:1px solid #e5e7eb; background:#f9fafb; border-radius:8px; font-size:13px;">
           <strong>الدفع عند الاستلام:</strong> يُدفع المبلغ للمندوب عند تسليم الطلب.
         </div>`;

  const rowsHtml = (order.items || [])
    .map((item, idx) => {
      const qty = Number(item.qty || item.quantity || 1);
      const price = Number(item.price) || 0;
      const subtotal = qty * price;
      return `
        <tr>
          <td style="border:1px solid #e5c4c4;padding:8px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #e5c4c4;padding:8px;">${item.name}</td>
          <td style="border:1px solid #e5c4c4;padding:8px;text-align:center;">${qty}</td>
          <td style="border:1px solid #e5c4c4;padding:8px;text-align:center;">${price}</td>
          <td style="border:1px solid #e5c4c4;padding:8px;text-align:center;">${subtotal}</td>
        </tr>
      `;
    })
    .join('');

  const invoiceDiv = document.createElement('div');
  invoiceDiv.dir = 'rtl';
  invoiceDiv.style.fontFamily = "'Tajawal', sans-serif";
  invoiceDiv.style.padding = '20px';
  invoiceDiv.style.color = '#1f2937';
  invoiceDiv.style.background = '#fff';

  invoiceDiv.innerHTML = `
    <div style="text-align:center; border-bottom:3px solid ${brandRed}; padding-bottom:15px; margin-bottom:20px;">
      ${
        logoSrc
          ? `<img src="${logoSrc}" alt="شعار ${storeName}" style="height:82px; width:auto; max-width:190px; object-fit:contain; margin:0 auto 10px; display:block;">`
          : ''
      }
      <h2 style="margin:0; color:${brandRed}; font-size:24px;">${storeName} للتجارة والتبريد</h2>
      <div style="margin-top:6px; font-size:13px; color:${brandRed}; font-weight:700;">
        الموقع الإلكتروني: ${siteUrl}
      </div>
      <p style="margin:8px 0 0; font-size:14px; background:${brandRedSoft}; color:${brandRed}; border:1px solid #fecaca; display:inline-block; padding:4px 14px; border-radius:20px; font-weight:bold;">
        فاتورة طلب إلكتروني
      </p>
    </div>

    <div style="display:flex; justify-content:space-between; margin-bottom:20px; font-size:14px; line-height:1.8;">
      <div>
        <strong style="color:${brandRed};">رقم الطلب:</strong> ${order.orderNumber}<br>
        <strong style="color:${brandRed};">التاريخ:</strong> ${order.dateStr}<br>
        <strong style="color:${brandRed};">الوقت:</strong> ${order.timeStr}
      </div>
      <div>
        <strong style="color:${brandRed};">العميل:</strong> ${order.customerName}<br>
        <strong style="color:${brandRed};">العنوان:</strong> ${order.customerAddress}<br>
        <strong style="color:${brandRed};">طريقة الدفع:</strong> ${paymentLabel}<br>
        <strong style="color:${brandRed};">المصدر:</strong> ${siteUrl}
      </div>
    </div>

    <table style="width:100%; border-collapse:collapse; font-size:14px; margin-bottom:20px;">
      <thead>
        <tr style="background:${brandRed}; color:#fff;">
          <th style="border:1px solid ${brandRed};padding:8px;">#</th>
          <th style="border:1px solid ${brandRed};padding:8px;text-align:right;">الصنف</th>
          <th style="border:1px solid ${brandRed};padding:8px;">الكمية</th>
          <th style="border:1px solid ${brandRed};padding:8px;">السعر</th>
          <th style="border:1px solid ${brandRed};padding:8px;">الإجمالي</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="text-align:left; font-size:18px; font-weight:bold; color:${brandRed}; background:${brandRedSoft}; border:1px solid #fecaca; padding:10px 14px; border-radius:8px; margin-top:10px;">
      الإجمالي الكلي: ${order.total} ريال
    </div>

    ${paymentNoteHtml}

    <div style="text-align:center; margin-top:26px; font-size:12px; color:#555; border-top:1px dashed ${brandRed}; padding-top:10px;">
      شكراً لتسوقكم من ${storeName} للتجارة والتبريد (${siteUrl}) — للتواصل: ${phone}
    </div>
  `;

  document.body.appendChild(invoiceDiv);
  try {
    await waitForInvoiceImages(invoiceDiv);
    await html2pdf()
      .set({
        margin: 10,
        filename: `فاتورة_${order.orderNumber}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      })
      .from(invoiceDiv)
      .save();
  } finally {
    document.body.removeChild(invoiceDiv);
  }
}

async function renderAdminOrders() {
  const container = document.getElementById('admin-orders-list');
  if (!container) return;

  const orders = await fetchAdminOrders();
  latestAdminOrders = orders;

  if (!orders.length) {
    container.innerHTML = `<p>لا توجد طلبات محفوظة بعد.</p>`;
    return;
  }

  container.innerHTML = orders
    .map(
      o => `
      <div class="order-card">
        <div class="order-card-meta">
          <strong>رقم الطلب:</strong> ${o.orderNumber} | <strong>الإجمالي:</strong> ${o.total} ريال<br>
          <strong>العميل:</strong> ${o.customerName} — ${o.customerAddress}<br>
          <strong>طريقة الدفع:</strong> ${o.paymentLabel || PAYMENT_LABELS.cod}<br>
          <small>${o.dateStr || ''} - ${o.timeStr || ''}</small>
        </div>
        <div class="order-card-actions">
          <button type="button" class="btn-primary" onclick="reprintOrderInvoice('${o.orderNumber}')">📄 طباعة / PDF</button>
        </div>
      </div>
    `
    )
    .join('');
}

function reprintOrderInvoice(orderNumber) {
  const order =
    latestAdminOrders.find(o => o.orderNumber === orderNumber) ||
    getSavedOrders().find(o => o.orderNumber === orderNumber);
  if (order) downloadInvoicePDF(order);
}

async function sendToWhatsApp() {
  if (!Array.isArray(cart) || cart.length === 0) {
    alert('السلة فارغة! أضف منتجات أولاً.');
    return;
  }

  const customerName = document.getElementById('customer-name')?.value.trim() || 'عميل';
  const customerAddress = document.getElementById('customer-address')?.value.trim() || 'غير محدد';
  const phone = document.getElementById('s-phone')?.value.trim() || whatsappNumber;
  const siteUrl = window.location.hostname || 'sheikh-222.vercel.app';
  const { paymentMethod, paymentLabel } = getSelectedPaymentMethod();

  const now = new Date();
  const orderNumber =
    'SH-' +
    now.getFullYear().toString().slice(-2) +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') +
    '-' +
    Math.floor(1000 + Math.random() * 9000);

  const dateStr = now.toLocaleDateString('ar-YE');
  const timeStr = now.toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' });

  let total = 0;
  let whatsappItems = '';
  const itemsSnapshot = cart.map(item => {
    const qty = Number(item.qty || item.quantity || 1);
    const price = Number(item.price) || 0;
    const subtotal = qty * price;
    total += subtotal;
    whatsappItems += `- ${item.name} (${qty}) = ${subtotal} ريال%0A`;
    return { ...item, qty, price };
  });

  const orderRecord = {
    orderNumber,
    dateStr,
    timeStr,
    customerName,
    customerAddress,
    phone,
    paymentMethod,
    paymentLabel,
    total,
    items: itemsSnapshot
  };

  await saveOrderEverywhere(orderRecord);
  await downloadInvoicePDF(orderRecord);

  const msg =
    `*طلب إلكتروني جديد - ثلاجة الشيخ*%0A` +
    `الموقع: ${siteUrl}%0A` +
    `رقم الطلب: *${orderNumber}*%0A` +
    `التاريخ: ${dateStr} | الوقت: ${timeStr}%0A` +
    `----------------------%0A` +
    `الاسم: ${customerName}%0A` +
    `العنوان: ${customerAddress}%0A` +
    `طريقة الدفع: ${paymentLabel}%0A` +
    `----------------------%0A` +
    `${whatsappItems}` +
    `----------------------%0A` +
    `*الإجمالي: ${total} ريال*%0A` +
    `(تم تحميل الفاتورة PDF على الجهاز)`;

  window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
}

document.addEventListener('DOMContentLoaded', () => {
  const paymentSelect = document.getElementById('payment-method');
  if (paymentSelect) {
    paymentSelect.addEventListener('change', toggleBankTransferBox);
    toggleBankTransferBox();
  }
  renderAdminOrders();
});
