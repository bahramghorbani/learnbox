-- Additive enum expansion: old sign_in challenges and old app binaries remain valid.
-- Apply before deploying code that issues checkout_sign_in challenges; never remove sign_in on rollback.
ALTER TYPE otp_purpose ADD VALUE IF NOT EXISTS 'checkout_sign_in';
