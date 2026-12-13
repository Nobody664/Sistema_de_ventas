CREATE OR REPLACE FUNCTION is_jsonb_string_array(value JSONB)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT CASE
    WHEN jsonb_typeof(value) IS DISTINCT FROM 'array' THEN FALSE
    ELSE NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(value) AS entries(entry)
      WHERE jsonb_typeof(entry) <> 'string'
    )
  END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM plans
    WHERE price_monthly < 0
      OR price_yearly < 0
      OR "maxUsers" < 1
      OR "maxProducts" < 1
      OR api_quota < 0
      OR (features IS NOT NULL AND NOT is_jsonb_string_array(features))
      OR (modules IS NOT NULL AND NOT is_jsonb_string_array(modules))
      OR (permissions IS NOT NULL AND NOT is_jsonb_string_array(permissions))
  ) THEN
    RAISE EXCEPTION 'Plan integrity migration blocked: invalid prices, limits, quotas, or JSON arrays exist in plans';
  END IF;
END;
$$;

ALTER TABLE plans
  ADD CONSTRAINT plans_price_monthly_nonnegative CHECK (price_monthly >= 0),
  ADD CONSTRAINT plans_price_yearly_nonnegative CHECK (price_yearly >= 0),
  ADD CONSTRAINT plans_max_users_positive CHECK ("maxUsers" >= 1),
  ADD CONSTRAINT plans_max_products_positive CHECK ("maxProducts" >= 1),
  ADD CONSTRAINT plans_api_quota_nonnegative CHECK (api_quota >= 0),
  ADD CONSTRAINT plans_features_string_array CHECK (features IS NULL OR is_jsonb_string_array(features)),
  ADD CONSTRAINT plans_modules_string_array CHECK (modules IS NULL OR is_jsonb_string_array(modules)),
  ADD CONSTRAINT plans_permissions_string_array CHECK (permissions IS NULL OR is_jsonb_string_array(permissions));
