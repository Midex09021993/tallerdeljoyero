ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'paddle',
  ADD COLUMN IF NOT EXISTS participante_id uuid;

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_provider
  ON public.subscriptions (user_id, provider, created_at DESC);

CREATE TABLE IF NOT EXISTS public.paypal_billing_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_key text NOT NULL,
  price_id text NOT NULL,
  product_id text NOT NULL,
  paypal_product_id text NOT NULL,
  paypal_plan_id text NOT NULL,
  environment text NOT NULL DEFAULT 'sandbox',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_key, price_id)
);

REVOKE ALL ON public.paypal_billing_plans FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.paypal_billing_plans TO service_role;

ALTER TABLE public.paypal_billing_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role manages paypal billing plans"
  ON public.paypal_billing_plans
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);