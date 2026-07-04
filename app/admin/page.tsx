'use client';
// app/admin/page.tsx — JhanaSona Admin Dashboard
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Product { id: string; name: string; description: string; price: number; category: string; imageUrl: string; rating: number; reviewCount: number; isEcoFriendly: boolean; ecoLabel: string; stock: number; }
interface BlogPost { id: string; title: string; excerpt: string; content: string; author: string; date: string; imageUrl: string; category: string; readTimeMinutes: number; published: boolean; pushedToApp: boolean; pushedAt: string | null; }
interface Banner { id: string; title: string; subtitle: string; imageUrl: string; ctaText: string; ctaLink: string; order: number; active: boolean; pushedToApp: boolean; pushedAt: string | null; }
interface Tree { id: string; name: string; species: string; location: string; adoptionPrice: number; originalPrice: number; description: string; age: number; height: string; co2PerYear: number; imageUrl: string; isAdopted: boolean; adopterName: string | null; adopterEmail: string | null; stock: number; }
interface Stats { totalProducts: number; lowStockProducts: number; totalBlogs: number; publishedBlogs: number; blogsPushedToApp: number; totalBanners: number; activeBanners: number; bannersPushedToApp: number; totalOrders: number; revenue: number; totalTrees: number; adoptedTrees: number; }

type Tab = 'dashboard' | 'inventory' | 'banners' | 'blogs' | 'trees';

// ─── Hook: admin auth ────────────────────────────────────────────────────────
function useAdmin() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const router = useRouter();
  useEffect(() => {
    const t = localStorage.getItem('admin_token');
    const u = localStorage.getItem('admin_user');
    if (!t) { router.push('/login'); return; }
    setToken(t);
    if (u) setUser(JSON.parse(u));
  }, [router]);
  return { token, user };
}

