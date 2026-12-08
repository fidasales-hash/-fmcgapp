import { neon } from '@neondatabase/serverless';
import { randomBytes } from 'crypto';
import type { Product, Seller } from './types';

function getDb() {
  const url =
    process.env.POSTGRES_URL ??
    process.env.DATABASE_URL ??
    process.env.POSTGRES_URL_NON_POOLING ?? '';
  if (!url) throw new Error('No database URL set. Check POSTGRES_URL in Vercel environment variables.');
  return neon(url);
}

async function ensureTable() {
  const db = getDb();
  await db`
    CREATE TABLE IF NOT EXISTS products (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      size        TEXT DEFAULT '',
      best_before TEXT NOT NULL,
      category    TEXT DEFAULT 'Other',
      notes       TEXT DEFAULT '',
      price       NUMERIC DEFAULT 0,
      photo_url   TEXT NOT NULL,
      photo_url_2 TEXT DEFAULT '',
      added_at    TEXT NOT NULL
    )
  `;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS photo_url_2 TEXT DEFAULT ''`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS photo_url_3 TEXT DEFAULT ''`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS price NUMERIC DEFAULT 0`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS market_price NUMERIC DEFAULT 0`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS market_url TEXT DEFAULT ''`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS market_checked TIMESTAMPTZ`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS group_id TEXT DEFAULT ''`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS variant_name TEXT DEFAULT ''`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS variant_color TEXT DEFAULT ''`;
  await db`ALTER TABLE products ALTER COLUMN best_before DROP NOT NULL`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS barcode TEXT DEFAULT ''`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS kosher BOOLEAN DEFAULT false`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS halal BOOLEAN DEFAULT false`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS vegan BOOLEAN DEFAULT false`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS order_count INTEGER DEFAULT 0`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS seller_id TEXT DEFAULT ''`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS in_stock BOOLEAN DEFAULT true`;
  await db`ALTER TABLE products ADD COLUMN IF NOT EXISTS quantity INTEGER`;
  await db`CREATE INDEX IF NOT EXISTS idx_products_seller_id ON products(seller_id)`;
  await db`
    CREATE TABLE IF NOT EXISTS sellers (
      id            TEXT PRIMARY KEY,
      business_name TEXT NOT NULL,
      contact_name  TEXT DEFAULT '',
      phone         TEXT DEFAULT '',
      email         TEXT DEFAULT '',
      token         TEXT UNIQUE NOT NULL,
      status        TEXT NOT NULL DEFAULT 'pending',
      created_at    TEXT NOT NULL
    )
  `;
}

function mapProductRow(r: any): Product {
  return {
    id: String(r.id),
    name: String(r.name),
    size: String(r.size ?? ''),
    bestBefore: (() => {
      const v = r.best_before;
      if (!v) return '';
      if (v instanceof Date) return v.toISOString().slice(0, 10);
      const s = String(v);
      return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
    })(),
    category: String(r.category ?? 'Other'),
    notes: String(r.notes ?? ''),
    price: Number(r.price ?? 0),
    marketPrice: Number(r.market_price ?? 0),
    marketUrl: String(r.market_url ?? ''),
    marketCheckedAt: r.market_checked ? new Date(r.market_checked).toISOString() : '',
    groupId: String(r.group_id ?? ''),
    variantName: String(r.variant_name ?? ''),
    variantColor: String(r.variant_color ?? ''),
    photoUrl: String(r.photo_url),
    photoUrl2: String(r.photo_url_2 ?? ''),
    photoUrl3: String(r.photo_url_3 ?? ''),
    barcode: String(r.barcode ?? ''),
    kosher: Boolean(r.kosher),
    halal: Boolean(r.halal),
    vegan: Boolean(r.vegan),
    addedAt: String(r.added_at),
    orderCount: Number(r.order_count ?? 0),
    inStock: r.in_stock !== false,
    quantity: r.quantity == null ? null : Number(r.quantity),
    sellerId: String(r.seller_id ?? ''),
    sellerName: String(r.seller_name ?? ''),
  };
}

function mapSellerRow(r: any): Seller {
  return {
    id: String(r.id),
    businessName: String(r.business_name),
    contactName: String(r.contact_name ?? ''),
    phone: String(r.phone ?? ''),
    email: String(r.email ?? ''),
    token: String(r.token),
    status: (r.status as Seller['status']) ?? 'pending',
    createdAt: String(r.created_at),
  };
}

export async function getAllProducts(): Promise<Product[]> {
  await ensureTable();
  const db = getDb();
  const rows = await db`
    SELECT p.*, s.business_name AS seller_name
    FROM products p
    LEFT JOIN sellers s ON s.id = p.seller_id
    ORDER BY p.added_at DESC
  `;
  return rows.map(mapProductRow);
}

