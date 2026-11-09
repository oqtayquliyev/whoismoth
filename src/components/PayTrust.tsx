'use client';
// Trust row under every payment button: accepted cards, "Secure payment · Pay once · No subscription", the refund
// promise. CheckoutOverlay shows the same row in a popup while the browser is sent to the secure checkout.
import { useFormStatus } from 'react-dom';

const CARDS = ['VISA', 'Mastercard', 'AMEX', 'Discover', 'PayPal'];

function Lock() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
function Shield() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  );
}

export function PayTrust({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`pt${compact ? ' pt-compact' : ''}`}>
      <ul className="pt-cards" aria-label="Accepted payment methods">
        {CARDS.map((c) => (
          <li key={c} className={`pt-card pt-${c.toLowerCase()}`}>
            {c}
          </li>
        ))}
      </ul>
      <p className="pt-line">
        <Lock /> Secure payment <span aria-hidden="true">·</span> Pay once <span aria-hidden="true">·</span> No subscription
      </p>
      <p className="pt-refund">
        <Shield /> Held until you approve the work. Unfilled roles are refunded in full.
      </p>
    </div>
  );
}

/** A popup while a payment form submits and the browser goes to the checkout. Put it inside the <form>. */
export function CheckoutOverlay({ amount }: { amount?: string }) {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return <CheckoutPopup amount={amount} />;
}

export function CheckoutPopup({ amount }: { amount?: string }) {
  return (
    <div className="pt-overlay" role="status" aria-live="polite">
      <div className="pt-pop">
        <span className="pt-spin" aria-hidden="true" />
        <b>Redirecting to secure checkout{amount ? ` · ${amount}` : ''}</b>
        <span className="pt-sub">You pay on Gumroad. You come back here as soon as the payment is confirmed.</span>
        <PayTrust />
      </div>
    </div>
  );
}
