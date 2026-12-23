import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Menu, Search, ShoppingBag, X } from 'lucide-react';
import type { AuthUser, CartItem, Order, Product, ProductCategory } from './types';
import { api } from './lib/api';
import { ProductCard } from './components/ProductCard';
import { CartDrawer } from './components/CartDrawer';
import { ProductDetailView } from './components/ProductDetailView';
import { CheckoutView } from './components/CheckoutView';
import { OrderConfirmationView } from './components/OrderConfirmationView';
import { AccountView } from './components/AccountView';
import { AdminView } from './components/AdminView';

const HERO_IMAGE = '/src/assets/images/hero_kestrel_desk_1798052548530.jpg';
const CART_STORAGE_KEY = 'kestrel_goods_cart_v1';

type Route =
  | { view: 'home' }
  | { view: 'shop'; onlyNew?: boolean }
  | { view: 'product'; product: Product }
  | { view: 'checkout' }
  | { view: 'confirmation'; order: Order }
  | { view: 'account' }
  | { view: 'admin' };

const CATEGORY_TABS: Array<'All' | ProductCategory> = [
  'All',
  'Lighting',
  'Audio',
  'Tableware',
  'Carry',
  'Objects',
];

function readInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is CartItem =>
        Boolean(i) &&
        typeof i.productId === 'string' &&
        Number.isInteger(i.quantity) &&
        i.quantity > 0,
    );
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState<Route>({ view: 'home' });
  const [products, setProducts] = useState<Product[]>([]);
  const [shipping, setShipping] = useState({ freeThreshold: 150, flatFee: 12 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => readInitialCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth tokens stay strictly in React memory (never localStorage).
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  // Catalogue toolbar filters
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'newest'>(
    'featured',
  );

  // Notification toast
  const [toast, setToast] = useState<string | null>(null);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3200);
  }

  async function refreshProducts() {
    setLoadError(null);
    try {
      const res = await api.getProducts();
      setProducts(res.products);
      setShipping(res.shipping);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshProducts();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues.
    }
  }, [cart]);

  function navigate(next: Route) {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAddToCart(product: Product, quantity = 1) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + quantity);
        return prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: nextQty } : item,
        );
      }
      return [...prev, { productId: product.id, quantity: Math.min(product.stock, quantity) }];
    });
    notify(`Added ${product.name} to bag`);
  }

  function handleUpdateQty(productId: string, nextQty: number) {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    const product = products.find((p) => p.id === productId);
    const maxQty = product ? product.stock : 99;
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, quantity: Math.min(maxQty, nextQty) } : item,
      ),
    );
  }

  function handleRemoveFromCart(productId: string) {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }

  function handleAuthSuccess(newToken: string, newUser: AuthUser) {
    setToken(newToken);
    setUser(newUser);
    notify(`Signed in as ${newUser.name}`);
  }

  async function handleLogout() {
    try {
      await api.logout(token);
    } catch {
      // Clear local session regardless.
    }
    setToken(null);
    setUser(null);
    notify('Signed out');
  }

  const totalBagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured).slice(0, 3),
    [products],
  );

  const filteredCatalogue = useMemo(() => {
    let list = [...products];
    if (route.view === 'shop' && route.onlyNew) {
      list = list.filter((p) => p.newArrival);
    }
    if (categoryFilter !== 'All') {
      list = list.filter((p) => p.category === categoryFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q),
      );
    }
    switch (sortBy) {
      case 'price-asc':
        list.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        list.sort((a, b) => b.price - a.price);
        break;
      case 'newest':
        list.sort((a, b) => Number(b.newArrival) - Number(a.newArrival));
        break;
      default:
        list.sort(
          (a, b) => Number(b.featured) - Number(a.featured) || Number(b.bestSeller) - Number(a.bestSeller),
        );
    }
    return list;
  }, [products, route, categoryFilter, searchQuery, sortBy]);

  const relatedProducts = useMemo(() => {
    if (route.view !== 'product') return [];
    return products
      .filter((p) => p.id !== route.product.id && (p.category === route.product.category || p.featured))
      .slice(0, 3);
  }, [products, route]);

  const activeProduct =
    route.view === 'product'
      ? products.find((p) => p.id === route.product.id) || route.product
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F7] text-[#18181B]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#E6E3DD] bg-[#FAF9F7]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6">
          {/* Zone 1: Single-element Brand wordmark */}
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('All');
              navigate({ view: 'home' });
            }}
            className="font-display text-xl font-medium tracking-tight text-[#18181B] whitespace-nowrap shrink-0"
          >
            Kestrel Goods
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium text-[#52525B] md:flex"
          >
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('All');
                navigate({ view: 'shop' });
              }}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#18181B] ${
                route.view === 'shop' && !route.onlyNew ? 'text-[#18181B] underline underline-offset-8 decoration-[#B45309]' : ''
              }`}
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('All');
                navigate({ view: 'shop', onlyNew: true });
              }}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#18181B] ${
                route.view === 'shop' && route.onlyNew ? 'text-[#18181B] underline underline-offset-8 decoration-[#B45309]' : ''
              }`}
            >
              New Arrivals
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'account' })}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#18181B] ${
                route.view === 'account' ? 'text-[#18181B] underline underline-offset-8 decoration-[#B45309]' : ''
              }`}
            >
              Account
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'admin' })}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#18181B] ${
                route.view === 'admin' ? 'text-[#18181B] underline underline-offset-8 decoration-[#B45309]' : ''
              }`}
            >
              Admin
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-[#18181B] px-4 text-xs font-medium text-[#FAF9F7] whitespace-nowrap shrink-0 transition-colors hover:bg-[#B45309]"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">Bag ({totalBagCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-md text-[#18181B] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[#E6E3DD] bg-[#FAF9F7] px-6 py-4 md:hidden"
          >
            <div className="flex flex-col gap-1 text-sm font-medium text-[#52525B]">
              <button
                type="button"
                onClick={() => navigate({ view: 'shop' })}
                className="min-h-[44px] text-left hover:text-[#18181B]"
              >
                Shop
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'shop', onlyNew: true })}
                className="min-h-[44px] text-left hover:text-[#18181B]"
              >
                New Arrivals
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'account' })}
                className="min-h-[44px] text-left hover:text-[#18181B]"
              >
                Account
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'admin' })}
                className="min-h-[44px] text-left hover:text-[#18181B]"
              >
                Admin
              </button>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {loadError && (
          <div className="mx-auto max-w-[1200px] px-6 pt-8">
            <div
              role="alert"
              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              {loadError}
            </div>
          </div>
        )}

        {route.view === 'home' && (
          <>
            {/* Section 1: Editorial Split Hero */}
            <section className="mx-auto max-w-[1200px] px-6 py-12 md:py-16">
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-12">
                <div className="flex flex-col justify-center lg:col-span-5">
                  <p className="text-xs font-medium text-[#71717A]">
                    Studio Collection · Autumn–Winter
                  </p>
                  <h1 className="mt-4 font-display text-4xl font-medium leading-[1.08] tracking-tight text-[#18181B] sm:text-5xl">
                    Quiet objects for considered workspaces
                  </h1>
                  <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#52525B]">
                    Small-batch lighting, near-field audio, stoneware, and vegetable-tanned carry
                    goods built from honest materials designed to age with daily use.
                  </p>
                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter('All');
                        navigate({ view: 'shop' });
                      }}
                      className="inline-flex h-11 items-center gap-2 rounded-md bg-[#18181B] px-6 text-sm font-medium text-[#FAF9F7] transition-colors hover:bg-[#B45309]"
                    >
                      Explore collection
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'shop', onlyNew: true })}
                      className="text-sm font-medium text-[#18181B] underline decoration-[#D4D0C8] underline-offset-4 transition-colors hover:decoration-[#B45309]"
                    >
                      View new arrivals
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="aspect-[16/9] w-full overflow-hidden rounded-lg bg-[#E9E6E0] lg:h-full lg:aspect-auto lg:min-h-[400px]">
                    <img
                      src={HERO_IMAGE}
                      alt="Minimalist oak studio desk with brushed aluminum task lamp, stoneware vessel, and saddle leather mat"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Featured Collection */}
            <section className="border-t border-[#E6E3DD] bg-[#FAF9F7]">
              <div className="mx-auto max-w-[1200px] px-6 py-16 md:py-20">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#71717A]">Featured objects</p>
                    <h2 className="mt-1.5 font-display text-3xl font-medium text-[#18181B]">
                      Best-selling editions
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('All');
                      navigate({ view: 'shop' });
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#18181B] transition-colors hover:text-[#B45309]"
                  >
                    Browse all {products.length} items
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {loading ? (
                  <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3].map((k) => (
                      <div key={k} className="aspect-[4/3] animate-pulse rounded-lg bg-[#EEEDE9]" />
                    ))}
                  </div>
                ) : (
                  <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
                    {featuredProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onSelect={(p) => navigate({ view: 'product', product: p })}
                        onAddToCart={(p) => handleAddToCart(p, 1)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Section 3: Material Craft & Architecture Band */}
            <section className="border-t border-[#E6E3DD] bg-[#F2F0EC]">
              <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 px-6 py-16 md:grid-cols-3 md:py-20">
                <div>
                  <h2 className="font-display text-2xl font-medium text-[#18181B]">
                    Built for longevity
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
                    Every item ships with replaceable fasteners, honest solid metals or natural
                    leather, and straightforward 30-day returns.
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#18181B]">Shop by discipline</h3>
                  <ul className="mt-3 space-y-2 text-sm text-[#52525B]">
                    {(['Lighting', 'Audio', 'Tableware', 'Carry', 'Objects'] as ProductCategory[]).map(
                      (cat) => (
                        <li key={cat}>
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryFilter(cat);
                              navigate({ view: 'shop' });
                            }}
                            className="transition-colors hover:text-[#B45309]"
                          >
                            {cat}
                          </button>
                        </li>
                      ),
                    )}
                  </ul>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#18181B]">
                    Production-ready architecture
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
                    Deployed as a React and Vite storefront paired with Vercel serverless API
                    functions, signed session security, and flexible cloud media support.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ view: 'admin' })}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#18181B] underline decoration-[#C7C2B8] underline-offset-4 hover:decoration-[#B45309]"
                  >
                    Inspect admin & system status
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        {route.view === 'shop' && (
          <section className="mx-auto max-w-[1200px] px-6 py-10 md:py-14">
            <div className="border-b border-[#E6E3DD] pb-8">
              <h1 className="font-display text-3xl font-medium text-[#18181B] md:text-4xl">
                {route.onlyNew ? 'New Arrivals' : 'Product Catalogue'}
              </h1>
              <p className="mt-2 text-sm text-[#71717A] tabular-nums">
                Showing {filteredCatalogue.length} object(s)
              </p>

              {/* Toolbar: Search, Category segmented tabs, Sort */}
              <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F2F0EC] p-1">
                  {CATEGORY_TABS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        categoryFilter === cat
                          ? 'bg-white text-[#18181B] shadow-sm'
                          : 'text-[#52525B] hover:text-[#18181B]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="relative flex-1 sm:w-64">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search objects or SKU…"
                      aria-label="Search products"
                      className="h-10 w-full rounded-md border border-[#D4D0C8] bg-white pl-9 pr-3 text-sm text-[#18181B]"
                    />
                  </div>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    aria-label="Sort products"
                    className="h-10 rounded-md border border-[#D4D0C8] bg-white px-3 text-sm text-[#18181B]"
                  >
                    <option value="featured">Featured</option>
                    <option value="newest">Newest</option>
                    <option value="price-asc">Price: Low to high</option>
                    <option value="price-desc">Price: High to low</option>
                  </select>
                </div>
              </div>
            </div>

            {filteredCatalogue.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-base font-medium text-[#18181B]">No matching products found</p>
                <p className="mt-1.5 text-sm text-[#71717A]">
                  Try clearing your search or selecting another category.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('All');
                    setSearchQuery('');
                    setSortBy('featured');
                    navigate({ view: 'shop' });
                  }}
                  className="mt-5 rounded-md bg-[#18181B] px-5 py-2.5 text-sm font-medium text-[#FAF9F7] hover:bg-[#B45309]"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
                {filteredCatalogue.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={(p) => navigate({ view: 'product', product: p })}
                    onAddToCart={(p) => handleAddToCart(p, 1)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {route.view === 'product' && activeProduct && (
          <ProductDetailView
            product={activeProduct}
            related={relatedProducts}
            onBack={() => navigate({ view: 'shop' })}
            onAddToCart={(p, qty) => {
              handleAddToCart(p, qty);
              setCartOpen(true);
            }}
            onSelectProduct={(p) => navigate({ view: 'product', product: p })}
          />
        )}

        {route.view === 'checkout' && (
          <CheckoutView
            items={cart}
            products={products}
            user={user}
            token={token}
            freeShippingThreshold={shipping.freeThreshold}
            flatShippingFee={shipping.flatFee}
            onBack={() => navigate({ view: 'shop' })}
            onOrderPlaced={(order) => {
              setCart([]);
              void refreshProducts();
              navigate({ view: 'confirmation', order });
            }}
          />
        )}

        {route.view === 'confirmation' && (
          <OrderConfirmationView
            order={route.order}
            onContinueShopping={() => navigate({ view: 'shop' })}
            onViewAccount={() => navigate({ view: 'account' })}
          />
        )}

        {route.view === 'account' && (
          <AccountView
            user={user}
            token={token}
            onAuthSuccess={handleAuthSuccess}
            onLogout={() => void handleLogout()}
          />
        )}

        {route.view === 'admin' && (
          <AdminView
            user={user}
            token={token}
            products={products}
            onAuthSuccess={handleAuthSuccess}
            onLogout={() => void handleLogout()}
            onProductsChanged={refreshProducts}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="border-t border-[#E6E3DD] bg-[#FAF9F7]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 py-12 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="font-display text-lg font-medium text-[#18181B]">Kestrel Goods</p>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#71717A]">
              CS439 Cloud Computing Assignment No. 2 storefront — migrated to Vercel for production
              hosting.
            </p>
          </div>
          <div className="flex flex-wrap gap-10 text-xs text-[#52525B]">
            <div className="space-y-2">
              <p className="font-semibold text-[#18181B]">Store</p>
              <button
                type="button"
                onClick={() => navigate({ view: 'shop' })}
                className="block hover:text-[#18181B]"
              >
                All Products
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'shop', onlyNew: true })}
                className="block hover:text-[#18181B]"
              >
                New Arrivals
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'account' })}
                className="block hover:text-[#18181B]"
              >
                Order Lookup
              </button>
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-[#18181B]">Shipping & Policies</p>
              <p>Free shipping over $150</p>
              <p>30-day studio returns</p>
              <p>Simulated checkout only</p>
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-[#18181B]">Management</p>
              <button
                type="button"
                onClick={() => navigate({ view: 'admin' })}
                className="block hover:text-[#18181B]"
              >
                Admin Console
              </button>
              <p>support@kestrelgoods.example</p>
            </div>
          </div>
        </div>
        <div className="border-t border-[#EEEDE9] px-6 py-4 text-center text-[11px] text-[#71717A]">
          © {new Date().getFullYear()} Kestrel Goods · Academic Cloud Computing Demonstration
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        items={cart}
        products={products}
        freeShippingThreshold={shipping.freeThreshold}
        flatShippingFee={shipping.flatFee}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveFromCart}
        onCheckout={() => navigate({ view: 'checkout' })}
        onExplore={() => navigate({ view: 'shop' })}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-[#18181B] px-5 py-2.5 text-xs font-medium text-[#FAF9F7] shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
