/**
 * The learner origin and cookie are shared by PWA and native shells (including Myket).
 * No client header, UA, bridge or query parameter can prove a web-only learner session.
 * Keep completion subscriptions invisible until a separately reviewed, server-authenticated
 * channel binding exists. This MUST NOT be changed to a configurable boolean flag.
 */
export function completionOfferChannelVerified(): boolean {
  return false;
}
