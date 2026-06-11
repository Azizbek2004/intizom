import { useState } from 'react';
import { WebApp } from '../lib/telegram';
import { useInventory, writePendingOrder, useUserProfile } from '../hooks/useFirestoreData';
import { CATALOG, WebProduct } from '../constants/catalog';

const ADMIN_USERNAME = import.meta.env.VITE_ADMIN_USERNAME || 'intizom_admin';

function generateOrderId(): string {
  return `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2,6).toUpperCase()}`;
}

interface Props { uid: string }

export function StoreScreen({ uid }: Props) {
  const inv = useInventory(uid);
  const profile = useUserProfile(uid);
  const [ordering, setOrdering] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleBuy = async (product: WebProduct) => {
    if (ordering) return;
    setOrdering(product.id);
    try {
      const orderId = generateOrderId();
      const telegramUsername = WebApp?.initDataUnsafe?.user?.username;

      await writePendingOrder(uid, orderId, product.id, product.title, product.priceUZS, telegramUsername);

      const priceStr = new Intl.NumberFormat('uz-UZ', { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 }).format(product.priceUZS);
      const msg = encodeURIComponent(`🛒 Order: ${orderId}\nProduct: ${product.title}\nPrice: ${priceStr}\nUID: ${uid}`);
      const url = `https://t.me/${ADMIN_USERNAME}?text=${msg}`;

      if (WebApp) {
        WebApp.openTelegramLink(url);
      } else {
        window.open(url, '_blank');
      }

      showToast(`✅ Order created! Send the message to @${ADMIN_USERNAME} to complete.`);
    } catch {
      showToast('⚠️ Failed to create order. Try again.');
    } finally {
      setOrdering(null);
    }
  };

  const hasFeature = (featureKey?: string) =>
    featureKey ? (inv?.unlockedFeatures || []).includes(featureKey) : false;

  return (
    <div className="screen">
      {/* Inventory balance */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-around', marginBottom: 16 }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 22 }}>🔥</div>
          <div style={{ fontWeight: 'bold', fontSize: 20 }}>{inv?.mercyTokens ?? 0}</div>
          <div style={{ fontSize: 11, color: 'var(--tg-hint)' }}>Mercy</div>
        </div>
        <div style={{ width: 1, background: 'var(--tg-hint)', opacity: 0.2 }} />
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 22 }}>🛡️</div>
          <div style={{ fontWeight: 'bold', fontSize: 20 }}>{inv?.shieldTokens ?? 0}</div>
          <div style={{ fontSize: 11, color: 'var(--tg-hint)' }}>Shield</div>
        </div>
      </div>

      {/* How it works */}
      <div style={{ padding: '10px 14px', background: 'rgba(36,129,204,0.1)', borderRadius: 10, borderLeft: '3px solid #2481cc', marginBottom: 20, fontSize: 13, color: 'var(--tg-hint)' }}>
        Tap "Buy" → a prefilled message opens in Telegram → send it to complete payment. Items are unlocked after admin confirms.
      </div>

      <h2 className="screen-title">🛍️ Store</h2>

      {CATALOG.map((product) => {
        const owned = hasFeature(product.featureKey);
        return (
          <div key={product.id} className="product-card" style={{ opacity: owned ? 0.6 : 1 }}>
            <div className="product-icon">{product.emoji}</div>
            <div className="product-info">
              <div className="product-title">{product.title}</div>
              <div className="product-desc">{product.description}</div>
              <div className="product-price">
                {new Intl.NumberFormat('uz-UZ', { style: 'currency', currency: 'UZS', maximumFractionDigits: 0 }).format(product.priceUZS)}
              </div>
            </div>
            <button
              className="btn btn-primary"
              style={{ width: 90, fontSize: 13, padding: '8px 0', opacity: owned || ordering === product.id ? 0.5 : 1 }}
              disabled={owned || ordering !== null}
              onClick={() => handleBuy(product)}
            >
              {owned ? 'Owned' : ordering === product.id ? '…' : 'Buy'}
            </button>
          </div>
        );
      })}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
