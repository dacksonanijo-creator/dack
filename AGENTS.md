# Project technical rules

- Keep authenticated worker and business headers on the shared `WalletHeaderIndicator`; worker balance reads must use the existing self-scoped wallet RPC, and the business state must remain unavailable until a genuine company-wallet source exists.