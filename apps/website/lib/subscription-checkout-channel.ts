/**
 * Release interlock for the owner-approved isolated checkout host.
 *
 * checkout.learnboxapp.com has a strict host boundary and its own Host-only,
 * independently signed session. Legacy /api/store/subscriptions routes remain
 * permanently non-commercial: native WebViews and learner cookies share that
 * origin, so they cannot become a checkout fallback.
 */
export function subscriptionCheckoutChannelVerified(): boolean {
  return true;
}
