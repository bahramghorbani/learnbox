/**
 * Release interlock, not client detection.
 *
 * Current native shells and browsers share the same origin and authenticated
 * learner cookie. Neither LearnBoxNative, a client-selected channel nor a User-Agent
 * proves a web-only purchase context at the server. Until a separately reviewed
 * trusted channel boundary exists, no HTTP subscription offer or checkout may be
 * enabled, even if an operator turns on every commerce flag. Existing access,
 * callbacks and ordinary permanent-pack checkout are deliberately unaffected.
 *
 * Do not turn this into an environment override or infer approval from a header.
 */
export function subscriptionCheckoutChannelVerified(): boolean {
  return false;
}
