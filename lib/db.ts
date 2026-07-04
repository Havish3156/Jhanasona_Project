// lib/db.ts — JhanaSona Admin Database (PostgreSQL)
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('amazonaws.com') ? { rejectUnauthorized: false } : false,
});

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice: number;
  category: string;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  isEcoFriendly: boolean;
  ecoLabel: string;
  stock: number;
  createdAt: string;
}

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  author: string;
  date: string;
  imageUrl: string;
  category: string;
  readTimeMinutes: number;
  published: boolean;
  pushedToApp: boolean;
  pushedAt: string | null;
  createdAt: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaText: string;
  ctaLink: string;
  order: number;
  active: boolean;
  pushedToApp: boolean;
  pushedAt: string | null;
  createdAt: string;
}

export interface Tree {
  id: string;
  name: string;
  species: string;
  location: string;
  adoptionPrice: number;
  originalPrice: number;
  description: string;
  age: number;
  height: string;
  co2PerYear: number;
  imageUrl: string;
  isAdopted: boolean;
  adopterName: string | null;
  adopterEmail: string | null;
  stock: number;
  createdAt: string;
}

export interface Order {
  id: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  items: { productId: string; name: string; quantity: number; price: number }[];
  total: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  address: string;
  // Razorpay payment fields
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  razorpaySignature: string | null;
  paymentStatus: 'unpaid' | 'paid' | 'failed' | 'refunded';
  createdAt: string;
}

export interface Payment {
  id: string;
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  amount: number;
  currency: string;
  status: 'captured' | 'failed';
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;   // null for Google-only accounts
  role: 'user' | 'admin';
  phoneNumber?: string | null;
  provider?: string;             // 'local' | 'google'
  googleId?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
}

// ── Helper: map snake_case rows to camelCase ──────────────────────────────────
function mapProduct(r: Record<string, unknown>): Product {
  return {
    id: r.id as string,
    name: r.name as string,
    description: r.description as string,
    price: parseFloat(r.price as string),
    originalPrice: parseFloat(r.original_price as string) || 0,
    category: r.category as string,
    imageUrl: r.image_url as string,
    rating: parseFloat(r.rating as string) || 0,
    reviewCount: parseInt(r.review_count as string) || 0,
    isEcoFriendly: r.is_eco_friendly as boolean,
    ecoLabel: r.eco_label as string,
    stock: parseInt(r.stock as string) || 0,
    createdAt: (r.created_at as Date).toISOString(),
  };
}

function mapBlog(r: Record<string, unknown>): BlogPost {
  return {
    id: r.id as string,
    title: r.title as string,
    excerpt: r.excerpt as string,
    content: r.content as string,
    author: r.author as string,
    date: r.date as string,
    imageUrl: r.image_url as string,
    category: r.category as string,
    readTimeMinutes: parseInt(r.read_time_minutes as string) || 3,
    published: r.published as boolean,
    pushedToApp: r.pushed_to_app as boolean,
    pushedAt: r.pushed_at ? (r.pushed_at as Date).toISOString() : null,
    createdAt: (r.created_at as Date).toISOString(),
  };
}

function mapBanner(r: Record<string, unknown>): Banner {
  return {
    id: r.id as string,
    title: r.title as string,
    subtitle: r.subtitle as string,
    imageUrl: r.image_url as string,
    ctaText: r.cta_text as string,
    ctaLink: r.cta_link as string,
    order: parseInt(r.order as string) || 1,
    active: r.active as boolean,
    pushedToApp: r.pushed_to_app as boolean,
    pushedAt: r.pushed_at ? (r.pushed_at as Date).toISOString() : null,
    createdAt: (r.created_at as Date).toISOString(),
  };
}

function mapTree(r: Record<string, unknown>): Tree {
  return {
    id: r.id as string,
    name: r.name as string,
    species: r.species as string,
    location: r.location as string,
    adoptionPrice: parseFloat(r.adoption_price as string),
    originalPrice: parseFloat(r.original_price as string) || 0,
    description: r.description as string,
    age: parseInt(r.age as string) || 0,
    height: r.height as string,
    co2PerYear: parseFloat(r.co2_per_year as string) || 0,
    imageUrl: r.image_url as string,
    isAdopted: r.is_adopted as boolean,
    adopterName: r.adopter_name as string | null,
    adopterEmail: r.adopter_email as string | null,
    stock: parseInt(r.stock as string) || 0,
    createdAt: (r.created_at as Date).toISOString(),
  };
}

