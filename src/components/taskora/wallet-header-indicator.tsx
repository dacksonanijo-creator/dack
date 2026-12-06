import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Eye, EyeOff, LoaderCircle, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useLocale, useT } from "@/i18n";

const PRIVACY_STORAGE_KEY = "taskora.wallet.balance-hidden.v1";
const FINANCIAL_PATHS = new Set([
  "/app/wallet",
  "/app/withdrawals",
  "/app/history",
  "/app/activity",
]);

type WalletSummary = {
  available: number;
  currency: string;
};

type WalletHeaderIndicatorProps = {
  mode: "worker" | "client";
  userId: string | null;
  pathname: string;
};

export function WalletHeaderIndicator({ mode, userId, pathname }: WalletHeaderIndicatorProps) {
  const t = useT();
  const { locale } = useLocale();
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [loading, setLoading] = useState(mode === "worker");
  const [loadError, setLoadError] = useState(false);
  const [balanceHidden, setBalanceHidden] = useState(true);
  const [privacyReady, setPrivacyReady] = useState(false);
  const hasLoaded = useRef(false);
  const lastLoadedAt = useRef(0);

  const loadWallet = useCallback(async (force = false) => {
    if (mode !== "worker" || !userId) return;
    const now = Date.now();
    if (!force && now - lastLoadedAt.current < 5_000) return;
    lastLoadedAt.current = now;
    if (!hasLoaded.current) setLoading(true);

    const { data, error } = await (supabase as any).rpc("get_my_financial_wallet");
    if (error) {
      setWallet(null);
      setLoadError(true);
      setLoading(false);
      hasLoaded.current = true;
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    const available = Number(row?.available);
    if (!row || !Number.isFinite(available)) {
      setWallet(null);
      setLoadError(true);
    } else {
      setWallet({
        available,
        currency: typeof row.currency === "string" && row.currency.trim() ? row.currency : "MZN",
      });
      setLoadError(false);
    }
    setLoading(false);
    hasLoaded.current = true;
  }, [mode, userId]);

  useEffect(() => {
    const savedPreference = localStorage.getItem(PRIVACY_STORAGE_KEY);
    setBalanceHidden(savedPreference === "true");
    setPrivacyReady(true);
  }, []);

  useEffect(() => {
    if (mode !== "worker" || !userId) {
      setLoading(false);
      return;
    }
    void loadWallet(true);
  }, [loadWallet, mode, userId]);

  useEffect(() => {
    if (mode !== "worker" || !userId) return;

    const refreshIfStale = () => {
      if (document.visibilityState === "visible" && Date.now() - lastLoadedAt.current > 15_000) {
        void loadWallet(true);
      }
    };
    const channel = supabase
      .channel(`taskora-wallet-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => void loadWallet(true),
      )
      .subscribe();

    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => {
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", refreshIfStale);
      void supabase.removeChannel(channel);
    };
  }, [loadWallet, mode, userId]);

  useEffect(() => {
    if (mode === "worker" && FINANCIAL_PATHS.has(pathname)) void loadWallet();
  }, [loadWallet, mode, pathname]);

  const toggleHidden = () => {
    const next = !balanceHidden;
    setBalanceHidden(next);
    localStorage.setItem(PRIVACY_STORAGE_KEY, String(next));
  };

  if (mode === "client") {
    return (
      <div
        aria-disabled="true"
        aria-label={t("shell.wallet.companyUnavailable")}
        title={t("shell.wallet.companyUnavailable")}
        className="inline-flex h-8 max-w-[8.5rem] shrink-0 items-center gap-1 rounded-md border border-border bg-card/70 px-2 text-muted-foreground"
      >
        <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden whitespace-nowrap text-[10px] font-medium sm:inline">
          {t("shell.wallet.companyShort")}
        </span>
        <span className="whitespace-nowrap text-[10px] font-semibold tabular-nums">—</span>
      </div>
    );
  }

  const formattedAmount = wallet
    ? new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(wallet.available)
    : null;
  const visibleBalance = !privacyReady || balanceHidden
    ? t("shell.wallet.masked")
    : loading
      ? "—"
      : loadError || !wallet || !formattedAmount
        ? "—"
        : `${formattedAmount} ${wallet.currency}`;
  const accessibleBalance = loading
    ? t("shell.wallet.loading")
    : loadError || !wallet
      ? t("shell.wallet.loadError")
      : `${formattedAmount ?? "—"} ${wallet.currency}`;

  return (
    <div className="inline-flex h-8 max-w-[min(12rem,42vw)] shrink-0 items-center rounded-md border border-border bg-card/70">
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="h-7 min-w-0 gap-1 px-1.5 hover:bg-transparent"
      >
        <Link
          to="/app/wallet"
          aria-label={`${t("shell.wallet.workerLabel")}: ${accessibleBalance}`}
          title={`${t("shell.wallet.workerLabel")}: ${accessibleBalance}`}
          className="flex min-w-0 items-center gap-1"
        >
          <Wallet className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="hidden whitespace-nowrap text-[10px] font-medium text-muted-foreground sm:inline">
            {t("shell.wallet.workerShort")}
          </span>
          <span className="whitespace-nowrap text-[10px] font-semibold tabular-nums text-foreground sm:text-xs">
            {visibleBalance}
          </span>
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={!privacyReady}
        aria-label={t(balanceHidden ? "shell.wallet.showBalance" : "shell.wallet.hideBalance")}
        aria-pressed={balanceHidden}
        title={t(balanceHidden ? "shell.wallet.showBalance" : "shell.wallet.hideBalance")}
        onClick={toggleHidden}
        className="mr-0.5 h-6 w-6 shrink-0 rounded-sm text-muted-foreground"
      >
        {!privacyReady ? (
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
        ) : balanceHidden ? (
          <Eye className="h-3.5 w-3.5" />
        ) : (
          <EyeOff className="h-3.5 w-3.5" />
        )}
      </Button>
    </div>
  );
}