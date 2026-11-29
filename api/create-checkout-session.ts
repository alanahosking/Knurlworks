import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
// Shared with the website, so cart and checkout can't disagree.
// These paths must stay relative and end in .js.
import { priceCart, shippingDisplayName } from '../src/lib/checkout.js';

/**
 * A plain HTML <form> POST (not a fetch() + client-side redirect) so the
 * browser performs a native navigation the whole way through. The previous
 * fetch-then-`window.location.href` version got silently blocked by some
 * ad-blocker/privacy extensions, which specifically flag delayed,
 * JS-triggered redirects to third-party domains — a real HTTP redirect
 * from a form submission doesn't trigger that heuristic.
 *
 * Because the browser navigates away regardless of outcome, errors can't
 * be returned as JSON for inline display — instead we redirect back to
 * `returnTo` with a `checkout_error` query param, which CartDrawer reads
 * on mount.
 *
 * The param carries only a short code (see CheckoutErrorCode), never text:
 * customers must not see internal details, and CartDrawer maps codes to
 * fixed messages so a crafted link can't make the site display arbitrary
 * text. The real reason is logged for Vercel's runtime logs.
 */
type CheckoutErrorCode = 'cart' | 'unavailable';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const body = req.body as { lines?: unknown; returnTo?: unknown } | undefined;
  const returnTo = typeof body?.returnTo === 'string' && /^\/(?![/\\])/.test(body.returnTo) ? body.returnTo : '/';

  const fail = (code: CheckoutErrorCode, reason: string) => {
    console.error(`checkout failed (${code}): ${reason}`);
    res.redirect(303, `${returnTo}?checkout_error=${code}`);
  };

  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return fail('unavailable', `method ${req.method} not allowed`);
    }

    const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!secretKey) {
      return fail('unavailable', 'STRIPE_SECRET_KEY is not set');
    }

    let rawLines: unknown;
    try {
      rawLines = typeof body?.lines === 'string' ? JSON.parse(body.lines) : undefined;
    } catch {
      return fail('cart', 'cart lines are not valid JSON');
    }
    // Prices, weights and shipping are all worked out here from IDs, sizes and quantities.
    const cart = priceCart(rawLines);
    if (!cart.ok) {
      return fail('cart', cart.reason);
    }

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = cart.lines.map((line) => ({
      quantity: line.quantity,
      price_data: {
        currency: 'aud',
        unit_amount: line.unitPriceCents,
        product_data: { name: line.name },
      },
    }));

    const origin = (req.headers.origin as string | undefined) ?? `https://${req.headers.host}`;

    const stripe = new Stripe(secretKey);

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      shipping_address_collection: { allowed_countries: ['AU'] },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            fixed_amount: { amount: cart.shipping.amountCents, currency: 'aud' },
            display_name: shippingDisplayName(cart.shipping),
          },
        },
      ],
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout/cancel`,
    });

    if (!session.url) {
      return fail('unavailable', 'Stripe returned a session without a URL');
    }

    return res.redirect(303, session.url);
  } catch (err) {
    console.error('create-checkout-session crashed', err);
    return fail('unavailable', err instanceof Error ? err.message : String(err));
  }
}