// ─── Toast component ─────────────────────────────────────────────────────────
function Toast({ message, type, onClose }: { message: string; type: 'success' | 'error' | 'info'; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  return <div className={`toast toast-${type}`}>{icons[type]} {message}</div>;
}

// ─── Main Admin Page ─────────────────────────────────────────────────────────
export default function AdminPage() {
  const { token, user } = useAdmin();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [trees, setTrees] = useState<Tree[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => setToast({ message, type }), []);
  const authH = useCallback(() => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }), [token]);

  const fetchAll = useCallback(async () => {
    if (!token) return;
    const h = authH();
    const ts = Date.now();
    try {
      const [sR, pR, bR, bnR, tR] = await Promise.all([
        fetch(`/api/stats?t=${ts}`, { headers: h }),
        fetch(`/api/products?t=${ts}`, { headers: h }),
        fetch(`/api/blogs?all=true&t=${ts}`, { headers: h }),
        fetch(`/api/banners?t=${ts}`, { headers: h }),
        fetch(`/api/trees?t=${ts}`, { headers: h }),
      ]);
      const [s, p, b, bn, t] = await Promise.all([sR.json(), pR.json(), bR.json(), bnR.json(), tR.json()]);
      if (s.success) setStats(s.data);
      if (p.success) setProducts(p.data);
      if (b.success) setBlogs(b.data);
      if (bn.success) setBanners(bn.data);
      if (t.success) setTrees(t.data);
    } catch (err) { console.error('Fetch error:', err); }
  }, [token, authH]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const logout = () => { localStorage.removeItem('admin_token'); localStorage.removeItem('admin_user'); window.location.href = '/login'; };
  if (!token) return null;

  const tabTitles: Record<Tab, string> = {
    dashboard: 'Dashboard', inventory: 'Inventory Management',
    banners: 'App Banner Manager', blogs: 'Blog Manager', trees: 'Tree Adoption Manager',
  };

  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <div className="sidebar-logo"><div className="sidebar-logo-text">Jhana<span>Sona</span></div><div className="sidebar-logo-sub">Admin Panel</div></div>
        <div className="sidebar-nav" style={{ paddingTop: '0.75rem' }}>
          <div className="sidebar-section-label">Overview</div>
          <button className={`nav-item ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}><span className="nav-icon">📊</span> Dashboard</button>
          <div className="sidebar-section-label" style={{ marginTop: '0.5rem' }}>App Management</div>
          <button className={`nav-item ${tab === 'inventory' ? 'active' : ''}`} onClick={() => setTab('inventory')}><span className="nav-icon">📦</span> Inventory {stats && stats.lowStockProducts > 0 && <span className="nav-item-badge">{stats.lowStockProducts}</span>}</button>
          <button className={`nav-item ${tab === 'trees' ? 'active' : ''}`} onClick={() => setTab('trees')}><span className="nav-icon">🌳</span> Trees</button>
          <button className={`nav-item ${tab === 'banners' ? 'active' : ''}`} onClick={() => setTab('banners')}><span className="nav-icon">🖼️</span> App Banners</button>
          <button className={`nav-item ${tab === 'blogs' ? 'active' : ''}`} onClick={() => setTab('blogs')}><span className="nav-icon">📝</span> Blog Posts</button>
          <a href="/admin/overlays" style={{display:"flex",alignItems:"center",gap:8,padding:"10px 16px",borderRadius:8,textDecoration:"none",color:"#166534",fontWeight:600,fontSize:14}} className="nav-item"><span>🎯</span> Offer Overlays</a>
          <button className="nav-item" onClick={() => window.location.href = '/admin/notifications'}><span className="nav-icon">🔔</span> Notifications</button>
        </div>
        <div className="sidebar-footer">
          <div className="sidebar-user"><div className="sidebar-avatar">{user?.name?.[0]?.toUpperCase() || 'A'}</div><div><div className="sidebar-user-name">{user?.name || 'Admin'}</div><div className="sidebar-user-role">{user?.email}</div></div></div>
          <button className="nav-item" style={{ marginTop: '0.25rem' }} onClick={logout}><span className="nav-icon">🚪</span> Sign Out</button>
        </div>
      </aside>

      <div className="main-content">
        <div className="topbar"><span className="topbar-title">{tabTitles[tab]}</span><div className="topbar-right"><span style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{user?.email}</span></div></div>
        <div className="page-body">
          {tab === 'dashboard' && stats && <DashboardTab stats={stats} setTab={setTab} />}
          {tab === 'inventory' && <InventoryTab products={products} token={token} showToast={showToast} onRefresh={fetchAll} />}
          {tab === 'banners' && <BannersTab banners={banners} token={token} showToast={showToast} onRefresh={fetchAll} />}
          {tab === 'blogs' && <BlogsTab blogs={blogs} token={token} showToast={showToast} onRefresh={fetchAll} />}
          {tab === 'trees' && <TreesTab trees={trees} token={token} showToast={showToast} onRefresh={fetchAll} />}
        </div>
      </div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}

// ─── DASHBOARD TAB ───────────────────────────────────────────────────────────
function DashboardTab({ stats, setTab }: { stats: Stats; setTab: (t: Tab) => void }) {
  const statItems = [
    { icon: '📦', label: 'Total Products', value: stats.totalProducts, sub: stats.lowStockProducts > 0 ? `⚠️ ${stats.lowStockProducts} low stock` : 'All stocked', alert: stats.lowStockProducts > 0 },
    { icon: '🖼️', label: 'App Banners', value: stats.activeBanners, sub: `${stats.bannersPushedToApp} pushed to app` },
    { icon: '📝', label: 'Blog Posts', value: stats.totalBlogs, sub: `${stats.blogsPushedToApp} pushed to app` },
    { icon: '🌳', label: 'Total Trees', value: stats.totalTrees, sub: `${stats.adoptedTrees} adopted` },
    { icon: '📦', label: 'Orders', value: stats.totalOrders, sub: stats.revenue > 0 ? `₹${stats.revenue.toFixed(0)}` : '0 revenue' },
  ];
  const quickActions = [
    { icon: '📦', title: 'Inventory', desc: 'Update stock & images', tab: 'inventory' as Tab, color: '#2d6a4f' },
    { icon: '🌳', title: 'Tree Manager', desc: 'Manage tree adoptions', tab: 'trees' as Tab, color: '#004d40' },
    { icon: '🖼️', title: 'App Banners', desc: 'Edit banner slides', tab: 'banners' as Tab, color: '#1a3a2a' },
    { icon: '📝', title: 'Blog Manager', desc: 'Write & push blog posts', tab: 'blogs' as Tab, color: '#8b6914' },
  ];
  return (
    <>
      <div className="page-header"><h1 className="page-title">Dashboard</h1><p className="page-subtitle">Overview of JhanaSona</p></div>
      <div className="stats-grid">{statItems.map(s => (<div key={s.label} className="stat-card"><div className="stat-icon">{s.icon}</div><div className="stat-label">{s.label}</div><div className="stat-value">{s.value}</div><div className="stat-sub" style={s.alert ? { color: '#dc2626', fontWeight: 600 } : {}}>{s.sub}</div></div>))}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem', marginTop: '2rem' }}>
        {quickActions.map(a => (<button key={a.tab} onClick={() => setTab(a.tab)} style={{ background: a.color, borderRadius: '12px', padding: '1.5rem', border: 'none', cursor: 'pointer', textAlign: 'left', color: '#fff' }}><div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>{a.icon}</div><div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>{a.title}</div><div style={{ fontSize: '0.82rem', opacity: 0.8 }}>{a.desc}</div></button>))}
      </div>
    </>
  );
}

// ─── INVENTORY TAB ───────────────────────────────────────────────────────────
function InventoryTab({ products, token, showToast, onRefresh }: { products: Product[]; token: string; showToast: (msg: string, type?: any) => void; onRefresh: () => void; }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [stockValues, setStockValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [modal, setModal] = useState<Product | null>(null);
  const [productEditModal, setProductEditModal] = useState<{ type: 'add' | 'edit'; product?: Product } | null>(null);
  const [search, setSearch] = useState('');
  const filtered = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const saveStock = async (product: Product) => {
    setSaving(product.id);
    const stock = Number(stockValues[product.id] ?? product.stock);
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ stock })
      });
      const data = await res.json();
      if (data.success) {
        showToast(`✅ Updated`);
        setEditing(null);
        onRefresh();
      }
      else {
        showToast(data.error || 'Failed', 'error');
      }
    } catch (err: any) {
      showToast('Update error', 'error');
    }
    setSaving(null);
  };

  return (
    <>
      <div className="page-header"><h1 className="page-title">Inventory</h1><button className="btn btn-primary" onClick={() => setProductEditModal({ type: 'add' })}>+ Add Product</button></div>
      <div style={{ marginBottom: '1rem' }}><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." className="form-input" style={{ maxWidth: 300 }} /></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Product</th><th>Original Price</th><th>Offer Price</th><th>Stock</th><th>Actions</th></tr></thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id}>
                <td><div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><img src={p.imageUrl} style={{ width: 40, height: 40, borderRadius: 4 }} />{p.name}</div></td>
                <td style={{ textDecoration: p.originalPrice > p.price ? 'line-through' : 'none', opacity: 0.6 }}>₹{p.originalPrice || p.price}</td>
                <td style={{ color: p.originalPrice > p.price ? 'var(--green-mid)' : 'inherit', fontWeight: 700 }}>₹{p.price}</td>
                <td>{editing === p.id ? <input type="number" className="stock-input" value={stockValues[p.id] ?? p.stock} onChange={e => setStockValues({ ...stockValues, [p.id]: e.target.value })} /> : p.stock}</td>
                <td>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    {editing === p.id ? <><button className="btn btn-primary btn-sm" onClick={() => saveStock(p)}>{saving === p.id ? '...' : 'Save'}</button><button className="btn btn-outline btn-sm" onClick={() => setEditing(null)}>X</button></> :
                    <><button className="btn btn-outline btn-xs" onClick={() => setProductEditModal({ type: 'edit', product: p })}>Edit</button><button className="btn btn-primary btn-xs" onClick={() => setEditing(p.id)}>Qty</button></>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {modal && <ImageUpdateModal product={modal} token={token} onClose={() => setModal(null)} onSave={() => setModal(null)} showToast={showToast} onRefresh={onRefresh} />}
      {productEditModal && <ProductModal mode={productEditModal.type} product={productEditModal.product} token={token} onClose={() => setProductEditModal(null)} onSave={() => { setProductEditModal(null); onRefresh(); }} showToast={showToast} />}
    </>
  );
}

// ─── TREES TAB ───────────────────────────────────────────────────────────────
function TreesTab({ trees, token, showToast, onRefresh }: { trees: Tree[]; token: string; showToast: (msg: string, type?: any) => void; onRefresh: () => void; }) {
  const [modal, setModal] = useState<{ type: 'add' | 'edit'; tree?: Tree } | null>(null);
  const [editingTree, setEditingTree] = useState<string | null>(null);
  const [treeStockValues, setTreeStockValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const deleteTree = async (id: string) => {
    if (!confirm('Delete this tree?')) return;
    try {
      const res = await fetch(`/api/trees/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
      if ((await res.json()).success) { showToast('Deleted'); onRefresh(); }
    } catch (err) { showToast('Error', 'error'); }
  };

  const saveTreeStock = async (tree: Tree) => {
    setSaving(tree.id);
    const stock = Number(treeStockValues[tree.id] ?? tree.stock);
    try {
      const res = await fetch(`/api/trees/${tree.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ stock })
      });
      if ((await res.json()).success) {
        showToast(`✅ Updated`);
        setEditingTree(null);
        onRefresh();
      }
    } catch (err) { showToast('Error', 'error'); }
    setSaving(null);
  };

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Trees Adoption Manager</h1>
        <button className="btn btn-primary" onClick={() => setModal({ type: 'add' })}>+ Add Heritage Tree</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tree</th>
              <th>Location</th>
              <th>Quantity</th>
              <th>Original Price</th>
              <th>Offer Price</th>
              <th>CO2 Absorbed</th>
              <th>Longevity</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {trees.map(t => (
              <tr key={t.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <img src={t.imageUrl} style={{ width: 40, height: 40, borderRadius: 4, objectFit: 'cover' }} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{t.name}</div>
                      <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>{t.species}</div>
                    </div>
                  </div>
                </td>
                <td>{t.location}</td>
                <td>
                  {editingTree === t.id ? (
                    <input
                      type="number"
                      className="stock-input"
                      value={treeStockValues[t.id] ?? t.stock}
                      onChange={e => setTreeStockValues({ ...treeStockValues, [t.id]: e.target.value })}
                    />
                  ) : (
                    <span>{t.stock} available</span>
                  )}
                </td>
                <td style={{ textDecoration: t.originalPrice > t.adoptionPrice ? 'line-through' : 'none', opacity: 0.6 }}>₹{t.originalPrice || t.adoptionPrice}</td>
                <td style={{ color: t.originalPrice > t.adoptionPrice ? 'var(--green-mid)' : 'inherit', fontWeight: 700 }}>₹{t.adoptionPrice}</td>
                <td><span className="badge badge-green">{t.co2PerYear}kg</span></td>
                <td>{t.age} yrs</td>
                <td><span className={`badge ${t.isAdopted ? 'badge-pushed' : 'badge-green'}`}>{t.isAdopted ? 'Adopted' : 'Available'}</span></td>
                <td>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    {editingTree === t.id ? (
                      <button className="btn btn-primary btn-xs" onClick={() => saveTreeStock(t)}>
                        {saving === t.id ? '...' : 'Save'}
                      </button>
                    ) : (
                      <button className="btn btn-primary btn-xs" onClick={() => setEditingTree(t.id)}>Qty</button>
                    )}
                    <button className="btn btn-outline btn-xs" onClick={() => setModal({ type: 'edit', tree: t })}>Edit</button>
                    <button className="btn btn-danger btn-xs" onClick={() => deleteTree(t.id)}>✕</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {modal && <TreeModal mode={modal.type} tree={modal.tree} token={token} onClose={() => setModal(null)} onSave={() => { setModal(null); onRefresh(); showToast('Tree Saved'); }} />}
    </>
  );
}

// ─── BANNERS TAB ─────────────────────────────────────────────────────────────
function BannersTab({ banners, token, showToast, onRefresh }: { banners: Banner[]; token: string; showToast: (msg: string, type?: any) => void; onRefresh: () => void; }) {
  const [modal, setModal] = useState<{ type: 'add' | 'edit'; banner?: Banner } | null>(null);
  const push = async (id: string) => {
    const res = await fetch(`/api/banners/${id}/push`, { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
    if ((await res.json()).success) { showToast('Pushed'); onRefresh(); }
  };
  return (
    <>
      <div className="page-header"><h1 className="page-title">Banners</h1><button className="btn btn-primary" onClick={() => setModal({ type: 'add' })}>+ Add Banner</button></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
        {banners.map(b => (
          <div key={b.id} className="banner-card">
            <img src={b.imageUrl} style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: '8px 8px 0 0' }} />
            <div style={{ padding: '0.75rem' }}>
              <div style={{ fontWeight: 700 }}>{b.title}</div>
              <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem' }}>
                <button className="btn btn-outline btn-xs" onClick={() => setModal({ type: 'edit', banner: b })}>Edit</button>
                <button className="btn btn-gold btn-xs" onClick={() => push(b.id)}>Push</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {modal && <BannerModal mode={modal.type} banner={modal.banner} token={token} onClose={() => setModal(null)} onSave={() => { setModal(null); onRefresh(); showToast('Saved'); }} />}
    </>
  );
}

// ─── BLOGS TAB ───────────────────────────────────────────────────────────────
function BlogsTab({ blogs, token, showToast, onRefresh }: { blogs: BlogPost[]; token: string; showToast: (msg: string, type?: any) => void; onRefresh: () => void; }) {
  const [modal, setModal] = useState<{ type: 'add' | 'edit'; blog?: BlogPost } | null>(null);
  const push = async (id: string) => {
    const res = await fetch(`/api/blogs/${id}/push`, { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
    if ((await res.json()).success) { showToast('Pushed'); onRefresh(); }
  };
  return (
    <>
      <div className="page-header"><h1 className="page-title">Blogs</h1><button className="btn btn-primary" onClick={() => setModal({ type: 'add' })}>+ New Post</button></div>
      {blogs.map(b => (
        <div key={b.id} className="blog-row" style={{ display: 'flex', gap: '1rem', alignItems: 'center', background: '#fff', padding: '1rem', borderRadius: '8px', marginBottom: '0.5rem' }}>
          <img src={b.imageUrl} style={{ width: 60, height: 60, borderRadius: 4 }} />
          <div style={{ flex: 1 }}><div style={{ fontWeight: 700 }}>{b.title}</div><div style={{ fontSize: '0.8rem', opacity: 0.7 }}>{b.author}</div></div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button className="btn btn-outline btn-xs" onClick={() => setModal({ type: 'edit', blog: b })}>Edit</button>
            <button className="btn btn-gold btn-xs" onClick={() => push(b.id)}>Push</button>
          </div>
        </div>
      ))}
      {modal && <BlogModal mode={modal.type} blog={modal.blog} token={token} onClose={() => setModal(null)} onSave={() => { setModal(null); onRefresh(); showToast('Saved'); }} />}
    </>
  );
}

// ─── MODALS ──────────────────────────────────────────────────────────────────
function TreeModal({ mode, tree, token, onClose, onSave }: any) {
  const [form, setForm] = useState({
    name: tree?.name || '',
    species: tree?.species || '',
    location: tree?.location || '',
    adoptionPrice: tree?.adoptionPrice || '',
    originalPrice: tree?.originalPrice || '',
    description: tree?.description || '',
    age: tree?.age || '', // Longevity
    height: tree?.height || '',
    co2PerYear: tree?.co2PerYear || '',
    imageUrl: tree?.imageUrl || '',
    isAdopted: tree?.isAdopted ?? false
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const url = mode === 'edit' ? `/api/trees/${tree.id}` : '/api/trees';
      const res = await fetch(url, {
        method: mode === 'edit' ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (data.success) onSave();
    } catch (err) { console.error(err); }
    setSaving(null);
  };

  const set = (k: string, v: any) => setForm({ ...form, [k]: v });

  return (
    <div className="modal-overlay open" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 540 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{mode === 'add' ? 'Add Heritage Tree' : 'Edit Tree Details'}</h3>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
          <div className="form-group">
            <label className="form-label">Tree Name *</label>
            <input className="form-input" placeholder="e.g. Banyan Elder" value={form.name} onChange={e => set('name', e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Offer Price (₹) *</label><input className="form-input" type="number" value={form.adoptionPrice} onChange={e => set('adoptionPrice', e.target.value)} /></div>
            <div className="form-group"><label className="form-label">Real Value (₹)</label><input className="form-input" type="number" value={form.originalPrice} onChange={e => set('originalPrice', e.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Location *</label><input className="form-input" placeholder="e.g. Coorg" value={form.location} onChange={e => set('location', e.target.value)} /></div>
            <div className="form-group"><label className="form-label">Species</label><input className="form-input" placeholder="Species" value={form.species} onChange={e => set('species', e.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">CO2 Absorbed (kg/yr) *</label>
              <input className="form-input" type="number" placeholder="e.g. 50" value={form.co2PerYear} onChange={e => set('co2PerYear', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Longevity (Years) *</label>
              <input className="form-input" type="number" placeholder="e.g. 100" value={form.age} onChange={e => set('age', e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Tree Image URL</label>
            <input className="form-input" placeholder="https://..." value={form.imageUrl} onChange={e => set('imageUrl', e.target.value)} />
            {form.imageUrl && <img src={form.imageUrl} style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8, marginTop: '0.5rem' }} />}
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" placeholder="Tell more about this tree..." value={form.description} onChange={e => set('description', e.target.value)} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={saving} onClick={save}>
            {saving ? 'Saving...' : 'Save Heritage Tree'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductModal({ mode, product, token, onClose, onSave, showToast }: any) {
  const [form, setForm] = useState({
    name: product?.name || '',
    price: product?.price || '',
    originalPrice: product?.originalPrice || '',
    stock: product?.stock || '',
    category: product?.category || 'Kitchen Garden',
    imageUrl: product?.imageUrl || '',
    description: product?.description || ''
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!form.name || !form.price || !form.stock) { showToast('Name, price, and stock are required', 'error'); return; }
    setSaving(true);
    try {
      const url = mode === 'edit' ? `/api/products/${product.id}` : '/api/products';
      const res = await fetch(url, {
        method: mode === 'edit' ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (data.success) onSave();
      else showToast(data.error || 'Error', 'error');
    } catch (err: any) { showToast('Error saving', 'error'); }
    setSaving(null);
  };

  const set = (k: string, v: any) => setForm({ ...form, [k]: v });

  return (
    <div className="modal-overlay open" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header"><h3>{mode === 'add' ? 'Add Product' : 'Edit Product'}</h3><button className="close-btn" onClick={onClose}>✕</button></div>
        <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
          <div className="form-group"><label className="form-label">Product Name *</label><input className="form-input" value={form.name} onChange={e => set('name', e.target.value)} /></div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Offer Price (₹) *</label><input className="form-input" type="number" value={form.price} onChange={e => set('price', e.target.value)} /></div>
            <div className="form-group"><label className="form-label">Real Value (₹)</label><input className="form-input" type="number" value={form.originalPrice} onChange={e => set('originalPrice', e.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Stock *</label><input className="form-input" type="number" value={form.stock} onChange={e => set('stock', e.target.value)} /></div>
            <div className="form-group"><label className="form-label">Category</label><select className="form-input" value={form.category} onChange={e => set('category', e.target.value)}><option value="Kitchen Garden">Kitchen Garden</option><option value="Solar Energy">Solar Energy</option></select></div>
          </div>
          <div className="form-group"><label className="form-label">Image URL</label><input className="form-input" value={form.imageUrl} onChange={e => set('imageUrl', e.target.value)} />{form.imageUrl && <img src={form.imageUrl} style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 8, marginTop: '0.5rem' }} />}</div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-textarea" value={form.description} onChange={e => set('description', e.target.value)} /></div>
        </div>
        <div className="modal-footer"><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save Product'}</button></div>
      </div>
    </div>
  );
}

function ImageUpdateModal({ product, token, onClose, onSave, showToast, onRefresh }: any) {
  const [url, setUrl] = useState(product.imageUrl);
  const save = async () => {
    const res = await fetch(`/api/products/${product.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify({ imageUrl: url }) });
    if ((await res.json()).success) { onSave(); onRefresh(); }
  };
  return (
    <div className="modal-overlay open" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-header"><h3>Update Image</h3></div><div className="modal-body"><input className="form-input" value={url} onChange={e => setUrl(e.target.value)} /></div><div className="modal-footer"><button className="btn btn-primary" onClick={save}>Save</button></div></div></div>
  );
}