export async function getProductsBySeller(sellerId: string): Promise<Product[]> {
  await ensureTable();
  const db = getDb();
  const rows = await db`
    SELECT p.*, s.business_name AS seller_name
    FROM products p
    LEFT JOIN sellers s ON s.id = p.seller_id
    WHERE p.seller_id = ${sellerId}
    ORDER BY p.added_at DESC
  `;
  return rows.map(mapProductRow);
}

export async function insertProduct(p: Product) {
  await ensureTable();
  const db = getDb();
  await db`
    INSERT INTO products (id, name, size, best_before, category, notes, price, market_price, market_url, market_checked, photo_url, photo_url_2, photo_url_3, barcode, kosher, halal, vegan, seller_id, added_at, quantity)
    VALUES (${p.id}, ${p.name}, ${p.size}, ${p.bestBefore || null}, ${p.category}, ${p.notes}, ${p.price}, ${p.marketPrice ?? 0}, ${p.marketUrl ?? ''}, ${p.marketUrl ? new Date().toISOString() : null}, ${p.photoUrl}, ${p.photoUrl2}, ${p.photoUrl3 ?? ''}, ${p.barcode ?? ''}, ${p.kosher ?? false}, ${p.halal ?? false}, ${p.vegan ?? false}, ${p.sellerId ?? ''}, ${p.addedAt}, ${p.quantity ?? null})
  `;
}

export async function getProductPhotoUrls(id: string): Promise<{ photoUrl: string; photoUrl2: string; photoUrl3: string } | null> {
  const db = getDb();
  const rows = await db`SELECT photo_url, photo_url_2, photo_url_3 FROM products WHERE id = ${id}`;
  if (!rows[0]) return null;
  return {
    photoUrl: String(rows[0].photo_url ?? ''),
    photoUrl2: String(rows[0].photo_url_2 ?? ''),
    photoUrl3: String(rows[0].photo_url_3 ?? ''),
  };
}

// Like getProductPhotoUrls, but includes seller_id so a seller-scoped route can
// verify ownership BEFORE mutating Blob storage (deleting/replacing a photo).
// Ownership must be checked here, not left to updateProduct's WHERE clause alone —
// that clause protects the DB row, but blob deletes happen as a separate step that
// would otherwise run before the ownership-scoped UPDATE ever executes.
export async function getProductOwnership(id: string): Promise<{ sellerId: string; photoUrl: string; photoUrl2: string; photoUrl3: string } | null> {
  const db = getDb();
  const rows = await db`SELECT seller_id, photo_url, photo_url_2, photo_url_3 FROM products WHERE id = ${id}`;
  if (!rows[0]) return null;
  return {
    sellerId: String(rows[0].seller_id ?? ''),
    photoUrl: String(rows[0].photo_url ?? ''),
    photoUrl2: String(rows[0].photo_url_2 ?? ''),
    photoUrl3: String(rows[0].photo_url_3 ?? ''),
  };
}

// sellerId, when passed, scopes the update to that seller's own rows (COALESCE makes
// it a no-op filter when omitted, so existing admin call sites are unaffected).
// Returns whether a row actually matched — callers scoped by sellerId use this to
// tell "not found" apart from "belongs to someone else" (both look like 0 rows).
export async function updateProduct(id: string, u: Partial<Product>, sellerId?: string): Promise<boolean> {
  await ensureTable();
  const db = getDb();
  const scope = sellerId ?? null;
  if (u.photoUrl !== undefined) {
    const rows = await db`
      UPDATE products SET
        name         = ${u.name ?? ''},
        size         = ${u.size ?? ''},
        best_before  = ${u.bestBefore || null},
        category     = ${u.category ?? 'Other'},
        notes        = ${u.notes ?? ''},
        price        = ${u.price ?? 0},
        market_price = ${u.marketPrice ?? 0},
        market_url   = COALESCE(${u.marketUrl ?? null}, market_url),
        market_checked = CASE
          WHEN ${u.marketUrl ?? null}::text IS NOT NULL AND ${u.marketUrl ?? ''}::text <> ''
           AND (${u.marketUrl ?? ''}::text IS DISTINCT FROM market_url OR ${u.marketPrice ?? 0}::numeric IS DISTINCT FROM market_price)
          THEN now() ELSE market_checked END,
        barcode      = ${u.barcode ?? ''},
        kosher       = ${u.kosher ?? false},
        halal        = ${u.halal ?? false},
        vegan        = ${u.vegan ?? false},
        photo_url    = ${u.photoUrl ?? ''},
        photo_url_2  = ${u.photoUrl2 ?? ''},
        photo_url_3  = ${u.photoUrl3 ?? ''}
      WHERE id = ${id} AND seller_id = COALESCE(${scope}, seller_id)
      RETURNING id
    `;
    return rows.length > 0;
  } else {
    const rows = await db`
      UPDATE products SET
        name         = ${u.name ?? ''},
        size         = ${u.size ?? ''},
        best_before  = ${u.bestBefore || null},
        category     = ${u.category ?? 'Other'},
        notes        = ${u.notes ?? ''},
        price        = ${u.price ?? 0},
        market_price = ${u.marketPrice ?? 0},
        market_url   = COALESCE(${u.marketUrl ?? null}, market_url),
        market_checked = CASE
          WHEN ${u.marketUrl ?? null}::text IS NOT NULL AND ${u.marketUrl ?? ''}::text <> ''
           AND (${u.marketUrl ?? ''}::text IS DISTINCT FROM market_url OR ${u.marketPrice ?? 0}::numeric IS DISTINCT FROM market_price)
          THEN now() ELSE market_checked END,
        barcode      = ${u.barcode ?? ''},
        kosher       = ${u.kosher ?? false},
        halal        = ${u.halal ?? false},
        vegan        = ${u.vegan ?? false}
      WHERE id = ${id} AND seller_id = COALESCE(${scope}, seller_id)
      RETURNING id
    `;
    return rows.length > 0;
  }
}