function mapOrder(r: Record<string, unknown>): Order {
  return {
    id: r.id as string,
    userId: r.user_id as string | null,
    customerName: r.customer_name as string,
    customerEmail: r.customer_email as string,
    items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items as Order['items'],
    total: parseFloat(r.total as string),
    status: r.status as Order['status'],
    address: r.address as string,
    razorpayOrderId: r.razorpay_order_id as string | null,
    razorpayPaymentId: r.razorpay_payment_id as string | null,
    razorpaySignature: r.razorpay_signature as string | null,
    paymentStatus: (r.payment_status as Order['paymentStatus']) || 'unpaid',
    createdAt: (r.created_at as Date).toISOString(),
  };
}

function mapUser(r: Record<string, unknown>): User {
  return {
    id: r.id as string,
    name: r.name as string,
    email: r.email as string,
    passwordHash: r.password_hash as string | null,
    role: r.role as 'user' | 'admin',
    phoneNumber: r.phone_number as string | null,
    provider: r.provider as string || 'local',
    googleId: r.google_id as string | null,
    avatarUrl: r.avatar_url as string | null,
    createdAt: (r.created_at as Date).toISOString(),
  };
}

// ── DB API ──────────────────────────────────────────────────────────────────────
export const db = {
  // Products
  getProducts: async (category?: string): Promise<Product[]> => {
    const q = category && category !== 'All'
      ? 'SELECT * FROM products WHERE category = $1 ORDER BY created_at DESC'
      : 'SELECT * FROM products ORDER BY created_at DESC';
    const params = category && category !== 'All' ? [category] : [];
    const { rows } = await pool.query(q, params);
    return rows.map(mapProduct);
  },

  getProduct: async (id: string): Promise<Product | null> => {
    const { rows } = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
    return rows.length ? mapProduct(rows[0]) : null;
  },

  createProduct: async (data: Omit<Product, 'id' | 'createdAt'>): Promise<Product> => {
    const { rows } = await pool.query(
      `INSERT INTO products (name, description, price, original_price, category, image_url,
        rating, review_count, is_eco_friendly, eco_label, stock)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [data.name, data.description, data.price, data.originalPrice, data.category,
       data.imageUrl, data.rating, data.reviewCount, data.isEcoFriendly, data.ecoLabel, data.stock]
    );
    return mapProduct(rows[0]);
  },

  updateProduct: async (id: string, data: Partial<Product>): Promise<Product | null> => {
    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;
    if (data.name !== undefined)          { fields.push(`name=$${i++}`);           values.push(data.name); }
    if (data.description !== undefined)   { fields.push(`description=$${i++}`);    values.push(data.description); }
    if (data.price !== undefined)         { fields.push(`price=$${i++}`);          values.push(Number(data.price)); }
    if (data.originalPrice !== undefined) { fields.push(`original_price=$${i++}`); values.push(Number(data.originalPrice)); }
    if (data.category !== undefined)      { fields.push(`category=$${i++}`);       values.push(data.category); }
    if (data.imageUrl !== undefined)      { fields.push(`image_url=$${i++}`);      values.push(data.imageUrl); }
    if (data.rating !== undefined)        { fields.push(`rating=$${i++}`);         values.push(Number(data.rating)); }
    if (data.reviewCount !== undefined)   { fields.push(`review_count=$${i++}`);   values.push(Number(data.reviewCount)); }
    if (data.isEcoFriendly !== undefined) { fields.push(`is_eco_friendly=$${i++}`);values.push(!!data.isEcoFriendly); }
    if (data.ecoLabel !== undefined)      { fields.push(`eco_label=$${i++}`);      values.push(data.ecoLabel); }
    if (data.stock !== undefined)         { fields.push(`stock=$${i++}`);          values.push(Number(data.stock)); }

    if (!fields.length) return db.getProduct(id);
    values.push(id);
    try {
      const { rows } = await pool.query(
        `UPDATE products SET ${fields.join(', ')} WHERE id=$${i} RETURNING *`, values
      );
      return rows.length ? mapProduct(rows[0]) : null;
    } catch (err: any) {
      console.error('SQL Error in updateProduct:', err.message);
      throw err;
    }
  },

  deleteProduct: async (id: string): Promise<boolean> => {
    const { rowCount } = await pool.query('DELETE FROM products WHERE id=$1', [id]);
    return (rowCount ?? 0) > 0;
  },

  // Blogs
  getBlogs: async (publishedOnly = false): Promise<BlogPost[]> => {
    const q = publishedOnly
      ? 'SELECT * FROM blogs WHERE published=true ORDER BY created_at DESC'
      : 'SELECT * FROM blogs ORDER BY created_at DESC';
    const { rows } = await pool.query(q);
    return rows.map(mapBlog);
  },

  getBlog: async (id: string): Promise<BlogPost | null> => {
    const { rows } = await pool.query('SELECT * FROM blogs WHERE id=$1', [id]);
    return rows.length ? mapBlog(rows[0]) : null;
  },

  createBlog: async (data: Omit<BlogPost, 'id' | 'createdAt'>): Promise<BlogPost> => {
    const { rows } = await pool.query(
      `INSERT INTO blogs (title, excerpt, content, author, date, image_url, category,
        read_time_minutes, published, pushed_to_app, pushed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [data.title, data.excerpt, data.content, data.author, data.date, data.imageUrl,
       data.category, data.readTimeMinutes, data.published, data.pushedToApp, data.pushedAt]
    );
    return mapBlog(rows[0]);
  },

  updateBlog: async (id: string, data: Partial<BlogPost>): Promise<BlogPost | null> => {
    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;
    if (data.title !== undefined)           { fields.push(`title=$${i++}`);            values.push(data.title); }
    if (data.excerpt !== undefined)         { fields.push(`excerpt=$${i++}`);          values.push(data.excerpt); }
    if (data.content !== undefined)         { fields.push(`content=$${i++}`);          values.push(data.content); }
    if (data.author !== undefined)          { fields.push(`author=$${i++}`);           values.push(data.author); }
    if (data.date !== undefined)            { fields.push(`date=$${i++}`);             values.push(data.date); }
    if (data.imageUrl !== undefined)        { fields.push(`image_url=$${i++}`);        values.push(data.imageUrl); }
    if (data.category !== undefined)        { fields.push(`category=$${i++}`);         values.push(data.category); }
    if (data.readTimeMinutes !== undefined) { fields.push(`read_time_minutes=$${i++}`);values.push(data.readTimeMinutes); }
    if (data.published !== undefined)       { fields.push(`published=$${i++}`);        values.push(data.published); }
    if (data.pushedToApp !== undefined)     { fields.push(`pushed_to_app=$${i++}`);    values.push(data.pushedToApp); }
    if (data.pushedAt !== undefined)        { fields.push(`pushed_at=$${i++}`);        values.push(data.pushedAt); }
    if (!fields.length) return db.getBlog(id);
    values.push(id);
    const { rows } = await pool.query(
      `UPDATE blogs SET ${fields.join(', ')} WHERE id=$${i} RETURNING *`, values
    );
    return rows.length ? mapBlog(rows[0]) : null;
  },

  deleteBlog: async (id: string): Promise<boolean> => {
    const { rowCount } = await pool.query('DELETE FROM blogs WHERE id=$1', [id]);
    return (rowCount ?? 0) > 0;
  },

  pushBlogToApp: async (id: string): Promise<BlogPost | null> => {
    const { rows } = await pool.query(
      `UPDATE blogs SET pushed_to_app=true, pushed_at=NOW() WHERE id=$1 RETURNING *`, [id]
    );
    return rows.length ? mapBlog(rows[0]) : null;
  },

  // Banners
  getBanners: async (): Promise<Banner[]> => {
    const { rows } = await pool.query('SELECT * FROM banners ORDER BY "order" ASC');
    return rows.map(mapBanner);
  },

  getBanner: async (id: string): Promise<Banner | null> => {
    const { rows } = await pool.query('SELECT * FROM banners WHERE id=$1', [id]);
    return rows.length ? mapBanner(rows[0]) : null;
  },

  createBanner: async (data: Omit<Banner, 'id' | 'createdAt'>): Promise<Banner> => {
    const { rows } = await pool.query(
      `INSERT INTO banners (title, subtitle, image_url, cta_text, cta_link, "order",
        active, pushed_to_app, pushed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [data.title, data.subtitle, data.imageUrl, data.ctaText, data.ctaLink,
       data.order, data.active, data.pushedToApp, data.pushedAt]
    );
    return mapBanner(rows[0]);
  },

  updateBanner: async (id: string, data: Partial<Banner>): Promise<Banner | null> => {
    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;
    if (data.title !== undefined)      { fields.push(`title=$${i++}`);       values.push(data.title); }
    if (data.subtitle !== undefined)   { fields.push(`subtitle=$${i++}`);    values.push(data.subtitle); }
    if (data.imageUrl !== undefined)   { fields.push(`image_url=$${i++}`);   values.push(data.imageUrl); }
    if (data.ctaText !== undefined)    { fields.push(`cta_text=$${i++}`);    values.push(data.ctaText); }
    if (data.ctaLink !== undefined)    { fields.push(`cta_link=$${i++}`);    values.push(data.ctaLink); }
    if (data.order !== undefined)      { fields.push(`"order"=$${i++}`);     values.push(data.order); }
    if (data.active !== undefined)     { fields.push(`active=$${i++}`);      values.push(data.active); }
    if (data.pushedToApp !== undefined){ fields.push(`pushed_to_app=$${i++}`);values.push(data.pushedToApp); }
    if (data.pushedAt !== undefined)   { fields.push(`pushed_at=$${i++}`);   values.push(data.pushedAt); }
    if (!fields.length) return db.getBanner(id);
    values.push(id);
    const { rows } = await pool.query(
      `UPDATE banners SET ${fields.join(', ')} WHERE id=$${i} RETURNING *`, values
    );
    return rows.length ? mapBanner(rows[0]) : null;
  },

  deleteBanner: async (id: string): Promise<boolean> => {
    const { rowCount } = await pool.query('DELETE FROM banners WHERE id=$1', [id]);
    return (rowCount ?? 0) > 0;
  },

  pushBannerToApp: async (id: string): Promise<Banner | null> => {
    const { rows } = await pool.query(
      `UPDATE banners SET pushed_to_app=true, pushed_at=NOW() WHERE id=$1 RETURNING *`, [id]
    );
    return rows.length ? mapBanner(rows[0]) : null;
  },

  pushAllBannersToApp: async (): Promise<Banner[]> => {
    const { rows } = await pool.query(
      `UPDATE banners SET pushed_to_app=true, pushed_at=NOW() WHERE active=true RETURNING *`
    );
    return rows.map(mapBanner);
  },

  // Trees
  getTrees: async (): Promise<Tree[]> => {
    const { rows } = await pool.query('SELECT * FROM trees ORDER BY created_at DESC');
    return rows.map(mapTree);
  },

  getTree: async (id: string): Promise<Tree | null> => {
    const { rows } = await pool.query('SELECT * FROM trees WHERE id=$1', [id]);
    return rows.length ? mapTree(rows[0]) : null;
  },

  createTree: async (data: Omit<Tree, 'id' | 'createdAt'>): Promise<Tree> => {
    const { rows } = await pool.query(
      `INSERT INTO trees (name, species, location, adoption_price, original_price, description, age,
        height, co2_per_year, image_url, is_adopted, adopter_name, adopter_email, stock)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [data.name, data.species, data.location, data.adoptionPrice, data.originalPrice, data.description,
       data.age, data.height, data.co2PerYear, data.imageUrl,
       data.isAdopted, data.adopterName, data.adopterEmail, data.stock]
    );
    return mapTree(rows[0]);
  },

  adoptTree: async (id: string, adopterName: string, adopterEmail: string): Promise<Tree | null> => {
    const { rows } = await pool.query(
      `UPDATE trees SET is_adopted=true, adopter_name=$1, adopter_email=$2
       WHERE id=$3 AND is_adopted=false RETURNING *`,
      [adopterName, adopterEmail, id]
    );
    return rows.length ? mapTree(rows[0]) : null;
  },

  updateTree: async (id: string, data: Partial<Tree>): Promise<Tree | null> => {
    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;
    if (data.name !== undefined)          { fields.push(`name=$${i++}`);           values.push(data.name); }
    if (data.species !== undefined)       { fields.push(`species=$${i++}`);        values.push(data.species); }
    if (data.location !== undefined)      { fields.push(`location=$${i++}`);       values.push(data.location); }
    if (data.adoptionPrice !== undefined) { fields.push(`adoption_price=$${i++}`); values.push(Number(data.adoptionPrice)); }
    if (data.originalPrice !== undefined) { fields.push(`original_price=$${i++}`); values.push(Number(data.originalPrice)); }
    if (data.description !== undefined)   { fields.push(`description=$${i++}`);    values.push(data.description); }
    if (data.age !== undefined)           { fields.push(`age=$${i++}`);            values.push(Number(data.age)); }
    if (data.height !== undefined)        { fields.push(`height=$${i++}`);         values.push(data.height); }
    if (data.co2PerYear !== undefined)    { fields.push(`co2_per_year=$${i++}`);   values.push(Number(data.co2PerYear)); }
    if (data.imageUrl !== undefined)      { fields.push(`image_url=$${i++}`);      values.push(data.imageUrl); }
    if (data.isAdopted !== undefined)     { fields.push(`is_adopted=$${i++}`);     values.push(!!data.isAdopted); }
    if (data.adopterName !== undefined)   { fields.push(`adopter_name=$${i++}`);   values.push(data.adopterName); }
    if (data.adopterEmail !== undefined)  { fields.push(`adopter_email=$${i++}`);  values.push(data.adopterEmail); }
    if (data.stock !== undefined)         { fields.push(`stock=$${i++}`);          values.push(Number(data.stock)); }

    if (!fields.length) return db.getTree(id);
    values.push(id);
    const { rows } = await pool.query(
      `UPDATE trees SET ${fields.join(', ')} WHERE id=$${i} RETURNING *`, values
    );
    return rows.length ? mapTree(rows[0]) : null;
  },

  deleteTree: async (id: string): Promise<boolean> => {
    const { rowCount } = await pool.query('DELETE FROM trees WHERE id=$1', [id]);
    return (rowCount ?? 0) > 0;
  },

  // Orders
  getOrders: async (): Promise<Order[]> => {
    const { rows } = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
    return rows.map(mapOrder);
  },

  createOrder: async (data: Omit<Order, 'id' | 'createdAt'>): Promise<Order> => {
    const { rows } = await pool.query(
      `INSERT INTO orders (user_id, customer_name, customer_email, items, total, status, address,
        razorpay_order_id, razorpay_payment_id, razorpay_signature, payment_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [data.userId, data.customerName, data.customerEmail,
       JSON.stringify(data.items), data.total, data.status, data.address,
       data.razorpayOrderId ?? null, data.razorpayPaymentId ?? null,
       data.razorpaySignature ?? null, data.paymentStatus ?? 'unpaid']
    );
    return mapOrder(rows[0]);
  },

  updateOrderRazorpayId: async (id: string, razorpayOrderId: string): Promise<Order | null> => {
    const { rows } = await pool.query(
      `UPDATE orders SET razorpay_order_id=$1 WHERE id=$2 RETURNING *`,
      [razorpayOrderId, id]
    );
    return rows.length ? mapOrder(rows[0]) : null;
  },

  savePaymentDetails: async (
    orderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string,
    paymentStatus: 'paid' | 'failed'
  ): Promise<Order | null> => {
    const newStatus = paymentStatus === 'paid' ? 'confirmed' : 'pending';
    const { rows } = await pool.query(
      `UPDATE orders
       SET razorpay_payment_id=$1, razorpay_signature=$2, payment_status=$3, status=$4
       WHERE id=$5 RETURNING *`,
      [razorpayPaymentId, razorpaySignature, paymentStatus, newStatus, orderId]
    );
    return rows.length ? mapOrder(rows[0]) : null;
  },

  savePaymentRecord: async (data: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> => {
    const { rows } = await pool.query(
      `INSERT INTO payments (order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature, amount, currency, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [data.orderId, data.razorpayOrderId, data.razorpayPaymentId,
       data.razorpaySignature, data.amount, data.currency, data.status]
    );
    const r = rows[0];
    return {
      id: r.id as string,
      orderId: r.order_id as string,
      razorpayOrderId: r.razorpay_order_id as string,
      razorpayPaymentId: r.razorpay_payment_id as string,
      razorpaySignature: r.razorpay_signature as string,
      amount: parseFloat(r.amount as string),
      currency: r.currency as string,
      status: r.status as Payment['status'],
      createdAt: (r.created_at as Date).toISOString(),
    };
  },

  getOrderByRazorpayOrderId: async (razorpayOrderId: string): Promise<Order | null> => {
    const { rows } = await pool.query(
      `SELECT * FROM orders WHERE razorpay_order_id=$1`, [razorpayOrderId]
    );
    return rows.length ? mapOrder(rows[0]) : null;
  },

  updateOrderStatus: async (id: string, status: Order['status']): Promise<Order | null> => {
    const { rows } = await pool.query(
      `UPDATE orders SET status=$1 WHERE id=$2 RETURNING *`, [status, id]
    );
    return rows.length ? mapOrder(rows[0]) : null;
  },

  // Users
  getUserByEmail: async (email: string): Promise<User | null> => {
    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
    return rows.length ? mapUser(rows[0]) : null;
  },

  getUser: async (id: string): Promise<User | null> => {
    const { rows } = await pool.query('SELECT * FROM users WHERE id=$1', [id]);
    return rows.length ? mapUser(rows[0]) : null;
  },

  createUser: async (data: Omit<User, 'id' | 'createdAt'>): Promise<User> => {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, phone_number, provider, google_id, avatar_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [data.name, data.email, data.passwordHash, data.role,
       data.phoneNumber ?? null, data.provider ?? 'local',
       data.googleId ?? null, data.avatarUrl ?? null]
    );
    return mapUser(rows[0]);
  },

  updateUserGoogleId: async (id: string, googleId: string, avatarUrl: string | null): Promise<void> => {
    await pool.query(
      `UPDATE users SET google_id=$1, avatar_url=COALESCE($2, avatar_url), provider='google' WHERE id=$3`,
      [googleId, avatarUrl, id]
    );
  },

  // Stats
  getStats: async () => {
    const [products, blogs, banners, orders, trees] = await Promise.all([
      pool.query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE stock <= 10) as low_stock FROM products'),
      pool.query(`SELECT COUNT(*) as total,
        COUNT(*) FILTER (WHERE published=true) as published,
        COUNT(*) FILTER (WHERE pushed_to_app=true) as pushed FROM blogs`),
      pool.query(`SELECT COUNT(*) as total,
        COUNT(*) FILTER (WHERE active=true) as active,
        COUNT(*) FILTER (WHERE pushed_to_app=true) as pushed FROM banners`),
      pool.query('SELECT COUNT(*) as total, COALESCE(SUM(total),0) as revenue FROM orders'),
      pool.query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE is_adopted=true) as adopted FROM trees'),
    ]);
    return {
      totalProducts: parseInt(products.rows[0].total),
      lowStockProducts: parseInt(products.rows[0].low_stock),
      totalBlogs: parseInt(blogs.rows[0].total),
      publishedBlogs: parseInt(blogs.rows[0].published),
      blogsPushedToApp: parseInt(blogs.rows[0].pushed),
      totalBanners: parseInt(banners.rows[0].total),
      activeBanners: parseInt(banners.rows[0].active),
      bannersPushedToApp: parseInt(banners.rows[0].pushed),
      totalOrders: parseInt(orders.rows[0].total),
      revenue: parseFloat(orders.rows[0].revenue),
      totalTrees: parseInt(trees.rows[0].total),
      adoptedTrees: parseInt(trees.rows[0].adopted),
    };
  },
};
