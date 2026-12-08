# Store submissions ledger

Append-only record of every binary submitted to an app store. Rules: [`VERSIONING.md`](VERSIONING.md).
Status is one of `submitted`, `in_review`, `published`, `suspended` (published, then disabled by the
store), `rejected`, `superseded`. Never delete or
renumber a row; a rejected build's number stays consumed.

<!-- ledger:start -->

| Platform | Store       | Version | Build | Source commit                            | Artifact SHA-256                                                 | Submitted  | Status     |
| -------- | ----------- | ------- | ----- | ---------------------------------------- | ---------------------------------------------------------------- | ---------- | ---------- |
| android  | cafe_bazaar | 0.1.1   | 2     | 40cd19c3c4b5d726c01b95a4fc2d15e8b0b5c453 | e1b8c09299c081ede643c1e0239c8035776f16a03100164aec4675f6d865170d | 2026-10-31 | published  |
| android  | myket       | 0.1.1   | 2     | b1ce241cb7cd4438ecb60bc08b8a09cfc2a3bdec | 9737d97ef7e2abd29dfb760301232f7e449df3e05f989215662cb64949c00710 | 2026-10-27 | superseded |
| ios      | sibapp      | 0.1.1   | 2     | ef9328035b49e203f96cdb9cd6631b01ac62cfa4 | 039cea2d061f0a82b57b88606c7a250b4ed73b35532b96a8ada9dfccb547a6cf | 2026-11-01 | published  |
| ios      | sibapp      | 0.1.2   | 3     | d13c8584cc23c30ec716fc968afd2ec60d50c66c | 27f953602814b587e0c5d21c46a01b3304ca7a53aa91e73d9db6b9647438ed2d | 2026-12-08 | in_review  |
| android  | cafe_bazaar | 0.1.2   | 3     | 237119c02d6d42bfef7a7e959e83fbd27105a231 | 1385b72e60482681af3926faebb0f4b430b17b68c817823bb6e15461bca94618 | 2026-11-02 | suspended  |
| android  | myket       | 0.1.2   | 3     | 237119c02d6d42bfef7a7e959e83fbd27105a231 | 1cb1cb9474a213a59d0e3a3fbe831dd76f04e3207ef574b13608c2d20d630500 | 2026-11-02 | published  |
| android  | cafe_bazaar | 0.1.3   | 4     | 2d1d12a1578eaacbffa325ce35ad65497eb8a061 | 7a8687051b38cbd54c98c29cef63fe3279993934d93f705c3c9ffc676f5478cd | 2026-11-22 | published  |

<!-- ledger:end -->

Notes:

- Both Android artifacts are signed by the same release certificate (SHA-256 prefix
  `4aa1b1ec96b36adf`). Every future Android build for any store must use that same key, or
  installed users cannot update. The keystore is owner-held and is never committed.
- `apps/android` is unchanged since `40cd19c` and `apps/ios` since `ef93280`, so those commits are
  the exact sources of the rows above.
- Myket `0.1.1+2` was built on 2026-10-27 12:04 (+03:30) from the working tree that became commit
  `b1ce241` (it already carries the `ir.mservices.market.BILLING` permission added there) and
  contains the real Myket billing flow. It and the Bazaar build share `versionCode` 2 as separate
  flavor artifacts; each store has only one build 2.
- Android `0.1.2+3` (both stores, 2026-11-02) fixes the Bazaar purchase hang on MIUI (PR #511).
  It replaced Myket `0.1.1+2` while that build was still in review, so that row is `superseded`.
- Myket published `0.1.2+3` on 2026-11-08 (public listing, checked 2026-11-15). Café Bazaar
  published it, then disabled it on 2026-11-14 because Google Play Protect warns on install; Bazaar
  serves `0.1.1+2` again until that is resolved. Build 3 stays consumed in both stores.
- Android `0.1.3+4` (Cafe Bazaar, PR #589, merge `2d1d12a`) changes only the version number from `0.1.2+3`, to give Bazaar a fresh release after its Play Protect suspension. The owner reports it is published and Play Protect no longer warns (2026-12-04). The artifact hash is the file the owner downloaded from the Bazaar developer panel; it is byte-identical to the locally built and device-tested APK (signing certificate prefix `4aa1b1ec96b36adf`). The submission date is not recorded in the repository; `2026-11-22` is an approximation after the 2026-11-21 build and should be corrected if the Bazaar panel shows another date.