// Stock-only toggle — kept separate from updateProduct, which overwrites every field.
// sellerId scopes to that seller's own rows (same COALESCE trick as updateProduct).
export async function setProductStock(id: string, inStock: boolean, sellerId?: string): Promise<boolean> {
  await ensureTable();
  const db = getDb();
  const scope = sellerId ?? null;
  const rows = await db`
    UPDATE products SET in_stock = ${inStock}
    WHERE id = ${id} AND seller_id = COALESCE(${scope}, seller_id)
    RETURNING id
  `;
  return rows.length > 0;
}

// Quantity-only update — like setProductStock, kept apart from updateProduct.
export async function setProductQuantity(id: string, quantity: number | null): Promise<boolean> {
  await ensureTable();
  const db = getDb();
  const rows = await db`UPDATE products SET quantity = ${quantity} WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

export async function getProductByBarcode(barcode: string): Promise<{ id: string; name: string } | null> {
  if (!barcode) return null;
  await ensureTable();
  const db = getDb();
  const rows = await db`SELECT id, name FROM products WHERE barcode = ${barcode} LIMIT 1`;
  if (!rows[0]) return null;
  return { id: String(rows[0].id), name: String(rows[0].name) };
}

export async function incrementOrderCount(id: string): Promise<void> {
  const db = getDb();
  await db`UPDATE products SET order_count = order_count + 1 WHERE id = ${id}`;
}

export async function deleteProduct(id: string, sellerId?: string): Promise<{ photoUrl: string; photoUrl2: string; photoUrl3: string } | null> {
  await ensureTable();
  const db = getDb();
  const scope = sellerId ?? null;
  const rows = await db`
    DELETE FROM products
    WHERE id = ${id} AND seller_id = COALESCE(${scope}, seller_id)
    RETURNING photo_url, photo_url_2, photo_url_3
  `;
  if (!rows[0]) return null;
  return { photoUrl: String(rows[0].photo_url), photoUrl2: String(rows[0].photo_url_2 ?? ''), photoUrl3: String(rows[0].photo_url_3 ?? '') };
}

// ── Colours / flavours ─────────────────────────────────────────────────────
// A group is just products sharing group_id. Name, category and size are kept
// the same across a group; everything else is per colour.

export async function getProductGroupId(id: string): Promise<string | null> {
  const db = getDb();
  const rows = await db`SELECT group_id FROM products WHERE id = ${id}`;
  return rows[0] ? String(rows[0].group_id ?? '') : null;
}

// After a name/category/size edit on one colour, copy it to the others.
export async function syncGroupShared(id: string): Promise<void> {
  const db = getDb();
  await db`
    UPDATE products p SET name = s.name, category = s.category, size = s.size
    FROM products s
    WHERE s.id = ${id} AND s.group_id <> '' AND p.group_id = s.group_id AND p.id <> s.id
  `;
}

export async function setProductVariant(id: string, v: { variantName?: string; variantColor?: string }): Promise<boolean> {
  await ensureTable();
  const db = getDb();
  const rows = await db`
    UPDATE products SET
      variant_name  = COALESCE(${v.variantName ?? null}, variant_name),
      variant_color = COALESCE(${v.variantColor ?? null}, variant_color)
    WHERE id = ${id} RETURNING id
  `;
  return rows.length > 0;
}

// Puts products into one group. If any of them is already in a group, that
// whole group joins too. Name, category and size follow the first product.
// Returns the group's products.
export async function groupProducts(ids: string[]): Promise<Product[]> {
  await ensureTable();
  const db = getDb();
  if (ids.length < 2) return [];
  const rows = await db`SELECT id, group_id FROM products WHERE id = ANY(${ids}::text[])`;
  if (rows.length < 2) return [];
  const first = rows.find((r: any) => String(r.id) === ids[0]) ?? rows[0];
  const groupId = String(first.group_id || first.id);
  const oldGroups = rows.map((r: any) => String(r.group_id ?? '')).filter(Boolean);
  // Empty arrays can't be typed by Postgres, so the old-group part only runs when there is one.
  await db`UPDATE products SET group_id = ${groupId} WHERE id = ANY(${ids}::text[])`;
  if (oldGroups.length) await db`UPDATE products SET group_id = ${groupId} WHERE group_id = ANY(${oldGroups}::text[])`;
  await syncGroupShared(String(first.id));
  const out = await db`
    SELECT p.*, s.business_name AS seller_name FROM products p
    LEFT JOIN sellers s ON s.id = p.seller_id
    WHERE p.group_id = ${groupId} ORDER BY p.added_at
  `;
  return out.map(mapProductRow);
}

// Takes one colour out of its group. A group left with one product is undone.
export async function ungroupProduct(id: string): Promise<void> {
  await ensureTable();
  const db = getDb();
  const groupId = await getProductGroupId(id);
  if (!groupId) return;
  await db`UPDATE products SET group_id = '' WHERE id = ${id}`;
  await tidyGroup(groupId);
}

// A group with only one product left is no group: clear it.
export async function tidyGroup(groupId: string): Promise<void> {
  if (!groupId) return;
  const db = getDb();
  await db`
    UPDATE products SET group_id = ''
    WHERE group_id = ${groupId} AND (SELECT COUNT(*) FROM products WHERE group_id = ${groupId}) < 2
  `;
}

// "+ Colour": a copy of the product as a new colour in its group (the group
// is started if needed). Copies name, size, category, prices, market link,
// best before, notes and dietary tags; no photos, barcode or quantity.
export async function addColourCopy(sourceId: string, newId: string, variantName: string): Promise<Product | null> {
  await ensureTable();
  const db = getDb();
  await db`UPDATE products SET group_id = id WHERE id = ${sourceId} AND (group_id IS NULL OR group_id = '')`;
  const rows = await db`
    INSERT INTO products (id, name, size, best_before, category, notes, price, market_price, market_url, market_checked,
      photo_url, photo_url_2, photo_url_3, barcode, kosher, halal, vegan, seller_id, added_at, quantity, in_stock,
      group_id, variant_name, variant_color)
    SELECT ${newId}, name, size, best_before, category, notes, price, market_price, market_url, market_checked,
      '', '', '', '', kosher, halal, vegan, seller_id, ${new Date().toISOString()}, NULL, true,
      group_id, ${variantName}, ''
    FROM products WHERE id = ${sourceId}
    RETURNING id
  `;
  if (!rows[0]) return null;
  const out = await db`
    SELECT p.*, s.business_name AS seller_name FROM products p
    LEFT JOIN sellers s ON s.id = p.seller_id WHERE p.id = ${newId}
  `;
  return out[0] ? mapProductRow(out[0]) : null;
}

export async function createSeller(input: { businessName: string; contactName: string; phone: string; email: string }): Promise<Seller> {
  await ensureTable();
  const db = getDb();
  const id = Date.now().toString();
  const token = randomBytes(32).toString('base64url');
  const createdAt = new Date().toISOString();
  await db`
    INSERT INTO sellers (id, business_name, contact_name, phone, email, token, status, created_at)
    VALUES (${id}, ${input.businessName}, ${input.contactName}, ${input.phone}, ${input.email}, ${token}, 'pending', ${createdAt})
  `;
  return { id, businessName: input.businessName, contactName: input.contactName, phone: input.phone, email: input.email, token, status: 'pending', createdAt };
}

// Admin-only: includes each seller's bearer token. Never expose this via a public route.
export async function getAllSellers(): Promise<Seller[]> {
  await ensureTable();
  const db = getDb();
  const rows = await db`SELECT * FROM sellers ORDER BY created_at DESC`;
  return rows.map(mapSellerRow);
}

export async function getSellerByToken(token: string): Promise<Seller | null> {
  if (!token) return null;
  await ensureTable();
  const db = getDb();
  const rows = await db`SELECT * FROM sellers WHERE token = ${token} LIMIT 1`;
  if (!rows[0]) return null;
  return mapSellerRow(rows[0]);
}

export async function updateSellerStatus(id: string, status: 'approved' | 'rejected'): Promise<void> {
  await ensureTable();
  const db = getDb();
  await db`UPDATE sellers SET status = ${status} WHERE id = ${id}`;
}