function BannerModal({ mode, banner, token, onClose, onSave }: any) {
  const [form, setForm] = useState({ title: banner?.title || '', imageUrl: banner?.imageUrl || '' });
  const save = async () => {
    const res = await fetch(mode === 'edit' ? `/api/banners/${banner.id}` : '/api/banners', { method: mode === 'edit' ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(form) });
    if ((await res.json()).success) onSave();
  };
  return (
    <div className="modal-overlay open" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-header"><h3>Banner</h3></div><div className="modal-body"><input className="form-input" placeholder="Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /><input className="form-input" placeholder="Image URL" value={form.imageUrl} onChange={e => setForm({ ...form, imageUrl: e.target.value })} /></div><div className="modal-footer"><button className="btn btn-primary" onClick={save}>Save</button></div></div></div>
  );
}

function BlogModal({ mode, blog, token, onClose, onSave }: any) {
  const [form, setForm] = useState({ title: blog?.title || '', content: blog?.content || '', imageUrl: blog?.imageUrl || '' });
  const save = async () => {
    const res = await fetch(mode === 'edit' ? `/api/blogs/${blog.id}` : '/api/blogs', { method: mode === 'edit' ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(form) });
    if ((await res.json()).success) onSave();
  };
  return (
    <div className="modal-overlay open" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-header"><h3>Blog Post</h3></div><div className="modal-body"><input className="form-input" placeholder="Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /><textarea className="form-textarea" placeholder="Content" value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} /></div><div className="modal-footer"><button className="btn btn-primary" onClick={save}>Save</button></div></div></div>
  );
}
