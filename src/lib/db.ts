import { Pool, type QueryResultRow } from 'pg'
import { HAIR_TYPES } from './constants'

let pool: Pool | null = null
let schemaReady: Promise<void> | null = null

function getConnectionString(): string {
  const fromEnv =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING
  if (fromEnv) return fromEnv
  const host = process.env.POSTGRES_HOST || 'localhost'
  const port = process.env.POSTGRES_PORT || '5432'
  const user = process.env.POSTGRES_USER || 'postgres'
  const password = process.env.POSTGRES_PASSWORD || 'postgres'
  const database = process.env.POSTGRES_DB || 'vlaecci'
  return `postgresql://${user}:${password}@${host}:${port}/${database}`
}

function needsSsl(connectionString: string): boolean {
  if (process.env.DATABASE_SSL === 'true') return true
  if (process.env.NODE_ENV === 'production') return true
  return /neon\.tech|supabase\.co|render\.com|railway\.app/i.test(connectionString)
}

export function getPool(): Pool {
  if (!pool) {
    const connectionString = getConnectionString()
    pool = new Pool({
      connectionString,
      ssl: needsSsl(connectionString) ? { rejectUnauthorized: false } : undefined,
    })
  }
  return pool
}

async function initSchema() {
  const db = getPool()
  await db.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      price NUMERIC(10,2) NOT NULL,
      images JSONB DEFAULT '[]',
      category_id TEXT REFERENCES categories(id),
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS quiz_responses (
      id TEXT PRIMARY KEY,
      hair_loss_level TEXT NOT NULL,
      hair_type TEXT NOT NULL,
      scalp_condition TEXT NOT NULL,
      email TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS consultations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      hair_issue TEXT NOT NULL,
      notes TEXT,
      status TEXT DEFAULT 'pending',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS discount_codes (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      percentage INTEGER NOT NULL,
      expires_at TIMESTAMPTZ,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id TEXT PRIMARY KEY,
      product_id TEXT REFERENCES products(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      hair_type TEXT NOT NULL,
      rating INTEGER DEFAULT 5,
      comment TEXT NOT NULL,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contact TEXT NOT NULL,
      message_type TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS analysis_questions (
      id TEXT PRIMARY KEY,
      prompt TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      parent_option_id TEXT,
      image_url TEXT,
      icon TEXT
    );

    CREATE TABLE IF NOT EXISTS analysis_options (
      id TEXT PRIMARY KEY,
      question_id TEXT REFERENCES analysis_questions(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      image_url TEXT,
      icon TEXT,
      sort_order INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true
    );

    CREATE TABLE IF NOT EXISTS analysis_profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      explanation TEXT,
      why_text TEXT,
      routine_title TEXT,
      routine_description TEXT,
      result_message TEXT,
      sort_order INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true
    );

    CREATE TABLE IF NOT EXISTS analysis_profile_scores (
      profile_id TEXT REFERENCES analysis_profiles(id) ON DELETE CASCADE,
      option_id TEXT REFERENCES analysis_options(id) ON DELETE CASCADE,
      points INTEGER DEFAULT 1,
      PRIMARY KEY (profile_id, option_id)
    );

    CREATE TABLE IF NOT EXISTS analysis_profile_products (
      profile_id TEXT REFERENCES analysis_profiles(id) ON DELETE CASCADE,
      product_id TEXT REFERENCES products(id) ON DELETE CASCADE,
      sort_order INTEGER DEFAULT 0,
      PRIMARY KEY (profile_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS analysis_sessions (
      id TEXT PRIMARY KEY,
      profile_id TEXT REFERENCES analysis_profiles(id),
      selected_option_ids JSONB DEFAULT '[]',
      email TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `)

  await db.query(`
    ALTER TABLE products ADD COLUMN IF NOT EXISTS ingredients TEXT DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS how_to_use TEXT DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
    ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS max_uses INTEGER;
    ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS usage_count INTEGER DEFAULT 0;
    ALTER TABLE discount_codes ADD COLUMN IF NOT EXISTS limit_type TEXT DEFAULT 'none';
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS product_view_events (
      id TEXT PRIMARY KEY,
      product_id TEXT REFERENCES products(id) ON DELETE CASCADE,
      ip_address TEXT NOT NULL,
      country TEXT,
      viewed_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_product_view_events_product ON product_view_events(product_id);
  `)

  await db.query(`
    ALTER TABLE products ADD COLUMN IF NOT EXISTS total_views INTEGER DEFAULT 0;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS unique_views INTEGER DEFAULT 0;
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT,
      note TEXT,
      subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
      discount_code TEXT,
      discount_amount NUMERIC(10,2) DEFAULT 0,
      total NUMERIC(10,2) NOT NULL DEFAULT 0,
      status TEXT DEFAULT 'pending',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      price NUMERIC(10,2) NOT NULL,
      qty INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS before_after_results (
      id TEXT PRIMARY KEY,
      before_image TEXT NOT NULL,
      after_image TEXT NOT NULL,
      title TEXT,
      description TEXT,
      sort_order INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      handle TEXT,
      text TEXT NOT NULL,
      rating INTEGER DEFAULT 5,
      sort_order INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS product_variants (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      amount NUMERIC(10,2) NOT NULL,
      unit TEXT NOT NULL,
      label TEXT,
      price NUMERIC(10,2) NOT NULL,
      images JSONB DEFAULT '[]',
      sort_order INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_product_variants_product ON product_variants(product_id);

    ALTER TABLE products ADD COLUMN IF NOT EXISTS variant_images BOOLEAN DEFAULT false;
    ALTER TABLE order_items ADD COLUMN IF NOT EXISTS variant_id TEXT;
    ALTER TABLE order_items ADD COLUMN IF NOT EXISTS variant_label TEXT;

    -- File names of the photos the customer attached to the order note (see lib/order-images)
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]';
  `)

  await db.query(`
    ALTER TABLE before_after_results ADD COLUMN IF NOT EXISTS show_on_home BOOLEAN DEFAULT true;

    CREATE TABLE IF NOT EXISTS before_after_products (
      result_id TEXT NOT NULL REFERENCES before_after_results(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      PRIMARY KEY (result_id, product_id)
    );
    CREATE INDEX IF NOT EXISTS idx_before_after_products_product ON before_after_products(product_id);
  `)

  // Customer-submitted reviews: name/comment/hair type become optional, reviews with text or
  // photos wait for admin approval (status), and products cache the approved rating summary.
  await db.query(`
    ALTER TABLE product_reviews ALTER COLUMN author_name DROP NOT NULL;
    ALTER TABLE product_reviews ALTER COLUMN hair_type DROP NOT NULL;
    ALTER TABLE product_reviews ALTER COLUMN comment DROP NOT NULL;
    ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]';
    ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS ip_hash TEXT;
    ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS status TEXT;
    UPDATE product_reviews
      SET status = CASE WHEN COALESCE(is_active, true) THEN 'approved' ELSE 'rejected' END
      WHERE status IS NULL;
    ALTER TABLE product_reviews ALTER COLUMN status SET DEFAULT 'pending';
    CREATE INDEX IF NOT EXISTS idx_product_reviews_product_status ON product_reviews(product_id, status);
    CREATE INDEX IF NOT EXISTS idx_product_reviews_ip ON product_reviews(ip_hash, created_at);

    ALTER TABLE products ADD COLUMN IF NOT EXISTS rating_avg NUMERIC(3,2) DEFAULT 0;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS rating_count INTEGER DEFAULT 0;
    UPDATE products p SET
      rating_count = COALESCE(s.cnt, 0),
      rating_avg = COALESCE(s.avg, 0)
    FROM (
      SELECT pr.id, COUNT(r.id)::int AS cnt, ROUND(AVG(r.rating)::numeric, 2) AS avg
      FROM products pr
      LEFT JOIN product_reviews r ON r.product_id = pr.id AND r.status = 'approved'
      GROUP BY pr.id
    ) s
    WHERE s.id = p.id;
  `)

  // Questions about a product. Shown on the site only once answered and published by the admin.
  await db.query(`
    CREATE TABLE IF NOT EXISTS product_questions (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      author_name TEXT,
      question TEXT NOT NULL,
      answer TEXT,
      is_published BOOLEAN NOT NULL DEFAULT false,
      ip_hash TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      answered_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS idx_product_questions_product ON product_questions(product_id, is_published);
  `)

  // Hair types offered on review forms, managed from the admin panel. Seeded with the built-in
  // list only when the table is first created, so types the admin deletes don't come back.
  const hairTypesExisted = await db.query<{ exists: boolean }>(
    `SELECT to_regclass('public.hair_types') IS NOT NULL AS exists`
  )
  await db.query(`
    CREATE TABLE IF NOT EXISTS hair_types (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `)
  if (!hairTypesExisted.rows[0]?.exists) {
    for (let i = 0; i < HAIR_TYPES.length; i++) {
      await db.query(
        'INSERT INTO hair_types (id, label, sort_order) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING',
        [HAIR_TYPES[i].value, HAIR_TYPES[i].label, i]
      )
    }
  }

  // Site-wide settings editable from the admin panel (e.g. contact_phone), as key → value.
  await db.query(`
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `)

  // Blog posts. product_ids lists the products linked under the article, in display order.
  await db.query(`
    CREATE TABLE IF NOT EXISTS blog_posts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      excerpt TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      cover_image TEXT,
      product_ids JSONB NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'draft',
      published_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON blog_posts(status, published_at DESC);
  `)

  await db.query(`UPDATE products SET status = 'active' WHERE status IS NULL OR status = ''`)
}

export async function ensureDb() {
  if (!schemaReady) {
    schemaReady = initSchema()
  }
  await schemaReady
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]) {
  await ensureDb()
  return getPool().query<T>(text, params)
}
