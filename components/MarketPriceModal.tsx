'use client';
import { useEffect, useRef } from 'react';
import type { Product } from '@/lib/types';
import { cleanMarketUrl, marketRetailerName } from '@/lib/marketUrl';
import { photoSrc } from '@/lib/photoSrc';

// Shop: opened from a card's crossed-out market price. Shows where that price
// comes from and the saving, so customers can check the deal without leaving
// the shop; "View on <retailer>" opens the real page in a new tab.
// Retailer pages can't be shown inside the pop-up: Takealot, Checkers,
// Woolworths, Dis-Chem and Clicks all refuse to be embedded in other sites.
export default function MarketPriceModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const link = cleanMarketUrl(product.marketUrl);
  const retailer = marketRetailerName(link);
  const save = Math.max(0, product.marketPrice - product.price);
  const pct = product.marketPrice > 0 ? Math.round((save / product.marketPrice) * 100) : 0;
  const checked = product.marketCheckedAt ? new Date(product.marketCheckedAt) : null;

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="mp-backdrop" onClick={onClose}>
      <div className="mp-modal" role="dialog" aria-modal="true" aria-labelledby="mp-title" onClick={e => e.stopPropagation()}>
        <div className="mp-grab" aria-hidden="true" />
        <div className="mp-head">
          <b id="mp-title">Market price</b>
          <button type="button" className="mp-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="mp-body">
          <div className="mp-prod">
            {product.photoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={photoSrc(product.photoUrl, 128)} alt="" className="mp-thumb" />
              : <div className="mp-thumb" />}
            <div>
              <div className="mp-name">{product.name}</div>
              {(product.size || product.variantName) && <div className="mp-size">{[product.variantName, product.size].filter(Boolean).join(' · ')}</div>}
            </div>
          </div>
          <div className="mp-rows">
            <div className="mp-row"><span>{retailer ? `At ${retailer}` : 'Market price'}</span><b className="mp-mkt">R {product.marketPrice.toFixed(2)}</b></div>
            <div className="mp-row"><span>Our price</span><b className="mp-our">R {Number(product.price).toFixed(2)}</b></div>
            {save > 0 && <div className="mp-row mp-save"><span>You save</span><b>R {save.toFixed(2)} ({pct}%)</b></div>}
          </div>
          {checked && !isNaN(checked.getTime()) && (
            <p className="mp-checked">Price checked on {checked.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
          )}
        </div>
        <div className="mp-foot">
          {link && (
            <a className="mp-view" href={link} target="_blank" rel="noopener noreferrer nofollow">
              View on {retailer || 'the shop'} ↗
            </a>
          )}
          <button ref={closeRef} type="button" className="mp-close" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
