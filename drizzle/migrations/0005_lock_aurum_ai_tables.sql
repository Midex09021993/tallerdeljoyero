ALTER TABLE public.aurum_ai_provider_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aurum_ai_credit_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aurum_ai_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aurum_ai_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aurum_ai_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aurum_ai_tasks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.aurum_ai_provider_usage, public.aurum_ai_credit_lots, public.aurum_ai_packages, public.aurum_ai_wallets, public.aurum_ai_transactions, public.aurum_ai_tasks FROM anon, authenticated;
GRANT ALL ON public.aurum_ai_provider_usage, public.aurum_ai_credit_lots, public.aurum_ai_packages, public.aurum_ai_wallets, public.aurum_ai_transactions, public.aurum_ai_tasks TO service_role;