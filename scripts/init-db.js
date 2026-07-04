// scripts/init-db.js
// Run once: node scripts/init-db.js
// This creates all tables and seeds the database with initial data.

require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const crypto = require('crypto');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes('amazonaws.com') ? { rejectUnauthorized: false } : false
});

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── Create tables ────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS products (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name          TEXT NOT NULL,
        description   TEXT NOT NULL DEFAULT '',
        price         NUMERIC(10,2) NOT NULL DEFAULT 0,
        original_price NUMERIC(10,2) NOT NULL DEFAULT 0,
        category      TEXT NOT NULL DEFAULT '',
        image_url     TEXT NOT NULL DEFAULT '',
        rating        NUMERIC(3,2) NOT NULL DEFAULT 0,
        review_count  INT NOT NULL DEFAULT 0,
        is_eco_friendly BOOLEAN NOT NULL DEFAULT true,
        eco_label     TEXT NOT NULL DEFAULT '',
        stock         INT NOT NULL DEFAULT 0,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS blogs (
        id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title              TEXT NOT NULL,
        excerpt            TEXT NOT NULL DEFAULT '',
        content            TEXT NOT NULL DEFAULT '',
        author             TEXT NOT NULL DEFAULT 'JhanaSona Team',
        date               TEXT NOT NULL DEFAULT '',
        image_url          TEXT NOT NULL DEFAULT '',
        category           TEXT NOT NULL DEFAULT 'General',
        read_time_minutes  INT NOT NULL DEFAULT 3,
        published          BOOLEAN NOT NULL DEFAULT false,
        pushed_to_app      BOOLEAN NOT NULL DEFAULT false,
        pushed_at          TIMESTAMPTZ,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS banners (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title         TEXT NOT NULL DEFAULT '',
        subtitle      TEXT NOT NULL DEFAULT '',
        image_url     TEXT NOT NULL DEFAULT '',
        cta_text      TEXT NOT NULL DEFAULT 'Shop Now',
        cta_link      TEXT NOT NULL DEFAULT '/store',
        "order"       INT NOT NULL DEFAULT 1,
        active        BOOLEAN NOT NULL DEFAULT true,
        pushed_to_app BOOLEAN NOT NULL DEFAULT false,
        pushed_at     TIMESTAMPTZ,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS trees (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name           TEXT NOT NULL,
        species        TEXT NOT NULL DEFAULT '',
        location       TEXT NOT NULL DEFAULT '',
        adoption_price NUMERIC(10,2) NOT NULL DEFAULT 0,
        description    TEXT NOT NULL DEFAULT '',
        age            INT NOT NULL DEFAULT 0,
        height         TEXT NOT NULL DEFAULT '',
        co2_per_year   NUMERIC(10,2) NOT NULL DEFAULT 0,
        image_url      TEXT NOT NULL DEFAULT '',
        is_adopted     BOOLEAN NOT NULL DEFAULT false,
        adopter_name   TEXT,
        adopter_email  TEXT,
        stock          INT NOT NULL DEFAULT 1,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS orders (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id        UUID,
        customer_name  TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        items          JSONB NOT NULL DEFAULT '[]',
        total          NUMERIC(10,2) NOT NULL DEFAULT 0,
        status         TEXT NOT NULL DEFAULT 'pending',
        address        TEXT NOT NULL DEFAULT '',
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS users (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name          TEXT NOT NULL,
        email         TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role          TEXT NOT NULL DEFAULT 'user',
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // ── Check if already seeded ──────────────────────────────────────────
    const { rows: existingUsers } = await client.query("SELECT id FROM users WHERE email='admin@jhanasona.com'");
    if (existingUsers.length > 0) {
      console.log('Database already seeded. Skipping seed step.');
      await client.query('COMMIT');
      return;
    }

    // ── Seed admin user ──────────────────────────────────────────────────
    const salt = 'jhanasona_static_salt';
    const adminHash = crypto.createHmac('sha256', salt).update('admin123').digest('hex');
    await client.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)`,
      ['Admin', 'admin@jhanasona.com', adminHash, 'admin']
    );

    // ── Seed Products ────────────────────────────────────────────────────
    const products = [
      ['Sweet Basil', 'Ready to harvest in 15 days. Fresh, aromatic, and perfect for Italian dishes.', 12.00, 0, 'Kitchen Garden', 'https://static.wixstatic.com/media/8d6c3e_9b420b8ff0db433fa7ec3039a599716a~mv2.jpg/v1/fill/w_516,h_516,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/ai-generated-IMAGE.jpg', 4.8, 120, true, '15 Days', 50],
      ['Peppermint', 'Ready to harvest in 12 days. Cooling and refreshing, great for teas.', 10.00, 0, 'Kitchen Garden', 'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?auto=format&fit=crop&w=400&q=80', 4.7, 85, true, '12 Days', 45],
      ['Coriander', 'Ready to harvest in 10 days. Essential for garnishing and adding flavor to curries.', 9.50, 0, 'Kitchen Garden', 'https://static.wixstatic.com/media/8d6c3e_9e767c015d404bb2958b6d6890bdcd68~mv2.jpg/v1/fill/w_516,h_516,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/ai-generated-IMAGE.jpg', 4.9, 210, true, '10 Days', 80],
      ['Curly Parsley', 'Ready to harvest in 20 days. Rich in vitamins.', 11.00, 0, 'Kitchen Garden', 'https://static.wixstatic.com/media/8d6c3e_499673952a93426aa590a343ee09623e~mv2.jpg/v1/fill/w_516,h_516,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/ai-generated-IMAGE.jpg', 4.6, 64, true, '20 Days', 30],
      ['Wild Arugula', 'Ready to harvest in 14 days. Peppery and bold for salads.', 14.00, 0, 'Kitchen Garden', 'https://static.wixstatic.com/media/8d6c3e_1d5ccd87243e4b4089c2e43f65b4a965~mv2.jpg/v1/fill/w_516,h_516,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/ai-generated-IMAGE.jpg', 4.8, 142, true, '14 Days', 60],
      ['Brave Chives', 'Ready to harvest in 18 days. Subtle onion flavor.', 11.50, 0, 'Kitchen Garden', 'https://static.wixstatic.com/media/8d6c3e_57f7da1d67544ccf82f8dcfc2b74d254~mv2.jpg/v1/fill/w_516,h_516,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/ai-generated-IMAGE.jpg', 4.7, 93, true, '18 Days', 40],
      ['Balcony Solar Power', 'Compact, plug-and-play photovoltaic system for urban apartments.', 18.00, 0, 'Solar Energy', 'https://static.wixstatic.com/media/8d6c3e_8180e8d11dd34a848f634b3e3d2c21d7~mv2.jpg/v1/fill/w_948,h_1160,al_c,q_85,usm_0.66_1.00_0.01,enc_avif,quality_auto/ai-generated-IMAGE.jpg', 4.6, 54, true, 'Urban Energy', 20],
      ['Solar Railing Light', 'No wiring setup. Perfect for balcony railings at night.', 29.00, 0, 'Solar Energy', 'https://static.wixstatic.com/media/8d6c3e_1fe3e3f95ae941328a7b49e9635f2d84~mv2.jpg/v1/fill/w_413,h_413,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/ai-generated-IMAGE.jpg', 4.7, 112, true, 'Zero Wiring', 35],
      ['Solar Wall Light', 'Elegant outdoor lighting for porch and garden paths.', 34.00, 0, 'Solar Energy', 'https://static.wixstatic.com/media/8d6c3e_aca4225062664456826a44fe1114c914~mv2.jpg/v1/fill/w_413,h_413,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/ai-generated-IMAGE.jpg', 4.8, 86, true, 'Eco-Friendly', 25],
      ['Solar Hanging Lantern', 'Heritage-styled lantern with warm golden glow.', 39.00, 0, 'Solar Energy', 'https://static.wixstatic.com/media/8d6c3e_9671d5fae024456e983e174b818afa38~mv2.jpg/v1/fill/w_413,h_413,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/ai-generated-IMAGE.jpg', 4.9, 42, true, 'Heritage Style', 15],
    ];
    for (const p of products) {
      await client.query(
        `INSERT INTO products (name, description, price, original_price, category, image_url,
          rating, review_count, is_eco_friendly, eco_label, stock) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        p
      );
    }

    // ── Seed Blogs ───────────────────────────────────────────────────────
    await client.query(
      `INSERT INTO blogs (title, excerpt, content, author, date, image_url, category,
        read_time_minutes, published, pushed_to_app, pushed_at) VALUES
      ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11),
      ($12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22),
      ($23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33)`,
      [
        'Sustainable Urban Gardening','How to grow your own herbs in just a few weeks and transform your balcony.','Urban gardening is the future of sustainable living. With growing concerns about food security and environmental health, more city dwellers are turning to balcony gardens as a practical solution.\n\nStarting a kitchen garden doesn\'t require a large space. A sunny balcony, a few pots, quality soil, and the right seeds are all you need. Herbs like basil, coriander, and mint are ideal for beginners.\n\nAt JhanaSona, we curate grow kits that are ready to use from day one. Our microgreens and herb starters come with everything pre-set so you can begin your green journey without any prior experience.\n\nThe environmental benefits are real too: growing your own herbs reduces plastic packaging, cuts food miles, and introduces more greenery into dense urban environments.','JhanaSona Team','May 25, 2026','https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=800&q=80','Garden',5,true,false,null,
        'The Power of Balcony Solar','How small plug-and-play solar panels are changing urban energy consumption.','Solar energy is no longer just for homeowners with large rooftops. Thanks to compact, plug-and-play photovoltaic panels, urban apartment dwellers can now generate their own clean electricity from a balcony.\n\nBalcony solar systems are simple: a small panel mounted on a railing feeds electricity directly into your home grid via a standard outlet.\n\nThe economics make sense too. A balcony solar panel can offset a significant portion of your electricity bill, typically paying for itself within 2-3 years.','Solar Desk','May 20, 2026','https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=800&q=80','Solar',4,true,true,'2026-05-20T10:00:00Z',
        'Adopt a Tree: What It Means','Tree adoption connects city people to living ecosystems and supports farming communities.','When you adopt a tree through JhanaSona, you\'re forming a relationship with a living entity that has stood for decades and will continue to stand for decades more.\n\nOur Heritage Mango Elder in Coorg, Karnataka, is 60 years old. By adopting it, you fund the family that tends it and receive a certificate, GPS coordinates, and annual updates.\n\nTree adoption is the simplest, most tangible way to connect your city life to the rural ecosystems that sustain us all.','JhanaSona Team','May 15, 2026','https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=800&q=80','Nature',3,true,false,null
      ]
    );

    // ── Seed Banners ─────────────────────────────────────────────────────
    await client.query(
      `INSERT INTO banners (title, subtitle, image_url, cta_text, cta_link, "order", active, pushed_to_app, pushed_at) VALUES
      ($1,$2,$3,$4,$5,$6,$7,$8,$9),
      ($10,$11,$12,$13,$14,$15,$16,$17,$18),
      ($19,$20,$21,$22,$23,$24,$25,$26,$27)`,
      [
        'Grow Your Own Kitchen Garden','Harvest fresh herbs in as little as 10 days','https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1200&q=80','Shop Now','/store',1,true,true,'2026-05-01T00:00:00Z',
        'Solar Energy for Urban Homes','Plug-and-play panels for your balcony — no wiring needed','https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1200&q=80','Explore Solar','/store?category=Solar+Energy',2,true,false,null,
        'Adopt a Heritage Tree','Connect your city life to living forests in Karnataka','https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80','Adopt Now','/store?category=Adopt+a+Tree',3,true,false,null
      ]
    );

    // ── Seed Trees ───────────────────────────────────────────────────────
    await client.query(
      `INSERT INTO trees (name, species, location, adoption_price, description, age, height, co2_per_year, image_url, is_adopted, stock) VALUES
      ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11),
      ($12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22),
      ($23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33)`,
      [
        'Heritage Mango Elder','Mangifera indica','Coorg, Karnataka',24.00,'A magnificent 60-year-old mango tree.',60,'12m',48,'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=400&q=80',false,5,
        'Sacred Peepal','Ficus religiosa','Mysore, Karnataka',20.00,'A 40-year-old Peepal tree revered in local culture.',40,'9m',55,'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=400&q=80',false,3,
        'Silver Oak Giant','Grevillea robusta','Chikmagalur, Karnataka',18.00,'A majestic 35-year-old Silver Oak.',35,'15m',62,'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=400&q=80',false,8
      ]
    );

    await client.query('COMMIT');
    console.log('✅ Database initialized and seeded successfully!');
    console.log('   Admin login: admin@jhanasona.com / admin123');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Database init failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
