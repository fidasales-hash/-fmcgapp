export interface Product {
  id: string;
  name: string;
  size: string;
  bestBefore: string; // YYYY-MM-DD
  category: string;
  notes: string;
  price: number;       // ZAR clearance price
  marketPrice: number; // ZAR normal retail price
  marketUrl?: string;  // page at a retailer showing marketPrice ('' = none)
  marketCheckedAt?: string; // ISO time the link/market price was last saved ('' = never)
  // Colours / flavours: products sharing a groupId show as one shop card.
  // Each keeps its own photo, barcode, price, qty and stock; name, category
  // and size are kept the same across the group.
  groupId?: string;      // '' = not grouped
  variantName?: string;  // e.g. "Love That Red", "Lemon"
  variantColor?: string; // optional dot colour, e.g. "#b71c1c"
  photoUrl: string;
  photoUrl2: string;
  photoUrl3: string;
  barcode: string;
  kosher: boolean;
  halal: boolean;
  vegan: boolean;
  addedAt: string; // ISO
  orderCount: number;
  quantity?: number | null; // null = not entered
  inStock: boolean;   // false = sold out, shown as "Sold out"
  sellerId: string;   // '' = shop's own stock
  sellerName: string; // '' = shop's own stock
}

export interface Seller {
  id: string;
  businessName: string;
  contactName: string;
  phone: string;
  email: string;
  token: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string; // ISO
}
