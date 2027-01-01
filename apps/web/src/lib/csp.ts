/**
 * The Content-Security-Policy, in one place so next.config.ts and middleware.ts cannot drift apart.
 *
 * Signed-in, staff and sign-in pages are rendered per request, so middleware gives each response a fresh nonce and
 * those pages run no other inline script. Public pages are prerendered and cached; their inline scripts cannot carry a
 * per-request nonce, so they keep 'unsafe-inline'. Every page refuses inline event handlers (onerror=, onclick=).
 */

/** Hash of VIEWER_HINT_SCRIPT, the one inline script this app writes itself (checked in csp.test.ts). */
export const VIEWER_HINT_SHA256 = "sha256-PLKeHQ92QhrWMpc91O1yGLsbSyfWLC3DmbS4+FnLKUA=";

export function contentSecurityPolicy(opts: { isProd: boolean; vercelToolbar: boolean; nonce?: string }): string {
  const { isProd, vercelToolbar, nonce } = opts;
  const live = vercelToolbar ? " https://vercel.live" : "";
  const pusher = vercelToolbar ? " wss://ws-us3.pusher.com" : "";
  const inline = nonce ? `'nonce-${nonce}' '${VIEWER_HINT_SHA256}'` : "'unsafe-inline'";
  return [
    "default-src 'self'",
    `script-src 'self' ${inline} 'wasm-unsafe-eval'${isProd ? "" : " 'unsafe-eval'"} https://checkout.razorpay.com https://www.googletagmanager.com${live}`,
    "script-src-attr 'none'",
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    `connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://www.googletagmanager.com${live}${pusher}`,
    `frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com${live}`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'self'",
    "form-action 'self' https://api.razorpay.com",
  ].join("; ");
}
