UPDATE subscriptions SET auto_renew = false WHERE auto_renew = true;
ALTER TABLE subscriptions ALTER COLUMN auto_renew SET DEFAULT false;

ALTER TABLE checkout_requests
  ADD COLUMN request_kind TEXT NOT NULL DEFAULT 'FIRST_PURCHASE';

UPDATE checkout_requests
SET request_kind = 'PLAN_CHANGE'
WHERE company_id IS NOT NULL
  AND status IN ('DRAFT', 'SUBMITTED', 'REVIEWING');

ALTER TABLE checkout_requests
  ADD CONSTRAINT checkout_requests_request_kind_valid
  CHECK (request_kind IN ('FIRST_PURCHASE', 'PLAN_CHANGE', 'SUBSCRIPTION_RENEWAL'));

CREATE INDEX checkout_requests_subscription_kind_status_idx
  ON checkout_requests (subscription_id, request_kind, status);