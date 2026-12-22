/* PageClient.tsx — Ultimate Scalper Tool (3× Risk & Sizing + Combobox Logger) */
"use client";

import { useEffect, useMemo, useState, useContext, useCallback } from "react";
import * as React from "react";
import AuthGate from "@/components/AuthGate";
import { useSupabaseUser } from "@/lib/useSupabaseUser";
import { supabase } from "@/lib/supabase";

/* ========== shadcn/ui ========== */
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  ChevronsUpDown,
  Check,
  Wallet,
  TrendingUp,
  TrendingDown,
  BarChart3,
  CalendarDays,
  Target,
  ShieldCheck,
  Activity,
  Info,
  PieChart,
  Star,
  Scale,
  Home,
  Settings,
  BookOpen,
  ClipboardCheck,
  RefreshCw,
  Calculator,
  FileText,
  MoreHorizontal,
} from "lucide-react";

/* ========== recharts ========== */
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RTooltip,
  Legend,
} from "recharts";

/* ========== Local fallbacks for this project build ==========
   These remove dependency on files/components that are not present in the current repo. */
const SHEETS_URL = process.env.NEXT_PUBLIC_SHEETS_WEBAPP_URL || "";
const SHEETS_TOKEN = process.env.NEXT_PUBLIC_READ_TOKEN || "MYUSTLOGGER2025";
const DEFAULT_ACCOUNT = process.env.NEXT_PUBLIC_DEFAULT_UST_ACCOUNT || "";

function ThemeToggle() {
  // Dark mode is now permanent for the premium UST interface.
  // This keeps the build safe without depending on a missing ThemeToggle component.
  return null;
}

type AnyProps = React.HTMLAttributes<HTMLElement> & {
  asChild?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  value?: string;
  onSelect?: (value: string) => void;
  heading?: string;
  placeholder?: string;
};

function Popover({ children }: AnyProps) {
  return <div className="relative">{children}</div>;
}
function PopoverTrigger({ children }: AnyProps) {
  return <>{children}</>;
}
function PopoverContent({ children, className = "", ...props }: AnyProps) {
  return (
    <div className={`mt-2 rounded-2xl border border-white/10 bg-slate-950 p-2 shadow-xl ${className}`} {...props}>
      {children}
    </div>
  );
}
function Command({ children, className = "", ...props }: AnyProps) {
  return <div className={className} {...props}>{children}</div>;
}
function CommandInput({ className = "", placeholder = "Search…", ...props }: AnyProps) {
  return <input className={`w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none ${className}`} placeholder={placeholder} {...(props as any)} />;
}
function CommandList({ children, className = "", ...props }: AnyProps) {
  return <div className={`mt-2 max-h-64 overflow-auto ${className}`} {...props}>{children}</div>;
}
function CommandEmpty({ children, className = "", ...props }: AnyProps) {
  return <div className={`px-3 py-2 text-sm text-slate-400 ${className}`} {...props}>{children}</div>;
}
function CommandGroup({ children, heading, className = "", ...props }: AnyProps) {
  return (
    <div className={className} {...props}>
      {heading ? <div className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{heading}</div> : null}
      {children}
    </div>
  );
}
function CommandItem({ children, onSelect, value = "", className = "", ...props }: AnyProps) {
  return (
    <button type="button" className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-white/10 ${className}`} onClick={() => onSelect?.(String(value))} {...(props as any)}>
      {children}
    </button>
  );
}


// ====== AUTO IMPORT HELPERS (UST ⇄ Google Sheets) ======

type TradeRow = {
  id: string;
  symbol: string;

  // For trades:
  pnl: number;

  // For withdrawals:
  kind?: "trade" | "withdrawal" | "deposit";
  amount?: number; // positive cash movement (withdrawal or deposit)

  notes?: string;
  ts?: number;

  // NEW:
  source?: "manual" | "auto";
  extId?: string; // deal_ticket or order_ticket for dedupe
};

type AccountCurrency = "USD" | "ZAR";

const JournalAccountContext = React.createContext({
  account: "",
  currencyCode: "USD" as AccountCurrency,
  currencyFor: (_account: string): AccountCurrency => "USD",
  storageKey: (key: string) => key,
  save: (_account: string, _currencyCode: AccountCurrency) => {},
});

function readJournalAccount() {
  try {
    const saved = localStorage.getItem("ust:autoAccount");
    const account = saved ? JSON.parse(saved) : DEFAULT_ACCOUNT;
    return typeof account === "string" ? account.trim() : DEFAULT_ACCOUNT;
  } catch {
    return DEFAULT_ACCOUNT;
  }
}

function JournalWorkspace() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [settings, setSettings] = useState(() => {
    const account = readJournalAccount();
    const defaults = { account, legacyAccount: account, currencies: {} as Record<string, AccountCurrency> };
    try {
      const raw = localStorage.getItem("ust:journalAccountSetup");
      return raw ? { ...defaults, ...JSON.parse(raw) } as typeof defaults : defaults;
    } catch {
      return defaults;
    }
  });

  function save(account: string, currencyCode: AccountCurrency) {
    const next = {
      account,
      legacyAccount: settings.legacyAccount || account,
      currencies: { ...settings.currencies, [account]: currencyCode },
    };
    localStorage.setItem("ust:journalAccountSetup", JSON.stringify(next));
    setSettings(next);
  }

  const storageKey = useCallback(
    (key: string) => settings.account === settings.legacyAccount
      ? key
      : `ust:account:${encodeURIComponent(settings.account)}:${key}`,
    [settings.account, settings.legacyAccount],
  );
  const currencyFor = (account: string): AccountCurrency =>
    settings.currencies[account] === "ZAR" ? "ZAR" : "USD";
  const currencyCode = currencyFor(settings.account);

  return (
    <JournalAccountContext.Provider value={{ account: settings.account, currencyCode, currencyFor, storageKey, save }}>
      <PageInner key={settings.account} activeTab={activeTab} setActiveTab={setActiveTab} />
    </JournalAccountContext.Provider>
  );
}

function JournalAccountSetup() {
  const { account, currencyCode, currencyFor, save } = useContext(JournalAccountContext);
  const [accountDraft, setAccountDraft] = useState(account);
  const [currencyDraft, setCurrencyDraft] = useState(currencyCode);
  const [status, setStatus] = useState("");

  return (
    <form
      className="mb-4 grid gap-3 rounded-xl border border-slate-700 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        const next = accountDraft.trim();
        if (!next) return;
        try {
          save(next, currencyDraft);
          setStatus("Account settings saved.");
        } catch {
          setStatus("Could not save account settings in this browser.");
        }
      }}
    >
      <div>
        <Label htmlFor="ust-journal-account">Account #</Label>
        <Input id="ust-journal-account" value={accountDraft} required
          onChange={(event) => {
            const next = event.target.value;
            if (next.trim() !== accountDraft.trim()) {
              setCurrencyDraft(currencyFor(next.trim()));
            }
            setAccountDraft(next);
            setStatus("");
          }} />
      </div>
      <div>
        <Label htmlFor="ust-journal-currency">Account currency</Label>
        <select id="ust-journal-currency" value={currencyDraft}
          className="block h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-sm"
          onChange={(event) => {
            setCurrencyDraft(event.target.value === "ZAR" ? "ZAR" : "USD");
            setStatus("");
          }}>
          <option value="USD">USD — US Dollar</option>
          <option value="ZAR">ZAR — South African Rand</option>
        </select>
      </div>
      <Button type="submit" disabled={!accountDraft.trim()}>Save account setup</Button>
      <p className="text-xs text-slate-400 sm:col-span-3">
        Active account: {account || "Not set"} · {currencyCode}. Select the broker account currency.
      </p>
      {status && <p role="status" className="text-sm sm:col-span-3">{status}</p>}
    </form>
  );
}

// Account-specific localStorage state.
function useLS<T>(key: string, initial: T) {
  key = useContext(JournalAccountContext).storageKey(key);
  const [v, setV] = React.useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  React.useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  }, [key, v]);
  return [v, setV] as const;
}

type BattleMarketRow = {
  id: string;
  market: string;
  account: string;
  startingCapital: number;
  trades: number;
  targetTrades: number;
  profit: number;
  winRate: number;
  maxDd: number;
  profitFactor: number;
  bestRunnerR: number;
  avgR: number;
  discipline: number;
  manualInterruptions: number;
  status:
    | "Stable"
    | "Under Pressure"
    | "Recovery Mode"
    | "Failed Challenge"
    | "Certified";
  notes: string;
  periodStart?: string;
  periodEnd?: string;
};

const DEFAULT_BATTLE_ROWS: BattleMarketRow[] = [
  {
    id: "kuda-gold",
    market: "Gold",
    account: "Kuda_Gold",
    startingCapital: 0,
    trades: 0,
    targetTrades: 100,
    profit: 0,
    winRate: 0,
    maxDd: 0,
    profitFactor: 0,
    bestRunnerR: 0,
    avgR: 0,
    discipline: 100,
    manualInterruptions: 0,
    status: "Stable",
    notes: "Fresh 100 live-trade race. Waiting for the market to prove itself.",
  },
  {
    id: "kuda-silver",
    market: "Silver",
    account: "Kuda_Silver",
    startingCapital: 0,
    trades: 0,
    targetTrades: 100,
    profit: 0,
    winRate: 0,
    maxDd: 0,
    profitFactor: 0,
    bestRunnerR: 0,
    avgR: 0,
    discipline: 100,
    manualInterruptions: 0,
    status: "Stable",
    notes: "Separated from Gold so Silver can run its own race.",
  },
  {
    id: "kuda-nasdaq",
    market: "Nasdaq",
    account: "Kuda_Nasdaq",
    startingCapital: 0,
    trades: 0,
    targetTrades: 100,
    profit: 0,
    winRate: 0,
    maxDd: 0,
    profitFactor: 0,
    bestRunnerR: 0,
    avgR: 0,
    discipline: 100,
    manualInterruptions: 0,
    status: "Stable",
    notes:
      "Momentum market under observation for smooth continuation behaviour.",
  },
  {
    id: "kuda-us30",
    market: "US30",
    account: "Kuda_US30",
    startingCapital: 0,
    trades: 0,
    targetTrades: 100,
    profit: 0,
    winRate: 0,
    maxDd: 0,
    profitFactor: 0,
    bestRunnerR: 0,
    avgR: 0,
    discipline: 100,
    manualInterruptions: 0,
    status: "Stable",
    notes:
      "High-volatility test. Runner potential must prove it can survive drawdown.",
  },
  {
    id: "kuda-v90",
    market: "V90",
    account: "Kuda_V90",
    startingCapital: 0,
    trades: 0,
    targetTrades: 100,
    profit: 0,
    winRate: 0,
    maxDd: 0,
    profitFactor: 0,
    bestRunnerR: 0,
    avgR: 0,
    discipline: 100,
    manualInterruptions: 0,
    status: "Stable",
    notes: "Volatility market added as the 5th Battle Board contender.",
  },
];

const BATTLE_STATUS_STYLES: Record<BattleMarketRow["status"], string> = {
  Stable: "border-emerald-400/40 bg-emerald-500/10 text-emerald-300",
  "Under Pressure": "border-amber-400/40 bg-amber-500/10 text-amber-300",
  "Recovery Mode": "border-sky-400/40 bg-sky-500/10 text-sky-300",
  "Failed Challenge": "border-rose-400/40 bg-rose-500/10 text-rose-300",
  Certified: "border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F6C945]",
};

type SheetItem = {
  timestamp?: string;
  time?: string;
  account?: string;
  symbol?: string;
  action?: string; // ORDER_OPEN / ORDER_CLOSE / BALANCE / DEAL_*
  side?: string;
  deal_ticket?: string | number;
  order_ticket?: string | number;
  volume?: number | string;
  price?: number | string;
  sl?: number | string;
  tp?: number | string;
  profit?: number | string;
  commission?: number | string;
  swap?: number | string;
  comment?: string;
  setup_grade?: string;
  grade?: string;
  session?: string;
  type?: string;
  entry?: string;
  reason?: string;
  [key: string]: any;
};

type PlanningCost = { id: string; name: string; amount: number };

function parseAmountFromText(text: string) {
  const cleaned = String(text || '').replace(/(\d)[,\u00a0\u202f](?=\d{3}(?:\D|$))/g, '$1').replace(/,/g, ' ');
  const matches = cleaned.match(/-?\d+(?:\.\d+)?/g) || [];
  const nums = matches.map(Number).filter((n) => Number.isFinite(n) && Math.abs(n) > 0);
  if (!nums.length) return 0;
  // Balance-operation comments often contain tickets and timestamps. The cash amount is normally
  // the meaningful decimal/large value, so use the largest absolute number as a safe fallback.
  return Math.abs(nums.sort((a, b) => Math.abs(b) - Math.abs(a))[0]);
}

function detectCashMovement(it: SheetItem): { kind: 'withdrawal' | 'deposit'; amount: number } | null {
  if (it.deal_key) {
    const kind = String(it.event_type).toLowerCase();
    if (kind === 'deposit' || kind === 'withdrawal') return {kind, amount: Math.abs(Number(it.profit))};
    return null;
  }
  const text = [
    it.action,
    it.type,
    it.entry,
    it.side,
    it.symbol,
    it.comment,
    it.reason,
    it.setup_grade,
    it.grade,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const hasWithdrawal = /\b(withdraw|withdrawal|w\/d|cash\s*out|balance\s*out)\b/.test(text);
  const hasDeposit = /\b(deposit|cash\s*in|balance\s*in|funding|top\s*up|credit)\b/.test(text);
  if (!hasWithdrawal && !hasDeposit) return null;

  const signedProfit = Number(it.profit || 0);
  const amount = Math.abs(signedProfit) || parseAmountFromText(String(it.comment || '')) || parseAmountFromText(text);
  if (!amount) return null;

  if (hasWithdrawal && !hasDeposit) return { kind: 'withdrawal', amount: Number(amount.toFixed(2)) };
  if (hasDeposit && !hasWithdrawal) return { kind: 'deposit', amount: Number(amount.toFixed(2)) };

  // If both words appear, let the signed value decide. Negative = withdrawal, positive = deposit.
  return {
    kind: signedProfit < 0 ? 'withdrawal' : 'deposit',
    amount: Number(amount.toFixed(2)),
  };
}

function businessDaysInMonth(date = new Date()) {
  const y = date.getFullYear();
  const m = date.getMonth();
  let days = 0;
  for (let d = new Date(y, m, 1); d.getMonth() === m; d.setDate(d.getDate() + 1)) {
    const day = d.getDay();
    if (day >= 1 && day <= 5) days++;
  }
  return days;
}

function businessDaysRemainingInMonth(date = new Date()) {
  const y = date.getFullYear();
  const m = date.getMonth();
  let days = 0;
  for (let d = new Date(y, m, date.getDate()); d.getMonth() === m; d.setDate(d.getDate() + 1)) {
    const day = d.getDay();
    if (day >= 1 && day <= 5) days++;
  }
  return days;
}

function buildSheetsUrl(account: string, since?: string) {
  // Guard against missing/invalid env vars to avoid crashing the whole app.
  if (!SHEETS_URL || !SHEETS_TOKEN || !account) return null;
  try {
    const u = new URL(SHEETS_URL);
    u.searchParams.set("readToken", SHEETS_TOKEN);
    u.searchParams.set("account", account);
    u.searchParams.set("discipline","1");
    if (since) u.searchParams.set("since", since);
    return u.toString();
  } catch {
    return null;
  }
}

async function pushSmartRiskToSheets(input: {
  account: string;
  riskPct: number;
  symbol?: string;
  dailyTarget?: number;
  monthlyTarget?: number;
  plannedTrades?: number;
  plannedRewardR?: number;
  autoStopDailyTarget?: boolean;
}) {
  if (!SHEETS_URL || !SHEETS_TOKEN || !input.account || !(input.riskPct > 0)) {
    return { ok: false, error: "Missing Sheets URL, token, account, or risk percentage." };
  }

  try {
    const u = new URL(SHEETS_URL);
    u.searchParams.set("readToken", SHEETS_TOKEN);
    u.searchParams.set("mode", "setRisk");
    u.searchParams.set("account", input.account);
    u.searchParams.set("symbol", input.symbol || "ALL");
    u.searchParams.set("risk_pct", String(Number(input.riskPct.toFixed(2))));
    u.searchParams.set("daily_target", String(Number(input.dailyTarget || 0)));
    u.searchParams.set("monthly_target", String(Number(input.monthlyTarget || 0)));
    u.searchParams.set("planned_trades", String(Number(input.plannedTrades || 0)));
    u.searchParams.set("planned_reward_r", String(Number(input.plannedRewardR || 0)));
    u.searchParams.set("auto_stop_daily_target", input.autoStopDailyTarget ? "true" : "false");
    u.searchParams.set("source", "UST Journal Checklist");

    const r = await fetch(u.toString(), { cache: "no-store" });
    const data = await r.json().catch(() => null);
    if (!data?.ok) {
      return { ok: false, error: data?.error || "Risk setting was not accepted by Apps Script." };
    }
    return { ok: true, data };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}


async function pushTradingControlToSheets(input: {
  account: string;
  allowTrading: boolean;
  symbol?: string;
  notes?: string;
}) {
  if (!SHEETS_URL || !SHEETS_TOKEN || !input.account) {
    return { ok: false, error: "Missing Sheets URL, token, or account." };
  }

  try {
    const u = new URL(SHEETS_URL);
    u.searchParams.set("readToken", SHEETS_TOKEN);
    u.searchParams.set("mode", "setTrading");
    u.searchParams.set("account", input.account);
    u.searchParams.set("symbol", input.symbol || "ALL");
    u.searchParams.set("trading_allowed", input.allowTrading ? "true" : "false");
    u.searchParams.set("control_action", input.allowTrading ? "START" : "STOP");
    u.searchParams.set("source", "UST Journal Checklist");
    if (input.notes) u.searchParams.set("notes", input.notes);

    const r = await fetch(u.toString(), { cache: "no-store" });
    const data = await r.json().catch(() => null);
    if (!data?.ok) {
      return { ok: false, error: data?.error || "Trading control was not accepted by Apps Script." };
    }
    return { ok: true, data };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

function normalizeToTradeRows(items: SheetItem[]): TradeRow[] {
  const rows: TradeRow[] = [];
  for (const it of items) {
    const ts = it.timestamp ? new Date(it.timestamp).getTime() : Date.now();
    const cash = detectCashMovement(it);

    if (cash) {
      const extId = String(it.deal_key || "") || [
        'cash',
        cash.kind,
        it.deal_ticket || it.order_ticket || '',
        it.timestamp || '',
        cash.amount.toFixed(2),
        it.comment || '',
      ].join('|');

      rows.push({
        id: `${ts}-${extId || Math.random().toString(36).slice(2, 6)}`,
        ts,
        kind: cash.kind,
        symbol: cash.kind === 'withdrawal' ? 'Withdrawals' : 'Deposits',
        amount: cash.amount,
        pnl: 0,
        notes: `AUTO • ${cash.kind === 'withdrawal' ? 'Withdrawal' : 'Deposit'} • ${it.comment || it.action || ''}`.trim(),
        source: 'auto',
        extId,
      });
      continue;
    }

    // import only closed trades into Journal; open market orders stay out unless they are balance movements above
    if ((it.action || '').toUpperCase() !== 'ORDER_CLOSE') continue;

    const profit = Number(it.profit || 0);
    const commission = Number(it.commission || 0);
    const swap = Number(it.swap || 0);
    const pnl = Number((profit + commission + swap + Number(it.fee || 0) + Number(it.entry_cost || 0)).toFixed(2));
    const extId = String(it.deal_key || "") || [
      it.deal_ticket || it.order_ticket || '',
      it.symbol || 'Unknown',
      it.timestamp || '',
      Number(it.profit || 0).toFixed(2),
      Number(it.commission || 0).toFixed(2),
      Number(it.swap || 0).toFixed(2),
    ].join('|');

    rows.push({
      id: `${ts}-${extId || Math.random().toString(36).slice(2, 6)}`,
      ts,
      kind: 'trade',
      symbol: it.symbol || 'Unknown',
      pnl,
      notes: `AUTO • ${it.side || ''} • vol ${it.volume ?? ''} @ ${it.price ?? ''}`,
      source: 'auto',
      extId,
    });
  }
  // newest first
  rows.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
  return rows;
}

function tradeUniqueKey(t: Partial<TradeRow>) {
  const ext = String(t.extId || "").trim();
  if (ext) return `ext:${ext}`;

  const ts = Number(t.ts || 0);
  const roundedTs = ts ? Math.floor(ts / 1000) : 0;
  const symbol = String(t.symbol || "Unknown")
    .trim()
    .toUpperCase();
  const pnl = Number(t.pnl || 0).toFixed(2);
  const notes = String(t.notes || "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();

  return `fallback:${roundedTs}|${symbol}|${pnl}|${notes}`;
}

function filterSheetItemsByPeriod(
  items: SheetItem[],
  start?: string,
  end?: string,
): SheetItem[] {
  if (!start && !end) return items;
  const startMs = start
    ? new Date(`${start}T00:00:00`).getTime()
    : Number.NEGATIVE_INFINITY;
  const endMs = end
    ? new Date(`${end}T23:59:59.999`).getTime()
    : Number.POSITIVE_INFINITY;
  return items.filter((it) => {
    const ts = it.timestamp ? new Date(it.timestamp).getTime() : NaN;
    return Number.isFinite(ts) && ts >= startMs && ts <= endMs;
  });
}

function getSastHour(timestamp?: string): number | null {
  if (!timestamp) return null;
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? NaN);
  return Number.isFinite(hour) ? hour : null;
}

function getSessionFromTimestamp(timestamp?: string): string {
  const hour = getSastHour(timestamp);
  if (hour === null) return "Unknown";
  if (hour >= 0 && hour < 8) return "Asia";
  if (hour >= 8 && hour < 15) return "London";
  if (hour >= 15 && hour < 22) return "New York";
  return "Late NY";
}

function extractSetupGrade(item: SheetItem): string {
  const direct = String(item.setup_grade || item.grade || "")
    .trim()
    .toUpperCase();
  if (["A+", "A", "B", "C", "D"].includes(direct)) return direct;
  const comment = String(item.comment || "").toUpperCase();
  const match = comment.match(
    /(?:GRADE|SETUP|UST)[_\s:-]*(A\+|A|B|C|D)\b|\b(A\+|A|B|C|D)[_\s-]*(?:SETUP|GRADE)\b/,
  );
  return match ? match[1] || match[2] || "Unknown" : "Unknown";
}

type BattleExplorerTrade = {
  id: string;
  timestamp: string;
  session: string;
  setupGrade: string;
  side: string;
  symbol: string;
  pnl: number;
  r: number;
  result: "Win" | "Loss" | "BE";
  comment: string;
};

type BattleStatGroup = {
  label: string;
  trades: number;
  profit: number;
  winRate: number;
  profitFactor: number;
  avgR: number;
};

function groupBattleTrades(
  trades: BattleExplorerTrade[],
  key: "setupGrade" | "session",
): BattleStatGroup[] {
  const map = new Map<string, BattleExplorerTrade[]>();
  for (const t of trades) {
    const label = String(t[key] || "Unknown");
    map.set(label, [...(map.get(label) || []), t]);
  }
  return Array.from(map.entries())
    .map(([label, rows]) => {
      const wins = rows.filter((r) => r.pnl > 0).length;
      const grossProfit = rows
        .filter((r) => r.pnl > 0)
        .reduce((sum, r) => sum + r.pnl, 0);
      const grossLoss = Math.abs(
        rows.filter((r) => r.pnl < 0).reduce((sum, r) => sum + r.pnl, 0),
      );
      return {
        label,
        trades: rows.length,
        profit: Number(rows.reduce((sum, r) => sum + r.pnl, 0).toFixed(2)),
        winRate: rows.length
          ? Number(((wins / rows.length) * 100).toFixed(1))
          : 0,
        profitFactor:
          grossLoss > 0
            ? Number((grossProfit / grossLoss).toFixed(2))
            : grossProfit > 0
              ? 99
              : 0,
        avgR: rows.length
          ? Number(
              (rows.reduce((sum, r) => sum + r.r, 0) / rows.length).toFixed(2),
            )
          : 0,
      };
    })
    .sort((a, b) => b.profit - a.profit);
}

type BattleCoachSummary = {
  title: string;
  tone: string;
  summary: string;
  action: string;
  chips: string[];
};

function buildBattleAiCoachSummary(
  rows: BattleMarketRow[],
  selectedMarket: BattleMarketRow | undefined,
  trades: BattleExplorerTrade[],
  gradeStats: BattleStatGroup[],
  sessionStats: BattleStatGroup[],
): BattleCoachSummary {
  const ranked = [...rows].sort(
    (a, b) => Number(b.profit || 0) - Number(a.profit || 0),
  );
  const bestMarket = ranked[0];
  const worstMarket = [...rows].sort(
    (a, b) => Number(a.profit || 0) - Number(b.profit || 0),
  )[0];
  const profitableMarkets = rows.filter(
    (r) => Number(r.profit || 0) > 0,
  ).length;
  const totalProfit = Number(
    rows.reduce((sum, r) => sum + Number(r.profit || 0), 0).toFixed(2),
  );
  const totalTrades = rows.reduce((sum, r) => sum + Number(r.trades || 0), 0);
  const avgWinRate = rows.length
    ? Number(
        (
          rows.reduce((sum, r) => sum + Number(r.winRate || 0), 0) / rows.length
        ).toFixed(1),
      )
    : 0;
  const bestGrade = gradeStats
    .filter((g) => g.trades > 0)
    .sort((a, b) => b.profit - a.profit)[0];
  const weakGrade = gradeStats
    .filter((g) => g.trades > 0)
    .sort((a, b) => a.profit - b.profit)[0];
  const bestSession = sessionStats
    .filter((g) => g.trades > 0)
    .sort((a, b) => b.profit - a.profit)[0];
  const weakSession = sessionStats
    .filter((g) => g.trades > 0)
    .sort((a, b) => a.profit - b.profit)[0];
  const recent = trades.slice(0, 5);
  const recentLosses = recent.filter((t) => t.pnl < 0).length;
  const selectedName = selectedMarket?.market || "selected market";

  let title = "Collecting Evidence";
  let tone = "border-sky-400/25 bg-sky-500/10 text-sky-100";
  let summary =
    "UST Coach is waiting for more closed trades before giving a strong decision.";
  let action =
    "Keep importing trades. Do not judge a market before there is enough sample size.";

  if (totalTrades >= 10) {
    if (totalProfit > 0 && profitableMarkets >= Math.ceil(rows.length / 2)) {
      title = "Controlled Growth";
      tone = "border-emerald-400/25 bg-emerald-500/10 text-emerald-100";
      summary = `The board is positive overall. ${bestMarket?.market || "The leader"} is currently leading, while ${worstMarket?.market || "the weakest market"} needs tighter review.`;
      action = bestSession
        ? `Prioritise the strongest session: ${bestSession.label}. Scale only after the same behaviour repeats.`
        : "Continue with normal risk and protect the current profitable curve.";
    } else if (totalProfit < 0 || profitableMarkets === 0) {
      title = "Defensive Mode";
      tone = "border-rose-400/25 bg-rose-500/10 text-rose-100";
      summary = `The board is under pressure. ${worstMarket?.market || selectedName} is dragging performance and needs protection before more exposure.`;
      action = weakSession
        ? `Reduce or pause trades during ${weakSession.label} until it becomes profitable again.`
        : "Reduce risk, pause weak markets, and wait for cleaner A/B setups.";
    } else {
      title = "Mixed Conditions";
      tone = "border-amber-400/25 bg-amber-500/10 text-amber-100";
      summary = `The system is mixed. Some markets are paying, but consistency is not yet strong enough for aggressive scaling.`;
      action = bestMarket
        ? `Focus on ${bestMarket.market} and keep weaker markets in observation mode.`
        : "Trade smaller until the strongest market becomes clear.";
    }
  }

  if (recent.length >= 3 && recentLosses >= 3) {
    title = "Short-Term Caution";
    tone = "border-amber-400/25 bg-amber-500/10 text-amber-100";
    summary = `${selectedName} has recent loss pressure. The next trade should be treated as a protection trade, not a recovery trade.`;
    action =
      "Avoid revenge entries. Wait for checklist confirmation and keep risk fixed.";
  }

  const chips = [
    `${totalTrades} total trades`,
    `${profitableMarkets}/${rows.length} markets positive`,
    `${avgWinRate}% avg win rate`,
    bestGrade ? `Best grade: ${bestGrade.label}` : "Best grade: pending",
    bestSession
      ? `Best session: ${bestSession.label}`
      : "Best session: pending",
    weakGrade && weakGrade.profit < 0
      ? `Review grade: ${weakGrade.label}`
      : "Grade risk: controlled",
  ];

  return { title, tone, summary, action, chips };
}

function buildBattleExplorerTrades(
  items: SheetItem[],
  base: BattleMarketRow,
  periodStart?: string,
  periodEnd?: string,
): BattleExplorerTrade[] {
  const scopedItems = filterSheetItemsByPeriod(items, periodStart, periodEnd);
  const riskUnit =
    Number(base.startingCapital || 0) > 0
      ? Number(base.startingCapital || 0) * 0.01
      : 0;
  return scopedItems
    .filter((it) => (it.action || "").toUpperCase() === "ORDER_CLOSE")
    .map((it) => {
      const profit = Number(it.profit || 0);
      const commission = Number(it.commission || 0);
      const swap = Number(it.swap || 0);
      const pnl = Number((profit + commission + swap + Number(it.fee || 0) + Number(it.entry_cost || 0)).toFixed(2));
      const r = riskUnit > 0 ? Number((pnl / riskUnit).toFixed(2)) : 0;
      return {
        id: String(
          it.deal_ticket ||
            it.order_ticket ||
            `${it.timestamp}-${it.symbol}-${pnl}`,
        ),
        timestamp: String(it.timestamp || it.time || ""),
        session: String(
          it.session || getSessionFromTimestamp(it.timestamp || it.time),
        ),
        setupGrade: extractSetupGrade(it),
        side: String(it.side || ""),
        symbol: String(it.symbol || ""),
        pnl,
        r,
        result: pnl > 0 ? "Win" : pnl < 0 ? "Loss" : "BE",
        comment: String(it.comment || ""),
      } as BattleExplorerTrade;
    })
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
}

function computeBattleStatsFromSheet(
  items: SheetItem[],
  base: BattleMarketRow,
  periodStart?: string,
  periodEnd?: string,
): BattleMarketRow {
  const scopedItems = filterSheetItemsByPeriod(items, periodStart, periodEnd);
  const closed = normalizeToTradeRows(scopedItems).filter(t=>t.kind==="trade").sort(
    (a, b) => (a.ts ?? 0) - (b.ts ?? 0),
  );
  const trades = closed.length;
  const profit = Number(
    closed.reduce((sum, t) => sum + Number(t.pnl || 0), 0).toFixed(2),
  );
  const wins = closed.filter((t) => Number(t.pnl || 0) > 0).length;
  const losses = closed.filter((t) => Number(t.pnl || 0) < 0).length;
  const grossProfit = closed
    .filter((t) => Number(t.pnl || 0) > 0)
    .reduce((sum, t) => sum + Number(t.pnl || 0), 0);
  const grossLoss = Math.abs(
    closed
      .filter((t) => Number(t.pnl || 0) < 0)
      .reduce((sum, t) => sum + Number(t.pnl || 0), 0),
  );
  const winRate = trades ? Number(((wins / trades) * 100).toFixed(1)) : 0;
  const profitFactor =
    grossLoss > 0
      ? Number((grossProfit / grossLoss).toFixed(2))
      : grossProfit > 0
        ? 99
        : 0;

  const startingCapital = Number(base.startingCapital || 0);
  let equity = startingCapital;
  let peak = startingCapital;
  let maxDd = 0;
  for (const t of closed) {
    equity += Number(t.pnl || 0);
    peak = Math.max(peak, equity);
    if (peak > 0) maxDd = Math.max(maxDd, ((peak - equity) / peak) * 100);
  }

  const riskUnit = startingCapital > 0 ? startingCapital * 0.01 : 0;
  const avgR =
    riskUnit > 0 && trades
      ? Number((profit / trades / riskUnit).toFixed(2))
      : 0;
  const bestRunnerR =
    riskUnit > 0 && closed.length
      ? Number(
          (
            Math.max(...closed.map((t) => Number(t.pnl || 0))) / riskUnit
          ).toFixed(2),
        )
      : 0;
  // Manual-vs-auto detection is not reliable from the Google Sheet feed, so it is no longer used
  // for Battle Board scoring. We keep this field at 0 only for backwards compatibility with
  // existing saved rows / database columns.
  const manualInterruptions = 0;

  // Battle health is now based on drawdown only, not assumed manual intervention.
  // This prevents profitable markets from being failed because of ORDER_CLOSE records.
  const discipline = Math.max(0, Math.min(100, Math.round(100 - maxDd)));

  const targetTrades = Number(base.targetTrades || 100);
  const accountBlown = startingCapital > 0 && equity <= 0;
  const completedChallenge = trades >= targetTrades;

  let status: BattleMarketRow["status"] = "Stable";

  // UST Market Challenge logic:
  // Failed only when the market has truly broken the survival rules.
  // Manual-vs-auto detection has been removed from the logic because the sheet feed
  // cannot reliably identify whether a close was manual or automated.
  if (maxDd > 60 || accountBlown || (completedChallenge && profit < 0)) {
    status = "Failed Challenge";
  } else if (completedChallenge && profit > 0 && maxDd <= 60) {
    status = "Certified";
  } else if (maxDd >= 40 || profit < 0) {
    status = "Recovery Mode";
  } else if (maxDd >= 25 || (trades >= 10 && winRate < 45)) {
    status = "Under Pressure";
  }

  return {
    ...base,
    trades,
    profit,
    winRate,
    maxDd: Number(maxDd.toFixed(1)),
    profitFactor,
    bestRunnerR,
    avgR,
    discipline,
    manualInterruptions,
    status,
    periodStart,
    periodEnd,
  };
}

function dedupeTrades(rows: TradeRow[]) {
  const seen = new Set<string>();
  const unique: TradeRow[] = [];
  let removed = 0;

  for (const row of rows) {
    const key = tradeUniqueKey(row);
    if (seen.has(key)) {
      removed++;
      continue;
    }
    seen.add(key);
    unique.push(row);
  }

  return { unique, removed };
}

function useSheetsImporter(addTradesBulk: (rows: TradeRow[]) => void) {
  const [enabled, setEnabled] = useLS<boolean>("ust:autoEnabled", true);
  const { account, storageKey } = useContext(JournalAccountContext);
  const [since, setSince] = useLS<string>("ust:autoSince", "");
  const [lastSync, setLastSync] = useLS<number>("ust:lastSync", 0);
  const [seen, setSeen] = useLS<string[]>("ust:seenExtIds", []);
  const [lastImported, setLastImported] = useLS<number>(
    "ust:lastImportedCount",
    0,
  );
  const [lastBlocked, setLastBlocked] = useLS<number>(
    "ust:lastDuplicateBlocked",
    0,
  );
  const [lastError, setLastError] = useLS<string>("ust:lastSyncError", "");

  const runImport = React.useCallback(async () => {
    if (!enabled || !SHEETS_URL || !SHEETS_TOKEN || !account) {
      setLastError("Sync is disabled or missing configuration.");
      return { imported: 0, blocked: 0, ok: false };
    }

    try {
      const url = buildSheetsUrl(account, since);
      if (!url) {
        setLastError("Could not build import URL.");
        return { imported: 0, blocked: 0, ok: false };
      }

      const r = await fetch(url, { cache: "no-store" });
      const data = await r.json();

      if (!data?.ok) {
        const msg = data?.error || "Import source returned an error.";
        setLastError(String(msg));
        return { imported: 0, blocked: 0, ok: false };
      }

      cacheBrokerDays(storageKey("ust-cockpit-days-v3"),data);
      recordHolder(account,data.items||[]);
      const items: SheetItem[] = data.items || [];
      const rows = normalizeToTradeRows(items);

      const existingRaw = localStorage.getItem(storageKey("ust-trades"));
      const existing: TradeRow[] = existingRaw ? JSON.parse(existingRaw) : [];
      const existingKeys = new Set(existing.map(tradeUniqueKey));
      const seenKeys = new Set(seen);
      const previous = new Map(existing.map(t=>[tradeUniqueKey(t),t] as const));
      const revisions = rows.filter(t=>t.extId?.startsWith("mt5|") && previous.has(tradeUniqueKey(t)) &&
        previous.get(tradeUniqueKey(t))?.pnl !== t.pnl);

      const freshRows: TradeRow[] = [];
      let blocked = 0;

      for (const row of rows) {
        const key = tradeUniqueKey(row);
        if (existingKeys.has(key) || seenKeys.has(key)) {
          blocked++;
          continue;
        }
        existingKeys.add(key);
        seenKeys.add(key);
        freshRows.push(row);
      }

      const deduped = dedupeTrades(freshRows);
      blocked += deduped.removed;

      if (deduped.unique.length || revisions.length) {
        addTradesBulk([...deduped.unique,...revisions]);
      }

      const nextSeen = [...seen, ...rows.map(tradeUniqueKey)];

      setSeen(Array.from(new Set(nextSeen)).slice(-8000));
      setLastImported(deduped.unique.length);
      setLastBlocked(blocked);
      setLastSync(Date.now());
      setLastError("");

      return { imported: deduped.unique.length, blocked, ok: true };
    } catch (e: any) {
      const msg = e?.message || "Auto-import failed.";
      setLastError(String(msg));
      console.warn("Auto-import failed:", e);
      return { imported: 0, blocked: 0, ok: false };
    }
  }, [
    enabled,
    account,
    storageKey,
    since,
    seen,
    addTradesBulk,
    setSeen,
    setLastSync,
    setLastImported,
    setLastBlocked,
    setLastError,
  ]);

  // A new import callback is created when state changes. Keep the interval stable.
  const latestImport=React.useRef(runImport);
  React.useEffect(()=>{latestImport.current=runImport;},[runImport]);
  React.useEffect(()=>{
    if(!enabled || !account)return;
    const poll=()=>void latestImport.current();
    poll();
    const t=window.setInterval(poll,20000);
    return ()=>window.clearInterval(t);
  },[enabled,account,since]);

  return {
    enabled,
    setEnabled,
    account,
    since,
    setSince,
    lastSync,
    runImport,
    lastImported,
    lastBlocked,
    lastError,
  };
}

/* =========================================================================
   Tiny Toasts (local, no external deps)
============================================================================ */
type ToastItem = { id: string; title: string; desc?: string };
const ToastContext = React.createContext<{
  push: (t: Omit<ToastItem, "id">) => void;
} | null>(null);

function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  function push(t: Omit<ToastItem, "id">) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setItems((s) => [...s, { id, ...t }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4000);
  }
  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed top-4 right-4 z-[60] space-y-2">
        {items.map((t) => (
          <div
            key={t.id}
            className="rounded-lg border border-slate-800 bg-slate-950 text-slate-100 shadow-xl shadow-black/40 px-3 py-2 w-72"
          >
            <div className="text-sm font-medium">{t.title}</div>
            {t.desc ? (
              <div className="text-xs text-slate-300 mt-0.5">
                {t.desc}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>");
  return ctx;
}

/* =========================================================================
   Utils / State
============================================================================ */

const MARKET_OPTIONS = [
  "Step Index",
  "Volatility 75 (1s) Index",
  "Volatility 75 Index",
  "Volatility 50 Index",
  "Volatility 25 (1s) Index",
  "Volatility 25 Index",
] as const;
type MarketName = (typeof MARKET_OPTIONS)[number];

const STRATEGIES = [
  "Ultimate M1 Trend setup",
  "Ultimate M1 Range setup",
  "Withdrawals",
  "Deposits",
] as const;
type StrategyName = (typeof STRATEGIES)[number];

type ASetup = { id: string; title: string; dataUrl: string; notes?: string };

type SessionSummary = {
  sessionId: string; // ✅ ADD THIS
  startedAt: string; // ISO
  endedAt: string; // ISO
  pnl: number;
  trades: number;
  wins: number;
  losses: number;
  bes: number;
  winRate: number; // 0-100
  topMarket: string;
  disciplineScore: number; // 0-100
  badges: string[];
};

// === UST WOW helpers (Discipline + Rules) ===
function computeRuleBadges(input: {
  lockOnHit: boolean;
  maxLoss: number;
  locked: boolean;
  profitOnlyMode: boolean;
  riskPct: number;
  recommendedRiskPct: number;
}) {
  const badges: string[] = [];
  if (input.maxLoss > 0) badges.push("Max Loss Guard");
  if (input.lockOnHit) badges.push("Auto-Lock Enabled");
  if (input.locked) badges.push("Auto-Lock Triggered");
  if (input.profitOnlyMode) badges.push("Profit-Only Mode");

  // Risk guidance: if recommendedRiskPct is meaningful, compare to current
  if (input.recommendedRiskPct > 0) {
    if (input.riskPct <= input.recommendedRiskPct * 1.1)
      badges.push("Risk Controlled");
    if (input.riskPct <= input.recommendedRiskPct) badges.push("Risk Reduced");
  }

  // Remove duplicates
  return Array.from(new Set(badges));
}

type UstDay = { key: string; net: number; low: number; rows: TradeRow[] };

function ustDays(rows: TradeRow[]) {
  const days = new Map<string, UstDay>();
  const sorted = rows.filter(t => (!t.kind || t.kind === "trade") && t.ts && Number.isFinite(t.ts) && Number.isFinite(t.pnl))
    .sort((a,b) => a.ts! - b.ts!);
  for (const t of sorted) {
    const key = ymdLocal(new Date(t.ts!));
    const day = days.get(key) ?? {key, net: 0, low: 0, rows: [] as TradeRow[]};
    day.rows.push(t);
    day.net = Math.round((day.net + t.pnl) * 100) / 100;
    day.low = Math.min(day.low, day.net);
    days.set(key,day);
  }
  return Array.from(days.values());
}

function ustStreaks(days: UstDay[], limit: number) {
  let run = 0, best = 0, winRun = 0, bestWins = 0, inside = 0, green = 0;
  for (const day of days) {
    const ok = limit > 0 && day.low > -limit;
    run = ok ? run + 1 : 0;
    best = Math.max(best, run);
    winRun = day.net > 0 ? winRun + 1 : 0;
    bestWins = Math.max(bestWins, winRun);
    if (day.net > 0) green++;
    if (ok) inside++;
  }
  return {run, best, winRun, bestWins, inside, green};
}

function disciplineLabel(score:number) {
  return score >= 90 ? "Excellent" : score >= 75 ? "On track" : score >= 50 ? "Review needed" : "Needs attention";
}

function InsightStrip({days}: {days: UstDay[]}) {
  const money = useJournalMoney();
  const recent = days.slice(-30);
  const rows = recent.flatMap(d => d.rows);
  const notes: string[] = [];
  if (recent.length >= 3 && rows.length >= 10) {
    const groups = new Map<string,{sum:number; count:number; dates:Set<string>}>();
    for (const d of recent) for (const t of d.rows) {
      const symbol = t.symbol?.trim().toUpperCase();
      if (!symbol || symbol === "UNKNOWN") continue;
      const g = groups.get(symbol) ?? {sum:0,count:0,dates:new Set<string>()};
      g.sum += t.pnl; g.count++; g.dates.add(d.key);
      groups.set(symbol,g);
    }
    const markets = Array.from(groups).filter(([,g])=>g.count>=5 && g.dates.size>=3).sort((a,b)=>b[1].sum-a[1].sum);
    if (markets.length >= 2) {
      const [symbol,g] = markets[0];
      notes.push(`${symbol} had the highest net PnL of ${markets.length} qualifying markets. ${money(g.sum)} across ${g.count} closed trades.`);
    }
    const busy = recent.filter(d=>d.rows.length>5);
    if (busy.length>=3) {
      const part = (late:boolean) => busy.reduce((n,d)=>n+(late?d.rows.slice(5):d.rows.slice(0,5)).reduce((a,t)=>a+t.pnl,0),0);
      notes.push(`On ${busy.length} days with more than five closes, the first five totalled ${money(part(false))}. Later closes totalled ${money(part(true))}.`);
    }
    const wins = rows.filter(t=>t.pnl>0), losses=rows.filter(t=>t.pnl<0);
    const avg = (set:TradeRow[]) => money(Math.abs(set.reduce((sum,t)=>sum+t.pnl,0)/set.length));
    if (wins.length>=3 && losses.length>=3) notes.push(`Average win ${avg(wins)} across ${wins.length} wins. Average loss ${avg(losses)} across ${losses.length} losses.`);
    if (!notes.length) notes.push(`${recent.filter(d=>d.net>0).length} of ${recent.length} completed trading days finished in profit.`);
  }
  return <section className="rounded-2xl border border-amber-400/25 bg-[#0b1423] p-4 text-slate-100">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-black uppercase tracking-widest text-[#F6C945]">UST Insights</h3>
      <span className="text-xs text-slate-400">Last {recent.length} trading days · {rows.length} closes</span>
    </div>
    {notes.length ? notes.slice(0,2).map(n=><p key={n} className="mt-2 text-sm leading-relaxed">{n}</p>) :
      <p className="mt-2 text-sm text-slate-300">Insights appear after 10 closed trades across at least 3 completed trading days.</p>}
    {notes.length>0 && <details className="mt-2 text-xs text-slate-400"><summary className="cursor-pointer">How this is calculated</summary>
      <p className="mt-1">Up to 30 completed trading days in local time. Markets need 5 closes on at least 3 days. Partial closes count separately. These are historical totals.</p></details>}
  </section>;
}

function DisciplineRuns({days,limit,reviews}: {days:UstDay[];limit:number;reviews:UstReviews}) {
  const money=useJournalMoney();
  const s=ustStreaks(days,limit);
  const enabled=limit>0 && days.length>0;
  const pct=(n:number)=>days.length ? Math.round(100*n/days.length)+"%" : "—";
  return <section className="mb-4 rounded-2xl border border-slate-700 bg-[#0b1423] p-4 text-white">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-black uppercase tracking-wider text-[#F6C945]">Discipline & streaks</h3>
    </div>
    <ReviewHistory reviews={reviews} />
    <h4 className="mt-4 text-sm font-bold">Results from closed trades</h4>
    <div className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {[["Current limit streak",enabled?s.run:"—"],["Best limit streak",enabled?s.best:"—"],["Within limit",enabled?pct(s.inside):"—"],
        ["Winning days in a row",days.length?s.winRun:"—"],["Best winning streak",days.length?s.bestWins:"—"],["Profitable days",pct(s.green)]].map(([name,value],i)=>
        <div key={name} className="rounded-xl bg-slate-950/50 p-3"><div className="text-xs text-slate-300">{name}</div>
        <strong className={`text-xl ${i<3?"text-[#F6C945]":"text-white"}`}>{value}</strong></div>)}
    </div>
    <p className="text-xs leading-relaxed text-slate-300">{limit>0 ? `Using today’s ${money(limit)} loss limit across ${days.length} completed trading days. Hitting the limit at any close breaks the streak, even after recovery.` : "Set Daily Max Loss on the Dashboard to compare past trading days with your limit."} Days without trades are skipped.</p>
    <p className="mt-1 text-xs text-slate-400">These statistics use local dates and closed PnL. They are separate from the five-rule review.</p>
  </section>;
}

type ResultPeriod = "Daily" | "Weekly" | "Monthly" | "Calendar";
function sharePeriod(days: UstDay[], cash: TradeRow[], capital:number, key:string, mode:ResultPeriod) {
  const from=new Date(key+"T00:00:00");
  if (mode==="Weekly") from.setDate(from.getDate()-(from.getDay()+6)%7);
  if (mode==="Monthly" || mode==="Calendar") from.setDate(1);
  const until=new Date(from);
  if (mode==="Monthly" || mode==="Calendar") until.setMonth(from.getMonth()+1);
  else until.setDate(from.getDate()+(mode==="Weekly"?7:1));
  const first=ymdLocal(from), end=ymdLocal(until);
  const active=days.filter(d=>d.key>=first && d.key<end);
  const opening=capital + days.reduce((v,d)=>d.key<first?v+d.net:v,0) +
    cash.reduce((v,t)=>t.ts && t.ts<from.getTime() ? v+(t.kind==="deposit"?1:-1)*(t.amount||0):v,0);
  const rows=active.flatMap(d=>d.rows);
  const last=new Date(until);last.setDate(last.getDate()-1);
  const date=(d:Date)=>d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
  const title=mode==="Daily"?date(from):mode==="Weekly"?date(from)+" – "+date(last):from.toLocaleDateString("en-GB",{month:"long",year:"numeric"});
  return {mode,from,title,active,opening,net:active.reduce((n,d)=>n+d.net,0),count:rows.length,
    wins:rows.filter(t=>t.pnl>0).length,losses:rows.filter(t=>t.pnl<0).length};
}

function paintPerformance(canvas: HTMLCanvasElement, report: ReturnType<typeof sharePeriod>, code:AccountCurrency, hide:boolean) {
  const calendar=report.mode==="Calendar";
  canvas.width=1080; canvas.height=1350;
  const c=canvas.getContext("2d")!;
  const gold="#f6ca60", white="#f7f9ff", dim="#a2b3cd", green="#63e4bc", red="#ff97a5";
  const color=(n:number)=>n>0?green:n<0?red:white;
  const money=new Intl.NumberFormat("en-US",{style:"currency",currency:code,currencyDisplay:"narrowSymbol",signDisplay:"exceptZero"});
  const percent=hide && report.opening>0;
  const format=(n:number)=> !hide ? money.format(n) : percent ?
    (n/report.opening).toLocaleString("en-US",{style:"percent",signDisplay:"exceptZero",minimumFractionDigits:2,maximumFractionDigits:2}) :
    n>0?"Profit":n<0?"Loss":"Flat";
  const box=(x:number,y:number,w:number,h:number,fill:string,r=24)=>{
    c.fillStyle=fill; c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
  };
  const text=(v:string,x:number,y:number,size:number,fill=white,width=940,align:CanvasTextAlign="center",weight=700)=>{
    c.font=weight+" "+size+"px Arial, sans-serif"; c.textAlign=align;c.fillStyle=fill;c.fillText(v,x,y,width);
  };
  const bg=c.createLinearGradient(0,0,1080,1350);
  bg.addColorStop(0,"#293039");bg.addColorStop(.32,"#0b172a");bg.addColorStop(1,"#060d1a");
  c.fillStyle=bg;c.fillRect(0,0,1080,1350);
  c.strokeStyle="#75613e"; c.lineWidth=2;c.beginPath();c.roundRect(24,24,1032,1302,38);c.stroke();
  text("UST",70,105,52,gold,160,"left",900);
  text(report.mode.toUpperCase()+"   /   PERFORMANCE",1010,100,26,dim,750,"right");
  text(report.title,540,200,54);
  text(format(report.net),540,334,112,color(report.net),930,"center",900);
  text(!hide?"NET TRADING PNL  ·  "+code:percent?"NET PNL  /  OPENING BALANCE":"NET TRADING RESULT",540,390,25,dim);
  const rate=(100*report.wins/Math.max(1,report.count)).toFixed(1)+"%";
  [["TRADES",report.count],["WIN RATE",rate],["ACTIVE DAYS",report.active.length]].forEach(([label,value],i)=>{
    const x=66+i*322;
    box(x,435,304,140,"#17243a");text(String(label),x+152,482,23,dim);text(String(value),x+152,547,48,i===1?gold:white,280);
  });
  if (calendar) {
    const offset=(report.from.getDay()+6)%7;
    const length=new Date(report.from.getFullYear(),report.from.getMonth()+1,0).getDate();
    const height=Math.floor(536/Math.ceil((length+offset)/7));
    ["M","T","W","T","F","S","S"].forEach((v,i)=>text(v,132+136*i,646,26,dim));
    for(let i=0;i<length;i++){
      const index=i+offset,x=68+index%7*136,y=668+Math.floor(index/7)*height;
      const day=report.active.find(d=>Number(d.key.slice(-2))===i+1);
      box(x,y,128,height-8,!day||!day.net?"#142036":day.net>0?"#103d39":"#422236",14);
      text(String(i+1),x+64,y+(day?32:height/2+5),26,day?white:dim);
      if(day)text(format(day.net),x+64,y+height-22,23,color(day.net),118);
    }
  } else {
    text("CLOSED TRADES",70,688,27,dim,450,"left");
    let left=70;
    const split:[string,number,string][]=[["Wins",report.wins,green],["Losses",report.losses,red],["Break-even",report.count-report.wins-report.losses,dim]];
    for(const [,n,tone] of split){
      const width=940*n/Math.max(1,report.count);
      if(width)box(left,736,width,26,tone,3);
      left+=width;
    }
    split.forEach(([name,n,tone],i)=>{
      const y=872+i*125;
      box(70,y-28,12,34,tone,5);text(name,110,y,36,white,620,"left");text(String(n),1005,y,46,tone,280,"right");
    });
  }
  text("ULTIMATE SCALPER TOOL",70,1280,25,gold,520,"left");
  text("Journal  /  Local dates",1010,1280,23,dim,410,"right",500);
}

type StudioView = "Performance" | "Receipt" | "Journey" | "Payslip";
function receiptDetails(t: TradeRow) {
  // Legacy AUTO notes contain execution details. Never print arbitrary journal notes.
  const match = t.source === "auto" && /^AUTO • (BUY|SELL|) • vol ([0-9.]+) @ ([0-9.]+)$/.exec(t.notes || "");
  if (!match || !(Number(match[2])>0 && Number(match[3])>0)) return null;
  return {side: t.extId?.startsWith("mt5|") ? match[1] : "", volume:match[2], price:match[3]};
}

function journeySeries(days: UstDay[], span:number) {
  const active = span ? days.slice(-span) : days;
  let count=0, net=0, positive=0;
  const values=[0];
  for (const d of active) {
    net=Math.round((net+d.net)*100)/100;
    values.push(net);
    count+=d.rows.length;
    if(d.net>0) positive++;
  }
  return {active,values,net,count,positive};
}

function paintStudio(canvas:HTMLCanvasElement, item:TradeRow | ReturnType<typeof journeySeries>, code:AccountCurrency, hide:boolean) {
  canvas.width=1080; canvas.height=1350;
  const c=canvas.getContext("2d")!;
  const journey="values" in item;
  const ink="#f6f8ff", muted="#a6b5c9", gold="#f5cf79";
  const net=journey?item.net:item.pnl;
  const accent=net>0?"#64ebc6":net<0?"#ff94a6":ink;
  const money=new Intl.NumberFormat("en-US",{style:"currency",currency:code,currencyDisplay:"narrowSymbol",signDisplay:"exceptZero"});
  const date=(ts:number)=>new Date(ts).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
  const result=hide?(net>0?"Profit":net<0?"Loss":"Break-even"):money.format(net);
  function text(v:string,x:number,y:number,size:number,color=ink,width=912,right=false,weight=700){
    c.font=weight+" "+size+"px Arial, sans-serif"; c.fillStyle=color;c.textAlign=right?"right":"left";
    c.fillText(v,x,y,width);
  }
  function line(x:number,y:number,x2:number,y2:number,color="#283952",width=2){
    c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  const bg=c.createLinearGradient(0,0,900,1350);
  bg.addColorStop(0,"#1c2b41");bg.addColorStop(.44,"#0b1527");bg.addColorStop(1,"#060d19");
  c.fillStyle=bg;c.fillRect(0,0,1080,1350);
  const glow=c.createRadialGradient(990,314,10,990,314,560);
  glow.addColorStop(0,accent+"27");glow.addColorStop(1,accent+"00");
  c.fillStyle=glow;c.fillRect(0,0,1080,1350);
  c.save();c.beginPath();c.rect(30,32,1020,530);c.clip();
  for(let i=0;i<32;i++){
    c.beginPath();c.ellipse(1030,300,120+i*9,226+i*5,.56,0,Math.PI*2);
    c.strokeStyle=accent+"22";c.lineWidth=1.5;c.stroke();
  }
  c.restore();
  c.beginPath();c.roundRect(30,30,1020,1290,38);c.strokeStyle="#927a48";c.lineWidth=2;c.stroke();
  for(let i=0;i<3;i++)line(84+i*18,124,84+i*18,105-i*14,gold,10);
  text("UST",146,124,55,gold,150,false,900);
  text(journey?"TRADING JOURNEY":"TRADE RECEIPT",998,116,28,ink,560,true);
  line(80,164,1000,164,"#f5cf7955");
  const metric=(x:number,label:string,value:string)=>{
    text(label,x,1055,23,muted,275);text(value,x,1132,50,ink,265);
  };
  if(journey) {
    const {active,values,count,positive}=item;
    if(!active.length)return;
    const dayLabel=(i:number)=>date(new Date(active[i].key+"T00:00:00").getTime());
    text(dayLabel(0)+"   —   "+dayLabel(active.length-1),80,264,42);
    text(result,76,423,127,accent,915,false,900);
    text("CUMULATIVE NET PNL"+(hide?"":"   /   "+code),82,493,27,muted);
    let lo=0,hi=0;
    for (const v of values){lo=Math.min(lo,v);hi=Math.max(hi,v);}
    const y=(v:number)=>hi===lo?740:910-325*(v-lo)/(hi-lo);
    const x=(i:number)=>88+900*i/(values.length-1);
    for(let i=0;i<5;i++)line(88,584+82*i,988,584+82*i,"#ffffff12");
    c.setLineDash([8,9]);line(88,y(0),988,y(0),"#bac9dc88");c.setLineDash([]);
    const fill=c.createLinearGradient(0,570,0,950);
    fill.addColorStop(0,accent+"44");fill.addColorStop(1,accent+"02");
    c.beginPath();values.forEach((v,i)=>i===0?c.moveTo(x(i),y(v)):c.lineTo(x(i),y(v)));
    c.lineJoin="round";c.strokeStyle=accent;c.lineWidth=7;c.stroke();
    c.lineTo(988,960);c.lineTo(88,960);c.closePath();c.fillStyle=fill;c.fill();
    for (const i of [0,values.length-1]) {
      c.beginPath();c.arc(x(i),y(values[i]),10,0,Math.PI*2);c.fillStyle=i?accent:gold;c.fill();
    }
    metric(82,"ACTIVE DAYS",String(active.length));metric(402,"CLOSES",String(count));
    metric(710,"PROFITABLE DAYS",String(positive)+" / "+active.length);
  } else {
    const detail=receiptDetails(item);
    const time=new Date(item.ts!).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
    text(item.symbol||"Trade",78,305,106,ink,905,false,900);
    text(date(item.ts!)+"   /   "+time+" local",82,374,33,muted);
    text(result,76,542,128,accent,920,false,900);
    text("CLOSED PNL"+(hide?"":"   /   "+code),82,600,27,muted);
    c.setLineDash([9,10]);line(80,676,1000,676,"#f5cf7980");c.setLineDash([]);
    const fields=[["Record",item.source==="auto"?"Imported close":"Journal entry"]];
    if(detail?.side)fields.push(["Closing deal",detail.side]);
    if(detail && !hide)fields.push(["Execution price",detail.price],["Deal volume",detail.volume+" lots"]);
    if(fields.length===1)fields.push(["Outcome",net>0?"Profit":net<0?"Loss":"Break-even"]);
    fields.forEach(([label,v],i)=>{
      const pos=700+(i+.62)*450/fields.length;
      text(label,84,pos,34,muted,370,false,500);text(v,996,pos,39,ink,490,true);
      if(i<fields.length-1)line(84,pos+42,996,pos+42);
    });
  }
  line(80,1200,1000,1200);
  text("ULTIMATE SCALPER TOOL",80,1273,26,gold,475);
  text(journey?"Trading days  /  Cash flows excluded":"Trading journal  /  Local time",1000,1273,23,muted,441,true,500);
}

function growthBase(start:number, deposits:TradeRow[]){
  if(start>0)return start;
  const first=deposits.filter(t=>t.kind==="deposit" && Number(t.amount)>0 && Number.isFinite(t.amount) && Number(t.ts)>0)
    .sort((a,b)=>a.ts!-b.ts!)[0];
  return first?.amount ?? 0;
}

const payslipNames=new Map<string,string>();
function recordHolder(account:string,items:Array<{account?:string;account_name?:string;server?:string;time_msc?:number}>){
  if(!account)return "";
  const rows=items.filter(t=>String(t.account)===account);
  if(new Set(rows.map(t=>t.server).filter(Boolean)).size>1){payslipNames.delete(account);return "";}
  const latest=rows.filter(t=>typeof t.account_name==="string" && t.account_name.trim())
    .sort((a,b)=>Number(b.time_msc||0)-Number(a.time_msc||0))[0];
  const name=latest?.account_name?.trim().replace(/\s+/g," ")||"";
  if(name)payslipNames.set(account,name);
  return name;
}
function payslipData(days:UstDay[],facts:BrokerDays,from:string,to:string){
  const selected=days.filter(d=>d.key>=from && d.key<=to);
  const full=selected.filter(d=>{
    const f=facts[d.key];
    return f && (f.slots===3 || f.lock===1) && [1,2,3].includes(f.slots) &&
      f.missing===0 && f.legs.length===2*f.slots && d.rows.length>=f.legs.length && f.legs.every(l=>l.done);
  });
  const rows=selected.flatMap(d=>d.rows);
  const net=selected.reduce((n,d)=>n+Math.round(d.net*100),0)/100;
  const gains=rows.reduce((n,t)=>n+Math.max(0,Math.round(t.pnl*100)),0)/100;
  const wins=rows.filter(t=>t.pnl>0).length;
  const reason=!from || !to || from>to?"Choose a valid date range.":!selected.length?"No closed trades in this period.":
    !full.length?"Requires a confirmed MT5 daily target or three completed setups. Wait for closed positions to sync. No extra trades are needed once the target is reached.":
    net<=0?"Payslips are available for profitable periods only.":"";
  return {from,to,net,gains,losses:net-gains,wins,count:rows.length,active:selected.length,full:full.length,targets:full.filter(d=>facts[d.key].lock===1).length,reason};
}

const slipLogo="ffd8ffdb0043000201010101010201010102020202020403020202020504040304060506060605060606070908060709070606080b08090a0a0a0a0a06080b0c0b0a0c090a0a0affdb004301020202020202050303050a0706070a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0affc00011080168016803012200021101031101ffc4001e0000010402030100000000000000000000000107080902030405060affc4006d1000010205020305040505060a140a0b01010203000405061107210812310913415161142271810a1532429116235272a117334362b1c124253453738283a2d1d31835454654566364747592a3b2b3b4b5d2d4e1f0262728363765859395f119293839475777849496c4c2ffc4001c0101000203010101000000000000000000000506030407020108ffc400511100010204040206060607040803090000010211000304050612213141511322617191a107143281b1c1152342a2d1f03352627292b2e12434c2d216173536438283f125537344547494a3b3c3e2f2ffda000c03010002110311003f00a3ec830bbc213b403a6631c20f583fefbc1839ebd60c79c210673d3f6c2c278e3cbce01b0dfac210a2084f58584201b9c410410841013e304108419c407ac18821085cc27ca018c41b4210620c983e504210676c41e1983e5078421041927a883060842083ac18f31001e50841bf4809006f06202210837f383260808f38420c8cc07a41d7c210fa884217682137f28042106f9c083e3011e5063cf78420c9c400e3a407d3ac19f0308404fce00467ac211b6617cf6fc61084c93fcf0b9c7c231df3e7f18518ea0421003e90bb98400ff820d8671f38420e6c6c3e5064c07738c4203e03e70842939d8c1090421190eb880ee3683c718eb001eb08418f2c407719cfec8307aff2c040c758420c606330b0836383f2800de1085df3d60f9418c7430a0661084820f585c13e061084eb042e3ca14a77c42118c0042e31be2009ceff00b210831e909f38c8a49fe78027c0c2118c2f4db10bc854af741f908561bf6b9c453a5417a656406e5991cceac9e80206547e42108c7c20c6f0fae8f7664f681ebe36d4de97f0897c4d49bc47254ea94934c94c1fbddf4e969047a826252e90fd19ce362f00d4deaeea7d81634bac02e3099e7eb1369f4e496425acff0076c44157627c3d6d7151548491c33027f8439f28dd916dafa9fd14a27dda78ed15cd8c9dbcba6211c01b6cbae2c2523aa95b01f38bbed22fa321c23daa1a9cd6ad75bf2f179382e4ad344b5165547cbdc4bcf63fba0312774cbb2afb37387995457ed9e12acc6952a02bebcbb58554dc463ef17aa2b710939f100453eb7d2b61ba73969d2b9a7832728f15107ee989891856e5303cc640ed2ff07f8c7cd4a24a75749557d122faa412e776ba825851970aebca5dc72038f0ce63534b6dd477acad2b4f82d0723f111f511fe4bce08e5eadfb8e4bf123a5adcc06f905b8ddcf4e4b1cb9c7277617dce7f89d7d23c7eac7663f678f10d2cbaf5e1c26d9336664157d7b6dc8fd5ceab3f784c53d4d051f524c4723d2cca92b1ebb42b9693b105c91dca08f231b2709ae627ea27a54788ffb131f35270763f28c797d62ec7573e8d8f0777497a7347757efcb35e5e4b52f34fcbd665527cb0ea5a771fdd4988bbab9f46eb8c0b443b35a45ab562deac2412dcbcccc3f479a50f01cafa5c673fdd408b3d0fa44c255cc3d6321e4b053e6d97ef446cfc397891af479876107cb7f28aef1043e1ab7d9b3c7a68621d9ad48e142f262519cf3d46954cface5703c7bd922ea40f538864661b54a4e2a9f3692d4cb6ac392ef0e47127c4141c287cc45ba9ab28eb519e9e625639a4850f104c43cd93364ab2cc4949ed0df18c7e700f58c948209ced8f0c4638db31b318e083aef0bca7a1831f2842121323a7a42e08800f584213f679c03a6f0bf184f96f0841b75cc267ca020c18037f08421091e90a063c613a9ff00041d44210bb63a41be3ac183d37808c758420dbae6121738dc4263ff00942100247841027d60842332327309e1bef011e7060631e70841b74cc0063c60101c1842177c75820c0f2808842153827783d2048c6e4464841230904fc21084e524ef0b8c0d846da649cdd72a48a350e4de9e9c715cadc9c8b2a79e51f20da01513f01120f477b267b48b5d52d4cd85c1dde6d49bd828a9dc7229a3ca907c7bc9e53591f006356aaba8a8519ea66a5039a9407c488c92e54d9ca696924f60788ed8c74da14758b30d22fa2fbc615d6199bd67d70b06cc61782ecb53cccd6a691e630da59673fdd48894ba47f4637826b2c3533ac3ab17fdf1309c73b0d4e31469459f11c92e85bb8feed98a956fa44c2745a74f9cf2402af3d13f7a25a461fbacfda5b77e9fd7ca28a5d71b653de3cb4a13fa4b5600f998f5fa51c3f6bbebacea69da27a2776ddaf295ca05b96eccce273eab6d0509f9a847d2269e766bf66df0af208b8edee1634f2869954f37d7f764a3734ea71f78ccd496e60f8e4111d7ea5f6b2767368bca2a8b3dc4edbf3deca395347b29876a9cb8db95299342994f4f150115a5fa50a8ae5145aa81734f33f3080afe611229c32893ad554253f9ed6f845386917d1feed38d532d4cd6b4869163ca3b8ccc5ef734bcbb8807c4cbcbf7ef7c8a418949a45f45a072b537c40f18673905ea75896bfe204c4eaff6f730ed6a8fd23ed00a1a5c95d19e1d6eeb89c190dcd57ea12d49609f03c88f68771e984988dbaa5f484f8ddbc8bb2fa736d591654bafec2e4e8eba94ca07f659c5a919f8342311abf4ab77f6108a749fdd1f12b50f011ec49c2f49ed154c3eff00ff005f8c4dcd1dfa3f7d999a6bc8ed4b47ab57dce3432a76f3b9262690a3e7ecf2ddc35f229221e94cdf67d70334e2dcbbba41a54869bfb0c269b4d9938db18400facfe27f6c512eacf1e5c686b80718d53e28af7aa4b3df6e9edd75c9495c797712bdd378f4e58693294bab98e54875472a771efa8faaba98f3feafaf772d6ed7252c7148cc47b8a8803f823d7d3b454dfdd69923b4b3f907f38bd3d56eddfecf6b0d6e26897edc77bce2364a6d8b71e536b3fec89c2c231ea0988dbaa9f492abefa5c95d0ee14a4e5c124353d79dcab7943d7b8934207cbbe3157ab59528952baf58c7383b7ce26a8bd1ae16a462b42a61fda51f82728f111a93b11dd276ca09ee1f8b98963aa3db67da33a985c66535aa56d297736f67b2e812f24a48f20f381d7be7de446dd46d5bd57d5fa82aa9ab3a9d71dd0fa8e4b9715726277f00f2d407c808e80e30088c5593b1db316da2b45aeddfdd64211fba900f880e622675554d41fad59577926305a5beebb92d23931bb7c8397f0e91df69f6ad6abe91d41354d28d4eb8ed8984ab2972deae4c497e2195a41f9831d0ab19ff00b235ac91bf97888df5cb44d414ac383c0ea230052925c6f129f4dfb687b4474e94db533ad6c5d32cdf596bca832d38543fb336969ef9f7998909a6df48b6e2650d4b6b570b92533d03b3d675c4b615f10c4da163e5de88ad12098c547c4fa456eb705e17af7e969500f348c9fc852fef891917aba53fb134b76ebf178bb1d33edbfe026fd5b69acdf37059336e6329b9edf750da0ffb2250bc8c7a929874e61ee0878d3a5e1e1a5baa4c2d2767053ea6f804791cbe8fd863e7dca8a770af988c07e6e65338d8e47d072dbe9d9693e8a1b8f918aa54fa29b605f4943533252b86ca6ee6ca7ef1897958b2ab2e4a896958f0fc47945cdeaef61ff678dfea7574bd2eacd9336bc90e5a570bec2127fd8f33df35f20911193557e8e74eb25d99d0fe2919753b96e46f4b754d9f41dfc9a943e659111534cb8efe3334712897d3fe262ef96966b1cb213d5533f2d81e1dccd87518f40043f9a75dbbbc59db21a96d47b1eccbb994e02dc322ed326143cf9e5d45bcff00728c02c5e92ed1fdceb84e48e0a2e7ff00a8081ee5c64f5fc2f59a4e9050798dbee91fcb0ceea7f632f68369a175e95d1e95baa59ace262ceaf3138a50f30cacb6f7cb90988efa81a59a99a4f50552b54f4e6bd6d4c25585355fa33f2673e85d4241f91316c3a7bdbc9c3c5c3c92baa5a4376db4ea880b98905cbd565d27cfdd2cbb8fed0987becced02e0975c64c5168bc425af3026463ea5b95df615abf8a599e4a12af9663d8c6b8ded5a5cedb980dca1c0f7a87489f843e82b0d67f75aa63c94df0394c508602d1de208293d149dc18429c45ef6a1767a7031ad52aaadd6b86eb5566632a158b699320b5e7ef076456842be24188f1a95d847c365783935a59ab777db2e9dd0c4f7b3d565d27cbde4b4ee3fb7312943e9530e541cb3d2b9478b8cc3ee927eec6acfc217497acb2958ec2c7cf4f38aa7c1f185c1eb135352bb0df89db5bbc7f4eb502cebad94ee869532f5326143f55f4a9bcff75860f51b817e30349d0e4c5edc39dd4ccb359e69e90a719f97c79f792a5c4e3d491170a2c4d87ee2deaf52824f0cc01fe12c7ca2167daae54bfa494a1dace3c438869a131e23e519bedae5a695253282d3e8385cbb8395c49f549dc7cc422925270463d0c4e447c6180918fe6813e70b8db18841820ec610833fa3d61083ff006c28c6f001f0eb084228c0723a42ab7cff00242677da1083cce208001d2084232ea217e3040210820836eb983af48420dcc28007584dbce3248c1ce21089efd8cbd909a6dda4d6cde9a87ab7aad735bd4ab4abd274c624adb93952b9f53b2ea7d64bcf85f75c8020602159e7ce4631168fa3dd80fd97da56a6e657c3b4cde536ce099abe2bd3551048f12c214db1f22de219afa2e5436a4381dbf2e342f2ba8eabbe85a4f87714c9248ff8c31117b647894d71b8f8f5d4ed2e56b15d09b56835b62429b6e4bdc330dc83094494b7390c216104a9c52d4ac83924c715b84cc4589317d55b69ab152654b0fa38d06504754a49725f53170a645bedf6a955332505a95cfdfcdfe116f350d5becefe0729668bf96da47a60db09e514da4ae9f23318f2ee6553df28fc524c319ab3f480b806b1d6eb7654cde37d4da01095512de32cc2cff679e53591ea10a8a3669b665d45c659420a8e54508033ea710aa39ce4fca2469bd17da02fa4ac9cb9aae3a8483dfbabef4625e24aa6cb250940ec1f91e51661aadf494b54aa09725f44385eb7e8e9390dcf5db5d7ea0e8f5ee65d2c23e5cea88cfaaddb1fda39ab25e626b8919db7651d04192b2a9d2f4a401e2038da0bff008ba4c46352867739db7da30276e916aa2c2386adec64d2a1f9a8663e2a76f7445ceba5c27fb730fb8b0f00d1d9de57bde9a8d535567512f1abdc338b5732e6abf537a75c24f8f33ea518eafbd510104f4e83ca31590339f1ea23059df6c4589294a121290c04689249d6322bdfc3e509cc48c9fe48c798f9e613231f38fb1f217aed0fef089d9adc5171c167562f9d07a7db6f53e87564d367d75cb8d324e07d4ca5e01292dab993c8b1bedbed0c0ed9ea0c5c47d1b756785fd4ac81bea4338ffe18c455f185e2aec5625d653019c148d438d481c08892b451caaeae4c998ec5f6ec1158bc597087acbc16ea44ae94eb9cad219ac4e519aaa329a2d584e33ecee38eb69256129c2b9995e538d860f8c71785ce1635778c4d551a33a27294b7ab8aa54cd4396b154128cf70c727787bc2957bdefa7031be4f944adfa45048e39a8593b7ee614eff0096cfc74df47ed453da0c903c74f6b7fcb2b1ae8bed6ab057d2ac3a5e8caf6395c763bb7be322a8650bc7aaeb97304f6b3c343c5c766af147c125974abff5de9d6d334eacd5cd3649544b8d33ae17fb95bd8524369e54f236af7b3d4018de1acd13d0cd5de23f51a5349f442c39db8abf3a9538dc94900034d271cef3ce2c8430d272399c5a929190339201b5dfa478b27853b001dfff001947fe6d9a8e67d1ded32b4adee106e4d5c949565caf5cf7bcd4954269382e225649a64312f9fba9e779d771e25c07c044148c6f5b2b04fd2f3d0954d2a29000212ee402752580049d75d9c3bc6f2ec92957bf5342884b02e77d9e234503e8e8f17f52a3373f70eb269ad1e7168caa9c6667e6cb67c8bad4b8467d5391ea6183e2abb2cf8cee1128f31776a3e9ab556b6a58734cdd5694dfd61272c9fd27c04a5d961fc671b4a3f8d1383b463b6038c9e1078a9abe97db1a216dd3ed1a538ca69551bae8d38e7e50b4a650b54cb732879b6d282b52d012de549e43cf93b0f3fa97f4872957670af5596b034a67adbd58a82053e552e3a89da4c9b4ea141da834f280538529ca512eea375ad2545684ab3ad6cbb7a4799d0551952e6c99b974040ca15cc82e186e596dc43e9192a6970e273cb0b525687df5723f3d91057845e0635f78e0a9d7e95a0f2b4179db6e565a62a66b95c4c92421f5b886f90942b9ce5b5646d818f387b15d827da138c9a5583f0fcbb47f898f03d9e1da2559ecfaaeddb5da3e91c95dcabb2464e5dd6e7ab8e497b3fb3baeb9ce0a1a739cabbd20820631eb1663d9adda935eed00beeecb32b3a214fb4d36d50a5aa0dcc495c4ece9982ecc164a0a56cb7c80633904e7a6237316deb1b59a7cea8a494834a809eb16275001d3383ed123d9fc6315a68ac95a944b9ab509aa7d06dd9ae5236ed8810bec17ed04192aa55839f4be51fe26193e2e780fe20b82355006bacb501bfca6135f55fd475c13a0fb3f75de73e109e4fdf518eb9dfca2dc7b4dbb47eb9d9fa9b28d1b47a46edfcae554bbdf6daf3925ec9eca25b1cbc8cb9cfcded07ae31ca3ae62af7b43bb46eb7da02bb48d5f48242d3fc9213ddd892ae3b3bed5ed3dc679b9da6f9397b818c673cc7a623c611be637bdcf935353291ea8bccea0c0e9980d3393ed86f67cb58fb77a0b1d0a172a5ad5d286d0edab1fd5036ed88d0acf80da3024130aac13d73e918f53f28ea31578c15e6635b880e27ba580527aa0ee0fca36b99c606311ad5fcf08476d65ea3ea2699cd89fd36bfeb96f3c92087287577a53f634a483f3061eeb03b56b8e0b10a199dd5597b965d20659baa8cc4d2881e1df2036efccacc47850388d4b1888facb4daee23fb54842ff0079209f121c46cc8acaba6fd14c29ee2444f8b0fb732aa12895d5be1ea5ddc6039396b5714d9f8f7332950f977a21e4b17b59f834bc948350bd6af6b4c2feedc14375b4a4ff0066962ea31ea488a9f59db68d6b511d0e303c22a959e8e70c553942152cfeca8fc159878344c48c517693ed282bbc7e0d174cfcff000abc51c8614fe9f6a034b1b257ec550740f81cba93f8186b3513b2ab829bc56b32ba6750b6261792176dd69f9703d7b97bbd6fe412045532b0879332818750728753b2d27d15d44494ece9e21b5ad9e29ac9d369fd59b8a6addab541e949ba2ced61d7e5960cabe51ee38a504e169491cb8dc0880aac1576b0d24ca9b757ad29424ab2ea9d121f82989d38a40893937ea2b8ce4caaaa604a880fa1dcb710e3c63aded02e02ed6e0fa976edcd65ea0d5ab5255fa94cca2a5aad24ca172a5a690e03de34405f373118284e3973bc466f0c4595f6d353d539c3c5a556046252f609271e0ec93e31f8a22b54e3ce2ed826e55775c3d2e7d4af32dd409d06c4b6cdc1a206ff004b268ee6a97283258103dddbdb189cf8183a6e4e603ebd2136cf48b6442c07a6fbc26e3f1852411bc18df07f1842007c20800f382108cba4101e90421041e9067d60f94210b9c0ce21467ca10464907c37cc211f413f46ba8469dd9912f3c65bbb555751ebef85e3f7c0954bb00fcbba23e51567da1b5f6ee9e3db59ebad1561fd4dac252147380dcca99c7fbdc5c0fd1f2a1aa8dd95da5ea71608a9556b53c00f00e5626538fef22923887abbb5be20effadbcf8717397dd69e2e039e6e6a83e73f8111c8f0934ec69769bc9453f7cff962d573ea59e953cc3f90fc63c91584edeb18a9d006e7f646054323308a240c03ff00647508aec2ad64ed98c0af1802109c753fb63156718f2842149c1388c544f37580ab2704fca3051cf8c210bcd93b1dbce11447fdcc639cf4f28424fac211915127198b85fa36d36cab866d4c954ac1711a8b2ea5a41dc05531900fcf94fe114eea560818f4313e7b0338c8b3740b5c2e0d01d4cafb14ca46a4894346a8ce3a1b618accbf3a1a696b56c80fb4ea9b4a8903bc6db49239c45371fd14faec2b3d1243a8655371212a04f8073ee897b14f974f7496a5961a8f10d1afe914a80e39e81eba5f4ec6ff00ebd9f8e97e8fd281ed064edd34f6b7e1eb2b164bda13d985a35c7f1a4562edb9aab6b5d56fcbae5242e1a4cb36f2972ab5959969861d290e202c95a48521682a5e090a298e0767e7657e8cf00b57aade16dddb57bb6eeadc889076b754946d812d2bce9714c4bcbb455c9ceb420ad6a52d4ae44a7dd0083ced18ceca9c046da49e9f2146563c7477d99b5ddf834584d96b8dfbd61864cc14ee3bd9b778657e91e3cdff00915b4fdb5ab0b56a4a8a067a814c9acfe191f8c427ecc9ed4bb9f804a8d56ccb92cd7ae7b0abf3899ca8d2e4e652cce53e6c203666a594bf715ccda5295b4be50be4410a4292799cdedf2e316cdd71d64b77877d34afcbd4e99a76b9b76bf50937438c39587c21b5b0850252bee1a6f914a1901c7569072830eb7656f65bf051af5c1b4e6a16a9d529f7ed7eee404545ea3d516d3d65722f2dca36538531399016eb8e24a560842029a04b93141f46593d1dca45ea5294898af640d7aca2525dc3683302e397168d3a83535d889468940293c5f4d031efd74fe912574e7b5ebb37b5fa9addb955d6ca7519538425ca16a3519724d951fbaa53c95caabcb3de11eb1e7f8c0ec77e11b8a2b3e6ab9a476551ec4bca665bbfa25c36a329624271d52799b1352cd7e65d65794fe75b0971215ce95280e553097c7d1bab71fac97b4c78b8a84a5316e7bd2b71da2dccbcda3c83b2efb4970fc509cc4dad36b5f493b3cb842a5db372ea04d7e48e9a5be7dbabd5c7521d7109716eab094ec952dc59434c2338e66db4e719344ae9d66b3cd953f0c564d3314ad5041f77d94856ac3290a77df9cf53cbacac4ad1749290903dad3f12dcdf468f9d9ae516af6c56e7adbafc8aa56a14d9d7a527e594725a7da714db88cf8e16950cf8e22c27e8e72c0d74d52255b0b1e9ff00f381880ba9b7b3fa91a9371ea34c4a7b3b970d7e7aa8a972412cfb44c38f721c78a79f1f289edf4741691ae9aa409ff3914fd8ff00b6063b4639ceac195456195952fdf9d314cb137d33280e7f231ea3e9202f29d1a20745dc231f2a7455face7c3a88b3dfa47eb07f71b015f7ae0c7e14e8abf2a03a7c8478f471fee652ff00cfff00dc5c7dc49feda9bff2ff00288451df6f084db70202a29f18c494c5e220e056738cfca30514f520472676935791a7ca5527a9af352b50438b917d68c266036be45949f1c2b63eb1d8566ce14fd2aa6ea322a6a53950ab4ec97b296872b6186db585f367de279c8c63031e31e0cc40235dcb7bff0020c6154f92952413ed1ca38ea1c91a7263ef0dbc77e34ba71de1ff00f2e9ab3ea0ba81b9b944ca651d3fd2f12bcdcfcb8c16fbcfe1318f585d26e1c2f7d52966abce2934ba2b8b213529947329f00e15dcb790578208e624273e2718875ddbd2ef5716a9b6d774d40534db81cfabc4dac3015f54f7990d83ca0f3fbdd3ac377c21cf5dd377c37212972cf354992a72e667a444cabb974901084941d8656a076c1f76223d66abd556b0402c1438e8a7d3bf4eeec8a71ba5d4daa7ce4292956544d04ba9933333203f119742c417da399c406815b7605992b5db3199a51927c37547665f2b53a85ec9708d929c2f00848030b1e50cb3a00393f2890dae5af348a45c353d34a85b62a324e537b99d71a99e571b75c413ca01041e50507c083f088ec49291ccadf1b98dab6aaa154ff5bde0f30624f0c4cb94cb68358e49d52a25dc2b51dba76f021a305e3c21c7e0c6ae8a27175a67535a9412dded4f42883be16ef758fefe1b670e3a1fc63d2e86d4d746d6fb2ab0d602a56f0a5b8924f94e33fcd19abe5f4d41365f34a8788222d34cbc954857223e222c33b5f69e999e105334a4e552578d2d69f4e64cc367fe1c55d9046e445aff006a9c97b5f06b75a437cc656b14c77f542679b493f828fe31540a24f5314df462bcd8714394c50fba83f389ec589cb741da91f13189c633063d617d0184c839fe58e8915884c11fe0837ebe1eb0103c7e707a6610812327ae6085dbc3c60842027220f9c2f58322108208208420c466c805d4a4f4c8eb18464d6ce276f110847d337624d298a3765d684cbb29e5efad7f6b5e7f49da84cbaa3f8ab31f3f977beebf77d5e69c73994ed66716a579954c3873fb63e86fb2f986a89d99ba1899518eef49a96f81fc654b974fed518f9d47a69538e2e755b97d6a709fd63cdfcf1c830028ccbedde673983f9a645b6f832d0d227f67e49842ac75845b813d71080fbdd7f18e6cad59b94002a992ee6520e5c48dff00647515150d83c57a5a65a94cb537b9fe11c12e027750dbc8c625c4e7756e7d63bf62f49460ff00e69d3d5e7cc81ff46394dea248328ef7f20e94acab1853631d07f16302a6d40da53fbc449caa2b52fdbab09ffa6b3f011e514e056fce9f539118a9492410b4fc331ed1ad55a6a0e4e9b51958e9ccd0ff00a11c86b59e96dfff00857413ea5a1ff4230aaa6b46d209ff009931bf2ed387543af7203fe8cd3f28f04a5a0f458fc6312e233b2d23e70e18d70a536b28fdc8add382724b40ff00ff0011b3f77ba384e55a336d7c7ba1ff0042319abb88da98ff001a6371363c24475af007fd09df84370a5a01ddc1d7ce31596960a1650411852547208f84394ad7ba336e147ee2f6d1031d591e5fa90a9e2128e9dbf711b63af42c8ff171e7d72e7ffba9fe34c65160c1c77bd27ff979ff00847b8d1eed5be3ff00436df97b4ac7e25aa73149946437294fb92565aacdcba00c250854d36b712903a242f03c0426b176ae71f7ae36f4c5a37c71295395a5ce345b9c90b6e525a928984118285aa55b438a49e85257823a88f13fbbfd194852ff00711b5c72e3f801be4ff638c55c41d180df442d73e9dc8ff17113f47537ac74ff0045a33bbe6faa77e6edbf6c6dfd19867a3e8fe9feaf2e82a1bc1a1b1ef1a420210a404a46004918023d0698eb0ea86895d68be747b526b36b5610809152a0d5172cead20fd8514101c4ff00116149f48f587885a31207ee216b8df1fbc8ff001702f886a221653fb87dae70a232591fe2e24d753709a8285d1b83b82b4107bc46a8b0e0e4a9d37b483ffc3cff00c21e2a2f6e076905129a8a62f5b69152284f289bab5994e79f3eaa5a5a4f31f520c337c45f1a7c4ff15f30c2f880d6caad7e5a51d2ec95256a6e5e42557d39db956128682f071ce52558fbd07f922e8bd06865aff1ee47f8b81ce21e8c8c03a1b6b9f741c964788cff005b88da5b748a29fd353dad085f31d1823b881a46d4db6e189c8c9331038e4645411f086b8ba839cba9e9b7bd1eff00879e2bf5ef850ae54ee5e1fb51976e4f56645b93a9bedc84accf7ec21cef128c4c34e04e17be5201f0ce368e72b88ca20049d0bb5b6e98647f8b8c9fe22a8ad38a68686dae4276c960027fdee2427cdacaa92654fa2ce83b8529041ef07431ae8b161094b0a45f402388a79e0fc238fc46f195c47716468eae20f549771fd41ed1f54f794e9497f67eff00bbef71eced37cdcddd37f6b38e5db1930d6ade6b240713d3c550e9af891a136d95ab42ad5c24649ee47f8b8e55cbae2dda75c9bb6ebfc3f5aac4ec93bddcd33dd24f22b941c643783b111f29a65551ca4c891441090ec94a9000d5cb01a6e75ed31e66597074d9bf597d05475d69e792598727d1c0ec710cf979b1bf789cfeb4085079c0db4e05294a09039bc49c0877abface6db9f629b57e1fed669e9b92979b97434842f9d97d016d1f75b3b9491b7519c471f57eb95245bd416a6f4aa8d494d6e565e7d1372322b42e5f2ead018595369017ee15633d088d9975f5ab9894ae4650ae39d27e1bc44d75bf0753d367a7bc266ac8391224cd19c80ec14430ef3a46dd6dd18d46b4b456d89cadd2d86d36dc9ceb5552dcfb4e1656fcef33412127dfc850c919c78c3afaada29a614ce1faa94da75afdda28f489ca95347b63c4b736b60733992bf789e44ec729db6023b4e30829cd02b89be6c733b2c33f19a6e3c4ea5f12941ae70fae54242d69e6cdc299ca2b0979f6ff0030e36ca399c563aa485ec06f91be22225ceacab972949e0b56da6ecae7daaf747e77a5aebe5ea969274ad1a7cc7c84a475b2af5eb7254c6fd9d38eba9540ef75bbf77e66e0a2aad3fa8bb94d4beb96412b14bee8a3bb2ae60ae6db948e6f1c4351a1bacf42d24a1559999b7a6266a13ed36659f4388e4494215c8dad2704279d449233b6d8da3b63764bb7c36313eab529ea426f62cf74a6c72a9424b3de1f77ed7411e25ebf655d4f21b32989cf521a1ff4624a4489ab4290b438d13b81a276e3bebac74cb761eb4cfa49b22a6af32465960042c75651252e41d492ad761a6d1d0542a137539e7aa5509a53d3130ea9c98796775ad472a51f8931c651036cfe11ddbf713330d9713409246e010947a7c23ad99a821e194c9328c78246225d256daa5bde22717269e5e885b8ee22382af131c8b6e6d7237353279b7394b1539670287872bc857f34687959c80903d04682ea907bd49dd3ba48f023c63211992418c20e520c5b2f690306a9c1d6a3047dc9265fdfc913f2ebfe41151abfb47e316f7c7134aa9f079a8e84755da0f3b91e85b59fe48a85771ce48f12639d7a2d57fe0b391ca61f34a7f08b462f1fdbd07f67e6630277dbc20f87e1011e306dd63a6c54e115b74836233838808df71d6023d21081277c0820180310421197c20f0cc1e906f0840467ac1ea041042100f3816b0da14e78a524fe03300da31991fd0cee3fad2bf90c211f521c0eca376d7676e93480ca5327a2f4850f0c0faa90bfe78f9bd977732ad13be5a460fc847d21f0bae14f001a76949231a1f49ea7ff0051b51f36b20a499197c13fd4e8df1fc511c73d1a12aadb9a8f15a7e3322df884348a61fb3f24c720ab0763f11193cbd9393f706311a4a80f13f0c464e1dc65781ca37c7847578ac42f78718c83f085e7265c0c6c564e71e8235a8378fdf71bfe818509406061efbe46420f908420e6db6812b2149dfef0ebf18c795bfebbe276e4f0f383f36169fcf7de1b721f3f8c210afa80715fac7ac6b52c9ce0e3d233712d778bcb9cbef1c7b84c6c62953b3921375394937dd9791436a9c790c928642d5c882b3f77995b0f330240de3ca94948727f2741e2748049ce4dfb43f2b28f3a8966c3932b6da2434825290a511f6473280c9db240f18e315f80f9c7b6d35e46ed2d460978ef66246c8236f6f94f58eb2c9d39a85eb49afd5a4db9d28a3d25736d097a72dd132e875a477208fbd8739b032ac0e988c3d3a52559b40081e207e31a06e12a5ae6f4a5821494bf3cc12479a9bce3cf0514b4b1e184e73f18d3ce9ea4fca362929421d6d4a5052484905b20a483b8233d7c234abb9c01dfff00bd9ff0c671ac6fbc2a5cf7d215fa43e70930acbcb00edceaf4f1318a7ba2b1f9ff00bc320367cfe308ff00741d59ef88f78923bb3e7f18fa23e184e7f7808ca65c25609073dda7c3d046852db1f65e248ff53319bca4738fce1194270790efee88fb1f2305a860a703a1859c70f7ebcedbed911ad7dc6e03e7a7f5a3fe18da5b61550436a7b3ccea011dd1f3020f0258471669644b380e7ec2bf921d0d40b5a4ef7e2ee76cda84c3acb155ba19977dc67016942d0df372e73838ce098e34d690d1ef4e25eb9a4d47a8268f25f5bcfb72c5a95ef12c36d254a084a4ac646138ebe3e31ecb5e28323a31c40d0b5a276a4f5418a8d6d7507e9ecb0942d94b21a052951510b242891909dc63c7222e755215390941eb290a2077b11d9c0f84556aeef226d74a9525444e5c898a4062eea085275d9fa8ae3c3b43f98bc67ad7bb672c8d4fb7697394c4aab4c50d721393a998086e444a069c0e0420e4a1c014083ba73919c43c7c6ed4581a50ca973a851fca89474203c1454077d95019dfa75fdb0c3eb4cada365d1299a496f556a538e53675daa4ccdd424db6c284e4acaadb424216ace12919271b9c6fd63c6dc173cddc72d49969e4b29145a4b74d942cb0524b285b8b055beeacb87a606c368c48a2f585499a93d5492cfc9dc6faecd1a52ac7f48cda2ac42c844a2a2904124a0a9d1a92fb01bb962f122b898d79b0aedd114c8d18d414bb9c77f4bef64b9072313890e778798f21ca0e06f9da18facdc94598d0ba05a6c5412aa8cadcf519a9995093ccdb4e34ca50acf4c1293f818e9abd73d4ab345a45b93ceb7ecd449675b9208630ae579def97cc73b9e656de823a921a3f69f3d3f40ff8636a92825d34a091c1455f103c9bdf12b66c3d4d69a44c9413d598a58d5f9a52fa7ea33f6f646d72726beaa4c819a77b81345c0c739e40be4039b1d338db3d6388a58f3db3be6372c35eca0977f85ebdd9fd11eb1a0aa582fbb3323986e53c9b81e78cc4801ca2c2001b464a5012ea191fbe0fe431a14b00f5c46e5a1b32e497081de0fb9e86342bbb3f7cff00b9842305a87878471a757ddcabae7934a3f824c6f70a7c144fca38b3fbc8cc63fd0ebff8263da778f316e9c503e6a7c1edeef7f5fd3a99581e79930a8a8673ed9f8c5ba6b4b866f847b91b73efe99bf9ff00e1998a8a1b807cc4736f465d5a2a94f258f87f48b662c2f5128fecfce13e1064f550301cf4f4f2831b797c63a7454a10f9fe308067ca14e2003ca10806c37821067cba4108467982000083e70841bf8882082108079c24c63d99c1fea4afe430b881d4f332b4f9a08fd901bc23ea2b861712ae0274e9b07ae89520797f986d08f9b8913fd04c0c9c86103a7f1447d1e707732dd6380fd2f5b2072bfa394740ff00e10d23f9a3e70a5c112cda32014b491d7d0471af464feb9721c969f8cc8b8e230d269bf77e498c82b703381f08c9c560270ace503c3d23024e7a8fc6325a15904631ca3aa847598ab421575f5e919150ee81cff087f90461c871e1fee8404283236c0e739f78790847c84ef09f1f8e606d7950dfc44605180771ebef8ff0c090aef01c8d8fe98ff0c7dd2119b8b1cea19fbc7f961ead21a5d88d5b56958758b4153a7529d986eb13e6a8eb4a6132b34bee7bb4a76d9490af0c9eb91b4326189a743b32db6a2db64778e0e88e624004f41920e33d61e7d364ad35ad103800a1eaa9fb63fd14e9f9c47dc5cc80c79ec5b64a88f02018ace2851342909511aa8e848d532a62d3a820e8a4a543b4031ed3848d29d3dba749a6ea170d07daa62b332fd36a6e19a713dfcaa1d65696f095009f7920f32403b75c6d1dff000561b91b0aad272a5486d9bda710d242cfba9486523d49c0033d618ad26d6bbc2c2b46e5a1c85e2640354b2fd01828695cb3ea996398a7293b96c2f657bbf3878b8219d989ad379e987d4a716e5d6f2dc5f5e7529b6144ede24926216e5227a254f52d4e92a0da9fcec40f7450f155bae34f475f3aa179a5ae620a4392da13a021b6213a7eab6c04462b916557055c93fe6a4c649dff00875c756a563ac7b6b274e1fd55d52acd9d2f5c62416997add4cbce80bca2498999b52024281ca832539fba5593d23c750a9156ba272569b409354dcccda732ec30b4a94bf74a881bef8009f9458e5d4482b32b3759294a8f605380796b955e1af08eba849974699aad12dbf7004f7302234057be3233ef0eb18beafceac0f051db1eb023dfe55b6a49048c10b1bfed8d6fa145d59e649ca8f5581e27d63663d40a57873476b685166ae5bba9d4696a44c4f076658f6862599529659e64778709c9002724abc06f1d3942cefcc9ff00de0ff0c3a7c212d4d6b94b1cf4a34d8d943fad27ca30554c32a9d6b1c01311f75aa5515b275424394254796c23cbea0e9cd6a9bab156b32816954bbb3549914995449bab5b928975612e201054e20247dbdc606731ef34ab49a42dee299fd3fbb687f5948b12f3cb92554e43dc9b42103bb7d2950c2867382320107ca3da6abdf56fd85c505b975dd93e65a458b5265b75e4b6a70a4ad6fa52395209c1240d84786e2bb5019735929f316a5766589aa2480959f7259d5b2b6d45e2e2901590540a16338d8e71e71148a8a9aa4a2500c1483af6edbf67ce2a122e376bbca93489494a66c8575f5d15ecbbf30c38fdbd78473b8b97ddb0b5a6897258e0d1ea13b4d53f353b4e1dd3afb8b985a16b5287da52924a493d4478ae266e4b82bdad770d0aad5d997e4e9b5799629b2ef3a548946cf2e5281f741c0cfc23a1d55bc9dbe7522b1754b54665d967ea8fbb4c135304a9960ba54da1214a3c80673ca3611d2ce54aab58ad3b58ac545c999b9a794eccccbee852dd5a81ca9473b98dca4a532912d4bdd2923b7563e5a889db35a1549269664d62b972ca4923acea292353faa1d3efd342639b7e5e7337e5cae5cf3924d4b38e4b4b33dd32a2a480cb0db20e4ef921b04fc63a50ac1d8c0a0529e65290001fd713b7ed8f7ba6dc316b26a7500ded4fa0cbd22d842b0eddb73541ba75311e787de23bdc7934166335455515b69c2e7ad2840600a8803b007dc9e0373164a3a25a929914c8272860002580d3c07331e0e608040cfdc4ff00c111ccb46cfbc350ee166d1b0ad6a856aa932a019a7d2a4d6fbcaf5e548381ea70078910e8ccdbdc1e69572bb71de95bd53abb4139a6db49347a30501f7e71e0661e4ff626d191e31d55e3c5b6a955e80ed81a752b4ad3fb6267dc5dbb62b1ec626874c4c4c731989a3faebc1fd188efa4ebab34a1905bf5e6bcb4fb904748a3d852849e0b11bfea94d4fad4cc0ffaa8651fe2f6078a88fd58ee57a2fa3fa04cfb6f13b757d735f697ccce9ad9b5242de4af1f66a13e9e66e500f16dae777d4478ad57d7aadea75365ed590b22d7b62dd9298efa9f41b6a86d3296958290a726140bf30bc139538b39eb811d4ca69dd499a6b750bb27a5e8320b595a1d9ffdf5d18fe0d84fbeb27e43d63855f98b31b9514db5e9934e292b05ca9d426521c7363eea5a41e54277077255b7846dd3d8d52e60a9ae99d24d1a8cda253fb92c384f6295996da1984691a2bbccb9bf51489646c72ebfc4b2cfda94e9c720de3ab2afe873be3f3836f918d39f38d8ad982323750fbc3c8c6a208fb447fba112423198d6a24ed98d13c7124fe4ff0002bff82637ac63afec2238f3fbc93e07f585e3fdc98f496711e62dab56dee4e122e0014329d32787a7f95988a9048c240f48b60d7c71ca7f08375a8e7999d357d2a1ebec1cb154076dbca39cfa351fd92a55fb63e1fd62d58acfd74a1fb3f38439ced01ffb98420e72214efe3f18e9715484dc75cc263c0429f304427a884215246710426db6f0421191f5106e20e9b085f08420da083104210466d00540119dc08c2363240585791cc211f4bbd9b3514d67b3af44dd65eef0bba554a64afae56996ee8fed4e23e7866185c94c2e51d18532b536a0478a4949fe48bf3ec61af7d7dd9aba20f0463d9adf5496ff007bb8a94d359fef2288352694e50b51ae3a2bea2572771d425d7f144d3a8fe511c73d1e0e8aff007793ca60f25cd1170bff005a828d7cd3f24c74e55cc412ac7f3464bdb0483f6478c6b1824e615d502524f4e41fc91d61a2aa0c1cde39f942950ee40fe39c7e0235f3efd7e30aa592c0f03ce77f908fb078c5473be7c2102b0a193f787ce312e00772040568e600e3a818cc7d8f30ece9c68d5e575e8b5767696ec8045667255e934bd345242651d98ef79bdd3ca77f746f9f48dfa5d7858cddab6b5f155b826659fd3b330e4cd3d34fef153bed730b2d06d7ce31b9015b1e5ea768f7dc3ecf21ad0a946d3b6054303fbb3d116982d9966ca80d9b1827e0221a4a555b3272165995c3b8a4f8a74f38a450a675f2aeba44f565089ba1003b14aa5281771acb0cfc09cc3946f9b252f292a1b8c67c3c23d469a56534ca05e6d2eadecea7ad27512adfb494778efb54b1c2064657ca15d37c03e11e566d692f281c0c1f87808d394ec491d7c625a64b131194f6796b170a9909a995d19e60f8107e51609d8ad42b6aab63ea454eb36f53a7269aadc932d4cce48b4eb8869c93783884ad69252950242920e1409041cc35ae69dd8f3dc74eb0cd2a88d308b7aee7bea59791218625c385c6d4036d809e5e5d827181e10d87085c565e1c36d6ab129237aced368556a5ceae72564a49a78bb5112130d48ba799254021f5b6762138dd40811d368e6af6a356f5d95735c178befcf5d53ce3f72ccb896c7b7bbdcbabe65e12003cfbfba123f9239952617bc52636badd56b1d14e972c27553e99411b369d1a9d89d169e65a4f18d74baff47a9a0a53966a339276d01cc751af59272ea35620e91d9dbfa1f625638a5a969525b9c66874d4ade6659a992a7168699657dda9c57bd8256aca87bc074223b1d3ae0f46a7f17e9e1eadfb99b6a4d9611549b98ab05a54a944069e7984968121650b2842bcf04910d1d33506bee5f723a955f9e727ea0dd465a7669c5ac21530a6d483ca4a460642427a631e061cde0ab88295d10e2ba47526af6ebf544559d99a59976e7836b68cf3c86d2e15ad2ae60d9232303206c445aefa9bdd3d9ea2650a9e72649c834d6601a1751037e7ef887c3d41532eff004e6e138aa404210b1a905408cca7f6b50fc1cbc72788fe0cae8d24e26e6744ed99aa7cf353b2ce56a90da6716912f4d54c3a1b65d71d00a9d436801446428ee098db6cdbb4bd10e2b566b8b91a451ea0c4eaa8604c95212cb87bb6504ee52a25380956fd378f53c5671714baf71bd51bf9bb1669b62dc9298b51c6153e82a7d4c4d3edaa68282309492721041200fb50d5ebc6a552b5075d298d52437dd52a7989065f44d25c4ce0137cc1d472fdd3cd8037e9d63530f2ef75b65a51711d754919ce8f988d76243ede2634f16c89f3f13d4515386a35226071dbde771a00e9d89ed6e5f19770d06bfa992ac51aacc4d2a4296a949e0c2f2587d330ef336af250c8c886d6efb8aab775cd3b725696daa6e71d0e4c169a0849504a5390074d80874aa9c306afea6ea6dd9738a3336fdb4c5c33aa9ebc2ec7beafa64ba3bf59cf7ae8cbc71d10d05a8f94653577f095a2cb5cb59564b9aad5f6ce1caf5da9724a84cac6376241b50766403f79f5a41fd18de9576a49284d3d2a4cf9890c4218e57d7aeb24211cf2a941446a94aa24ac362f54b4d399a421211a297b90a6272803310edb06d03910da69ee996a46add605074bac3abdc5384fbcc51a416ff27eba923951f151021c5570962c37d27882d78b2ac9742495515b9e5566add3a19591e7083e8b7131c2b9f880e28b59e866df7eef99a7db4818147a0b6d5168eca7cbbb6036850fd62b31e2652deb128ce7f4f6f744c2c13cd2740952ee4e3c5d5f2a3e6018dc4d1625ad19a6cc453a0fea75d5ee9930251de3a15762a379770b252a8a10954e58e6e07bd28750ef2b4f7438127a87c2c68ce6734ab4f6a7a815e6c665ae0d44956e5e9928af071aa632a577ca0770661c207e8c793bcaedd70e242b86ebbf6e29fae2981844e545e4b5252281b04343dd658401b04b691b0e91d3fe565af4b23f262c3940b4fd89bad3e66dcf8f27bad83f231d757aecb8ae7527ebeac3b3086ff7b649096dbf44b63094fc846dd259adb453bd616a3366ed9d45d4dc4024008078a5094a4eecf1ab3ee574ac97d14b40952f970efca92731e454b711da4e52f4f286e0faeae19babcc2509e697a32036c82123abce6eafed531aff007489ba424b564d06428a9231ed0cb5df4d1f8bce648fed408e8265492b1b83f9b4fcbdd11a54a4e324e3cf7894f585a7f46027bb7f13af9c69fa8ca5fe9c95fef6dfc2193e209ed8dd3f3739502a9e9f9b75f7dc74f78fbce15a95b0ea49cc7179b1b8e91dad22d6b8ae0932f52290ebaca5df7e6480869031d4b8ac240f9c6bacd1a954760362e5969c9be61cccc882b6db1e3974e013faa08f58d4e9e599995dd5e3e3cbded1be24ad287018787873f747039b12e47faa0f1f431a89c7ff00385e6025ce31f6c63f031867d7f08ca231c0b57946a7125d496d29c958e503cf3b464afd6f84736d9925d4ae9a5d35a1954cd5259a4827c54f213fcf02a09495728fa9054a68b46e2f66452384cbf8f837673cc819fd24a1ac7f7d154ce7db207998b42e3fea3f57f09d7e16d40176599961ea173ac248fc3315787de3931cfbd19a0fd11397ce67f853f8c59f159feda84f24fccc624f99836c6c614800ec21158cfca3a3c55a133e22137f08524939fe784cc210a146080607582108cb9b785f84263a1c42fa421067306730182108075c7ac649272378c632462108bf5ec09bafeb5ecd5b4182fa94aa25d35c923cdd12133ea7d207a00f8fc62a1f8bbb7c5a5c58ea8db284a92991d46ae3680b183cbedef119f8820fce2ca3e8e05e26adc1cde76538fe5743d4779c4a0b992944dc84b2c6de00a9973e2731053b562da36a768beaec80429299bba4545be63d53352b2f319f9970c71fc2bfd9bd20dd69cfda75fde07fc716fb9fd6e1fa499cb4f26ff0c47e0b505753b98c96faf6f788c246635296a3be21579481b7dd11d562acf017ddce038a8eee6293534d872f3e296f0c541d75c7c35d192d3612a27af2e73e9d63aafa9675726279b4a148292a290ac280f8476ae4c32651eab7d60c776e50c4a251de7be5d0840e5e5c75dbf08f0b3a868d49cb24a729d8ff0046f38deed875a4d922e54b67bcef0bcbfe894e04af7414158fd2e6f0eb8f08d32360dcd3b683975b32af2929752b690168c2e5f95656e75cfba52063c73d2073512ac9b285bddfb3cca2a965a4b3bfb3f760039cf5ced9fd91d8d1f5226e474ddda41a7b2aee0264504ba41521c4b9959f51f846026a4274037f28d15aeea84680139c7f0f8fe443a7a113ab1a39280648e49d208fecaec4746661df66402e1fdec6df28e64ad7a729d469ca232b525a9b5b25c577853cbdda9476c1f1cef1dcd174ca65ca737715f15b62dda4b832dbf3ad95cccca7fd425d3efb9f13ca9f58c684caa15ae64c57b4741c4f1d00724ebb00fa47bb4d9e6d2d654cd497e9159b930d4ea5db7536adb76c79d9a99752f294b7b09c8dc9c01b47aab5b42f5d2f6934d4ad4d2ab8676597ba66914d5a1a3f05b9ca93f1063b691d52a3d9f326434334e9a44f236fca6ae3089d9fe9f69b4287732df20a23cf31d0dd35bbeef19954e6a46ab3d32eabed26a558766143d39124a47c0011f02aeb53fa142658e6beb1fe149007bd6fcc089b5aedd4c5a6aca8f24e9e64127dc96ed8f4a3850d7961a5a6ad47a35355804b755bba9d2ea1e39214fe4472295a214eb2a75bacdefc5158740798396daa3d45cad4d025241e56e51053d091baf1bc3729a3590d057b45ca5c3b64cbd1c9cfcd4442f7da7f2830897ac4eeff0064ada9741fc028c7c55beef3434caa4a47ec2003f795347dd31e0d7db59934ea53f0512c7eea3e31ef9569f07d484a5139af97dd5149233f53d84ccbb6479054ccc647e11b699a89c2058b5762ad6fe935f7724ec94d21f977ae0bc25a419ef50be6492d49b2a56028038e7df10dfa6f0a7ca109a359149648230ecca1532bfc56719f9422f52ef269451295162580c802569ecb78dfd1198f86c7266a72d455cd58ec393ce589463e8bad60566914d2d27f6b5f8f4821caadf14345ba2e09db8e99c16e9b2e6ea13aecd4d4c4dd2aa13ee3ceb8b2b5ad4a53e01254a24e00193d0748e549f11dc4bc8b4469a69cdb166a549feabb6ec2929171231e0fbe952c63cf30d14c6a1df8f821dbcea441ea1336a48fef711d5d42a13f5173bca8d41f9856064bef297e03cc98f89c3786d28085493300e0b2543c16570376c42b515098941e691fe512e3dbdff5bd40d44ab26b1addae06a132c8c3499eaab9507191d70db48ca1bf827944750edc96adbcea85b34454fcc8c0fac2b480a4a4f9a181ee8f8a8931e5c2404f2a4607a46e44a4d4fcd997919671e59380869b2a3d3c844c4a34f4928229e5a5091b30dbbb80f70111eba79d52bcd51314b2786c0f8758f715111caae5d1715c6b0e56eb0f4cf29f710e2bdc47eaa40e54fc8470d9987fbd1f9d51ebe3e91da0b1eacc20395a9e91a5a4f4f6f9b01647ea27995fb23244858b4f58f69b8a7a79633eec848869076fd274e7f646baaa90b5382547b1cf9ede2637514bd12024009038683cbfa474fdfbb8c87143d731cda15bf73dc8b29a0d36626424fbeeb69c369fd659c247ccc725373dbf4ec8a159b2bcc3ecbf5475532a1fdaec81f818e1d62ebb8ae0425aab55dd75a4fd8970791a4fa06d3848fc23c95542fd94b77ebe43fcc23de5929f694fddf89fc0c76f336ddb746c0baaf8429d4a13cd23456bda160e06c5c386d3fb634aaf6a1d2072da9674ba1636139585fb5bbf10920369f924c79e74a53848c60213b7c846a2a04ee63e7ab67fd228abc8780671def0e9f2fe8c01e67c4edee68ecabf78dcd72213f5ed766664257ee34e2f0da063a25030903d008ead6fba4ecb31939ca5b031d17fcd1a8e49df39cc67421084e54861d91856b5ad4ea2e633130e06cfbe7ed75fc630ef5cebce6109ca704f88843e51ed847884538b5020a898f55a05494d7b5dacaa32db52933376d350a091b91ed4d93fb018f264f9ff00243abc0e51bebce2cac8608c895aa3938adffac4bbae8fda911a7739bd05b674cfd5428f82498d9a34749572d1cd407988987da5f58f64e14ea8ded99fb869ace07f662e9ff8b8ae139c189e3daaf584ca68a5b5430b1cd3d75f3f293bf2b32ae9cfe2ea7f1881d8c0c01158f47b2ba2c3c0feb2d47e09f944c6265e7b9b72481f13f384ce76cc19277f3109ca738101c78748bcc57a0e684c9c404c1b42107c0410082108d98841bf5858330841f1820806fd210816b69b473bae2503f496a007e2636539b5d51e4cb52d0a9b754ac25a94497544f9008c927d2245f64854ace93ed13d31a3dff6bd2aaf49aed5a628d33235aa733372ea5cd4a3cdb4a2dbc8524a92f77441c641e8445f3ea2ea6683f0b360af513506b76fd916eb130c4b39504d384b32875c252d2312cd15731c103ddf0f08e7f8af1c4cc357197452e90ce54c482194ce4921800951274f3113f69b1a6e74ea9ca9a101258b8ec77dc45797d1bba7ea0da6d6acdbd755915da653aa2d51aa34e9aa951df966661c6d534c3810a71090b504adb240270219aede3b3d76ef1f0edc29400ddc7645227524003996d07a51676ebfd4e9dcc4f9bb7b6ebb3c28c1451adb5caead2925229168541f04f9053c86d39f9e3d62babb5a38d7d07e373516cebc744a957133f93f439ca754e66e0a6372bed095cc25e67bb4a1d709e5e67b3cdcbf68633bc5470d7d3f5d8e9775a8a25c944d494a9c160c94b6a4277281c37313172fa3e45893492e785a925c37797d9f9f388a0109084b8a19fce6143d062391537641f42152ad84af3f74636f58e31c772946f9ce635af993bedf08ec8d14b23578ee24a7392981a2b190d11fcb1d3add5191434af07547e1903fc11237b37f811471fda817369f3faaabb4d36edbecd4bda914413c6639e6433ddf2979ae4c73736727cb1e31d5768d7042d7013acd46d2363535775a6ad6b3758350728e244b45732fb1dd72075de6c771cdcd91f6b18db261937db57d326d6267d7b66cacad99f76cbb1e71b49b7552693d6f2f5096771bf73bf94300540f8fe26373214e0eed2720a8123a0cf998797800e0fdae3938821a1931a88bb613f93f3b54fad1ba509c3fd0fdd7e6fbb2e363deef3ed736d8e8731e9bb49bb3f58ecfbbc6cfb4a5f579dbb45d7479b9e53ced0c48fb3771308679301e779f9b9f39c8c63183d63d4cbeda91784da9533ebd43304b2b6625ddb2ec0f18f4282a95466a827eac16771be9c1df8c30f215b90b6d61fa2c9b53350c9227669ae743073b77683b737f1959f411c1a8d4d5529f72a970545f9e9a737714b7892af42b3be3d06c2279e98761ac8ea570a545e2695c503d26e562c01731a20b392e259264d533ecfdf7b502a1eef2f3f20eb9e5f08821a5d6b7ee937f5b3621a87b18b8ab7214f3341bef3d9c4cbedb5de72e473f2f79cd8c8ce31919cc62b5df2c9735cf552ccce649659caa046fa6a038d0fb2e23dd550d753a65a66860bd521c6bb723dbc758e1cdd76a0fb22550f772c7f5863dd4f4f1c6e7e71c1e7c0c27f0c45a43ff0046f68edbeb60719734a295a9208b091be0e3fd1d1a55f4712929f795c63cd6de76123febb105feb33051ff00dabee4cff246fa70ade91a093f793f8c55e8512839f0c7f2c63d4448ae3ff80d95e07359ad5d2495d585dd09b9e8cdcf1a83945126658aa7572dc9c81e739fecf36723ae31e30f6f187d8934fe14f874bbf5ea5f89b98aeaed69669e14a76d04cb099e79b665c8ef04d2f931def37d93f671e39897562ec3e94d2a8ced2a4b4beaafac5c27f574d481d66f08d5167b8954d193f45aab51a68fcf5d07078810848db3b7c632534cf312b9c40dcf4428c4a0ece1ecdc95e3ee9578d5667599db53f24e764180db54013c66bda5b7d7cc497dae4e5ee718df3cde18dfb0ed0eeca6b9781ad3ca2eaad1753dcbc6893d5634eab3eaa17b12a98fa91cd2e5403ce8521ce5711cd91cab4a46fce23daf14d8937afa25539aa1c0cb955b91980ccd975074d77d37d23c8b4d79a1f5b08fabe6e39b6cefbf679444e29a7207e7269c59cf46db03f698c94aa3020badcd1d86c1691e1f08e273151c1eb9e9137782cec65aff0015bc3fd375e6edd6b76d066b934f9a2d3916d89c53f26dafbb4cca94a986f942dc4b9ca9c1ca50159f7808dbbc5e2d962a51515f372209001625c972cc904ec0f08c5454755709bd153a73299fddef88609a95225bfa9e8085a87454dbea707fb91811b26eecaeb8d993667ccbb3d3b994486927e3cb827e70fbf68a70172bc065d96adb729aaae5d42e6a4cd4e17dda209232fdcbe86b9701e739f3cf9ce46318c44735ac15654463c49319add574176a3455d31cf2d4e52483c0b6cad46a3908f1512ea68e72a4cc19543701be51915924ac1dc9dcc62da8f7836cf589e9c35f61e55b5c341ad8d63bc75f5fb6272e6a5a6a28a1a2d54ccfb34bb8a258e6715328254b6b91c239472f7806f8cc457e317865af7085c41d6743ab7593536e45b979aa5d604a7702a126fb616dbdddf32b90e79d0a4851c29b50cc695bf13d8aeb7099434b3b34d43b8650f6480589001627813cf68cd536aafa4a64cf9a8642998b8e21c7171a7386c49f1c1f898c428189b5c1a763fd3b8b4e1de8daf133c443d405d5e6a75a34a6ed64cd0683130b641ef0cca0ab9b939b1ca319c6fd61ce57d1f4a372f30e2e268fa8b191ff005c88caac7d84e86a974f3aa196825246459620b10e1246fcb48db93876f151293365cb74a838eb2763ef8ad7715923e03f923593be0c592bbd801444254aff0025bcd7bbd7ff0002103fff006446ad1eecff0094d56e3a2f0e0cd7ab4e48356aaaa805ca9a1875535ec6b6920f71df24239fbccfdb3cb8f1cc6c51e35c355f2a6ae44f7129256aeaac32471d521fb839ec8c53ec575a65213325b15961aa753cb7f8c46f52bdddc78c6b2498b2273b01a8c91ffdaca68eff00e92103ff00f64702b7d83946a55266ea69e2b265665a51d7bbb365a0737236a5e33ed7b6718cc69a7d22e0e516f59fb933fc919ce18bd80fd17de4fe315d7938c67c6133b623069def586dec639d095119f3198c89f18bbb3457e10e338da24376645be6adc49bb5929f76936c4ebc4fe8a9c534c27f638a88f04f8621f8e05388ed2be1c2e0b92b3a9327585aeaf252b2d24ed2e452f86d08716e39cc0b892327bbc601e87a442e23975336c73e5d3a4a96a4b00372e403e44c48da952917196a985920bb9ecd479c3a7daa92b7456dcb2a9145b72a5372b28d4fcdcd3f2920e3adb6b5165b485290921270859dfc22184ce64dc2cce7e6160e0a1ff7083f05622c9a8fda29c29547ec6a5cfd389c1299ea1cdb58f9a10b1fb61c2b5ef6d38d66b63f2a6d3abd36e2a629f719f6af66ef505c4639d1f9d46723233b78c506d989ae5866db2e96a68541297eb174b9249e28238f38b2d5da696ed56a9d2aa0125b40c7600703152a1495e14dac11e693910800033887638dd9ba1bfc505d14fb6e912525294d765e452c484a2196f9da61b0e2b95000e62e295938c9c4353d4748ea945506b28e5cf29cb9d214dc9c3b453aa257413d52ddf2921fb8b463098853d3ca123663140327610403ae60842364033e1041f184201e501dbc6083388423d16915fd39a51aad6beaa4839c8f5b57248559b50f032d32dbc7f6208f9c5fef6a95a12baafd9edaa52d484f7c18b7135ea6721cf37b23ed4e20a719ead215f231f3c25a4beda985fd95a4a55f0231fcf1f445c1c5cf2dc4f7679584baca84c7e56696b547a9159cf33becaba73d9cf8f3b6a263907a5249a1a9b75d13ff000a66be2958fe5545c30afd7cba9a53f693f88f988a0f04151215b67ac1cdcb819dfc8460ec84ed1a65ca2d450533124eaa5a612a1821c6c942c1f23cc930817b8c9cf84756d08d22a7b46de6206fe7e308b564609f8c639053827fec842bdbaf8748fb08b11fa3947ff286d4c39ff38529ff0038a23a1fa44cbffcb2acfdf39d2e96e9fed94fc76ff47426596f88ed48952e00e39a7d2ca420f5504d49acfe1cc3f18ea7e91449ce35c5cd935476516962634c9b6d87543dd714dd4a739c03e253de233e5cc3ce390a081e9814ff00f97ffe3116f57fb9e3f7fe71e73b02578e3f86dd74fab5e3eb2d0e3fd23f5e758f48467fce855bfe5ecc373d8072d32ff1eef4d332eb5b72da75585beb09c8405392a8049f0ca9400f530e07d23c9b97735b34964d0f24b8dd9b545b8d83ba52a9f6c24fa679158fd531eaab5f4c14ff00fa47f926424ffb9d33f7c7c53137f85f5f2f656d979c7fe8091bff00ec8722816d1b82b16acfd22e8b76a0b94a8531d959c909a6802a65f68a1c6d63981194ad2923208da2fd78615737656d978fff0020d1b797f4a1c8f9fc9150fabe5b1fe87478ff001447cf46012aacbb02343347c6647dc50e2451b7ea7c9313f7b39bb47f8e2d6ae3a74e34cb55f891ae56e815cae3ed55a9534c4a25a9a4092997005776ca55f6d0956c46e225876d87137af1c3268758b74e82ea64fdb150ab5e6fc9d466a41b654a7d84c82dc0d90eb6b18e700ec018adfec98c1ed22d232474b8e63fe6e9b89c1f489144f0e1a6a320ff00e30667a7fb58e4685fed56b95e92add4f2e4204b521ca4212124bcddd2031d86e3808d8b755552b0c54cc2b25415a172e3d9e315bba95c49eb9f133a9b6e5dbaf7a953d73d4a9afcac948cdcf34ca54ccb99a0e16c0690818e75295b82727ac5cdf6be2bff00abcb57083b9a6cb7fceb29145569a89bae9233fe6b4a637ff57445e976bd2b9bb3d7570038fe96cb7fce9291b58fa9e453622b1ca92809489ba000003eb256c06823161e5ae6dbabd4b2e4a373bfb2b88c1f475941369eb0e73fe5cd0bc3fd427a2756b969769f7139a3d76e85ddb34d3b4eaccabb4aa8bad0e65c84c84b6eb6e81e0e34a530f27cf09f05440ffa3b6b22d5d601e06b342ff889e8f7169f17e345fb64f517879bc6a81bb6b51bea56e9e5d5e11275b452a5932ebdf6487d1997579abb8f28a762ab6d6d7e38b8cda4244c90944d0dbf51329dbb403987737189bb45548a7b0d32270eacc2a41f795ffdbdf15c9a61c19ea8df9c654a705d5d935c8579bb99ca65c2f368253252ec12b9a9b1fc40c254ea0fdee76ff4845f0514d87a78c50347edb4cbd39a668eb66dda2b6774c8c92196cf28fd16d2eb092af15383c4c7434ee1db4ae91c4655b8a4a6d0d2dddf5ab625a833936b2023b869c2bef00232971490cb6b593bb72ed8db0730eb851e2d3fc96ddaf5775c36fd48bd6a5b5a6953a2da201f71d966a7e47bd9b1eafbdcee67f40343eec7abf5deb31e4b3392324aa5939d7c8cc3bb7613b3fd94a8f185be8e561e58412eb9cbca9fdd1f9d7b4886bbe90b294ad54d2cdba5ab54ff00963510ef83ed019ae283896b474450dac49d62aa155b791fc0d39905d9b5fa7e650a483fa4b4f9c4c0fa424b2754b4b73fe95aa9bfff00bc663d4760770f6991a0ddfc5257a43f395077f272db7168e8cb650f4eba9fd673b86b3fea4b1e717cb5de7e81f45b2aa92597954947ef296a03c3da3d80c57aaa87e90c58b92468e09ee0013e3b7be270eac6bbe9b684542c5b5ee829914deb764bdb16f4b3242512ee2995a9bc83d1a406da6b6e85d6e21b76f1f0f8abab4a6dae252854e2672d49dfaa6bab4a7734f9a5e595abd1b99f77d3da8c7a1ed3be0938c0e2fb576d6afe8e572d6a7d02cea573521554afbb2f31f59b8f075d98e44b2b0397ba974a4e7386c9db3128affd3b56bb684d4b4a35825651998baad632171264ddef59979b75901c71a510399287ff003885601f713b08e5f6ba8a3c373edd7491382e612ae9520b9482599b99413dca116daa975174975349325909006424684fff00d0f03149fa4fc7df185a1761ca6996926bb54e89419175e72529b2f2728b434a75c2e384175952bde5a89dc9dced88b5eecccd64d4ad75e0de81a99ab9774c572bb3955aa3533529a69b42dc43536b6db490da529f75200d845295ef675c7a7578d574faf19232f56a1549fa7d4d9231c930cb85b5fcb99248f30418b81ec74501d9ff006bfbdfe6dd6bc3fd7ce474bf4a1416c9760455489480b5cd4bad2900a814ac97500e5f7df5de2ad84aa2a957232662d4c127424b06238764424e293b4878dfb17892d41b16d3e226af2548a45e75392a648b72324a4cbcbb732e21b6c1530544048032493b758edbb1fef8bab52bb43eafa877d569ca956ab768d6e72ab3efa5295ccbeb5cb15b8a08012093e40088efc67ab3c5e6a9107aea0d5ffe58e43e1d894b08e365673d2c4ab7fc29689dba5b6dd498227cc91250852a46a529009ea83a90013aebac4751d554cebf4b4cc59501334724f1ed89adda3752e3f2413677f907a4ee17828d405cff00514949bd8c7b3fb3f3fb4a4e3f86c72fae7c221c6ae6b7f6d1692587397a6b2556f3a1d012a4ca4ed42a348a506925fcb6941286c90544948c0ea7c226cf1e5c7d53f82345adf58693bf747e5319de4ee6b6893f66f67ee339e665ce7e6efbd31cbe39da11f19bdabd4ae2c740ea3a2927a07336fae7ea52535f59bb72b7341025deef0a7bb4cba09e6e99e6dbd629182e92ef3e92941b649994e55acd5250579739cc7553929d40eaec06862c17d9d432e74d3eb4b4cc034402acaf9430d036bc75e310d1284b690840d929000f21880e7a66051db1084f9c7788e7709d3ff9422947a010288f130841f13f842106f9039be798b2be06adf6ad4e15ed06e747219d957aa73255e4fbeb7013fdcf93f08ad2536eba92ccba72e2c72b600eaa3b01f8e22cf754a6dbd16e15eb0dca28366ddb155292e7c9d4ca8974fcf9d4239f7a4052a753d351a3798bd3dc1be2b8b3e194844c9b3cec94fc75f9456cea0dd0edf57ed72f57d454aac5626a7493e4ebaa58fd840f9474e4e4c206c3484b63a25213f210107a63e188e868426520213b0d07ba2b2a515a8a8ee615581e318c29f5848f51f2146c44100193882108ce01b421cf942f48420e906c7ac1042119a303a18bb6ec1ad495dcfc0349dbcb98e77ecfbcaa920139dd0db8b6e75a1e9fd52ac7c229213824459ffd1ced44096b563495e786c6935d966cab7c7e7a51d23fde33f28e7be94293d6b08cc5ff00e5a90af3cbf0518b16159dd15e123f5811e4ff0028887c78e9f234b38d6d53b2186436c4adef3cfca2427003330bf6a6f1e9c8f8fc21a7c9ced9c44bfedc8b17f2538e355d6d31c8cdd9675367c2b9765bcc8724dc3f1fe876f3d7a8f8443d0ac8c9f9c5830e55fafd82967bb954b4bf78001f3788eb949f57b84d97c947c1f4f28cf9891d36cf5c74814adb19fc631040c9c404911351a50f5f67cf176ff04fc515175a26a9b313d455cb3f4bba69f298ef9fa73fcbde29a04805d6d686de40240516b97239b22e82e8b1f810ed3dd2fa64f544dbba8f4694715314a9ba654dc667a9ae2d290b4fe696899955101216d3800252399279418f9f02ac9d813f010ebf0f7c0ef17dc4bcb1bab87fd09af55e450b2dfe51345b9293e74f54266df5b6859076c214ac1d8e0c73ec6384edf729e8ba7adfaa4e406e91c00dab3f592c752010a1a1620e8d61b35daa2965aa97a2e950ad72efaf81f845d75a5a4bc047660d8b58baa93276f69dc84f2106af57ad559d7e7ea01bc96da05e5adf7f0492965a4905473cb9de29afb45b8c2571b7c50d4b572992133256f494a3349b4e4a7000f3720ca94a0e3a90484baeb8e38ea9209e5e74a727973186b6767171e9a2d4a72f6d58e1bae53232ed954cd66416d55912e9f12e392ae3ca6c7995600f130c485a5690b6949293ba540e411f28f183b0b5ba86a9773f5df5c9ca197a470401a69ed28be803956da00357fb79bad4cf949a5e87a140d72b37c87c23e83781b6addaff0067be955b15a9e60cb5434969b2738ca671285969d910db89073949e552867a83bc34e3b133b34196836d5955f010909483a9135d00dbefc528d229357afd5a5a8540a4cccfcf4e3c19939191965bcf4c387a210da0152d47c80262425b3d921da357752115a91e176ab26d389050d56eab2120f104641eea62612e27fb6483e915da9c12bb254cd9c2f7eac2728a9bd87d491ff152ecfbc494abe0ae94896687a5280073e1fba59da3d9707566da5a51db5f47d3db40197a1dbbaaf5ba75284cce174a2599627db6829d51cac84848e62724fc62517d21a9f939be1d34d912d3cc3a45fd324869f4ac81f56b9e44e22b8b5cf83ee28786a409bd75d08b8edb9352f95baace49072496af2132c95b393e00ac13e50db11838e5c1cefb45b5586a45dafb457a97561624202740141646673982b47cdc8f7c4426e7328edf3a85529b397d746db466ec8ec6d104dd949048ff002da57aff0067445e476b95429cf767d6acb4c546596a553a5f9528994289fe9a4af400ef145b47a5556bf5795a15129ef4dcecf4d372d27292ed952df79c50421b4a7c54a528240f12443c773f66ef1e566d02a173dd1c285df254fa4c9bd37529a7649a299765a415b8e2825c27094a544e0138063ee2ab2505ceed41535156992642b304a9bafd64160ea4b7b2da03bf8fcb4d7d45252544a9728ac4c0c487eae8470079f66d133be8f2cf49cadababa9999b65ae6ac50c80e3c94e7fa1e7ba648cc45eed7d9f719ed1abeaa34ca8290e34290e31332af7bcdad34d95295a549e8a4a8020f8103ca2319295614083919047888ecec8b26efd4cbc69ba7f60dbd3156add66713294aa6492417669f57d96d009009383d488dba5c328a0c53537d5ced262329494b048011a9566dba9c86fd918a6dd153ed32a8023d92eefbbbe8cddbce2756aff6e357b52f84a9cd22a7e9cd5a9da815ab79ba5d6eef4d41812854b486e726586d3f9c4b8eb7ce00380853aa39f7531e4fb075f9597e33ab0a75d69948d36a8253ceb0803fa2e4300648f01d223ceadf05fc576835a1f97facba0770db745f6c6a53eb3a9b0da5aef9ce6eedbca564e55caac6de061b0381d446293866c13ac353456a525289eeea49ce01d3f6b61c12e007ed8f6bbadc1370953eac12a96cc0f574f0e3cda2c3fb7c24a76ead67d24a05b4d373b3f3b419f96939765d4abbc7dd9f610da363b732d4044d9b66574f3809e0bdaa4bd5295769da6d6538ecf2da98466766db6d4e3c460eea7a696a03c7f383ca28d74c74c351759af494d3ad29b3a76bd5d9e4bab93a55350953cf25b6d4e38521440f7509528efd018748f668f1fe338e126f1f4ccab3fe362bd73c236efa268ad3577144b44825441ca92b75120b158cac0a920ebb9ee892a4bd54fae4fac954e54a99a021c84b01c93af03c21daff00e9d7e36540176dbd3942b039929b6260807c467daf7894bd987da477e7183725d9a7dadd2d6e48d6695212f52a22a8d26b9544c4af396a610a4b8eb9cca42d4c281047bab3b6d98ad0d51e1278a3d15a52ebfab3c3d5df40a737fbed4aa143744b2079a9e4053681eaa5086e8a801938dbc4c4cd6e08c2979b62d14289682ada6200531041e075e443ec634e9efd77a1aa4aa7a94a0374a9c3c4d4edb8d0796b1b889a76ba5be868d3afd90e5a81616921154944a1b709c1d8b8c1617eaa4b912e3b1fe7a525f805b59b767184abebaace50b7d20ff5739e04c56b5b5d9f5c6e5e16e53eefb5f863ba67a9755926a729b3cc4bb5ddcc30e202db7139701e5525408c8e863967b3678f71d784dbbbe72cc7f8d88db95a2d370c3322cd3ee72c2a491d774b9090a01253d268c080efc36d636696baae9eeabae974aa6583a6bc5892f97987db8c799e329695f173aa0b42c2927502ae52a49c823dadcdc11d61eeec5279997e34dc75f7db6c7e425587338e0483ef4b6db988f3ac7c3ceb870f93f4fa66b6e9755ad77eaac38fd35aaab4849986db504ad49e552b60a5241f888ee74c7836e2ab5a6d16affd27d04b82e0a2bd30eb0cd4e9cc36a696e34ae57100a960e52763b45aae126dd55864d2aaa50996b4746263a72ecce3ac01d8e8fc0f2887a65d4c9ba89a2512a4ab36562fbbf27f28b8be203864e1cf89c14a4eb85a72f5bfa93bff00ab3fa78fcb773df72779fbc3a8e6cf768fb59c72ed8c986ddbecb6ecf55bcdb6ad1596e52e242b177d4338247faea2b6ddece3e3c586d4e2f84fbc08037e4936947f00e64c35fa85a63a93a4b5efc96d52d3facdb752e4e74c8d7298e4b38b4e71cc90b039d39db99391eb142b760c9f9053d05f4b0764cb3a0e2744ced35d7be2c7537c9798cda8b7873c5437f794474f516db66a332cb230844cb8940ce7dd0b207ec0234f8c21cf8080ee3263b10d04520ef18ed9eb8f9c0603bee60c9c623ec7c8f57a096b0bd75c6d0b5568e644e5c72697863f834ba1c5ff007a8544d7ed15bb7ea8e1aa7e4839cae576b52728120f54f7866163e1867f6c468ecfab73ebde25642a2b465147a54ecee48e8beec328fef9efd90e676a1dce7d8eccb29b58c29d9da8ba907c006d947f2bb140bc0f5ec6b454fc10337bc12aff00088b3d01f57b04f9bfac5be03e6622292318309b63020575de0e9b663a1c5620277c9109067ce0842006083e1042119ef0b09b810bf0842133eb0b0833e30b084640f4198991d85ba846cde3ca52d971fe466ecb46a94d233f69d6d089c6c7e32ca1f3886c0c3adc0d6a18d29e31f4beff005ba10d53ef9a7266544eddcbcf09777fbc79510d88a8fd7ec3554ece552d4077b16f368ddb6cef57b84a99c943c1f5f289f5f482ac60e5334b755586376e66a944987027c1496669a04fc50fe3e27d62b552ace707c22e37b6b2c0375f02955aaa5014fda574536a4158dc23bd549ba7f09919f8453825582498a87a32abf59c28843fe8d4a4f9e6f82a26714c932aeea57eb007c9be519f37866051f3f28c79f7f2f3845287407ac7408aec3afc0ce87503895e2fb4f743eed5b89a3d7ee2422b2965de45ae4da6dc9879b4a86e92b432a4646e39f237022ec78e3e2e2d1ecefe1a64f52293a46aaa484a4fc9d06836ed21c4c8c94885b6b2d853810a12ec252d14a42524a945291ba8aa287744757eeee1fb586d9d6db0cb1f5c5ab5966a322899492d3aa41f79b581b942d05685637c2ce37022e87463b5bbb3fb89db3516fdfb7c526d49da94b866ab67ea2cba132ea240e6683ee24cacd379e8a52924e012849d871bf4976db94fba5255aa42a7d2a075909277772f95c8cc9619bb19c45cf0c54d34ba59d284c12e6ab6516f9e9a1e1dbc63c070dddbf5c386a8dc4cdb7ae56654b4c669e3897ae3b3df585301c7f08eb6da1e97f896d49df05422b378e6d76b0f89ae296e7d56d24d2e92b728b529c4b34aa7d329c187aa0119409c7db4fba26a61479d494818ca1272a0a52ad8358bb1ff00b3db887a0aae7d3cb45bb46667905c91b874e6a89f6459fd3f672a7255d4efb84041fe327ac56bd3b84cb93848ed31d3cd04d657e567655bd41a0cc4a55259a225ea920eceb6597d28564a42948285b6ac942d0b492400a3eb04d4e0a975953576b4cc97344b2f2964ec9d4e5d4bb96dc923800098f97c977c549972aaca5482ad16399d9f66e3c03f331689d9b3d9f5a7fc0d691cadd17553649cd49aa5343f76dc732539a62548e75c84bb8ad9961a1b38b04171685a9479425296775abe90570f562de7316be90690d72f8a7cabe5b76e24d55aa74acd60e0aa5d2b69c71c47e8ad61b0a1b8182097cfb576e5ba285d9edab153b6de75b9a7a80dcbcd3ac93ce8967e725da99391d01696e027c9462841782b246d10d8270e52e38554ddef4a3354579425c803407810586601201000077d1b7af9729d6112e8a88048cae4b024eadc7b9c98baed37eda4e06f57f4a6e5ad5f737396d3d4ca33b3157b2ae69265f76accec92c4a9495313ca5a9494774425439b9948080a50a6ad4cb9e817aea1572efb4ec291b569754aabf354eb6a98e2d72f4b616b2512eda96492940c0ce719ce001803a351cf48c5277c294079927611d4b0ee0fb56189f3a6519534c6d097000e039f7972da3eef54b95e6aeea84267b757880c4bf3fe8c22637622f0e8359f8c697d4aacc80768ba6925f5d3a5c4650ba8ac96a451e4485f78fe3fd6c22e61c99a3cd4cccd21465a616c348f6d925292a21b702824389ea12e252b0323de0158ce0c456ec6be1e0684f06148b8eaf2a996adea1cc0b86a4b793ca5b975a43724da89e8132e03be866150c1704bda02353fb58750da9aab136d6a705522d8429cf7506961429c47abaca267e2a9811c6715cbabc617cafa8a72f2e8d0c3b72abade3f58a0788481178b3aa4d92829e5cc1d69ead7de34ff0008f798837c6ef0f2f70b3c525e1a2adb4b4d3a9d532fd01c58fdf6993003d2aaf5c36b083fc66d51d9f67081fe4f7d2007fd3e49ff0022e26c76fd70f82b768da5c535064829ea3bff0093f71adb4ee655e529d93755e887bbe6f3feb840884bd9c671c7ae909e98bee53f9171d5ed779fa7b01aea945d7d12d2bfde4a083e3ed771114faca1fa3efe2481d5ce923b8904786dee8b24edca283c052b952907f2ea8bb81e93314de48db07e31717db84b2ae02d60ff00a7aa2ff24cc53993bc477a28ff00758ffea2fe098dac61fed71fba3e7126bb1e3ffbc26cbdb3fd2face41ff6b2622d0b8d3e35ac1e092d0a15e97e59158adb35eab3b4f966288b612e36b433df152bbe524631b6c7398abbec7b501da0d661247f95d59dff00f664c459b71c1c175a5c6e59541b32edd41a95badd0ab0ed41998a64932fa9e5ad8ee8a141d200006f91153f4822d671d537d22fd07443333bb6698db6bbb6d13386fd6c58269a5fd2662cedc93cf4da35706fda0ba25c6f315ea469fd22b148a9d19843954a157d964a9d94754501d4a9a52db75b2af71493820a920a4850315afdaebc30d97c367130dcc69a5259a6dbf79514d6252932e8e56642612ead99969a4fdc68ad2971281b27bd291eea40161fc1b7003a33c0837715e96edef55abcf556450cd52bd70ad897664e4da577bc8023086d25785a96b51fb0919001cd71f6acf15b68f151c4926734da793396cda747faa29553402135059756ecc4ca33bf74a71412827ed25b0ae8a119303229c6349a6cb9fd4f2f5b33b6c1b7e39fd97eb65cdc1e3ce2054d36240af6e9df46efd7cb76d1da2d538609c6699c1fe9dd4dc602d32da65497d4804654114d697807c09e5c7ce221b5dbe5a6eeb48753c2b5c7efb6143ff0aa576c807fd0feb12ef85754a2b84ad384cf86ccb9d36a38980e9f73bbfab9ae7e6cedcbcb9ce76c661a15d2fb1bd4c61995e1d88e4f70a5fa5f4c6d8f7a2a16cfa17d7eafe90a3993fafd5c85432eaa77ca46fa33f2313755ebfead23d5a7265f575ccdae8199c1dbe715f9da1fc71dbfc6f5cb69d7281a653f6ca6daa6ce4abcd4fd4da99330a7de6dc0a496d08e50908c10739cc4f5ec78420701f425140c9b9ab5b9ff006508acee34dbd2f638b0bfdad151444da69b8542802db536643d9fb96bf782dfb9c9cdcff676ce62cb7b1f56a1c0850474c5c95ac7ff00ca8e878e69a92930152cba54144bce82124924664ad4412492ee4bc56b0fcd9d3b114d5ce5052994091b16291a3774791d4ceda7d32d2ad62b8b49ee1e1f2e27dbb72e29aa5cdd5242b92aa2ef70f29a53a8656da739e52420ac1f0cf8c3f3ae7a51a51c7370da9a0cc25a9fa6dc545454ad0ac2d8c3b2130eb2172d34d736ed9ca92168e8a495a159f065b527b1a741f53355abbaad74eab5eecb971d7a66a9394f936e4da6c29f754eadb6dc534a50482ac056ea023d7f157c5d6887029a342c1b5ea1242e3a75bcdc8d9766cb3e5c79a486bba9779eea5b611cbce5c59cb850427994a24526a24d92a67d1a70da57eb4082a6cccfa6bd62598bb90c901de27e52ebe54b9e6ea53d170db6d74d3b39eafb453838dbac38a9798484b8da8a1c4a4e405038207cf3181d87585515abde75656b3ba96aeaa27a93ea4ef18e4e3ac7e978e5109b9eb01d842e4124e231272318842253f6635be3eb5bc2f0751fbd4aca53da57aad6b7963f06dbfc63c6f6885ce6b9c442a909772dd1685292c94e764adc0a7d7ff1a9fc21eaecf2b74d2b415dac777872b3704cba091d52d84309fda85fed88adc49dc82edd7ebc6bcdbbccdb9704c34c9ce7f36d1ee53fb1b1144b50f5cc6d553f8213947611953f254596b3ea30fc997c545fdda9f988f104e7a78c20e87780ee730649188bfc56a038c7ac26e4ed0a763b4242100820cc108466710b084e3783e30842f4de084ea70441f084232f08cd99c99a7ad33f22b297e5c875823c1693cc93fee808d5b63319b6ae558563a1869c6117f9af12d2fc4ff02373aa9a80efe5ae96b9509309f179d914ce378f5ef5291f18a2261f4cc3497c6c1c4858f81198badeca6d4197d43e0234da6671def0d269ef50e781393fd0732e3383f167bbf91114e3ab965ab4cf56eecd36748e6b72e69fa6100f40ccc38da73f14a527e71c7fd1b03415d71b61ff0086bd3dc54927c93173c50d514f4d563ed275f0047c4c745cc0ff00820270723c631073e3b4624e7223ac45421e2e057852738cee2428da1eeded274092996dc9baa4fbd32d8995cb3582e3526d2cfe7e6940e10800f28e67140a5b5033978a6fa3ff0044aed5ddb9f83fd4e96a230ea5217695e2ebcfb08504804b33ada56e0c91929750ac1270b030915772b3d394e9c62a54d9c7a5e6a59e4bb2d332eea9b7197127295a1692148503b8502083b8896ba39db77c74e94d2daa15c770506fa9561010db978d316b9c090360a9a9771a71cf8b9ceaf33147c4d418ce6574babb354a425218cb506075d4b90412741ae5cada1d4c4e5aea2c8992a955b2c924e8a1b8ece0de6fc468226f76507678ebff0003551bb6afac5a9f497246bb26cb12769db73ef4c49a1e439ce679c538db694bbcb96d2109c94ad5cead92222276eb6b1d12e1e36a8948b02b80556c0b5e5a52a13d2aa04c9d48cdbb3896f23f84642d92a1f754ae5382088e8f587b7278e0d50a13d6f5ad376dd88cbed943b396a535d33c01d8f24c4cbae29a3fc6404a878287588793535313b30e4e4e4c3af3cf38a71e79e70ad6e2d44a94b529449528924924924924e4988bc37856f8310aef979523a529ca128db60973a36c199d4eee4e8c772e776a036e4d0d1039417255e3a7bfbbba2fb384be29f487b45386a7aa35195919c9a9ca51a5ea4da132ac99579d6cb6f2548ea65deca96d38362158042d040853abff0047c2fe45dd3131a05af9415501e754a9592bc65665b9c94413b36a765db7113181b73f2b6a38c94e726203695eafea8686ded2da8fa3d7dd4adcae4a24a59a8d2e60b6b283f69b58394bad9c6edac2927c444bbb3fb7b38cca15291237458f615c4f210009f99a3ccca38bf550967d2d93f04a47a4462b0762bc335d326e1c9c9e86617285369c8758105b81705b42fb9da17ab45d29d08b9a0e74fda1c7c0bebc988e21a1fcd17ec06d1fa1da75394d7bd57aa5c57054a41c96a6bb6d32a9394a43ca1ee4c368592e4db8938c25ce56c8c8e4c90a104f4bf82db8eece3ba4b82badd6e9d50718bb17215fab50e6c3f2c6418cbd34fa169271f984a8729f790b5722bde498f55c4076b6f1bdc40d1e62d69ebf25ad4a34d36a6e6e9f64c819154c208c14393056b7d49236290e241f1061b2e1578abd4fe0eefc9cd49d24a2505eab4e52174defabd4954ca65d85b88717dd04b88e4528b6904ef94823c4c582cf6fc734d47553ab6a533274c4f511c10ad8170000dc521241677788eada9b0cd9f2914f28a5093d63c48e219cf893ee8bc8e20f893d11e1174ca5efed58aa3b48a026718a5d3e5e9f4e5ccb816a42bbb65b69bdca52db4ace364a51bc30c3b68fb3b92a0a62eeb812a491ca51a7932920fa613b4566f16bda03c4271a34aa1d13591fa22252df9a7e66465a854b54aa16f3a84a14e380b8be72129e54f4c052bae6191528a5256a2001d547c22b966f44d406801b9ad5d3125f2286567d374924b6a7be252bb18547ac352a4640cd986be463e806f9a3699f1cdc27ced0edfab266edcd47b4c9a4545d64a0b65d1cd2ef142b76d6d3e8428a4ee92da818a71e022835bb47b44b4cad6b9e9ea94a952f519a93a94aac60b330d29d6dc47c96950f94775c39f6a97149c35e93c968b69acddaf3945a6bf30ec88ac514cd3ec879c2e2db0b4bc9f702d4a5018db9d5be3a37950e2bf5327b8a7471829a6d065aed45c0dd68b52b4b29915ce2101056582e13efe3994398654a276cc4a61bc257ab148b8d01295489a957465f504829198306cc92331e0531a974bcd0dc2653540044c4119b4d1b425b5e05dbbe2e17b41b85fbc38c4e1bce8bd9173526913eab869f51139590f77010c077993f9a4295cc7bc18db1b1c9882ce76077120904ab5db4fce013b3751ffabc7991db8dc6c8484093b0761b7fe0ab9ff598c55db85c6d7dd92b086463ff00355cff00ac4435970ffa48b051faad1ae5043956ac752dc4a7b046ed75cb0bdca7f4d3c2ca99b97ce3ca764028a7b412cd0474a7d641dfff0056cc44d3eda2d6ad5ad15d1ab1ab5a41a975bb62767aef99979d9aa254172eb7d94c92961b514fda4850e600f8c5626816bfde9c326add3b5974f174bfaee98d4cb72c8abcbf7cc94becad95f33616927dd5ab1b8c1c18f7bc5476806bef1876ad22d1d5f66dc4c9d16a6e4fc91a251d52cb2eada2d1e6529d5f32794f4c0df7cc5a6f385ab6e58d296e45295484202540ea49ebfd92188eb088aa1bbc8a5b14da5722628b823fe5e3ee31e07523887d7bd629514fd58d6abaae4964ab993295aaebefb19f3ee94ae4cfaf2c78d73250ac9cfba7f920ce4e042f2a969384923a1c08bec991229e5e4949094f20001e022bab98b9aaccb249ed8be0e1a98727f83dd3fa5b4e252b99d2fa5b2852ba02ba636804e3c3241f8457b35d855c4a312adb3fbb4e9f65b6d2938351f0007fa1a3c5d89db01c5ce9dd8f46d3cb7e4aca32140a4cb53a40cddb6e2ddee58692d239d41f1ccae540c9c0c9f011da1edaee3389e6f62b13ff00eaee7fd6238edb70ce3cb154d42e8152c09aa72e5f625b74e9ed18bb54dd70edc24ca4d4851280da69c03f1ec86c78c4e06352b82e36e8d42bcedfab8b97dafd8cd08cc7e67d9fb9e6e7ef9b475ef938c67a1ce368b0bec837793814a08c9c7e5256b38ff6545727151c6b6b3f184685fbae4bd05bfc9d133f578a252d52d9effbae7e7e6717cdfbca31d31bf5cc7a3e1f7b4a388ee1a34c25748f4de5ad65d264e7266699356a1a9f7b9df5f3af2b0f27233d06361e7161c4161c477fc292a967941a90bccad592c3380cc3914f0e711b6db8daedd785ce979ba22961c4bf55f8f3061dbd07e2ea77877ed34d45a0de5703c9b42efd41a9d32ae2666145a917bdb9d12b3601384042cf22c8fe0dd57e8887dfb5c385ff00dd97458eb05b54c2ab9ac26dc79f436de5c9ba5139986b6dd45a3f9f48f009780fb51587a857a56753afbae6a25ce897fac2e1aaccd42a099568b6d77afb8a71c084e4f2a72a3819381e262435addaddc5d5ad6ad3ad2ef6d4a9334d906a4d33357b7d4f3f30db680805e577c038a2900289039b7cf531e2e7852e72ae74773b6651365a529980960a6006ec770e93d8cdb47ba4bcd22e967d255b94289292ce4397e7c0b11ef88c47047da1e9bc6272237d466dba8542627da9097954bf30b7532b288296980a515776d82494a139c24127000193d63428931d203911543bc263c210a82473aba01930b98dd4aa5bb5daaca5058fdf27e6da966c6719538b0803fbe812121ced1f4024b08b04e1fe59ad38e1b6d93387bb1216d0a84d1f22a42e6979ff00747f08af6999d7ea6fb9529a592ecc385e749f152cf313f89313e389eaeb763f0e574374e73bb09a4a6992a46d80ead12e00fed09fc2201a88e80607845270420ce1555a7798bfc547f9a2c5881425993207d94ff4f9419c1e9067c479c073e7018bdc57203b6d09f282084214004ee608410421199ebbf484191f8c19276060c0ea3ac2106067306e0fc60c9f3ffb60c677c421190f510787584077e90beb0844ff00ec93ed1ad0ce1c34d27f87ed76a9d428ed4ddccf54a91709952fc8b2979a650e32f06f2e33efb5cfce10a47be73cb8cc4e4d58e17783ce376d466f4b96d4a15c4d4e33cb217b5af3a86e6b18db92765c90e63f41de703a1488a1d4e41c838f58f6ba27c41eb3f0eb73a2eed18d41aa50a6fbd4ae618929c5225e74039eee61acf23c838c1e64938271831cdaff00e8fcd65c1772b6542a4d428b9d4e527bc3292fc7da1d9168b7622e829d34b55282e58d3b40f7e87cbbe247f683f66a4ff0694490d4cb36fc98b8ed3a955bd817edf2096a7298ea9b52da0f29b3ddba85843890b4a507991829f78188af90a4ec3d62f0ab72ba65da0dc1c16659e42289a836ca5e9478fbcaa64de79904ff001e5a69bc1f13dd287de8a4dbd2cfba34e6f0aad817ad2d72358a2541e91aa4a2c7ef4fb4a285a4798c8c83e2083e319301e21abbbd24da5af3fda24a994e00247070183820a4e9c03ea63ce21b649a29c89d4e3ea961c77ff50c47bf9475c41276845138cf978c0924a80f48456e8046f9388bec576313cc46d0af230b563a0f48c5477390763bc6d740ef1ffd4ebf8423e3c6849e6500a19c98b7be113855eccfbab857d39b9b5234af49e72e19fb2e9efd6e6aad56974ccbb34a641754ea55329216559c8201cf845432520a9181f6927f9e3422564d4f256a936544a86496924939f3c457312586a2fd4c89526a9720a4bba1dce8cc5949892b5dc255be695ae5098e1995c3b75062f869dd9cbd9d7579166a548e1334f66e5a6501c9699939553ad3a93d1485a1e29503e041223a26f833ec9c4ce2197b46746000ea52e255599618f78020e66bf18f53d9bea4a781cd1a40c002c9a760741f6d5143f79ca4a2ef2ac95493073589b392ca7fafb9e91c730bd92f1886e1594cab94d4740acaf994736aa0ed9c37b3dbbc5deed5b436ca6913452a15d207d806d01e5db0e370c1c286a2f181ae834774b1a625d01d7a62ab58994a952b499043a52661ce5dd4374a1081ef38b525208dd42da745bb323816e16ad115ab92c0a35c5394f643953bc7513b97820f8ac21e3ecb2a8cf4484e7c0ad67786d7b0874ce8b69f09557d536e551f595dd774d373131c9ef095914a5965b07f4438b985e3cd7e91153b6b3893bc353b8a9a86847d6cfb76bd8296259aa507086662a2e30879f9a713d16b1dea1a4120f2a5b3cb82b51360bb565eb18e2d9964a49e64c8920e729773958289621fac7280ecdd62e623a8e450d96ce9af9d2c2e62fd90760fa8eed03bb3f08b1095d2cecdbe2565e62cdb6ac4d18bb4b49529e94b765e986659006eb064f95e4e3f492463ce20bf690f64753f42ed39fd7ee195e9f9cb629e92f5c56bcf3c6626294c78cd30e9f79e97493efa17971b4fbdccb48572c18b7abf5cb4ae192bb2d6accd532ab4d984bf4ea9d3de2d4c4aba9394adb5a705241f2f81c8da2f6f833d70778a3e136d0d5bbd6465de9bae51dc97b8e5c340333130cb8e4acd0e4e810e16d4ae5e803a523611a776a2be7a379d26b69aa953a4295954856cfbb3391a805941882388df3d14fb7e2842e9e6c9089803850fcf071a6af142cb2120a94a002412493b003c62c4bb3ffb1e6ddbc2cda6eb771732b3aa62aac226e8b6332fae58fb3a80536f4f388c380ad24292c20a4849056ac9e411db473864b6663b5064785eaa3099ba15275426e4e6185ee1e909271e7c34af30a6984a0f98262cc3b4a388fbab86de11ae1bfecaa87b25c3529a96a451679b039a4df9a5a82a6103a7321a43aa4f92f94f8458b1b623b92e7d25aad2bcaba90939b6212a2c963b87d492350069b988cb0dae984b9d5958974ca70dc1c6a7bf830db58e6d56d8ecdbd099a674dee0b6744ad79a48094522af2b496e6013fa626017413b6eb3931e3b881ecb2e0df887b61caa59367d3accac4dcbf7d4cb9acb6d0997709dd2b7259b57b3ccb64f528e55119e558314d73530f4ecdbd3f3af2de7e65c5393130fb856e3cb51c952d4aca96a2492544924ee626ff626711d79db9ad335c34546aaf4c5b55fa4cdcfd3245d709453e7e5d01d529907ec25d68381691b15210ac6412622eb82af3872deab9d15c16a9b2c6653b8cc06a7ed1db76566063768efb4373a91493e99210a2c1b872e03c433444fe207417517867d58aa68fea8535b66a74d525489897515313b2ebc96a6595100a9a5a77190082149500a490271764870abc34eb870cf59bbf587436ddb96ab2f7bcdca3150abcaa9c7112e994945a5b042c0090a5acf4eaa31def6ede9ad16a9a55656b3b72e84d4a95702e8af3e13853b2b32cb8fa504f8843ac2943cbbd5f9c77dd88ce86f844aefff00a873bff22918dbbe623abbb7a3d975f2d465cd2a4a559494ea0905882ec742ddadc230dbed7268f132a9940290c4870fa11a786d103fb40ac1b2b4bf8cbd40b074ead893a2d12995661ba7d2e41052ccb215272eb294024900a96a575eaa30ce90710fc769b9e6e3df53547c6b52ff00f20958629b4256b4a48382ade3a55896b9963a45ac924ca96493a924a039279c55ae294a2e339290c02d5f131810703684ce632524e0a89fbd88c77112d1a50bf74fa7ed84df90e3c0885384829237c88c49ca4a71d4c210637e863123d6325728200f2de375229154b86ad2b42a249aa62727a6512f28c246ee38b504a53f898f8484873b47d0092c21d1e1b785b9ad75939ab92ad722e9748929c4cb15312c1c7a69ce50a584151e5484829ca8856ea0003831272cfd1bd0cd04a62ae091a453e9fdc230f5c15a984add1b6ff9e77011faa809f846da148dabc3768a265e69d4aa46dca629e9c793b19a7bed2c8f3538eab953fac91e1106afad43bcf526b4baf5ed5f9a9e7d4b529b43ef95372e092791b49f75091d0600d8473d949b8e2daa9a5338a29d25801c7e0e5b52e4b38d22d2a34b64928796153487eefceda6ed0f9f171c50e9fea3d9aad35d3e7a6a7926a4ccc4dd53ba2d4ba92d73108405616e65441e6c04fbbb66239e7cbe5075ebf8c245ded96da6b55289121d9df5dc9e715fabab9b5b3ba499bf641d2007c31078c1e1d62423560807ac104210410633042119a8130809c1c983a9393910741984217c7a421240dff183afbb06081b084217390200a07a420dc671003bfca108c8139da1428e7309bc1d378422c03b12f8b4fc9ab9e7f849bcea7cb275c75ca9d9ca755b373c11999941fd99b407523f4d9581bb91dcf6d170a8513929c5e5934fca1eee29b7b34d2764af01b949d38f050c4bacf98649fb462bd2dcb82b969d7e46e9b62aef4854a9938d4dd3a7a595cae4bbedac2db7127cd2a483eb8de2e93862d7cd3de3d7861555ee5a3ca4c1a9493946bf6dd27dc6668b787900754b6e24879a57501431ef3671c831652cfc2b88e5e21a54bcb59cb340eddff88071c33a5cef175b34d9778b62adb38f593aa0fe797f29ec8a640bc10af2f48cf9941a6f1d7bc3fcd0e37171c34dd1c28eb5d474b6baa766643faaaddab388c0a8d3d6a21b77cb9d382db83eeb8857814e5b25288000271d63a852d4c8ada644f92acc858041e60fe7dd1519f266489aa97303281631b5d5a795dc1cfe7763f8c605e7095152b25430723ac6b241c9f3f3843b79fac6c34628d8c39f9d485a86002013e10b2a80a525449f13b7a6234e7c23365d424a79c1c0ce7d738847cda2f8fb389d09e08346920ff9c9a77fc354514de39fcb2ac64ff9b1379ffdfae2d0b838ed59e0b746b863d38d32bf6fbaecb562dcb6a524aacc4bda338fa1b79b512a0971092958dc6e363156f714ecbd4ae3a8d4a54a8b53351987992a4e0942dd529248f0d88da397600b5dc682f774995325484ad60a4a924050cd30e848d771b73116fc49574d514348994b0a294eac416d13bc5a77611eb5d12e2e1e6e2d097e7529ab5ab70bb526e58abde764274230e247884bedb88563a171bfd210c576cdf079a8f6e6bb54b8a6b42d99ba9dad74b2c3d5c9b919753bf55541b690cafbf0904a1a752da169708e5e62b492084831274235d752b86ed51a6eaf693d7048d6298a5001d6f9d89a65430e4bbede4778d2c6ca4e41d82810a4a542d1b41fb69b854d49a330d6accecf69e570a0267189f977a6a9ea563de2d4d30952b90fe8ba841036255d6346f169bf617c54bbe5b2499d2e6be7407243b15060e75233050058e8436f9e86b2dd76b42682ad7d1ad1eca8eda6dd9b1621c731d954ba63a65a85acf77cad8ba51674fdc3589c7021891a5b25c39fd25a87bad207552d652948c92445e370c7a5144e117855b6f4ceebb825532f69d09c99b92ac158603854e4d4e3c09c7e6d2a5b982704a500f531e1eb7da79d9f964d29f9da7710b42994ac152e4adba4ccbcf3eafec6d3090a3eaa207a88825da03daa970f14b4298d1ed21a1cedbb63bee24d51e9e5a4542b612a0a4a1d08252c4b8500aee42945640e756072468dcffd27f4853e4d22a9154d4e95665153efb3ea94b900901206e752da8d8a4fa230d4b5ce1384d9843001be44b6ace49ee1cdb3d27e2a29b46ed1091e2dabc954b52e7b51e66ab51e61ef312136ebadac91e6861ec9fd43169dc7770f939c5770bb5ed29b627e57eb75fb3d4edc7dd74061d9b975778d24afa250ea14b405f41dea54760628f7a8255bc4d1e05bb58eb1a076cc8e8cebed1e7ebd6bc8349668b5aa714aea14a63eeb0a42c8132c27a247325c6c7ba0ad21294d8f1a617b84e994b72b4879b4ec0279a525d2dcd8bb8fb40e9a8631961bbd32133696b4f526b97ed218bf7f3e0621f5ef65de3a6b734cd9ba876b54285569478b5334dab4a2a5de4287872a80e61e453949ea091bc4eaec6ce11b51695a84ff0014da816d4dd22912d479891b5daa84ba9976a2f4c0087261285614194341690b2005adcf77210a3127e4fb4ab808baa458a94df10f406b9065962b74d9a69f63d021c60941fd53f386cf882ed99e1dac6a4cc4ae88313b7dd7948225dd7255e93a634be814ebae84bae81fa0da37c639d3d621ae588f17e22a055b645b572d53065528e666e2d9929097db551d1c6fac6f525aecb6ca815732a92a09d400cefc362496ec11e33b73358e908b3acbd05929c42ea3335472bf5265277665db69c9797e61e1cee38f91e61a27a47acec4f7393849ae819ffd20ceff00c8a462b5754f54afbd6ad40a9ea86a5dc0e54eb75898ef6726969091b0e54b6840d9b6d09010840d929007a9991d999c7570dbc32e8154f4ff0057eeda9c8d526aef999f65993b7a626d0585cb4ab69515b69201e6696397a8c03e31bd7bc2f576ec048b6d3a0cd98140ab2825c92496003b0d816d8078d7a0bb49aac46aaa9aa094904072030661ef30cb7695512b937c76ea4ccca50a7dd69758962971a92716957f404af421383b830c54c53ea34e536aa95366658294794cc4b2dbce3ae3980cc5b41ed7ae08c2421ad51b8d206c00b4a7801fdec44fed4ce3274378a9b6ec7a6e905d753a93b42a9d41ea80a852262543687596128292e81cd9285640e98dfac49618bf5fd4aa6b7545b572d094849987330ca8d09050007200f6b8f18d6bb5badc04daa975495289242433eaadbdae0fca220732548033fc28da315f2242c78f3fbbb461cc01dcc2294307cfc23a3455a14a8a893d7cf308491be3e709d77c41938e90842851ea6244f031a4266279fd67aecafe6e58ae56841c4fda7082975f1faa096d27cd4bfd1866f47f4c2afabd7dca5994b529a6d7f9da84e84e44acb248e773e3b84a478a94079c4c1d4dbe6d5e1db4984dd2e45a6d1212e892a05373b3cef29eed07cc0c1716af10147aa84547145c267469b7536b326e85b803f8eddcefc2276cd4a8cc6aa6e8847c7fa7c5a19ce3a7587eb1a8cbe8ed126bf3526b44dd6ca15b29ec65964fea24f391fa4b4f8a623b64e239155aa546b75398acd5e717313736fade9a9874fbce38a254a51f892638fe9161b55be5dae8514e8e1b9e6789fc3b1844656552ab2a55355c76ec1c200608208918d582083e506e21083a883e504108410403ce084232d87f3180e71e706e46411f0814727198420cf8fe1075d808339c6d01ebb8842027a6d0a08f1fc631db1985d86d984214620cf801003e5067ce108c927787ab816e2eab5c216b433772c3f356d554224eeda533ba9f95e6c879b4f42f32495a3f4815a3a2f665042a5472378d5aea2a6b8d22e9aa13990b0c47e788dc1e0758cd4f3e6d2ce4cd9659492e22e778bae1c2c1e39f40e59bb7ab720e5444a8aa58773b4bcb214ea01092a1bfb3be9094ac7dd212bc73378350575dad7258b72d42cabca86fd36ad4a9c5cad4642691cae4bbc8385215fe11b104104820c4aeecb6e3c9ad20abb5c39eb0570356a556689b76a934ee11469c715bb2b51fb32cf28e73d1a70f36c95ac8913da3bc072388ea12f54b4c29a86afea3caf76b950023ebd9640da5947a09840fde967a8fcd28e0a0a793d96baa702ddcda2e0a7a759796b3b07f803f687d956bb124dcaba9e5621a215b4c3eb53a293c4ff5e5cc69b868ab7240188c49ced19becbf28fb929372ee34eb4e29b79979b285b6b4921485255ba54082083b82083bc61919da3ae88a4b3180124e3101cf943fbd9e3a53a79ab1a8f7aca6a269dd26e76e87a6952abd26955dadb94e9354f32f4b068bd32875bee5bc2d4952d4a09485127a030ecea5f0a7a054ad4eb95991d246a98c9e17aa178b74a93b81fa8d2e42b8dad294bb4f9d0bc4db481b13ccb6c2ca86fd0572b31350d0dc5547312acc900b8cadab70cd9bdecdc1de24e45aaa2a2944f490c4b71fc1bcde21413d0606d09bf5cc4a3e1a787dd1cbe74b3442e1bbac6667676ebe235fb6ae27d734fa4ced284b4bac4b2821c01290a5a8f324257bfdae91e7757f47b4bed2e12ff74ea2d94c22b2d71035ca02a6c4cbc4ae972ec95b52a4159484823ed639f7dd46328c4546aacf5609566cd97833bad3cf6741f11dade0db27893d2b8667e3b324f2fda1e711f4f30e9081441e649fc225aebfcef0a34de0e2ced61b3382cb728d59d4872b9212ef4bdd55374d05c947436dcc35cee10fab7cf2b800db1bc703809d13d27d46d16bfaf9bef47ad5bb2a747bae8725208bbef472852b2f2b3087ccc1f694bcda42fdc494a4f31511800f4384e24932ed8bad9b25694a57918996e5417d196ebe50029c12543671a6fec5ad6aab4c84cc4925399c6666cb9bf55dc8e40f288b5de957da24fc4c6393be444ca9ce0bb44354b56754b844d2ea3ccdad7a5a97a3152b3aaf724e38972a36e385a44db0e73a8a161843a26d9779429c6b1cc4ef88e3c515534466f5b2b72dc3b5ba8a65974b5a6428ce99875d5d450c279173eea9c528f33eb0a7303090828012378dab75f696e73fa29285039428b80004a824a49d4fb615d567d52b058a631555be7524bceb50676d0ee41208db836bde39c783e601b50f1246205ac2961691f70039f844b3bcb837d37a47050e191b626d1ab56e5a54fbf6e39d52de2872913930ea0c80493ddf3b12c65e61581cc39ce4e320327c295534c65b592956ceaa68c536f490b8aa125496a5ea3559a9514f5bd36d20cca0cba925c5842949e451e5dfce14d7da5aca49f3e4254ae889046809600ba5d4014905d2490e3b748f936dd3644e972e61033805f560fc0b0770743a436c14a49c8511f08c798f8c4dab674b7867d41e35afbd0db7f84db6e5a474f2dcb9c4ac93b75cf36cd767651d6132aecc3aebe912a06169252b0801e5157d90436dc63f0e965d1b52f4db4cf4a74ee4ed3bf6eda736cdd16152abee55256953afcc86e4d487dc528fe75a57785014a012907c72752971451d456229952d4852919f5c9a258a9d5956480c376ca09092428b4679b689f2e42a685050072e99b52e0307003b9db7d090183c46dc63ac19c1c11f0cc499e3d3875d19d3db4a8fa87c3c5066a568f46b8e7ecaba5c9871e57b654a4c254dd4077a4e11328ef88e5c2096c600872aebd0de0fef8e30ab1c0bd338764dab3afc906edabee8171ceb8f333bf5722713ed32d30b5b4b6492a49e5c1d874ce47cff004aa88d2a2a132965252b51d12e84cb290a2a0540e998164e6246a047dfa1e789ca96569041481bb28a812002dd843960f106f3e38eb06e466263d8ba23a296e7043696b05674234eae0aecec9d75caecdddf7fcdd2a61e32934f21b126d36e8134e04a79421291ba5bea571dfe82f0b3a0d71685e975d17c70fb409ca2572ce9da96a3ea04d5eafc84ed150d4c3c8136db01fc3a02529ce1a29040077383867e31a0a742d6a96b2133152f746aa4e7760560fd82c0b29448090498f72ec751354948507290afb5a02ccfd5fdad78062e620b923ae408427c331baa0dc8b55098669534e3f2a8987132afba8e553ad05908591e04a7048f02711a62d80b878853a18331ba9b4ea8566a52f47a44939333736f25a969665395bae28e0240f32634849528252924a8800246492760001d4c4afe16f8783a71269be6f4921f94338c94cb4aa864d39a50fb3fd9943657e883c8372a88bbbdd645a694cc5eaa3ec8e67f01c4fcc88dda1a2995d3b2276e2797f5e51eb343349e85a09a7ce22a73d2c27de6bdaae1aa2940369e5493ca15e0d363383e27995f780117f886d699bd67be575297538dd1e44299a34b38304379f79d50f05b84024780094f847b8e2db8834dd332ee95d953dcf4c96771589c6959138f24fef4923ab682373d14b1e4919624e4f8fe3113872d53fa455cab359abd9f803f024680704e9c481bf75ad97945248f613bf69fcf89843d60f9418f083c22df10701c41041084104104210410410841040339eb0421191c083977c621483d201b6e042108373bc0af2cc1fc6c419f31084260636f942803c6007c31003e39f99842171e508159dc830b9277020ce06d0841d460c2fc4c1e904210a30729290a04608232088b03ecd5ed0e4d425e9fc35ebdd747b4b6112b675c53aefefe9d92890985abef8d92d3aa3ef0c36a390826bee147bdb280231b83e310b7db151620a034d503b52ae293cc7cc7111bf6eb8d45b2a04d95ef1c08e5f9da2ccbb44bb3ed9d6cf6bd71d10a4a1abcdb495d6a8ad242057c2460ad39c04ce0031be03c004ab0b00aab6df65e967972d32cada75a714875a75b295214938525493ba54082082320820c4eae00fb485152624742b88db8426693c92d6eddd3eee04c0d928959c5aba2fa250fab656c970e70b2e0f1d1d9ff0044e20bda75334c1a96a4df4da099b69dc352f5ce518e578f46a63030978ecad92e782d340b2df2bf09d58b45e7f47ff0e6706e1af14f9a363d5f66c95f6ea7bcc835d41ed7da4f17fc7f9b71aef053871e21673875b92bb5a674f28d744a5c76b4cd02ad47af3afa25de947d6d29c04b0a4af27ba09ebd147c711ed076816a54a6ac50b502dfd35b3a9943b76d398b5e46c095a7b8aa4b9469852953328e85acb8e77ab5739595642929206c42994b8adcb86d0afce5ab7650e6a9b53a7be589e909d64b6ecbb83aa5493d0f8f9104104820c70f3e198e813ad16aad9a67cc96145419dc90410ce03b3b16cc03b718aca2b6b29d025a544005f6e2efdfbf0d9f843e55ae3a2e676f7d3aabd85a3b6a5a76d6985c02b56e59142f68f637674b895baf3eead65d756be409e6c8e54ec3a93195a3c6f3545d3a9cd2dd43e196c7bda93357bcfdd2d3171bf3c912f393780b080c3a8ca529ca41393851cef1d57005a7d656ab718b6269f6a35b92f56a1d4ea4fb751a6cd8516df4264e6160109209c29092002374887fab7c3e68fd6f58aa553d49e1dac2b72d9d38d3dac5d751a1697de8a9f5dcc866610cb0c4d3897566548502549490ae551e80c56ee7330fdbaac514c90a25280b74a98eaa5b31ce16a51566d75d54ea2039129489b9d549e9d3306a72b11a6c97fb24000369d9a088b37d6bd5c37c689599a153b6d484a536caa85526e9d372eb74bcf99e783ab43814a2909460253ca338eb931dc685f13e8d18d3bb9b4aebfa1f6b5ef43ba2ab23509d91ba1d9b4a10f4a25c4b44097711cc3f384904f863a43855d94d0de29385fd4ad4db53879a0699dd9a5f2d27526d7684cbff0057d569f30f960b0f36f29587d07de4b89c15606d82530f471a1c30e8169fe936a2d726f412cbb369d44a75313a7574db95e79553aa561d6995ae466e53bd71294a92a795efa504212163a830a8bbda12516f9f4eb495cc2e970e179a5af30295b973352bea1240cda0cad097455a5eaa5cd0425218b1629652598a74d1053d661b6bac46094e33f548f12d3fc5356a89479eae4f5226a9bf572185b1252d2cf482a450db4842b992969950e50547253ef13930d3515d95a54fc94c4e52513ec4a3ccade927d6a4a265b42924b6b29dc2560149237c28e21feece75690de7af942d05d56e1f2d8bba5ef2afb72e2b55a72644cd2da4b0ea8a584b4e250428a413ce0ee36873b869b5346f886aceb05cb6ef067a6e89db52874a95b62d69dab4d314c7a6cd4669a71f71e7a6505a71d6f9127df09cb4d81bab076eaaeb45639b350299494cb44a198140190a8a2580eb0400a2ad480c0127468c1268ea2e0842ba504a94b2c4125c00a51db570dcdfc61b54769ff13efeaed4f50abf702aa96f554ceb731a6b39507fea244acc30a60cba1a0ae64a50850e55679b23273930c459173cc5897a51ef3a64836e3b44ab4b4fcacabca5722d4c3c87508511ef60940048df1eb124755f857d27bafb436dfe1c349a41145909b453d57dd2a4a6dd9997b76650d17ea8c32f39efadb69a4120ef852f00f40393ae1a0fa413bc45e8bea5e99e96aa85a7baa159919498b566d879b12532c54532d352cb4b879c07192d3b8cefde2888c54771c3f4825a244828e9a50530007540514a54c5b314898410ee125d5ecbe49f4b739c54a99333645b6efa9201234d812971c1f6de1a293e2aaee90d60d45d64168d29c9dd49a456e9d5491716e96251ba9fefaa6bdee651463dd0b241fbd98eee83c705f348b8f4eefdaa69dd06ab71e9adb93346a3d7e79d98efa699536b6e55c98015cae392a16aeed4319cfbd9875aab6270d5c41debab5a096cf0dd47b06e4b129f5ba95b173db3539a2ccda29af292b667187d6a4e1c401efa7a13b63033a355f4f3472c4e0a6d3bba8da41a486ad5dd2a939e9ea9d6ae19a66e654ebee29a335272a95f76ff002fbaae6200ca5cc8c2635955f659ca972a652282d79519494fb2a410350b629282433bb8d43806320a6af4052d338148753b1dc2813a14bb82c766edde19cabf1a7af97ae94dcba47abf784f5ef4eb81a9232d3173d41d7dda44c4b3ddea1f9639c254add0a49ca4a4f40447b2be3b482f9b8eb35abdec9d0ab12d2bbae09032353be2992b32fd57b82d25a525a71f71496496d294f32539000c6e0187aea9c3470fcdf0f92b715eba1767d1ada6745a42b750d4590afbadd6d8aebd2b96506543aaef10f3dca91ccd84aca9401db6f09a71a4fa417f70934c9bd15d0ab1f506bf2f6ace3da832d35724c49ddd4caa279ca5e94405f22e55b1c8a0da52aef1208dd4a38d64dc30d4f474a2908485e52d9421d403e665840044b4ba54dae571ab9cc69aed2d590ced4a5c6e55a1e1d5cda662c470763a435d68718948a368cdb1a277df0c162de74fb444e7d4b3b713d3bdf32665e53ae10197529072523a74427c731c6b2b8d7d46b0e734e9fa45b1485b3a7b6e4fd0bd8a60baa66b92138ea9c7d89b4f37d93cd8c2318e549ea219a6895329515057b83de0319dbac2ef170363b59ce152dc28a8904a88750505100960f9d4ec06efb80d082e1581994cc001a0760cdab6acc37e51b679e947e79e9890a7a251871f5a98946dc52d2c20a894b614add41230904ee40df78d6949528252924920000649276000f13e91b29f213d559e66994c9276666661c0dcbcbb0d95add59e894a46e4c49fe1f786794d3e758bc2f769b9aaf6ca9595490b6a9e4f882365bdfc61b27a2727de8fb73bad2da6466985cf04f13fd3993e674851d14eae9ac9d0713c07e79471f869e1b1366963517512441ac1c2e994d7139f60f27163c5ef21fc1feb7d9e1f13fc4a2a9089ad31d3ea89f6c502d562a6c2ff00a981d94c36a1fc211b2943ec8ca47bc4f2ebe22f8a24539b7ec0d30a8854d60b552accbaf218f0534ca8755f829c1b27a2727711c159c6d1076bb554dceabe91b88fdd4f06e1a701c871dcf6c9d656c9a393eab4bef3f9e3dbc361d87ba004a76006001e10139806f091748afc1eb0183e10421001e3008208420307483e706768420c63c20f0eb07583c21080758201042119677306491930139da1083e9e7d6108338cc07a731851be70210ffdf784201b9c180f5de1463fed800c9dfc210806fbc2672778518ce12610e08eb0842ee0e4c2e7ccc2277f942e77da108067ce173b6d09e3e3074ea2108c86140a54010460823208896fc14f690d574bda93d28d7da84cd42da6c259a65c0a0a7a6a928e8943a3753f2e3a0c65c6c74e748e5111f7f1802883b4465dad1417aa434f54971c0f107983c0f91d882348dba2aea8a09c26c92c7c88e47f3dd16b9c4870b1a39c625a5297126a12cc55cc8a556fde549e47b9d923284af94e2665cf80ce53bf2292720d70eb8e816a870f3762ad1d4ca01975385469f5197257293ed8fbecb981cdea9385a7a29223d1f0b5c67ea7f0c55214fa6386af6c4c3fcf3f6d4dbc52d824fbcecbaf07b877cc8050bfbe93d44fab4752f879e3574c266458664ebb4c7529355a0551b099a90731b15a01e66960fd979b383f757d447399732fb8126f473819d464e846e9ff0029ec3d53c0824c5a168b762346647d5cfe239fe3dfb8e219a2b83879d6caef0e5ad36feb75b34392a94fdbd36b989690a92dc4b0f1534e3442cb64280c384ec46e046dd19e20afdd07d587757ac2669fed536669baa52e7a57be92a8cacca897a55f6f20ada5640ea140a5241c8878f89bece3bcb4e9731786872e6ee4a1272e3b49500ba94927a9c0481ed481e6901c03aa0fda88c672951491829514a81182083820f91f48bd514eb2dfa4ae7c96585a4214fbb07212a1c18a95deee090d15d9f2ebedb304b5ba72971c9f4d41f70877757f8b998bfb4ba6b44f4c7452d1d36b56a93cdcedc14db45a794bab4c37bb45e79f51516d0774b4309040eb8c472ef3e38efcbf6a7a96edcd6250dfa6ea7d2e425ead45efa63b9919a9265a6a56a12eae6e613080de72aca4f31491802196388c491199364b52120095b6ae4925c9429c925c97420b9248ca002c2311b8562944e7dfb9b6219b66652b4db531ebf40f586b9c3eeb2db9ad76e51a4ea33f6d547db2564a7d4e258795c8b472acb64280c2c9d8e7611ceb1f884b92c2b0f526c1a75bd20fb1a99272f2f539a75d743b22199b54d254c729c1573ab1efe70002378f05d0758c4e711b53a8292a2615cc439395f7fb0ace9f0517f8e918a5d4cf969094a9807fbc18f88d21f6a871f9a9d397bd5b56e52cea2c95ed5ad3e6ad69cbc24a62611380a0a02aa68017ca89c5b6da1b52c7bb8482003bc7025f8edd6f9eb4a8f6c6a34e7e59cc5bf7f48dd745ae5cf5299989d947a58006552e15eec3807bc0ee324a48865c91e23f6407a673bc698b0d9d20012468cdbb8003000bb80068c18370d4c66371ae27f48757f7bee4f33da7587d35238f2bb2f0b7ae7a0d81a2963584edeca705e557b5e49f54fd5db71656e34e3efb8a5210b512541007364f4c98e0d738bda65d7a4747d2fbc7862b0ab13740b405bf46bae7d5386a128c252be4751874361695b8a581cbcbcde18da198cf86df284dfa0822c56a9484a512db29cc08529dd9b553b9d3462486d3682ae358a24953b86d8336fb330d75d06f0f4d3f8ddbf652b2ccd4f58f439da5af4be5ec5abdbd32ecc7b2d5241842834f3a42f992fa54aef12a41012a1b0c131bac0e36aa1a716c52c5bbc3fd84d5e142a03946a2ea0b520eb53f2f2cb6d4d95ada42c32fbe10b50ef969c924920e4e59083191b9d89c47d558ad2b49499418b38721d811ab1d4312082e08605c00c4dc6b52a70bd7dde5a69b38e4751b984084a521009d86012778eeac4d3ebb3522b49a05a54a54c3bb29f754795a9741fbee2fa247ed3d00261c1d25e146e7bc52d56ef95bb45a62b0a44b94626e613e0425430d24fe92864f827c61edaad7f4a3878b3db935219a6ca0c99690951cf3138e78a802799c579ad4703c48d8468dc710cb92be829074934e9a6a0786e7b07bc88daa4b52e627a59e72a3ccfe11c4d23d16b2b44692ed6a6e69998a90972aa85726f0da196fef25be63869bf324f32bc4f4486ab5e78a49cba92fd9fa6d32ecb52d40b735531943b383a14a3c5b68f9eca50fd10707c76b0ebc5d9ab73465263fa0290db9cd2f4a65cca490765baadbbc5fe094f80f13e2095663cdb2c330cff5cb81cf34f0dc0f9123801a0e0fa18f557724897d0528ca8e7c4fe7c4c620803090000361884c085f978418f48b5443424107a42faed08424104108410410421041041ff7108410407e1042100820c6d04210be791f083c7f9a0fdb06703ae61083249e90609de0e9d44192368420e9f8c19f384f430bd0f484214138ebe3e10123cbc201f084da1085dc1ebd2018841d41c7ce0246768421413d617241844f4eb88371b609f384217c601b7483af840147c46ff0842173e31dad9b7add9a7b71cb5dd635c73749a9ca1ccbcf48bc50e201ea9f2524f8a540a4f8831d4fac1cd8de3cad089882950707707631f52a5254e0b189c9c3a76995bd72862d4e2059668f50c843571ca365324f9f02f2064cb28fe9272dff0063870f5ef848d14e23259575f76dd32b536c8725ae6a1f2284d023dd53a907bb9a49fd2c85e3a2fc22b64288f1c7ce1c1d14e277577419f0c5975f0ed2d4e73bf41a882ec9b87c4a53905a51fd26ca4f9e7a450ae183154f51eb96699d14cfd57ea9ec1bb7710527b045929afc26cae82bd39d3cf8fe7b431ef8e7eb7f0a5ac1a16e3b3d70d15351a32158457e9214e4b63c3bc18e760fa2c01e4a30d99214010763d0e6278e9271d7a4faa886e8f703df9355778722a4aa8f832cf93d52dcc602540fe8b8107c3de8e0eb0f061a39a90e3b56a148aad8aa3a0afda692d012ee93d14b973841cf9a0a09f5852e2caaa19829ef124a15fac0687b5be692472109d6493528e9681614391fc7e45bbe20e1201eb189cf5872354b856d61d2c0f4ece50c55a98d6e6a946e679094f9adbc778dfcd38fe3436c0858e642811e0418b9d355d3564ae9242c293cc17ffb7718afcd913a42f2cc4907b6027ca10efb620814a4a41529400f124c6c462837801cfca3d7d87a17a93a82944dd2682a9691591fd31a892cb2479a72399cfed411eb0f669e70bd60da2b6e7ee241af4fa3de1ed4d72cbb6478a5adf9b1e6b2af80888aebe5be8010a5665721a9f7f01efd7b237e9adb5553a80c399fceb0c8e9be89dffaa0b4bf40a6066439b0e5527728613e7ca71970fa201f522243e98e8169f695322b6f04542a6ca39dcabd402529631d4b682795903f4892afe308e1ea1f127a7d60a154c91981569f647226469ce27bb6b1e0b7374200fd14f31f410c0ea56b45f7a9ef16ae0a8866442b2d52e4f28613e454339715eaa27d0088528be5ff0043f5324f891e44f927be2441b75af6ebccf87c8799878b55b8b9a451bbda369986aa537b872aaf2499668f9a06c5e3ea708fd688fd705c75dbaaacf57ae4aabf3b38f9fcecccc399511e03c801e091803c0470493927ac2748b1dbad3456c43494ebc49dcfe790d222aaabaa2b14eb3a72e10a09cedbc193e306f8c41f38928d480ed9109985c803a424210085cf4dba4267ac29c7842109d608208420f84101f41008420f183d208518cef084266080ef042106d0403ac10842ef9ce60fbb8cc1927683e108403e101c880efe30676da1083d73f184eb0428df730840324e041d61797d210e21085d8ed9f184cf8e3c60077c01f280039c42100dcec61520e363001b63301191b0e908419f12498324fca0ea9ff0403d4fec84217a7deebe907ce0ebe27e508aeb8276842024e3ac19d8ef09b020885dfc3ae7a4210a5430527707a83e223df696712dabba4686e42ddb90cd53107fca7aa02fcb81e48048535fda287c0c37e723a4193e7182a2969eae51973d0149e443c64953a6c85e696a20f644c1d3ce3934deed0894bca5deb6e78eddebab2ecaa8f987520291fdba40fe318edb50345346357257ebe99a2cb25e994f3375ba23a96d6e9f32b4650eff006c1510a798839cfe11dc59f7f5e7614d99db36e49ba7a8ab2e21873f36e7ebb672857cc18aacec252e44de9add34ca57272ddcfbb77e689a977b54c47475480b1e7e1b7c21e198e09661baef2b5a88dfd558c8717207dabf57942b90edf7b3fdac7bfb4342749f4dd9fad25e8cdcccc309e65d4eb2b4ba5bc7de1cc036dfc4007d61a7678cabfbea5549ccdb54a767fa267f0b4a40f32d0382af8280f486eef2d47bdeff007bbdbbae4999b4056512ea504328fd56d3848f8e33eb1e45b311d77d5d54eca81c9b5f7259fde47747df5cb4d375a4cb7576f0f17f2f189077ff0014fa796cf3cbd09e5d7a713eef2ca2f95849fe33ca183fda057ca192d41d78d44d434ae52a15412520b3fe56d3896db23c9673cce7f6c71e91e34ee77fdb087aff00d91354161b750314a732b99d7c380f76bdb11f5372aaa9d0961c8420180027000d80f2852041ff0073098f58998d0801c42f87584f841f3842082003ca0c1c4210a4e36848307c20842085f0eb09042101c41041f28420df1982083a08420f080f9c1e3bc108410410421041067f1821085f1de0f0cfac104210608e9011e90410841b81d6133bc104210be7be2020c1042100f023685c63af978410421001e9b40371910410841be73f841839d8410421013e3e50847c208210833b6f0030410840773910983e30410842e4f41063a9fc2082108338dff9a0cab1e9041084049cee203bf878410421075df1090410842fa984f8c10421041f0820842149da13a41042104076e90410841041042107c20820842149f5837dfae60821084c41f182084201b1c882082108ffd9";
function payslipPDF(r:ReturnType<typeof payslipData>,currency:string,holder:string,account:string,preview?:string[]){
  if(r.reason)throw new Error(r.reason);
  const navy="0.045 0.09 0.16",gold="0.96 0.78 0.35",gray="0.32 0.38 0.45",green="0.01 0.38 0.29";
  const commands:string[]=[];
  const images:string[]=[];
  const rgb=(c:string)=>"rgb("+c.split(" ").map(v=>Math.round(+v*255)).join(",")+")";
  function image(hex:string,x:number,y:number,w:number,h:number,width:number,height:number){
    if(preview){
      const jpg=btoa(hex.replace(/../g,v=>String.fromCharCode(parseInt(v,16))));
      preview.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/jpeg;base64,${jpg}"/>`);
    }
    images.push("<< /Type /XObject /Subtype /Image /Width "+width+" /Height "+height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length "+(hex.length+1)+" >>\nstream\n"+hex+">\nendstream");
    commands.push("q "+w+" 0 0 "+h+" "+x+" "+(842-y-h)+" cm /I"+images.length+" Do Q");
  }
  const box=(x:number,y:number,w:number,h:number,c:string)=>{
    preview?.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${rgb(c)}"/>`);
    commands.push(c+" rg "+x+" "+(842-y-h)+" "+w+" "+h+" re f");
  };
  function label(x:number,y:number,size:number,value:string,color=navy,bold=false){
    const text=value.replace(/[^ -~]/g,"").replace(/[()\\]/g,"\\$&");
    preview?.push(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${bold?700:400}" fill="${rgb(color)}">${value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}</text>`);
    commands.push(color+" rg BT /"+(bold?"B":"R")+" "+size+" Tf "+x+" "+(842-y)+" Td ("+text+") Tj ET");
  }
  const money=(n:number)=>(n<0?"-":"")+currency+" "+Math.abs(n).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
  const date=(v:string)=>new Date(v+"T12:00:00").toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
  const white="1 1 1",line="0.86 0.88 0.9";
  box(0,0,595,142,"0.06 0.06 0.055");box(0,142,595,4,gold);
  image(slipLogo,28,8,126,126,360,360);
  label(175,47,11,"ULTIMATE SCALPER TOOL",gold,true);
  label(175,85,30,"Trading Payslip",white,true);
  label(175,111,11,"Personal trading statement   /   "+currency,white);
  label(40,182,9,"ACCOUNT HOLDER",gray,true);
  const name=holder||"Name unavailable";
  if(/^[ -~]+$/.test(name) && name.length<30)label(40,208,Math.min(16,300/name.length),name,navy,true);
  else {
    const c=document.createElement("canvas");c.width=1200;c.height=96;
    const ctx=c.getContext("2d");if(!ctx)throw new Error("Name rendering unavailable");
    ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle="#0b1729";ctx.font="bold 64px Arial";
    ctx.fillText(name,0,72,1198);
    image(Array.from(atob(c.toDataURL("image/jpeg",0.98).split(",")[1]),v=>v.charCodeAt(0).toString(16).padStart(2,"0")).join(""),40,190,300,24,1200,96);
  }
  label(366,182,9,"MT5 ACCOUNT",gray,true);
  label(366,208,14,account.length>4?"**** "+account.slice(-4):"Masked",navy,true);
  label(40,248,9,"STATEMENT PERIOD",gray,true);
  label(40,270,13,r.from===r.to?date(r.from):date(r.from)+"  -  "+date(r.to),navy,true);
  label(366,248,9,"ISSUED",gray,true);label(366,270,13,date(ymdLocal(new Date())),navy,true);
  box(40,305,515,34,navy);label(52,327,10,"REALISED RESULTS",white,true);label(355,327,10,"AMOUNT  /  "+currency,white,true);
  [["Profitable closes",money(r.gains)],["Losing closes",money(r.losses)]].forEach(([k,v],i)=>{
    const y=369+43*i;label(52,y,13,k);label(355,y,Math.min(14,270/v.length),v,navy,true);box(40,y+14,515,1,line);
  });
  box(40,437,515,60,"0.91 0.97 0.95");box(40,437,4,60,green);
  label(52,473,14,"NET TRADING PROFIT",green,true);
  label(355,473,Math.min(18,270/money(r.net).length),money(r.net),green,true);
  label(40,547,10,"ACTIVITY SUMMARY",gray,true);
  [["TRADING DAYS",r.active],["CLOSES",r.count],["WIN RATE",Math.round(100*r.wins/r.count)+"%"],["TARGET DAYS",r.targets]].forEach(([k,v],i)=>{
    label(40+132*i,586,21,String(v),navy,true);label(40+132*i,608,9,String(k),gray,true);
  });
  box(40,644,515,1,line);
  label(40,676,11,"ISSUE BASIS",gray,true);
  label(40,700,12,r.targets===r.full?"Daily target reached":r.targets?"Daily target reached and three-setup days":"Three setups completed",navy,true);
  label(40,725,10,"Qualifying days: "+r.full+"    /    Includes all recorded closes. Deposits and withdrawals excluded.",gray);
  box(40,762,515,1,line);
  label(40,786,10,"Personal trading results only. This is not an employer payslip or proof of salary.",gray);
  label(40,811,9,"UST JOURNAL   /   MT5",navy,true);label(505,811,9,"1   /   1",gray);
  const stream=commands.join("\n")+"\n";
  const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << "+images.map((_,i)=>"/I"+(i+1)+" "+(7+i)+" 0 R").join(" ")+" >> /Font << /R 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    "<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream",...images];
  let pdf="%PDF-1.4\n",xref="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n";
  objects.forEach((obj,i)=>{xref+=String(pdf.length).padStart(10,"0")+" 00000 n \n";pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";});
  return pdf+xref+"trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+pdf.length+"\n%%EOF\n";
}

function TradingPayslip({days,initialDate,field}:{days:UstDay[];initialDate:string;field:string}){
  const {storageKey,currencyCode,account}=useContext(JournalAccountContext);
  const [holder,setHolder]=useState<string|null>(()=>payslipNames.get(account)??null);
  useEffect(()=>{
    const cached=payslipNames.get(account);
    if(cached){setHolder(cached);return;}
    const url=buildSheetsUrl(account);
    if(!url){setHolder("");return;}
    const control=new AbortController();
    const timeout=setTimeout(()=>control.abort(),10000);
    fetch(url,{cache:"no-store",signal:control.signal}).then(r=>r.json())
      .then(data=>setHolder(data.ok?recordHolder(account,data.items||[]):"")).catch(()=>setHolder(""));
    return ()=>{clearTimeout(timeout);control.abort();};
  },[account]);
  const facts=useBrokerDays(storageKey("ust-cockpit-days-v3"));
  const today=ymdLocal(new Date());
  const [period,setPeriod]=useState("Month");
  const [month,setMonth]=useState(initialDate.slice(0,7));
  const [start,setStart]=useState(initialDate);
  const [end,setEnd]=useState(initialDate);
  const from=period==="Today"?today:period==="Month"?(month?month+"-01":""):start;
  const to=period==="Today"?today:period==="Month"?(month?ymdLocal(new Date(+month.slice(0,4),+month.slice(5),0)):""):end;
  const result=useMemo(()=>payslipData(days,facts,from,to),[days,facts,from,to]);
  const [file,setFile]=useState<{url:string;pdf:File;image:string;report:typeof result;code:string}|null>(null);
  const [expanded,expand]=useState(false);
  const [notice,notify]=useState("");
  const [failed,fail]=useState(false);
  const paper=React.useRef<HTMLDivElement>(null);
  function reveal(message:string){
    notify(message);expand(true);
    requestAnimationFrame(()=>paper.current?.scrollIntoView({block:"nearest"}));
  }
  function save(e:React.MouseEvent<HTMLAnchorElement>,pdf:File){
    // Keep the user's tap active. Never await PDF generation before native sharing.
    const payload={files:[pdf]};
    let native=false;
    try{native=!!navigator.share && !!navigator.canShare?.(payload) &&
      (navigator.maxTouchPoints>0 || matchMedia("(pointer: coarse)").matches);}catch{}
    if(!native){
      notify("Check Downloads. If the file did not save, open the preview and choose Print / Save as PDF.");
      return;
    }
    e.preventDefault();
    notify("Choose a files app or a save destination.");
    function fallback(error:unknown){
      if((error as Error)?.name==="AbortError"){notify("Save cancelled.");return;}
      reveal("Sharing is unavailable. Try Download PDF or Print / Save as PDF.");
    }
    try{navigator.share(payload).then(()=>notify("PDF handed to the selected app."),fallback);}catch(error){fallback(error);}
  }
  useEffect(()=>{
    if(result.reason || holder===null)return;
    expand(false);notify("");fail(false);
    try{
      const parts:string[]=[];
      const pdf=new File([payslipPDF(result,currencyCode,holder,account,parts)],
        "UST-Payslip-"+from+"-"+to+".pdf",{type:"application/pdf"});
      const svg='<svg xmlns="http://www.w3.org/2000/svg" width="595" height="842" font-family="Arial,sans-serif" viewBox="0 0 595 842">'+parts.join("")+'</svg>';
      const image="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
      const url=URL.createObjectURL(pdf);
      setFile({url,pdf,image,report:result,code:currencyCode});
      return ()=>URL.revokeObjectURL(url);
    }catch{fail(true);}
  },[result,currencyCode,holder,account,from,to]);
  return <section className="space-y-3 text-sm">
    <select className={field} aria-label="Payslip period" value={period} onChange={e=>setPeriod(e.target.value)}>
      <option>Today</option><option>Month</option><option>Date range</option>
    </select>
    {period==="Month" && <input className={field} type="month" aria-label="Calendar month" value={month} onChange={e=>setMonth(e.target.value)}/>}
    {period==="Date range" && <div className="grid grid-cols-2 gap-2">
      <label className="min-w-0">From<input className={field} type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
      <label className="min-w-0">Through<input className={field} type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label></div>}
    <div className="rounded-2xl border border-amber-300/30 bg-slate-950 p-4">
      <h3 className="font-bold uppercase tracking-widest text-amber-300">UST Trading payslip</h3>
      <p className="mt-2 break-words">{holder===null?"Reading MT5 account…":holder||"MT5 name unavailable"}</p>
      <p className="mt-3 text-xs text-slate-300">{from} — {to}</p>
      <p className={"my-2 break-words text-2xl font-bold "+(result.net<0?"text-rose-300":"text-emerald-300")}>{currencyCode} {result.net.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}</p>
      <p>{result.count} {result.count===1?"close":"closes"} · {result.full} qualifying {result.full===1?"day":"days"}</p>
      <p className="mt-2 text-xs text-slate-400">All realised results included. Cash flows excluded.</p>
    </div>
    {result.reason?<p role="status" className="text-amber-200">{result.reason}</p>:failed?<p role="alert">Unable to prepare this PDF. Please open the journal in Chrome or Safari.</p>:file?.report===result && file.code===currencyCode && <>
      <p className="text-xs text-amber-200">The PDF includes your MT5 name when available and masks your account number.</p>
      <a className="block rounded-xl bg-[#F6C945] py-3 text-center font-bold text-slate-950" href={file.url} download={file.pdf.name} onClick={e=>save(e,file.pdf)}>Save PDF</a>
      <button type="button" className="w-full py-3 text-center underline" aria-expanded={expanded}
        onClick={()=>expanded?expand(false):reveal("")}>{expanded?"Close preview":"Open PDF"}</button>
      {notice && <p role="status" className="text-xs text-amber-200">{notice}</p>}
      {(expanded || notice) && <div className="flex justify-around gap-2">
        <a className="py-3 underline" href={file.url} download={file.pdf.name} onClick={()=>notify("Check Downloads. If blocked, open the preview and use Print / Save as PDF.")}>Download PDF</a>
        {expanded && <button type="button" className="py-3 underline" onClick={()=>{notify("Select Save as PDF in the print options. If unavailable, try Chrome or Safari.");window.print();}}>Print / Save as PDF</button>}
      </div>}
      {expanded && <div ref={paper}>
        <style>{`@media print {
          @page {size:A4;margin:0}
          body:has(#ust-print-slip) * {visibility:hidden!important}
          dialog:has(#ust-print-slip) {position:fixed!important;inset:0!important;width:100%!important;max-width:none!important;height:100%!important;max-height:none!important;margin:0!important;padding:0!important;overflow:visible!important;transform:none!important}
          dialog:has(#ust-print-slip)::backdrop {background:transparent!important;backdrop-filter:none!important}
          body #ust-print-slip {visibility:visible!important;position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:white}
        }`}</style>
        <img id="ust-print-slip" className="w-full bg-white" src={file.image} alt="UST trading payslip preview" onError={()=>notify("Preview unavailable. Use Download PDF in Chrome or Safari.")}/>
        <a className="block py-3 text-center underline" href={file.url} target="_blank" rel="noopener">Open in PDF viewer</a>
      </div>}
    </>}
  </section>;
}


function ShareResults({days,cash,capital,initialDate,initialMode="Daily"}:{
  days:UstDay[];cash:TradeRow[];capital:number;initialDate:string;initialMode?:ResultPeriod;
}) {
  const {currencyCode}=useContext(JournalAccountContext);
  const dialog=React.useRef<HTMLDialogElement>(null);
  const canvas=React.useRef<HTMLCanvasElement>(null);
  const [open,setOpen]=useState(false);
  const [view,setView]=useState<StudioView>("Performance");
  const [mode,setMode]=useState<ResultPeriod>(initialMode);
  const [date,setDate]=useState(initialDate);
  const [span,setSpan]=useState(30);
  const [tradeId,setTradeId]=useState("");
  const [hide,setHide]=useState(true);
  const [message,setMessage]=useState("");
  const report=useMemo(()=>sharePeriod(days,cash,capital,date||initialDate,mode),[days,cash,capital,date,initialDate,mode]);
  const journey=useMemo(()=>journeySeries(days,span),[days,span]);
  const tradeDay=days.find(d=>d.key===date);
  const trade=tradeDay?.rows.find(t=>t.id===tradeId) ?? tradeDay?.rows[tradeDay.rows.length-1];
  const ready=view==="Receipt"?!!trade:view==="Journey"?!!journey.count:!!date && report.count>0;
  const renderCard=useCallback((el:HTMLCanvasElement)=>{
    if(view==="Receipt" && trade)paintStudio(el,trade,currencyCode,hide);
    else if(view==="Journey")paintStudio(el,journey,currencyCode,hide);
    else paintPerformance(el,report,currencyCode,hide);
  },[view,trade,journey,currencyCode,hide,report]);
  // Prepare a real image before the gesture. The native share call must be synchronous with the tap.
  const [asset,setAsset]=useState<{file:File; url:string; draw:typeof renderCard}|null>(null);
  const [showImage,setShowImage]=useState(false);
  const fileDate=view==="Journey"?days[days.length-1]?.key:view==="Receipt"?date:ymdLocal(report.from);
  const filename="UST-"+(view==="Performance"?mode:view)+"-"+fileDate+".png";
  useEffect(()=>{
    setMessage("");setShowImage(false);setAsset(null);
    if(!open || !canvas.current || !ready)return;
    let active=true, url="";
    const el=canvas.current;
    try {
      renderCard(el);
      el.toBlob(blob=>{
        if(!active)return;
        if(!blob){setMessage("Image unavailable. Close the studio and try again.");return;}
        url=URL.createObjectURL(blob);
        setAsset({file:new File([blob],filename,{type:"image/png"}),url,draw:renderCard});
      },"image/png");
    } catch {setMessage("This browser cannot create a PNG. Open the journal in Safari or Chrome.");}
    return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
  },[open,ready,renderCard,filename]);
  const png=asset?.draw===renderCard && asset.file.name===filename?asset:null;
  function fallback(note:string){
    setMessage(note);setShowImage(true);
    requestAnimationFrame(()=>dialog.current?.querySelector("[data-save-image]")?.scrollIntoView({block:"nearest"}));
  }
  function shareImage(){
    if(!png)return;
    const payload={files:[png.file]};
    const unavailable=()=>fallback("File sharing is unavailable here. Press and hold the image to save or share it, or open the journal in Safari or Chrome.");
    try {
      if(!navigator.share || (navigator.canShare && !navigator.canShare(payload)))return unavailable();
      navigator.share(payload).catch(e=>{if(e?.name!=="AbortError")unavailable();});
    }catch{unavailable();}
  }
  const field="min-w-0 w-full rounded-xl border border-slate-700 bg-[#121e31] px-2 py-2.5 text-sm text-white [color-scheme:dark]";
  const latestInMonth=days.filter(d=>d.key.slice(0,7)===initialDate.slice(0,7)).slice(-1)[0];
  return <>
    <button type="button" className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm font-bold text-[#F6C945]" onClick={()=>{
      setMessage("");setHide(true);setMode(initialMode);setDate(initialDate);setView("Performance");setTradeId("");setSpan(30);setOpen(true);dialog.current?.showModal();
    }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M4 12v8h16v-8"/></svg>
      Share Studio
    </button>
    <dialog ref={dialog} aria-label="UST Share Studio" onClose={()=>setOpen(false)}
      className="m-auto max-h-[94dvh] w-[min(94vw,460px)] overflow-y-auto rounded-3xl border border-[#877348] bg-[#0b1423] p-4 text-slate-100 shadow-2xl backdrop:bg-black/80">
      {open && <>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold"><span className="text-[#F6C945]">UST</span> Share Studio</h2>
          <button type="button" aria-label="Close Share Studio" className="h-9 w-9 rounded-full bg-slate-800 text-xl" onClick={()=>dialog.current?.close()}>×</button>
        </div>
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-950 p-1">
          {(["Performance","Receipt","Journey","Payslip"] as const).map(v=>
            <button type="button" key={v} aria-pressed={v===view}
              onClick={()=>{
                if(view===v)return;
                if(v==="Receipt" && !tradeDay){setDate(latestInMonth?.key ?? days[days.length-1]?.key ?? initialDate);setTradeId("");}
                if(v==="Performance")setDate(initialDate);
                setView(v);setHide(true);
              }}
              className={`rounded-lg py-2.5 text-xs font-bold ${view===v?"bg-[#F6C945] text-slate-950":"text-slate-300"}`}>{v}</button>)}
        </div>
        {view==="Payslip" ? <TradingPayslip days={days} initialDate={initialDate} field={field}/> : <>
        {view==="Journey" ? <select aria-label="Trading journey length" className={field} value={span} onChange={e=>setSpan(Number(e.target.value))}>
          <option value={7}>Last 7 trading days</option><option value={30}>Last 30 trading days</option>
          <option value={90}>Last 90 trading days</option><option value={0}>All trading days</option>
        </select> : <div className={view==="Receipt"?"grid gap-2":"grid grid-cols-2 gap-2"}>
          {view==="Performance" && <select aria-label="Period" className={field} value={mode} onChange={e=>setMode(e.target.value as ResultPeriod)}>
            {["Daily","Weekly","Monthly","Calendar"].map(m=><option key={m}>{m}</option>)}
          </select>}
          {view==="Receipt" ? <>
            <select aria-label="Trading day" className={field} value={date} onChange={e=>{setDate(e.target.value);setTradeId("");}}>
              {days.slice().reverse().map(d=><option key={d.key} value={d.key}>{new Date(d.key+"T00:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})} · {d.rows.length} {d.rows.length===1?"close":"closes"}</option>)}
            </select>
            {tradeDay && <select aria-label="Closed trade" className={field} value={trade?.id} onChange={e=>setTradeId(e.target.value)}>
              {tradeDay.rows.slice().reverse().map((t,i)=><option key={t.id} value={t.id}>#{tradeDay.rows.length-i} · {t.symbol} · {new Date(t.ts!).toLocaleTimeString("en-GB")} · {t.pnl>0?"Profit":t.pnl<0?"Loss":"Flat"}</option>)}
            </select>}
          </> : <input aria-label="Date in period" type="date" value={date} onChange={e=>setDate(e.target.value)} className={field} />}
        </div>}
        {ready ? <>
          <label className="my-3 flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#F6C945]" checked={hide} onChange={e=>setHide(e.target.checked)} /> Hide money amounts</label>
          <canvas ref={canvas} className="mx-auto block h-auto max-h-[43dvh] max-w-full rounded-xl" aria-label={view+" preview"} />
          <p className="my-3 text-xs leading-relaxed text-slate-300">{view==="Performance" && hide ? report.opening>0 ? "Percentages use the opening journal balance. Cash flows during the period are excluded." : "Showing outcomes only. No positive opening balance is available." : view==="Receipt" ? "One recorded close, including partial closes. " + (hide?"Price, size and PnL amounts are hidden.":"Money amounts and available execution details are visible.") : view==="Journey" ? "Each point adds one trading day’s net PnL. Deposits and withdrawals are excluded." : "Money amounts are visible."} Account details and balances stay private.</p>
          <div className="flex gap-2">
            <a href={png?.url} download={filename} aria-disabled={!png}
              className="flex-1 rounded-xl border border-slate-600 py-3 text-center text-sm aria-disabled:opacity-50"
              onClick={()=>{if(png && (navigator.maxTouchPoints>0 || window.matchMedia("(pointer: coarse)").matches))
                fallback("Check Downloads. To save to Photos instead, press and hold the image below.");}}>{png?"Save PNG":"Preparing..."}</a>
            <button type="button" disabled={!png} className="flex-1 rounded-xl bg-[#F6C945] py-3 font-bold text-black disabled:opacity-50" onClick={shareImage}>Share</button>
          </div>
          {png && <button type="button" className="mt-2 w-full py-2 text-xs text-amber-200 underline" onClick={()=>fallback("Press and hold the image for save and share options.")}>View full-size PNG</button>}
          {showImage && png && <div data-save-image="">
            <p role="status" className="my-2 text-xs text-amber-200">{message}</p>
            <img src={png.url} alt="UST performance image" className="w-full rounded-xl" style={{WebkitTouchCallout:"default"}} />
            <a href={png.url} rel="noopener" target="_blank" className="block py-3 text-center text-sm underline">Open image in a new tab</a>
          </div>}
        </> : <p className="py-6 text-sm">{days.length?"Choose a period with closed trades.":"Your first recorded trade will unlock Share Studio."}</p>}
        <p role="status" className="mt-2 text-xs text-amber-300">{showImage?"":message}</p>
        </>}
      </>}
    </dialog>
  </>;
}

type BrokerFacts = {
  slots:number;lock:number;last:number;after:number;flags:number;missing:number;manual:number;
  legs:Array<{symbol:string;done:boolean;planned:boolean;loss:boolean;actual:number|null;target:number|null}>;
};
type BrokerDays=Record<string,BrokerFacts>;
function cacheBrokerDays(key:string,data: {discipline?:BrokerDays}){
  if(!data?.discipline)return;
  const value=JSON.stringify(data.discipline);
  try{
    if(localStorage.getItem(key)===value)return;
    localStorage.setItem(key,value);
  }catch{/* Keep displaying the current report even if local storage is full. */}
  window.dispatchEvent(new CustomEvent("ust-discipline",{detail:{key,days:data.discipline}}));
}
function useBrokerDays(key:string){
  const [days,setDays]=useState<BrokerDays>({});
  useEffect(()=>{
    function receive(event:Event){
      const info=(event as CustomEvent).detail;
      if(info.key===key)setDays(info.days);
    }
    function load(){try{setDays(JSON.parse(localStorage.getItem(key)||"{}")||{});}catch{setDays({});}}
    load();
    window.addEventListener("ust-discipline",receive);
    window.addEventListener("storage",load);
    return ()=>{window.removeEventListener("ust-discipline",receive);window.removeEventListener("storage",load);};
  },[key]);
  return days;
}
function autoRules(f:BrokerFacts|undefined):UstReview{
  if(!f)return {};
  const auto:UstReview={};
  if(f.slots>0 && f.legs.length<=2*f.slots && !f.missing)auto.setups=f.slots;
  if(f.lock===1)auto.target=f.after?"no":"yes";
  const complete=f.slots>0 && !f.missing && f.legs.length===2*f.slots;
  if(f.flags & 7)auto.patience="no";
  else if(complete && !f.manual && !f.flags)auto.patience="yes";
  if(complete && f.legs.every(l=>l.done)){
    if(f.legs.every(l=>l.planned))auto.exit="yes";
    if(!f.legs.some(l=>l.loss))auto.loss="na";
  }
  return auto;
}
function mergeReview(manual:UstReview={},f:BrokerFacts|undefined,prior:boolean):UstReview{
  if(!f)return manual;
  const a=autoRules(f);
  // Keep an explicit exception. A new fill or lock invalidates stale confirmations.
  const changed=manual.basis!==undefined && manual.basis!==JSON.stringify(f);
  const r:UstReview={...(changed?{}:manual),...a};
  if(!changed)for(const rule of reviewRules)if(manual[rule.id]==="no")r[rule.id]="no";
  if(!changed && manual.setups===4)r.setups=4;
  const allClosed=f.legs.length>0 && f.legs.every(l=>l.done) && !f.missing;
  const final=prior || !!f.lock || f.slots>=3;
  if(!r.target && (prior || f.slots===3) && allClosed && !f.lock)r.target="na";
  if(!r.target && f.lock===2)r.target="na";
  r.finished=(allClosed && final || !!r.finished && !f.legs.some(l=>!l.done)) && reviewResult(r).complete;
  if(!f.legs.length && !f.slots && manual.finished)r.finished=true;
  if(!f.legs.length && f.slots && !f.missing)r.finished=false;
  return r;
}
function BrokerSummary({facts}:{facts:BrokerFacts}){
  const f=facts;
  return <div className="my-3 rounded-xl border border-emerald-400/25 bg-emerald-500/5 p-3 text-xs leading-relaxed text-slate-200">
    <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-emerald-300">
      <span>MT5 · {f.slots}/3 slots used</span>
      <span>{f.lock===1?"Target lock":f.lock===2?"Protection lock":"No lock reported"}</span>
    </div>
    <p className="text-slate-400">Last cockpit change · {new Date(f.last).toISOString().slice(0,16).replace("T"," ")} broker time</p>
    {f.legs.map((l,i)=><div key={i} className="mt-1 flex flex-wrap justify-between gap-1">
      <b>{l.symbol} · {i+1}</b><span>Plan {l.target??"—"}R · {l.done?l.actual===null?"Review":l.actual+"R":"Open or syncing"}</span>
    </div>)}
    {!!f.after && <p className="text-rose-200">Entry recorded after the target lock.</p>}
    {!!f.flags && <p className="text-amber-200">Entry warnings · {["Roadmap","H1 alignment","Continuation","EMA distance","EMA touch"].filter((_,i)=>f.flags & (1<<i)).join(", ")}</p>}
    {!!f.missing && <p>Unmatched account entries require review.</p>}
    {f.legs.length>2*f.slots && <p>More entries than reported slots. Confirm the total across terminals.</p>}
    {!!f.slots && !f.legs.length && !f.missing && <p>Waiting for matched entries. Unfilled reservations are not scored.</p>}
    <p className="mt-1">R uses price movement before costs. A reserved slot can include a rejected order.</p>
  </div>;
}

type RuleAnswer = "yes" | "no" | "na";
type UstReview = {
  basis?:string;
  setups?: number;
  target?: RuleAnswer;
  exit?: RuleAnswer;
  patience?: RuleAnswer;
  loss?: RuleAnswer;
  finished?: boolean;
};
type UstReviews = Record<string,UstReview>;
const reviewRules = [
  {id:"target", title:"Stop at the daily target", prompt:"After MT5 reached the daily target, did I stop taking new setups?", skip:"Not reached", lesson:"Walk away when the MT5 target is reached, even if another signal appears."},
  {id:"exit", title:"Respect the planned R", prompt:"Did I follow my planned stop, target and exit rules on every setup, including any EA protection exits?", skip:"", lesson:"Set the exit plan before entry. Let the agreed stop, target or protection rule decide the exit."},
  {id:"patience", title:"Wait for confirmation", prompt:"Did I wait for every setup to form fully before entering?", skip:"", lesson:"Wait for every required confirmation. A missed trade is acceptable."},
  {id:"loss", title:"Accept the loss", prompt:"After a loss, did I accept it without chasing it, increasing size to recover or forcing a new entry?", skip:"No loss", lesson:"After a loss, pause. A new entry needs an independent, fully confirmed setup."},
] as const;

function reviewResult(review:UstReview) {
  const n=review.setups;
  const countKnown=typeof n==="number" && Number.isInteger(n) && n>=0 && n<=4;
  const missed:string[]=[];
  if(countKnown && (n ?? 0) > 3)missed.push("Stop after three setups across all charts. A slot is optional.");
  let answered=countKnown?1:0, applicable=1;
  for(const r of reviewRules) {
    const value=review[r.id];
    if(value==="na" && r.skip){answered++;continue;}
    applicable++;
    if(value==="yes" || value==="no")answered++;
    if(value==="no")missed.push(r.lesson);
  }
  const complete=answered===5 && !!n;
  const score=complete && review.finished ? Math.round(100*(applicable-missed.length)/applicable) : null;
  return {answered,applicable,missed,complete,score};
}

function reviewCue(r:UstReview) {
  if(r.target==="yes" || r.target==="no")return "Daily target reached. No new setups today.";
  if((r.setups??0)>=3)return "Three setups used. Manage existing positions only.";
  if(r.finished)return "Review complete. Leave the next setup for another day.";
  if(r.loss==="no")return "Pause after a loss. There is no need to win it back today.";
  return "Wait for full confirmation. Three setups are a ceiling, never a quota.";
}

function ReviewPanel({day,review,changeDay,update,storageError,facts}:{
  facts?:BrokerFacts;
  day:string; review:UstReview; changeDay:(key:string)=>void; update:(next:UstReview)=>void; storageError:boolean;
}) {
  const result=reviewResult(review);
  const auto=autoRules(facts);
  const waiting=facts && (facts.legs.some(l=>!l.done) || (!!facts.slots && !facts.legs.length && !facts.missing));
  const choice=(on:boolean,bad=false)=>`min-h-[40px] flex-1 rounded-xl border px-2 py-2 text-xs font-bold ${on ?
    bad?"border-rose-400/70 bg-rose-500/15 text-rose-200":"border-[#F6C945] bg-[#F6C945] text-slate-950"
    :"border-slate-700 bg-slate-950/50 text-slate-200"}`;
  return <section className="rounded-2xl border border-[#D4AF37]/40 bg-[#0b1423] p-4 text-slate-100">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-lg font-black text-[#F6C945]">UST discipline review</h3>
      <input aria-label="MT5 broker day" type="date" value={day} onChange={e=>{if(e.target.value) changeDay(e.target.value);}}
        className="min-w-0 rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm [color-scheme:dark]" />
    </div>
    <p className="mt-2 text-xs leading-relaxed text-slate-300">{facts?"MT5 fills the rules it can check. Confirm any remaining questions.":"Select your broker day. Until MT5 reports arrive, use the manual review."} Personal answers stay on this device.</p>
    {facts && <BrokerSummary facts={facts} />}
    {storageError && <p role="alert" className="text-rose-300">Storage unavailable. Changes may be lost when you leave.</p>}
    {auto.setups===undefined && <fieldset className="mt-4">
      <legend className="text-sm font-bold">1. How many setups did you take?</legend>
      <p className="mb-2 mt-1 text-xs text-slate-300">Use the cockpit count across all charts. Two legs or partial closes from one setup count once.</p>
      <div className="flex gap-1.5">{[0,1,2,3,4].map(n=>
        <button type="button" key={n} aria-pressed={review.setups===n} className={choice(review.setups===n,n===4)}
          onClick={()=>update(n===0?{setups:0}:{...review,setups:n,finished:false})}>{n===4?"4+":n}</button>)}</div>
    </fieldset>}
    <div aria-live="polite" className="my-3 rounded-xl bg-[#F6C945]/10 p-3 text-sm font-semibold text-[#F6C945]">{review.setups===0?"No setup today. Waiting for a valid signal is part of the plan. No score recorded.":facts?.lock===2?"Protection lock. No new setups.":reviewCue(review)}</div>
    {review.setups!==0 && <>
      {reviewRules.map((r,i)=>auto[r.id] || (r.id==="target" && facts && review.target==="na" && review.finished) || (waiting && (r.id==="exit"||r.id==="loss")) ? (
        <div key={r.id} className="mb-3 flex flex-wrap justify-between gap-1 text-sm">
          <span>{i+2}. {r.title}</span>
          <strong className={review[r.id]==="no"?"text-rose-300":"text-emerald-300"}>{r.id==="target" && review.target==="na"?"Not reached":!auto[r.id]?"Pending close":review[r.id]==="no"?"Review needed":review[r.id]==="na"?"No loss":"MT5 · Met"}</strong>
        </div>
      ):<fieldset key={r.id} className="mb-4">
        <legend className="text-sm font-bold">{i+2}. {r.title}</legend>
        <p className="mb-2 mt-1 text-xs leading-relaxed text-slate-300">{r.prompt}</p>
        <div className="flex gap-2">{(["yes","no","na"] as const).map(v=>v==="na"&&!r.skip?null:
          <button type="button" key={v} aria-pressed={review[r.id]===v} className={choice(review[r.id]===v,v==="no")}
            onClick={()=>update({...review,[r.id]:v,finished:false})}>{v==="na"?r.skip:v==="yes"?"Yes":"No"}</button>)}</div>
      </fieldset>)}
      {result.score===null ? <button type="button" disabled={!result.complete || waiting}
        className="w-full rounded-xl bg-[#F6C945] p-3 text-sm font-bold text-slate-950 disabled:bg-slate-800 disabled:text-slate-300"
        onClick={()=>update({...review,finished:true})}>{waiting?"Waiting for closed deals":result.complete?"Finish my review":`${result.answered} of 5 answered`}</button>
        : <div role="status" className="rounded-xl border border-slate-700 p-3">
            <div className="flex justify-between font-bold"><span>Rules followed · {result.applicable-result.missed.length}/{result.applicable}</span><span className="text-[#F6C945]">{result.score}/100</span></div>
            <p className="mt-2 text-sm">{result.missed[0] ?? "You followed your plan. A planned loss is still a disciplined outcome."}</p>
          </div>}
      <p className="mt-2 text-xs leading-relaxed text-slate-400">Finish after all setups have closed. Each applicable rule counts equally. “Not reached” and “No loss” are excluded. MT5 scores may update as records arrive. This review sends no orders or stop commands.</p>
    </>}
  </section>;
}

function ReviewHistory({reviews}:{reviews:UstReviews}) {
  const scored=Object.entries(reviews).map(([date,r])=>({date,score:reviewResult(r).score}))
    .filter((x):x is {date:string;score:number}=>x.score!==null).sort((a,b)=>b.date.localeCompare(a.date));
  const recent=scored.slice(0,30);
  let streak=0;
  for(const item of scored){if(item.score!==100)break;streak++;}
  return <div className="mt-3 rounded-xl border border-slate-700 p-3">
    <h4 className="text-sm font-bold text-[#F6C945]">MT5 rules · Daily reviews</h4>
    {!recent.length?<p className="mt-1 text-xs text-slate-300">Complete the five-rule review in Checklist to track consistency.</p>:<>
      <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-300">
        <div>Perfect reviews in a row<strong className="block text-xl text-white">{streak}</strong></div>
        <div>Average · last {recent.length} {recent.length===1?"review":"reviews"}<strong className="block text-xl text-white">{Math.round(recent.reduce((n,d)=>n+d.score,0)/recent.length)}/100</strong></div>
      </div>
      <details className="mt-2 text-xs text-slate-300"><summary className="cursor-pointer">Review history</summary>
        {recent.map(d=><div key={d.date} className="mt-2 flex justify-between"><span>{d.date}</span><strong>{d.score}/100</strong></div>)}
      </details>
    </>}
    <p className="mt-2 text-xs text-slate-400">Only finished reviews count. Unreviewed days are skipped.</p>
  </div>;
}

function buildSessionSummary(input: {
  sessionId: string;
  startedAt: string;
  endedAt: string;
  pnl: number;
  trades: Array<{ market?: string; pnl?: number }>;
  disciplineScore: number;
  badges: string[];
}): SessionSummary {
  const tradesCount = input.trades.length;
  const wins = input.trades.filter((t) => (t.pnl || 0) > 0).length;
  const losses = input.trades.filter((t) => (t.pnl || 0) < 0).length;
  const bes = input.trades.filter((t) => (t.pnl || 0) === 0).length;
  const winRate = tradesCount ? (wins / tradesCount) * 100 : 0;

  // Top market = most frequent
  const freq: Record<string, number> = {};
  for (const t of input.trades) {
    const m = (t.market || "Unknown").trim() || "Unknown";
    freq[m] = (freq[m] || 0) + 1;
  }
  let topMarket = "—";
  let topCount = 0;
  for (const [k, v] of Object.entries(freq)) {
    if (v > topCount) {
      topMarket = k;
      topCount = v;
    }
  }

  return {
    sessionId: input.sessionId,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    pnl: input.pnl,
    trades: tradesCount,
    wins,
    losses,
    bes,
    winRate,
    topMarket,
    disciplineScore: input.disciplineScore,
    badges: input.badges,
  };
}

function useLocalStorage<T>(key: string, defaultValue: T) {
  key = useContext(JournalAccountContext).storageKey(key);
  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") return defaultValue;
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : defaultValue;
    } catch {
      return defaultValue;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state]);
  return [state, setState] as const;
}

const currency = (n: number) =>
  n.toLocaleString(undefined, { style: "currency", currency: "USD" });

const randMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "ZAR",
  currencyDisplay: "narrowSymbol",
});

function useJournalMoney() {
  return useContext(JournalAccountContext).currencyCode === "ZAR"
    ? randMoney.format
    : currency;
}

const fmt = (n: number) => (isFinite(n) ? n.toFixed(2) : "0.00");

// % helper — returns "12.34%" or null if denominator invalid
function formatPct(numerator: number, denominator?: number | null) {
  const den = Number(denominator) || 0;
  if (den <= 0) return null;
  return `${((Number(numerator) / den) * 100).toFixed(2)}%`;
}

function ymdLocal(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function getMonday(d: Date) {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7; // Mon=0
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}
function isSameISOWeek(a: Date, b: Date) {
  return getMonday(a).getTime() === getMonday(b).getTime();
}
function isSameMonth(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

/* Lot-size formulas — Deriv */
function calcLotSizeDeriv(
  riskAmount: number,
  market: MarketName,
  riskPips: number,
) {
  const ra = Number(riskAmount) || 0;
  const rp = Number(riskPips) || 0;
  if (ra <= 0 || rp <= 0) return 0;

  switch (market) {
    case "Step Index":
      return +(ra / rp).toFixed(3);

    case "Volatility 75 (1s) Index":
    case "Volatility 75 Index":
    case "Volatility 25 (1s) Index":
      return +((ra / rp) * 100).toFixed(3);

    case "Volatility 25 Index":
      return +(ra / (rp / 1000)).toFixed(3);

    case "Volatility 50 Index":
      return +(ra / (rp / 10000)).toFixed(3);

    default:
      return 0; // Withdrawals
  }
}

/* Universal lot-size formula (FX / Metals / Indices / Crypto)
   Lot = riskAmount / (riskPips * pipValuePerLotUSD)
*/
function calcLotSizeUniversal(
  riskAmount: number,
  riskPips: number,
  pipValuePerLotUSD: number,
) {
  const ra = Number(riskAmount) || 0;
  const rp = Number(riskPips) || 0;
  const pv = Number(pipValuePerLotUSD) || 0;
  if (ra <= 0 || rp <= 0 || pv <= 0) return 0;
  return +(ra / (rp * pv)).toFixed(3);
}

/* Send session close → API (Supabase RPC behind it) */
async function recordSessionToLeaderboard(
  supabaseUserId: string,
  pnl: number,
  startedAtISO?: string,
  endedAtISO?: string,
) {
  try {
    await fetch("/api/sessions/close", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: supabaseUserId,
        pnl,
        startedAt: startedAtISO,
        endedAt: endedAtISO,
      }),
    });
  } catch (e) {
    console.error("Failed to insert session:", e);
  }
}

/* =========================================================================
   Page wrapper
============================================================================ */
function PageClientWrapper() {
  useEffect(() => {
    try {
      localStorage.setItem("theme", "dark");
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
      document.documentElement.style.colorScheme = "dark";
      document.body.classList.add("bg-slate-950", "text-slate-100");
      document.body.style.backgroundColor = "#020617";
    } catch {}
  }, []);

  return (
    <ToastProvider>
      <AuthGate>
        <div className="min-h-screen bg-slate-950 text-slate-100">
          <JournalWorkspace />
        </div>
      </AuthGate>
    </ToastProvider>
  );
}

/* =========================================================================
   Main page content
============================================================================ */
function PageInner({ activeTab, setActiveTab }: {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}) {
  const { currencyCode, storageKey } = useContext(JournalAccountContext);
  const journalMoney = useJournalMoney();
  const { user } = useSupabaseUser();
  const { push } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // UST is now permanently dark mode for a consistent premium trading console.
  useEffect(() => {
    try {
      localStorage.setItem("theme", "dark");
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
      document.documentElement.style.colorScheme = "dark";
    } catch {}
  }, []);

  /* Core state */
  const [startBalance, setStartBalance] = useLocalStorage<number>(
    "ust-start-balance",
    0,
  );
  const [riskPct, setRiskPct] = useLocalStorage<number>("ust-risk-pct", 2.5);
  const [trades, setTrades] = useLocalStorage<TradeRow[]>("ust-trades", []);
  const [sessionId, setSessionId] = useLocalStorage<string | null>(
    "ust-session-id",
    null,
  );
  const [lastSessionSummary, setLastSessionSummary] =
    useLocalStorage<SessionSummary | null>("ust-last-session-summary", null);
  // Checklist-only state (no app-side effects)
  const [whyTrade, setWhyTrade] = useLocalStorage<string>(
    "ust-checklist-why",
    "To gain financial freedom, spend more time with family, travel, and help others.",
  );
  const [mentalReady, setMentalReady] = useLocalStorage<string>(
    "ust-checklist-ready",
    "Yes, fresh as ever after a good rest.",
  );
  const [sessionTarget, setSessionTarget] = useLocalStorage<string>(
    "ust-checklist-target",
    "Stop if I give back 15% of gains today.",
  );
  const [setupsToday, setSetupsToday] = useLocalStorage<string>(
    "ust-checklist-setups",
    "Only A+ setups with potential to trend longer.",
  );
  const [thresholdPct, setThresholdPct] = useLocalStorage<number>(
    "ust-checklist-thresholdPct",
    30,
  );
  const [givebackPct, setGivebackPct] = useLocalStorage<number>(
    "ust-checklist-givebackPct",
    50,
  );

  const [plannedTradesPerDay, setPlannedTradesPerDay] = useLocalStorage<number>(
    "ust-checklist-planned-trades-per-day",
    3,
  );
  const [plannedRewardR, setPlannedRewardR] = useLocalStorage<number>(
    "ust-checklist-planned-reward-r",
    2,
  );

  /* Discipline & Goals */
  const [maxLoss, setMaxLoss] = useLocalStorage<number>("ust-max-loss", 0);
  const [lockOnHit, setLockOnHit] = useLocalStorage<boolean>(
    "ust-lock-on-hit",
    true,
  );
  const [locked, setLocked] = useLocalStorage<boolean>("ust-locked", false);

  const [weeklyTarget, setWeeklyTarget] = useLocalStorage<number>(
    "ust-weekly-target",
    0,
  );
  const [monthlyTarget, setMonthlyTarget] = useLocalStorage<number>(
    "ust-monthly-target",
    0,
  );
  const [planningCosts, setPlanningCosts] = useLocalStorage<PlanningCost[]>(
    "ust-planning-costs",
    [
      { id: "rent", name: "Rent / Bond", amount: 0 },
      { id: "family", name: "Family Support", amount: 0 },
      { id: "food", name: "Food & Groceries", amount: 0 },
      { id: "transport", name: "Transport / Fuel", amount: 0 },
    ],
  );
  const monthlyCostTarget = useMemo(
    () => planningCosts.reduce((sum, c) => sum + (Number(c.amount) || 0), 0),
    [planningCosts],
  );
  const tradingDaysThisMonth = useMemo(() => businessDaysInMonth(), []);
  const remainingTradingDaysThisMonth = useMemo(() => businessDaysRemainingInMonth(), []);
  const plannedDailyTarget = useMemo(
    () => monthlyCostTarget / Math.max(1, tradingDaysThisMonth),
    [monthlyCostTarget, tradingDaysThisMonth],
  );
  const dashboardDailyTarget = useMemo(() => {
    const planned = Number(plannedDailyTarget);
    if (Number.isFinite(planned) && planned > 0) return planned;

    const monthly = Number(monthlyTarget);
    if (Number.isFinite(monthly) && monthly > 0) {
      return monthly / Math.max(1, tradingDaysThisMonth);
    }

    return 0;
  }, [plannedDailyTarget, monthlyTarget, tradingDaysThisMonth]);

  useEffect(() => {
    if (monthlyCostTarget > 0) {
      setMonthlyTarget(Number(monthlyCostTarget.toFixed(2)));
      setWeeklyTarget(Number((plannedDailyTarget * 5).toFixed(2)));
    }
  }, [monthlyCostTarget, plannedDailyTarget, setMonthlyTarget, setWeeklyTarget]);

  // Cash movement logger UI
  const [withdrawAmt, setWithdrawAmt] = useState<number>(0);
  const [withdrawNote, setWithdrawNote] = useState<string>("");
  const [depositAmt, setDepositAmt] = useState<number>(0);
  const [depositNote, setDepositNote] = useState<string>("");

  // --- MIGRATE old "Withdrawals" entries so they stop counting as losses ---
  useEffect(() => {
    setTrades((prev) => {
      let changed = false;

      const next = prev.map((t) => {
        const kind = t.kind ?? "trade";

        const noteText = String(`${t.symbol || ""} ${t.notes || ""}`).toLowerCase();
        const looksLikeWithdrawal =
          kind === "trade" &&
          (String(t.symbol || "").toLowerCase() === "withdrawals" || noteText.includes("withdraw"));
        const looksLikeDeposit =
          kind === "trade" &&
          (String(t.symbol || "").toLowerCase() === "deposits" || noteText.includes("deposit"));

        if (!looksLikeWithdrawal && !looksLikeDeposit) {
          // ensure kind exists going forward
          if (!t.kind) changed = true;
          return { ...t, kind };
        }

        changed = true;
        const amt = Math.abs(Number(t.amount || t.pnl || 0));
        const newKind: TradeRow["kind"] = looksLikeWithdrawal ? "withdrawal" : "deposit";
        return {
          ...t,
          kind: newKind,
          amount: amt,
          pnl: 0,
          symbol: newKind === "withdrawal" ? "Withdrawals" : "Deposits",
          notes: t.notes || (newKind === "withdrawal" ? "Withdrawal recorded" : "Deposit recorded"),
        };
      });

      return changed ? next : prev;
    });
    // run once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Admin access (used for Battle Board publishing) ---------- */
  const ADMIN_USER_ID = process.env.NEXT_PUBLIC_UST_ADMIN_USER_ID;
  const ADMIN_EMAIL = process.env.NEXT_PUBLIC_UST_ADMIN_EMAIL;

  const isAdmin = useMemo(() => {
    const uid = (user as any)?.id || (user as any)?.user?.id;
    const email = (user as any)?.email || (user as any)?.user?.email;
    const adminUid = ADMIN_USER_ID || "39127777-9fd8-4183-96bf-03f943b56a24";

    if (!uid) return false;
    if (uid === adminUid) return true;
    if (
      ADMIN_EMAIL &&
      email &&
      String(email).toLowerCase() === String(ADMIN_EMAIL).toLowerCase()
    )
      return true;
    return false;
  }, [user, ADMIN_USER_ID, ADMIN_EMAIL]);

  /* ---------- UST Markets Battle Board (admin published, everyone can view) ---------- */
  // Recommended Supabase table: ust_market_battle_board
  // Columns: id text primary key, market text, account text, starting_capital numeric, trades int, target_trades int,
  // profit numeric, win_rate numeric, max_dd numeric, profit_factor numeric, best_runner_r numeric,
  // avg_r numeric, discipline int, manual_interruptions int, status text, notes text, updated_at timestamptz.
  const BATTLE_TABLE = "ust_market_battle_board";
  const [battleRows, setBattleRows] =
    useState<BattleMarketRow[]>(DEFAULT_BATTLE_ROWS);
  const [battleDraftRows, setBattleDraftRows] =
    useState<BattleMarketRow[]>(DEFAULT_BATTLE_ROWS);
  const [battleLoading, setBattleLoading] = useState(false);
  const [battleSaving, setBattleSaving] = useState(false);
  const [battleSyncing, setBattleSyncing] = useState<string | null>(null);
  const [battleError, setBattleError] = useState<string | null>(null);
  const [battleUpdatedAt, setBattleUpdatedAt] = useState<string>("");
  const [battlePeriodStart, setBattlePeriodStart] = useState<string>("");
  const [battlePeriodEnd, setBattlePeriodEnd] = useState<string>("");
  const [battleExplorerMarketId, setBattleExplorerMarketId] = useState<string>(
    DEFAULT_BATTLE_ROWS[0]?.id || "",
  );
  const [battleExplorerTrades, setBattleExplorerTrades] = useState<
    BattleExplorerTrade[]
  >([]);
  const [battleExplorerLoading, setBattleExplorerLoading] = useState(false);
  const [battleExplorerError, setBattleExplorerError] = useState<string | null>(
    null,
  );

  const normalizeBattleRow = (
    row: any,
    fallback?: BattleMarketRow,
  ): BattleMarketRow => ({
    id: String(row?.id ?? fallback?.id ?? crypto.randomUUID()),
    market: String(row?.market ?? fallback?.market ?? "Market"),
    account: String(row?.account ?? fallback?.account ?? "Kuda_Market"),
    startingCapital: Number(
      row?.starting_capital ??
        row?.startingCapital ??
        fallback?.startingCapital ??
        0,
    ),
    trades: Number(row?.trades ?? fallback?.trades ?? 0),
    targetTrades: Number(
      row?.target_trades ?? row?.targetTrades ?? fallback?.targetTrades ?? 100,
    ),
    profit: Number(row?.profit ?? fallback?.profit ?? 0),
    winRate: Number(row?.win_rate ?? row?.winRate ?? fallback?.winRate ?? 0),
    maxDd: Number(row?.max_dd ?? row?.maxDd ?? fallback?.maxDd ?? 0),
    profitFactor: Number(
      row?.profit_factor ?? row?.profitFactor ?? fallback?.profitFactor ?? 0,
    ),
    bestRunnerR: Number(
      row?.best_runner_r ?? row?.bestRunnerR ?? fallback?.bestRunnerR ?? 0,
    ),
    avgR: Number(row?.avg_r ?? row?.avgR ?? fallback?.avgR ?? 0),
    discipline: Number(row?.discipline ?? fallback?.discipline ?? 100),
    manualInterruptions: Number(
      row?.manual_interruptions ??
        row?.manualInterruptions ??
        fallback?.manualInterruptions ??
        0,
    ),
    status: (row?.status ??
      fallback?.status ??
      "Stable") as BattleMarketRow["status"],
    notes: String(row?.notes ?? fallback?.notes ?? ""),
    periodStart: String(
      row?.period_start ?? row?.periodStart ?? fallback?.periodStart ?? "",
    ),
    periodEnd: String(
      row?.period_end ?? row?.periodEnd ?? fallback?.periodEnd ?? "",
    ),
  });

  const loadBattleBoard = useCallback(async () => {
    setBattleLoading(true);
    setBattleError(null);
    try {
      const { data, error } = await supabase
        .from(BATTLE_TABLE)
        .select("*")
        .order("profit", { ascending: false });
      if (error) throw error;
      if (Array.isArray(data) && data.length) {
        const rowsFromDb = data.map((r: any) => normalizeBattleRow(r));
        // Keep the board at 5 markets even when Supabase still has the older 4-market data.
        // The new market will appear for admin, then it can be calculated and published once.
        const missingDefaults = DEFAULT_BATTLE_ROWS.filter(
          (d) => !rowsFromDb.some((r) => r.id === d.id),
        );
        const rows = [...rowsFromDb, ...missingDefaults];
        setBattleRows(rows);
        setBattleDraftRows(rows);
        const latest = data
          .map((r: any) => r.updated_at)
          .filter(Boolean)
          .sort()
          .pop();
        if (latest) setBattleUpdatedAt(new Date(latest).toLocaleString());
        const periodRow = data.find((r: any) => r.period_start || r.period_end);
        if (periodRow) {
          setBattlePeriodStart(periodRow.period_start || "");
          setBattlePeriodEnd(periodRow.period_end || "");
        }
      } else {
        setBattleRows(DEFAULT_BATTLE_ROWS);
        setBattleDraftRows(DEFAULT_BATTLE_ROWS);
      }
    } catch (e: any) {
      setBattleError(
        e?.message ||
          "Battle Board table not connected yet. Showing starter board.",
      );
      setBattleRows(DEFAULT_BATTLE_ROWS);
      setBattleDraftRows(DEFAULT_BATTLE_ROWS);
    } finally {
      setBattleLoading(false);
    }
  }, []);

  const publishBattleBoard = useCallback(async () => {
    if (!isAdmin) return;
    setBattleSaving(true);
    setBattleError(null);
    try {
      const payload = battleDraftRows.map((r) => ({
        id: r.id,
        market: r.market,
        account: r.account,
        starting_capital: Number(r.startingCapital || 0),
        trades: Number(r.trades || 0),
        target_trades: Number(r.targetTrades || 100),
        profit: Number(r.profit || 0),
        win_rate: Number(r.winRate || 0),
        max_dd: Number(r.maxDd || 0),
        profit_factor: Number(r.profitFactor || 0),
        best_runner_r: Number(r.bestRunnerR || 0),
        avg_r: Number(r.avgR || 0),
        discipline: Number(r.discipline || 0),
        manual_interruptions: Number(r.manualInterruptions || 0),
        status: r.status,
        notes: r.notes,
        period_start: battlePeriodStart || null,
        period_end: battlePeriodEnd || null,
        updated_at: new Date().toISOString(),
      }));
      let { error } = await supabase
        .from(BATTLE_TABLE)
        .upsert(payload, { onConflict: "id" });
      if (
        error &&
        String(error.message || "")
          .toLowerCase()
          .includes("starting_capital")
      ) {
        const fallbackPayload = payload.map(
          ({ starting_capital, period_start, period_end, ...rest }) => rest,
        );
        const retry = await supabase
          .from(BATTLE_TABLE)
          .upsert(fallbackPayload, { onConflict: "id" });
        error = retry.error;
      }
      if (error) throw error;
      setBattleRows(battleDraftRows);
      setBattleUpdatedAt(new Date().toLocaleString());
      push({
        title: "Battle Board published",
        desc: "The weekly market stats are live for everyone.",
      });
      await loadBattleBoard();
    } catch (e: any) {
      setBattleError(e?.message || "Could not publish Battle Board.");
    } finally {
      setBattleSaving(false);
    }
  }, [
    battleDraftRows,
    battlePeriodStart,
    battlePeriodEnd,
    isAdmin,
    loadBattleBoard,
    push,
  ]);

  useEffect(() => {
    void loadBattleBoard();
  }, [loadBattleBoard]);
  const syncBattleMarket = useCallback(
    async (idx: number) => {
      if (!isAdmin) return;
      const base = battleDraftRows[idx];
      if (!base?.account) return;
      setBattleSyncing(base.id);
      setBattleError(null);
      try {
        const url = buildSheetsUrl(
          base.account,
          battlePeriodStart || undefined,
        );
        if (!url)
          throw new Error(
            "Google Sheet connection is missing. Check SHEETS_WEBAPP_URL and READ_TOKEN.",
          );
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok)
          throw new Error(`Sheet import failed for ${base.account}.`);
        const json = await res.json();
        const items: SheetItem[] = Array.isArray(json)
          ? json
          : Array.isArray(json?.items)
            ? json.items
            : Array.isArray(json?.data)
              ? json.data
              : [];
        const calculated = computeBattleStatsFromSheet(
          items,
          base,
          battlePeriodStart || undefined,
          battlePeriodEnd || undefined,
        );
        setBattleDraftRows((prev) =>
          prev.map((r, i) => (i === idx ? calculated : r)),
        );
        push({
          title: "Market stats calculated",
          desc: `${base.account} updated from Google Sheet closed trades.`,
        });
      } catch (e: any) {
        setBattleError(e?.message || `Could not sync ${base.account}.`);
      } finally {
        setBattleSyncing(null);
      }
    },
    [battleDraftRows, battlePeriodStart, battlePeriodEnd, isAdmin, push],
  );

  const syncAllBattleMarkets = useCallback(async () => {
    if (!isAdmin) return;
    for (let i = 0; i < battleDraftRows.length; i++) {
      await syncBattleMarket(i);
    }
  }, [battleDraftRows.length, isAdmin, syncBattleMarket]);

  const loadBattleTradeExplorer = useCallback(
    async (marketId?: string) => {
      const selected =
        battleRows.find((r) => r.id === (marketId || battleExplorerMarketId)) ||
        battleRows[0];
      if (!selected?.account) return;
      setBattleExplorerMarketId(selected.id);
      setBattleExplorerLoading(true);
      setBattleExplorerError(null);
      try {
        const url = buildSheetsUrl(
          selected.account,
          battlePeriodStart || selected.periodStart || undefined,
        );
        if (!url)
          throw new Error(
            "Google Sheet connection is missing. Check SHEETS_WEBAPP_URL and READ_TOKEN.",
          );
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok)
          throw new Error(
            `Could not load trade explorer for ${selected.market}.`,
          );
        const json = await res.json();
        const items: SheetItem[] = Array.isArray(json)
          ? json
          : Array.isArray(json?.items)
            ? json.items
            : Array.isArray(json?.data)
              ? json.data
              : [];
        setBattleExplorerTrades(
          buildBattleExplorerTrades(
            items,
            selected,
            battlePeriodStart || selected.periodStart || undefined,
            battlePeriodEnd || selected.periodEnd || undefined,
          ),
        );
      } catch (e: any) {
        setBattleExplorerError(e?.message || "Could not load Trade Explorer.");
        setBattleExplorerTrades([]);
      } finally {
        setBattleExplorerLoading(false);
      }
    },
    [battleRows, battleExplorerMarketId, battlePeriodStart, battlePeriodEnd],
  );

  useEffect(() => {
    if (battleRows.length && !battleExplorerTrades.length)
      void loadBattleTradeExplorer(battleRows[0].id);
  }, [battleRows.length]);

  const battleGradeStats = useMemo(
    () => groupBattleTrades(battleExplorerTrades, "setupGrade"),
    [battleExplorerTrades],
  );
  const battleSessionStats = useMemo(
    () => groupBattleTrades(battleExplorerTrades, "session"),
    [battleExplorerTrades],
  );
  const battleSelectedMarket = useMemo(
    () =>
      battleRows.find((r) => r.id === battleExplorerMarketId) || battleRows[0],
    [battleRows, battleExplorerMarketId],
  );
  const battleCoachSummary = useMemo(
    () =>
      buildBattleAiCoachSummary(
        battleRows,
        battleSelectedMarket,
        battleExplorerTrades,
        battleGradeStats,
        battleSessionStats,
      ),
    [
      battleRows,
      battleSelectedMarket,
      battleExplorerTrades,
      battleGradeStats,
      battleSessionStats,
    ],
  );

  const battleRankedRows = useMemo(() => {
    return [...battleRows].sort((a, b) => {
      const scoreA =
        (a.profit > 0 ? 30 : 0) +
        a.discipline * 0.25 +
        Math.min(a.trades / Math.max(1, a.targetTrades), 1) * 25 +
        Math.max(0, 20 - a.maxDd);
      const scoreB =
        (b.profit > 0 ? 30 : 0) +
        b.discipline * 0.25 +
        Math.min(b.trades / Math.max(1, b.targetTrades), 1) * 25 +
        Math.max(0, 20 - b.maxDd);
      return scoreB - scoreA;
    });
  }, [battleRows]);

  const battleOverallSummary = useMemo(() => {
    const activeRows = battleRows.filter((r) => String(r.market || "").trim());
    const totalProfit = activeRows.reduce(
      (sum, r) => sum + Number(r.profit || 0),
      0,
    );
    const totalTrades = activeRows.reduce(
      (sum, r) => sum + Number(r.trades || 0),
      0,
    );
    const weightedWinRate = totalTrades
      ? activeRows.reduce(
          (sum, r) => sum + Number(r.winRate || 0) * Number(r.trades || 0),
          0,
        ) / totalTrades
      : 0;
    const avgProfitFactor = activeRows.length
      ? activeRows.reduce((sum, r) => sum + Number(r.profitFactor || 0), 0) /
        activeRows.length
      : 0;
    const bestMarket = [...activeRows].sort(
      (a, b) => Number(b.profit || 0) - Number(a.profit || 0),
    )[0];
    return {
      activeRows,
      totalProfit,
      totalTrades,
      weightedWinRate,
      avgProfitFactor,
      bestMarket,
      marketCount: activeRows.length,
    };
  }, [battleRows]);

  const battleLeader = battleRankedRows[0];
  const battleRiskRows = useMemo(() => {
    return [...battleRows]
      .filter((r) => String(r.market || "").trim())
      .sort((a, b) => {
        const riskA =
          Math.max(0, Number(a.maxDd || 0)) +
          Math.max(0, 70 - Number(a.discipline || 0)) +
          (Number(a.profit || 0) < 0 ? 12 : 0);
        const riskB =
          Math.max(0, Number(b.maxDd || 0)) +
          Math.max(0, 70 - Number(b.discipline || 0)) +
          (Number(b.profit || 0) < 0 ? 12 : 0);
        return riskB - riskA;
      })
      .slice(0, 3);
  }, [battleRows]);

  const battleAiInsightLines = useMemo(() => {
    const active = battleOverallSummary.activeRows;
    const profitable = active.filter((r) => Number(r.profit || 0) > 0).length;
    const pressure = active.filter(
      (r) =>
        Number(r.maxDd || 0) >= 10 ||
        Number(r.discipline || 0) < 80 ||
        Number(r.profit || 0) < 0,
    ).length;
    const leader = battleRankedRows[0];
    const lagger = [...active].sort(
      (a, b) => Number(a.profit || 0) - Number(b.profit || 0),
    )[0];

    return [
      leader
        ? `${leader.market} is currently carrying the strongest battle score. Keep capital focus here only while drawdown stays controlled.`
        : "Waiting for enough market data to identify a clear leader.",
      `${profitable}/${active.length || 0} markets are currently profitable, with ${pressure} market${pressure === 1 ? "" : "s"} needing closer risk monitoring.`,
      lagger && Number(lagger.profit || 0) < 0
        ? `${lagger.market} is the weakest performer by net PnL. Reduce confidence until it proves recovery through clean closed trades.`
        : "No market is deeply negative by net PnL yet; continue collecting clean closed-trade data.",
    ];
  }, [battleOverallSummary.activeRows, battleRankedRows]);

  const battleSurvivalRaceRows = useMemo(() => {
    const active = battleRows.filter((m) => String(m.market || "").trim());
    const bestProfit = Math.max(
      1,
      ...active.map((m) => Math.max(0, Number(m.profit || 0))),
    );

    return active
      .map((m) => {
        const target = Math.max(1, Number(m.targetTrades || 100));
        const tradesDone = Math.max(0, Number(m.trades || 0));
        const progress = Math.min(100, (tradesDone / target) * 100);
        const remaining = Math.max(0, target - tradesDone);

        // UST Survival Race philosophy:
        // 1) number of completed trades is the main proof,
        // 2) profit comes next,
        // 3) drawdown, PF and win rate are supporting quality checks.
        const progressScore = Math.min(55, progress * 0.55); // 55% weight
        const profitScore = Math.min(
          20,
          (Math.max(0, Number(m.profit || 0)) / bestProfit) * 20,
        ); // 20% weight
        const ddScore = Math.max(
          0,
          15 - Math.max(0, Number(m.maxDd || 0)) * 0.375,
        ); // 15% weight
        const pfScore = Math.min(
          7,
          Math.max(0, Number(m.profitFactor || 0)) * 2.33,
        ); // 7% weight
        const winScore = Math.min(
          3,
          Math.max(0, Number(m.winRate || 0)) * 0.03,
        ); // 3% weight
        const survivalScore = Math.round(
          Math.max(
            0,
            Math.min(
              100,
              progressScore + profitScore + ddScore + pfScore + winScore,
            ),
          ),
        );

        const evidenceLevel =
          tradesDone >= target
            ? "UST Certified"
            : tradesDone >= 76
              ? "Elite Survivor"
              : tradesDone >= 51
                ? "Advanced Survivor"
                : tradesDone >= 26
                  ? "Proven Stability"
                  : tradesDone >= 11
                    ? "Emerging Edge"
                    : "Early Evidence";

        const status =
          tradesDone >= target &&
          Number(m.profit || 0) > 0 &&
          Number(m.maxDd || 0) <= 60
            ? "Certified"
            : Number(m.maxDd || 0) >= 40 || Number(m.profit || 0) < 0
              ? "Survival Risk"
              : tradesDone < 11
                ? "Early Evidence"
                : tradesDone < 26
                  ? "Evidence Building"
                  : Number(m.profitFactor || 0) >= 1.8 &&
                      Number(m.profit || 0) > 0
                    ? "Front Runner"
                    : "In The Race";

        return {
          ...m,
          progress,
          remaining,
          survivalScore,
          raceStatus: status,
          evidenceLevel,
        };
      })
      .sort((a, b) => {
        if (b.survivalScore !== a.survivalScore)
          return b.survivalScore - a.survivalScore;
        if (b.trades !== a.trades) return b.trades - a.trades;
        return Number(b.profit || 0) - Number(a.profit || 0);
      })
      .map((m, idx) => ({ ...m, raceRank: idx + 1 }));
  }, [battleRows]);

  const battleSurvivalSummary = useMemo(() => {
    const leader = battleSurvivalRaceRows[0];
    const avgProgress = battleSurvivalRaceRows.length
      ? battleSurvivalRaceRows.reduce((sum, r) => sum + r.progress, 0) /
        battleSurvivalRaceRows.length
      : 0;
    const certified = battleSurvivalRaceRows.filter(
      (r) => r.raceStatus === "Certified",
    ).length;
    const risk = battleSurvivalRaceRows.filter(
      (r) => r.raceStatus === "Survival Risk",
    ).length;
    return { leader, avgProgress, certified, risk };
  }, [battleSurvivalRaceRows]);

  const battleCertificationRows = useMemo(() => {
    return battleSurvivalRaceRows
      .map((m) => {
        const progress = Math.min(100, Math.max(0, Number(m.progress || 0)));
        const profitOk = Number(m.profit || 0) > 0;
        const ddOk = Number(m.maxDd || 0) <= 60;
        const pfOk = Number(m.profitFactor || 0) >= 1;
        const winOk = Number(m.winRate || 0) >= 45;
        const completed =
          Number(m.trades || 0) >= Number(m.targetTrades || 100);

        const certificationScore = Math.round(
          Math.min(
            100,
            progress * 0.4 +
              (profitOk ? 20 : 0) +
              (ddOk ? 20 : 0) +
              (pfOk ? 10 : 0) +
              (winOk ? 10 : 0),
          ),
        );

        const level =
          completed && profitOk && ddOk
            ? "UST Certified"
            : certificationScore >= 80
              ? "Gold Candidate"
              : certificationScore >= 60
                ? "Silver Candidate"
                : certificationScore >= 40
                  ? "Bronze Candidate"
                  : "Research Candidate";

        const requirements = [
          {
            label: "100 trades",
            ok: completed,
            value: `${m.trades}/${m.targetTrades}`,
          },
          {
            label: "Positive PnL",
            ok: profitOk,
            value: currency(Number(m.profit || 0)),
          },
          {
            label: "DD below 60%",
            ok: ddOk,
            value: `${fmt(Number(m.maxDd || 0))}%`,
          },
          {
            label: "PF above 1.00",
            ok: pfOk,
            value: fmt(Number(m.profitFactor || 0)),
          },
          {
            label: "WR above 45%",
            ok: winOk,
            value: `${fmt(Number(m.winRate || 0))}%`,
          },
        ];

        return {
          ...m,
          certificationScore,
          certificationLevel: level,
          requirements,
        };
      })
      .sort((a, b) => b.certificationScore - a.certificationScore);
  }, [battleSurvivalRaceRows]);

  const battleTransparencyPortal = useMemo(() => {
    const active = battleRows.filter((r) => String(r.market || "").trim());
    const markets = active.length || 1;
    const profitable = active.filter((r) => Number(r.profit || 0) > 0).length;
    const stable = active.filter((r) =>
      ["Stable", "Certified"].includes(String(r.status || "")),
    ).length;
    const totalTrades = active.reduce(
      (sum, r) => sum + Number(r.trades || 0),
      0,
    );
    const totalTarget =
      active.reduce((sum, r) => sum + Number(r.targetTrades || 100), 0) ||
      markets * 100;
    const avgDd =
      active.reduce((sum, r) => sum + Number(r.maxDd || 0), 0) / markets;
    const progressPct = Math.min(
      100,
      (totalTrades / Math.max(1, totalTarget)) * 100,
    );
    const publicScore = Math.round(
      Math.min(
        100,
        progressPct * 0.35 +
          (profitable / markets) * 25 +
          (stable / markets) * 20 +
          Math.max(0, 20 - Math.min(20, avgDd * 0.5)),
      ),
    );
    const mode =
      publicScore >= 75
        ? "Investor Ready Watchlist"
        : publicScore >= 50
          ? "Public Proof Building"
          : "Research Transparency Mode";
    const checklist = [
      {
        label: "Live market board published",
        ok: active.length >= 5,
        detail: `${active.length}/5 markets`,
      },
      {
        label: "100-trade race visible",
        ok: totalTrades > 0,
        detail: `${totalTrades}/${totalTarget} trades`,
      },
      {
        label: "Positive markets",
        ok: profitable >= Math.ceil(markets / 2),
        detail: `${profitable}/${markets}`,
      },
      {
        label: "Risk disclosed",
        ok: active.some((r) => Number(r.maxDd || 0) > 0),
        detail: `Avg DD ${fmt(avgDd)}%`,
      },
      {
        label: "Certification pathway active",
        ok: battleCertificationRows.length > 0,
        detail: `${battleCertificationRows.filter((r) => r.certificationLevel === "UST Certified").length} certified`,
      },
    ];
    return {
      publicScore,
      mode,
      checklist,
      progressPct,
      profitable,
      stable,
      markets,
      totalTrades,
      totalTarget,
      avgDd,
    };
  }, [battleRows, battleCertificationRows]);

  const battleSessionHeatmap = useMemo(() => {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
    const sessions = ["Asia", "London", "New York", "Late NY"];
    const cells: Record<
      string,
      {
        day: string;
        session: string;
        trades: number;
        profit: number;
        wins: number;
        avgR: number;
      }
    > = {};
    for (const day of days)
      for (const session of sessions)
        cells[`${day}-${session}`] = {
          day,
          session,
          trades: 0,
          profit: 0,
          wins: 0,
          avgR: 0,
        };

    for (const t of battleExplorerTrades) {
      const d = t.timestamp ? new Date(t.timestamp) : null;
      if (!d || Number.isNaN(d.getTime())) continue;
      const day = days[(d.getDay() + 6) % 7];
      if (!day) continue;
      const session = sessions.includes(t.session) ? t.session : "Unknown";
      if (!sessions.includes(session)) continue;
      const key = `${day}-${session}`;
      const cell = cells[key];
      cell.trades += 1;
      cell.profit = Number((cell.profit + Number(t.pnl || 0)).toFixed(2));
      cell.wins += Number(t.pnl || 0) > 0 ? 1 : 0;
      cell.avgR = Number(
        (
          (cell.avgR * (cell.trades - 1) + Number(t.r || 0)) /
          cell.trades
        ).toFixed(2),
      );
    }

    const populated = Object.values(cells).filter((c) => c.trades > 0);
    const best = populated.length
      ? [...populated].sort((a, b) => b.profit - a.profit)[0]
      : null;
    const worst = populated.length
      ? [...populated].sort((a, b) => a.profit - b.profit)[0]
      : null;
    return { days, sessions, cells, best, worst };
  }, [battleExplorerTrades]);

  const exportBattleBoardPdf = useCallback(() => {
    if (typeof window === "undefined") return;

    const esc = (value: unknown) =>
      String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    const reportDate = new Date().toLocaleString();
    const periodText = `${battlePeriodStart || "Start"} → ${battlePeriodEnd || "Today"}`;
    const selectedMarket =
      battleRows.find((r) => r.id === battleExplorerMarketId) || battleRows[0];
    const totalProfit = battleRows.reduce(
      (sum, r) => sum + Number(r.profit || 0),
      0,
    );
    const totalTrades = battleRows.reduce(
      (sum, r) => sum + Number(r.trades || 0),
      0,
    );
    const avgWinRate = battleRows.length
      ? battleRows.reduce((sum, r) => sum + Number(r.winRate || 0), 0) /
        battleRows.length
      : 0;
    const avgDd = battleRows.length
      ? battleRows.reduce((sum, r) => sum + Number(r.maxDd || 0), 0) /
        battleRows.length
      : 0;

    const marketRows = battleRankedRows
      .map(
        (m, idx) => `
      <tr>
        <td><strong>#${idx + 1} ${esc(m.market)}</strong></td>
        <td>${esc(m.trades)}/${esc(m.targetTrades)}</td>
        <td class="${m.profit >= 0 ? "positive" : "negative"}">${esc(currency(m.profit))}</td>
        <td>${esc(fmt(m.winRate))}%</td>
        <td>${esc(fmt(m.avgR))}R</td>
        <td>${esc(fmt(m.profitFactor))}</td>
        <td>${esc(fmt(m.maxDd))}%</td>
        <td>${esc(m.discipline)}/100</td>
        <td><span class="pill">${esc(m.status)}</span></td>
      </tr>`,
      )
      .join("");

    const notesRows = battleRankedRows
      .map(
        (m) => `
      <div class="note-card">
        <div class="note-title">${esc(m.market)} Weekly Read</div>
        <div>${esc(m.notes || "No notes published yet.")}</div>
      </div>`,
      )
      .join("");

    const gradeRows = (battleGradeStats.length ? battleGradeStats : [])
      .map(
        (g) =>
          `<tr><td><strong>${esc(g.label)}</strong></td><td>${esc(g.trades)}</td><td class="${g.profit >= 0 ? "positive" : "negative"}">${esc(currency(g.profit))}</td><td>${esc(fmt(g.winRate))}%</td><td>${esc(fmt(g.profitFactor))}</td><td>${esc(fmt(g.avgR))}R</td></tr>`,
      )
      .join("");

    const sessionRows = (battleSessionStats.length ? battleSessionStats : [])
      .map(
        (g) =>
          `<tr><td><strong>${esc(g.label)}</strong></td><td>${esc(g.trades)}</td><td class="${g.profit >= 0 ? "positive" : "negative"}">${esc(currency(g.profit))}</td><td>${esc(fmt(g.winRate))}%</td><td>${esc(fmt(g.profitFactor))}</td><td>${esc(fmt(g.avgR))}R</td></tr>`,
      )
      .join("");

    const survivalRows = battleSurvivalRaceRows
      .map(
        (m) =>
          `<tr><td><strong>#${esc(m.raceRank)} ${esc(m.market)}</strong></td><td>${esc(m.trades)}/${esc(m.targetTrades)}</td><td>${esc(fmt(m.progress))}%</td><td>${esc(m.survivalScore)}/100</td><td>${esc(m.evidenceLevel || "Early Evidence")}</td><td>${esc(m.raceStatus)}</td><td class="${m.profit >= 0 ? "positive" : "negative"}">${esc(currency(m.profit))}</td></tr>`,
      )
      .join("");

    const heatmapRows = battleSessionHeatmap.sessions
      .map(
        (session) => `
      <tr><td><strong>${esc(session)}</strong></td>${battleSessionHeatmap.days
        .map((day) => {
          const cell = battleSessionHeatmap.cells[`${day}-${session}`];
          return `<td class="${cell?.profit >= 0 ? "positive" : "negative"}">${cell?.trades ? `${esc(currency(cell.profit))}<br/><small>${esc(cell.trades)}T • WR ${esc(fmt((cell.wins / cell.trades) * 100))}%</small>` : "—"}</td>`;
        })
        .join("")}</tr>`,
      )
      .join("");

    const tradeRowsHtml = battleExplorerTrades
      .slice(0, 60)
      .map(
        (t) => `
      <tr>
        <td>${esc(t.timestamp ? new Date(t.timestamp).toLocaleString() : "-")}</td>
        <td>${esc(t.session)}</td>
        <td><strong>${esc(t.setupGrade)}</strong></td>
        <td>${esc(t.side)}</td>
        <td>${esc(t.symbol)}</td>
        <td>${esc(t.result)}</td>
        <td class="${t.pnl >= 0 ? "positive" : "negative"}">${esc(currency(t.pnl))}</td>
        <td>${esc(fmt(t.r))}R</td>
      </tr>`,
      )
      .join("");

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>UST Markets Battle Board PDF Report</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111827; background: #ffffff; }
    .cover { border: 2px solid #D4AF37; border-radius: 22px; padding: 22px; background: linear-gradient(135deg, #050814, #0B1220 62%, #111827); color: white; }
    .brand { color: #F6C945; font-size: 12px; font-weight: 900; letter-spacing: 0.24em; text-transform: uppercase; }
    h1 { margin: 8px 0 8px; font-size: 30px; line-height: 1.05; }
    h2 { margin: 22px 0 10px; font-size: 18px; color: #0f172a; }
    .subtitle { max-width: 760px; color: #cbd5e1; line-height: 1.5; font-size: 13px; }
    .meta { margin-top: 14px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .meta-card { border: 1px solid rgba(212,175,55,.45); border-radius: 16px; padding: 10px; background: rgba(0,0,0,.24); }
    .meta-label { color: #94a3b8; font-size: 10px; text-transform: uppercase; font-weight: 800; }
    .meta-value { margin-top: 4px; color: #fff; font-size: 15px; font-weight: 900; }
    .summary { margin-top: 14px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .summary-card { border: 1px solid #e5e7eb; border-radius: 16px; padding: 12px; background: #f8fafc; }
    .summary-label { color: #64748b; font-size: 10px; text-transform: uppercase; font-weight: 900; }
    .summary-value { margin-top: 6px; font-size: 18px; font-weight: 900; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
    th { background: #0B1220; color: #F6C945; padding: 8px; text-align: left; text-transform: uppercase; font-size: 9px; letter-spacing: .06em; }
    td { border-bottom: 1px solid #e5e7eb; padding: 8px; vertical-align: top; }
    .positive { color: #047857; font-weight: 900; }
    .negative { color: #be123c; font-weight: 900; }
    .pill { display: inline-block; border: 1px solid #D4AF37; border-radius: 999px; padding: 3px 7px; font-weight: 900; font-size: 9px; background: #fffbeb; color: #78350f; }
    .notes-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 8px; }
    .note-card { border: 1px solid #e5e7eb; border-radius: 14px; padding: 10px; background: #f8fafc; font-size: 11px; line-height: 1.45; }
    .note-title { color: #92400e; font-weight: 900; margin-bottom: 5px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .section { break-inside: avoid; }
    .footer { margin-top: 18px; padding-top: 10px; border-top: 1px solid #e5e7eb; color: #64748b; font-size: 10px; display: flex; justify-content: space-between; }
    @media print { .no-print { display: none; } body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
  </style>
</head>
<body>
  <section class="cover">
    <div class="brand">Ultimate Scalper Tool • UST Research Lab</div>
    <h1>Markets Battle Board Report</h1>
    <div class="subtitle">Professional PDF export for sharing the weekly UST market research board with investors, followers and trading students. The report focuses on survival, discipline, drawdown control and repeatable performance.</div>
    <div class="meta">
      <div class="meta-card"><div class="meta-label">Period</div><div class="meta-value">${esc(periodText)}</div></div>
      <div class="meta-card"><div class="meta-label">Last Published</div><div class="meta-value">${esc(battleUpdatedAt || "Not published yet")}</div></div>
      <div class="meta-card"><div class="meta-label">Exported</div><div class="meta-value">${esc(reportDate)}</div></div>
    </div>
  </section>

  <div class="summary">
    <div class="summary-card"><div class="summary-label">Total Profit</div><div class="summary-value ${totalProfit >= 0 ? "positive" : "negative"}">${esc(currency(totalProfit))}</div></div>
    <div class="summary-card"><div class="summary-label">Total Trades</div><div class="summary-value">${esc(totalTrades)}</div></div>
    <div class="summary-card"><div class="summary-label">Average Win Rate</div><div class="summary-value">${esc(fmt(avgWinRate))}%</div></div>
    <div class="summary-card"><div class="summary-label">Average Drawdown</div><div class="summary-value">${esc(fmt(avgDd))}%</div></div>
  </div>

  <section class="section">
    <h2>Detailed Market Stats</h2>
    <table><thead><tr><th>Market</th><th>Trades</th><th>Profit</th><th>Win %</th><th>Avg R</th><th>PF</th><th>DD %</th><th>Health</th><th>Status</th></tr></thead><tbody>${marketRows}</tbody></table>
  </section>

  <section class="section">
    <h2>Weekly Reads</h2>
    <div class="notes-grid">${notesRows}</div>
  </section>

  <section class="section">
    <h2>100 Trade Survival Race</h2>
    <table><thead><tr><th>Rank</th><th>Trades</th><th>Progress</th><th>Survival Score</th><th>Evidence Level</th><th>Race Status</th><th>Profit</th></tr></thead><tbody>${survivalRows || `<tr><td colspan="7">No survival race data loaded yet.</td></tr>`}</tbody></table>
  </section>

  <section class="section">
    <h2>Session Heatmap${selectedMarket ? ` • ${esc(selectedMarket.market)}` : ""}</h2>
    <table><thead><tr><th>Session</th>${battleSessionHeatmap.days.map((day) => `<th>${esc(day)}</th>`).join("")}</tr></thead><tbody>${heatmapRows || `<tr><td colspan="7">No heatmap data loaded yet.</td></tr>`}</tbody></table>
  </section>

  <section class="section two-col">
    <div>
      <h2>Setup Grade Analytics${selectedMarket ? ` • ${esc(selectedMarket.market)}` : ""}</h2>
      <table><thead><tr><th>Grade</th><th>Trades</th><th>Profit</th><th>Win %</th><th>PF</th><th>Avg R</th></tr></thead><tbody>${gradeRows || `<tr><td colspan="7">No setup grade data loaded yet.</td></tr>`}</tbody></table>
    </div>
    <div>
      <h2>Session Intelligence${selectedMarket ? ` • ${esc(selectedMarket.market)}` : ""}</h2>
      <table><thead><tr><th>Session</th><th>Trades</th><th>Profit</th><th>Win %</th><th>PF</th><th>Avg R</th></tr></thead><tbody>${sessionRows || `<tr><td colspan="7">No session data loaded yet.</td></tr>`}</tbody></table>
    </div>
  </section>

  <section class="section">
    <h2>Recent Closed Trades${selectedMarket ? ` • ${esc(selectedMarket.market)}` : ""}</h2>
    <table><thead><tr><th>Time</th><th>Session</th><th>Grade</th><th>Side</th><th>Symbol</th><th>Result</th><th>Profit</th><th>R</th></tr></thead><tbody>${tradeRowsHtml || `<tr><td colspan="8">No recent trades loaded yet.</td></tr>`}</tbody></table>
  </section>

  <div class="footer"><span>UST PDF Export</span><span>Generated from the live Battle Board</span></div>
  <script>window.onload = () => { window.focus(); window.print(); };</script>
</body>
</html>`;

    const printWindow = window.open("", "_blank", "width=1100,height=800");
    if (!printWindow) {
      push({
        title: "PDF export blocked",
        desc: "Please allow pop-ups for this site, then try Export PDF again.",
      });
      return;
    }
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  }, [
    battleRows,
    battleRankedRows,
    battleGradeStats,
    battleSessionStats,
    battleExplorerTrades,
    battleExplorerMarketId,
    battlePeriodStart,
    battlePeriodEnd,
    battleUpdatedAt,
    push,
  ]);

  /* Derived */
  const tradeRows = useMemo(
    () =>
      trades
        .map((t) => ({
          ...t,
          kind: (t.kind ?? "trade") as "trade" | "withdrawal" | "deposit",
        }))
        .filter((t) => t.kind === "trade"),
    [trades],
  );

  const withdrawalRows = useMemo(
    () =>
      trades
        .map((t) => ({
          ...t,
          kind: (t.kind ?? "trade") as "trade" | "withdrawal" | "deposit",
        }))
        .filter((t) => t.kind === "withdrawal"),
    [trades],
  );

  const depositRows = useMemo(
    () =>
      trades
        .map((t) => ({
          ...t,
          kind: (t.kind ?? "trade") as "trade" | "withdrawal" | "deposit",
        }))
        .filter((t) => t.kind === "deposit"),
    [trades],
  );

  const totalTradePnlAllTime = useMemo(
    () => tradeRows.reduce((acc, t) => acc + (t.pnl || 0), 0),
    [tradeRows],
  );

  const totalWithdrawnAllTime = useMemo(
    () => withdrawalRows.reduce((acc, w) => acc + (w.amount || 0), 0),
    [withdrawalRows],
  );

  const totalDepositedAllTime = useMemo(
    () => depositRows.reduce((acc, d) => acc + (d.amount || 0), 0),
    [depositRows],
  );

  // Equity = starting capital + deposits + trading PnL - withdrawals
  const equity = useMemo(
    () => startBalance + totalDepositedAllTime + totalTradePnlAllTime - totalWithdrawnAllTime,
    [startBalance, totalDepositedAllTime, totalTradePnlAllTime, totalWithdrawnAllTime],
  );

  // Monthly withdrawals / deposits (current month)
  const monthlyWithdrawn = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const start = new Date(y, m, 1, 0, 0, 0, 0).getTime();
    const end = new Date(y, m + 1, 1, 0, 0, 0, 0).getTime();
    return withdrawalRows
      .filter((w) => (w.ts || 0) >= start && (w.ts || 0) < end)
      .reduce((acc, w) => acc + (w.amount || 0), 0);
  }, [withdrawalRows]);

  const monthlyDeposited = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const start = new Date(y, m, 1, 0, 0, 0, 0).getTime();
    const end = new Date(y, m + 1, 1, 0, 0, 0, 0).getTime();
    return depositRows
      .filter((d) => (d.ts || 0) >= start && (d.ts || 0) < end)
      .reduce((acc, d) => acc + (d.amount || 0), 0);
  }, [depositRows]);
  /* === Guardrails (derived; checklist-only, read-only) === */
  const realizedProfit = useMemo(
    () => Math.max(0, equity - startBalance),
    [equity, startBalance],
  );
  const realizedProfitPct = useMemo(
    () => (startBalance ? (realizedProfit / startBalance) * 100 : 0),
    [realizedProfit, startBalance],
  );
  const profitOnlyMode = useMemo(
    () => realizedProfitPct >= (thresholdPct || 30),
    [realizedProfitPct, thresholdPct],
  );

  // Giveback lock from Checklist "Giveback Stop %"
  const givebackLockAmt = useMemo(
    () => (realizedProfit > 0 ? (givebackPct / 100) * realizedProfit : 0),
    [givebackPct, realizedProfit],
  );

  // Session guard = stricter of profit/4 and giveback lock (ignore giveback if 0%)
  const maxSessionLossGuard = useMemo(() => {
    const profitQuarter = realizedProfit / 4;
    const givebackGuard =
      givebackPct > 0 ? givebackLockAmt : Number.POSITIVE_INFINITY;
    return Math.min(profitQuarter, givebackGuard);
  }, [realizedProfit, givebackPct, givebackLockAmt]);

  // Effective cap = min(daily maxLoss, session guard)
  const effectiveLossCap = useMemo(() => {
    const dailyCap =
      maxLoss && maxLoss > 0 ? maxLoss : Number.POSITIVE_INFINITY;
    return Math.min(dailyCap, maxSessionLossGuard);
  }, [maxLoss, maxSessionLossGuard]);

  // Smart integrated planning risk guidance
  const planningMonthlyProgress = useMemo(() => {
    const now = new Date();
    return tradeRows
      .filter((t) => t.ts && isSameMonth(new Date(t.ts), now))
      .reduce((a, t) => a + (t.pnl || 0), 0);
  }, [tradeRows]);
  const remainingMonthlyTarget = useMemo(
    () => Math.max(0, monthlyCostTarget - planningMonthlyProgress),
    [monthlyCostTarget, planningMonthlyProgress],
  );
  const requiredDailyTarget = useMemo(
    () => remainingMonthlyTarget / Math.max(1, remainingTradingDaysThisMonth),
    [remainingMonthlyTarget, remainingTradingDaysThisMonth],
  );

  // Target risk answers: "what % should I risk per trade to reach my planned daily target?"
  const targetRiskAmountPerTrade = useMemo(() => {
    const tradesPerDay = Math.max(1, Number(plannedTradesPerDay) || 1);
    const rewardR = Math.max(0.1, Number(plannedRewardR) || 1);
    return requiredDailyTarget > 0 ? requiredDailyTarget / (tradesPerDay * rewardR) : 0;
  }, [requiredDailyTarget, plannedTradesPerDay, plannedRewardR]);

  const targetRiskPct = useMemo(
    () => (equity > 0 ? (targetRiskAmountPerTrade / equity) * 100 : 0),
    [targetRiskAmountPerTrade, equity],
  );

  // Per-trade protection budget so 6 losses == giveback. This remains the safety ceiling.
  const sixLossBudget = useMemo(
    () => (givebackLockAmt > 0 ? givebackLockAmt / 6 : 0),
    [givebackLockAmt],
  );
  const givebackRiskPct = useMemo(
    () => (equity > 0 ? (sixLossBudget / equity) * 100 : 0),
    [sixLossBudget, equity],
  );

  // Final smart recommendation integrates Planning Page + giveback safety.
  // If profit-only/giveback is active, UST will not recommend more than the giveback-safe risk.
  const recommendedRiskPct = useMemo(() => {
    const target = Number.isFinite(targetRiskPct) ? Math.max(0, targetRiskPct) : 0;
    const safety = Number.isFinite(givebackRiskPct) ? Math.max(0, givebackRiskPct) : 0;
    if (target > 0 && safety > 0) return Math.min(target, safety);
    if (target > 0) return target;
    return safety;
  }, [targetRiskPct, givebackRiskPct]);

  const smartRiskAmount = useMemo(
    () => (equity * recommendedRiskPct) / 100,
    [equity, recommendedRiskPct],
  );

  const riskAmount = useMemo(() => (equity * riskPct) / 100, [equity, riskPct]);
  const growthCapital=useMemo(()=>growthBase(startBalance,depositRows),[startBalance,depositRows]);
  const allTimeGrowthPct = growthCapital
    ? (totalTradePnlAllTime / growthCapital) * 100
    : 0;

  const sessionTrades = useMemo(
    () =>
      tradeRows.filter((t) => !sessionId || (t.ts || 0) >= Number(sessionId)),
    [tradeRows, sessionId],
  );

  const currentRuleBadges = useMemo(
    () =>
      computeRuleBadges({
        lockOnHit,
        maxLoss,
        locked,
        profitOnlyMode,
        riskPct,
        recommendedRiskPct,
      }),
    [lockOnHit, maxLoss, locked, profitOnlyMode, riskPct, recommendedRiskPct],
  );

  // PnL for the current session trades
  const pnl = useMemo(
    () => sessionTrades.reduce((a, t) => a + (t.pnl || 0), 0),
    [sessionTrades],
  );

  const historyDays = useMemo(() => ustDays(tradeRows), [tradeRows]);
  const [localDate, setLocalDate] = useState(() => ymdLocal(new Date()));
  useEffect(() => {
    const refresh = () => setLocalDate(ymdLocal(new Date()));
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const completedDays = useMemo(() => historyDays.filter(d => d.key < localDate), [historyDays, localDate]);

  const cashHistory = useMemo(() => [...depositRows,...withdrawalRows], [depositRows,withdrawalRows]);
  const reviewKey=storageKey("ust-review-v1");
  const [manualReviews,setReviews]=useState<UstReviews>({});
  const brokerDays=useBrokerDays(storageKey("ust-cockpit-days-v3"));
  const lastBrokerDay=Object.keys(brokerDays).sort().pop() || "";
  const brokerDate=lastBrokerDay && Math.abs(Date.parse(lastBrokerDay)-Date.parse(localDate))<=86400000 ? lastBrokerDay : localDate;
  const reviews=useMemo(()=>{
    const out={...manualReviews};
    for(const [key,f] of Object.entries(brokerDays))out[key]=mergeReview(manualReviews[key],f,key<lastBrokerDay);
    return out;
  },[manualReviews,brokerDays,lastBrokerDay]);
  const [reviewError,setReviewError]=useState(false);
  const [chosenDay,chooseDay]=useState("");
  const reviewDay=chosenDay || brokerDate;
  useEffect(()=>{
    try {
      const data=JSON.parse(localStorage.getItem(reviewKey) || "{}");
      if(data && typeof data==="object" && !Array.isArray(data))setReviews(data);
    } catch {setReviewError(true);}
  },[reviewKey]);
  function saveReview(next:UstReview){
    const updated={...manualReviews,[reviewDay]:{...next,basis:JSON.stringify(brokerDays[reviewDay])}};
    setReviews(updated);
    try {localStorage.setItem(reviewKey,JSON.stringify(updated));setReviewError(false);}
    catch {setReviewError(true);}
  }
  const review=reviews[reviewDay] ?? {};
  const disciplineScore=reviewResult(review).score;
  const disciplineText=disciplineScore===null?(review.setups===0?"No setups":"Pending"):`${disciplineScore}/100`;
  const disciplineHint=disciplineScore===null?"Daily review · "+reviewDay:disciplineLabel(disciplineScore)+" · "+reviewDay;
  const reviewForm=<ReviewPanel facts={brokerDays[reviewDay]} day={reviewDay} review={review} changeDay={key=>chooseDay(key===brokerDate?"":key)} update={saveReview} storageError={reviewError} />;
  const cue=reviewDay===brokerDate ? brokerDays[reviewDay]?.lock===2?"MT5 protection lock. No new setups.":reviewCue(review) : "Reviewing "+reviewDay+". Check the current broker day and setup count in MT5.";
  // === Trading history view: dashboard + coach use all journal trades, not sessions ===
  const hasSessionActivity = useMemo(() => {
    return tradeRows.length > 0 || Math.abs(totalTradePnlAllTime) > 0.0000001;
  }, [tradeRows.length, totalTradePnlAllTime]);
  const closed = tradeRows.length;
  const wins = tradeRows.filter((t) => (t.pnl || 0) > 0).length;
  const losses = tradeRows.filter((t) => (t.pnl || 0) < 0).length;
  const bes = tradeRows.filter((t) => (t.pnl || 0) === 0).length;
  const winRate = closed ? (wins / closed) * 100 : 0;

  // session % base = startBalance + pnl from trades BEFORE sessionId
  const priorPnl = useMemo(() => {
    if (!sessionId) return 0;
    return trades
      .filter((t) => (t.ts || 0) < Number(sessionId))
      .reduce((a, t) => a + (t.pnl || 0), 0);
  }, [trades, sessionId]);
  const sessionBaseEquity = startBalance + priorPnl;
  const sessionPct = formatPct(pnl, sessionBaseEquity);

  const today = new Date();
  const todayKey = ymdLocal(today);
  const todayTradePnl = useMemo(
    () =>
      tradeRows
        .filter((t) => t.ts && ymdLocal(new Date(t.ts)) === todayKey)
        .reduce((a, t) => a + (t.pnl || 0), 0),
    [tradeRows, todayKey],
  );

  // Performance Summary should use ALL journal trades, not only today's/session trades.
  const performanceSummary = useMemo(() => {
    const dailyPnls = new Map<string, number>();
    let grossProfit = 0;
    let grossLoss = 0;

    for (const t of tradeRows) {
      const value = Number(t.pnl || 0);
      if (value > 0) grossProfit += value;
      if (value < 0) grossLoss += Math.abs(value);

      const key = t.ts ? ymdLocal(new Date(t.ts)) : "Unknown";
      dailyPnls.set(key, (dailyPnls.get(key) || 0) + value);
    }

    const days = Array.from(dailyPnls.values());
    const bestDay = days.length ? Math.max(...days) : 0;
    const worstDay = days.length ? Math.min(...days) : 0;
    const averageDailyPnl = days.length
      ? days.reduce((sum, value) => sum + value, 0) / days.length
      : 0;
    const profitFactor =
      grossLoss > 0
        ? grossProfit / grossLoss
        : grossProfit > 0
          ? grossProfit
          : 0;

    return { bestDay, worstDay, averageDailyPnl, profitFactor };
  }, [tradeRows]);

  // Lock when max-loss hit
  useEffect(() => {
    if (!lockOnHit || maxLoss <= 0) return;
    if (todayTradePnl <= -Math.abs(maxLoss) && !locked) {
      setLocked(true);
      push({
        title: "Trading locked for today",
        desc: `Daily max loss (${journalMoney(maxLoss)}) reached.`,
      });
    }
  }, [todayTradePnl, maxLoss, lockOnHit, locked, setLocked, push, journalMoney]);

  // Auto-unlock at local midnight
  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(now);
    nextMidnight.setDate(now.getDate() + 1);
    nextMidnight.setHours(0, 0, 0, 0);
    const ms = Math.max(100, nextMidnight.getTime() - now.getTime());
    const t = setTimeout(() => {
      setLocked(false);
      push({ title: "New day", desc: "Trading unlocked." });
    }, ms);
    return () => clearTimeout(t);
  }, [setLocked, push, todayKey]);

  function resetDailyLock() {
    setLocked(false);
    push({ title: "Lock reset", desc: "Trading unlocked for today." });
  }

  const weeklyProgress = useMemo(
    () =>
      tradeRows
        .filter((t) => t.ts && isSameISOWeek(new Date(t.ts), today))
        .reduce((a, t) => a + (t.pnl || 0), 0),
    [tradeRows, today],
  );
  const monthlyProgress = useMemo(
    () =>
      tradeRows
        .filter((t) => t.ts && isSameMonth(new Date(t.ts), today))
        .reduce((a, t) => a + (t.pnl || 0), 0),
    [tradeRows, today],
  );

  const recentDashboardTrades = useMemo(
    () =>
      [...tradeRows]
        .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0))
        .slice(0, 5),
    [tradeRows],
  );

  // Badge progress now uses total journal trades, not sessions.
  // Withdrawals are excluded because tradeRows only contains real trades.
  const badgeTradeCount = useMemo(() => tradeRows.length, [tradeRows]);

  const [badge, setBadge] = useState<{
    name: string;
    imagePath: string;
  } | null>(null);
  useEffect(() => {
    const s = badgeTradeCount;
    if (s >= 200)
      setBadge({
        name: "Legendary • 200 Trades Proven",
        imagePath: "/badges/legendary.png",
      });
    else if (s >= 150)
      setBadge({
        name: "Elite • 150 Trades Logged",
        imagePath: "/badges/elite.png",
      });
    else if (s >= 100)
      setBadge({
        name: "Diamond • 100 Trades Logged",
        imagePath: "/badges/diamond.png",
      });
    else if (s >= 75)
      setBadge({
        name: "Platinum • 75 Trades Logged",
        imagePath: "/badges/platinum.png",
      });
    else if (s >= 50)
      setBadge({
        name: "Gold • 50 Trades Logged",
        imagePath: "/badges/gold.png",
      });
    else if (s >= 25)
      setBadge({
        name: "Silver • 25 Trades Survived",
        imagePath: "/badges/silver.png",
      });
    else setBadge(null);
  }, [badgeTradeCount]);

  const equitySeries = useMemo(() => {
    // Dashboard curve = trading progress curve. Cash movements are excluded so withdrawals
    // do not punish the visual performance path. True account equity is still shown in cards.
    const sorted = [...tradeRows].sort((a, b) => (a.ts || 0) - (b.ts || 0));
    const pts: { t: string; equity: number }[] = [];
    let running = startBalance;
    if (sorted.length)
      pts.push({
        t: new Date(sorted[0].ts || Date.now()).toLocaleTimeString(),
        equity: running,
      });
    sorted.forEach((tr) => {
      running += tr.pnl || 0;
      pts.push({
        t: new Date(tr.ts || Date.now()).toLocaleTimeString(),
        equity: Number(running.toFixed(2)),
      });
    });
    if (!pts.length) pts.push({ t: "Start", equity: startBalance });
    return pts;
  }, [tradeRows, startBalance]);

  /* Trades helpers */
  function addTrade(
    t: Omit<TradeRow, "id" | "ts"> & Partial<Pick<TradeRow, "source">>,
  ) {
    if (locked && lockOnHit) return;

    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const row: TradeRow = {
      id,
      ts: Date.now(),
      kind: (t.kind ?? "trade") as "trade" | "withdrawal" | "deposit",
      // default to manual if not provided
      source: t.source ?? "manual",
      ...t,
    };

    setTrades((prev) => [row, ...prev]);
  }

  function addTradesBulk(rows: TradeRow[]) {
    if (!rows.length) return;

    setTrades((prev) => {
      const existingKeys = new Set(prev.map(tradeUniqueKey));
      const accepted: TradeRow[] = [];
      let blocked = 0;

      for (const r of rows) {
        const row = {
          ...r,
          kind: (r.kind ?? "trade") as "trade" | "withdrawal" | "deposit",
          source: r.source ?? "auto",
        };
        const key = tradeUniqueKey(row);
        if (existingKeys.has(key)) {
          blocked++;
          continue;
        }
        existingKeys.add(key);
        accepted.push(row);
      }

      if (blocked > 0) {
        try {
          localStorage.setItem(
            storageKey("ust:lastDuplicateBlocked"),
            JSON.stringify(blocked),
          );
        } catch {}
      }

      const incoming = new Map(rows.filter(r=>r.extId?.startsWith("mt5|")).map(r=>[r.extId,r] as const));
      let changed = false;
      const refreshed = prev.map(t=>{
        const r = incoming.get(t.extId);
        if(!r || r.pnl===t.pnl) return t;
        changed=true;
        return {...t,pnl:r.pnl};
      });
      return accepted.length ? [...accepted, ...refreshed] : changed ? refreshed : prev;
    });
  }

  function removeDuplicateTrades() {
    const result = dedupeTrades(trades);
    if (result.removed > 0) {
      setTrades(result.unique);
    }

    try {
      localStorage.setItem(
        storageKey("ust:lastDuplicateBlocked"),
        JSON.stringify(result.removed),
      );
    } catch {}

    push({
      title: result.removed ? "Duplicates removed" : "No duplicates found",
      desc: result.removed
        ? `${result.removed} duplicate trade${result.removed === 1 ? "" : "s"} removed from the journal.`
        : "Your journal is already clean.",
    });
  }

  function deleteTrade(id: string) {
    setTrades(trades.filter((t) => t.id !== id));
  }
  function newSessionId() {
    const ts = String(Date.now());
    setSessionId(ts);
    const raw = localStorage.getItem(storageKey("ust-session-history"));
    const hist: string[] = raw ? JSON.parse(raw) : [];
    if (!hist.includes(ts)) {
      hist.push(ts);
      localStorage.setItem(storageKey("ust-session-history"), JSON.stringify(hist));
    }
    return ts;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-3 px-3 pb-24 pt-3 sm:px-4 sm:py-6">
      {/* Header */}
      <div className="rounded-3xl border border-[#D4AF37]/20 bg-[radial-gradient(circle_at_top_left,rgba(212,175,55,0.12),transparent_35%),rgba(2,6,23,0.86)] p-3 shadow-xl shadow-black/25 backdrop-blur md:border-0 md:bg-transparent md:p-0 md:shadow-none">
        {/* Desktop: full premium header restored */}
        <div className="hidden items-center justify-between gap-4 md:flex">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/ust-logo.png"
              alt="Ultimate Scalper Tool"
              className="h-10 w-auto shrink-0 select-none lg:h-12"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="truncate text-2xl font-black tracking-tight bg-gradient-to-b from-yellow-200 via-yellow-400 to-amber-700 bg-clip-text text-transparent drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)] [text-shadow:0_0_18px_rgba(212,175,55,0.25)] lg:text-3xl">
                  Ultimate Scalper Tool
                </h1>
                <span className="text-xl font-semibold text-slate-100 lg:text-2xl">
                  Strategy Console
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                    locked && lockOnHit
                      ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                      : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${locked && lockOnHit ? "bg-rose-500" : "bg-emerald-500"}`}
                  />
                  {locked && lockOnHit ? "Locked" : "Active"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <DashboardSyncButton addTradesBulkFn={addTradesBulk} />
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveTab("battle")}
              className="rounded-xl border-slate-700/80 bg-slate-950/50 px-4 py-2 text-sm font-bold text-slate-100 hover:border-[#D4AF37]/70 hover:bg-slate-900"
            >
              <BarChart3 className="mr-2 h-4 w-4 text-[#F6C945]" />
              Leaderboards
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => { await supabase.auth.signOut(); }}
              className="rounded-xl border-[#D4AF37]/50 bg-slate-950/50 px-4 py-2 text-sm font-bold text-slate-100 hover:bg-[#D4AF37] hover:text-black"
            >
              Sign Out
            </Button>
          </div>
        </div>

        {/* Mobile: compact command header so the Trading Command Centre appears immediately */}
        <div className="space-y-2 md:hidden">
          <div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-2">
            <img
              src="/ust-logo.png"
              alt="Ultimate Scalper Tool"
              className="h-7 w-auto shrink-0 select-none"
            />
            <h1 className="min-w-0 whitespace-nowrap text-[15px] font-extrabold leading-tight tracking-tight bg-gradient-to-b from-yellow-200 via-yellow-400 to-amber-700 bg-clip-text text-transparent drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)] [text-shadow:0_0_14px_rgba(212,175,55,0.3)]">
              UST Strategy Console
            </h1>
            <div className="scale-80 origin-center">
              </div>
            <span
              className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold ${
                locked && lockOnHit
                  ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                  : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
              }`}
              title={
                locked && lockOnHit
                  ? "Trading locked for today (max loss hit)"
                  : "Active"
              }
            >
              <span
                className={`h-2 w-2 rounded-full ${locked && lockOnHit ? "bg-rose-500" : "bg-emerald-500"}`}
              />
              {locked && lockOnHit ? "Locked" : "Active"}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        {/* Primary navigation — compact mock-style desktop + mobile */}
        <div className="mb-4 hidden space-y-3 md:block">
          {/* Desktop: clean compact two-line nav, no stretched empty buttons */}
          <div className="space-y-3">
            <TabsList className="flex h-auto w-full flex-wrap items-center gap-2 bg-transparent p-0">
              <TabsTrigger
                value="dashboard"
                className="rounded-xl border border-slate-700/80 px-4 py-2 text-sm font-bold data-[state=active]:border-[#D4AF37] data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black"
              >
                <Home className="mr-2 h-4 w-4" /> Dashboard
              </TabsTrigger>
              <TabsTrigger
                value="analytics"
                className="rounded-xl border border-slate-700/80 px-4 py-2 text-sm font-semibold data-[state=active]:border-[#D4AF37] data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black"
              >
                <BarChart3 className="mr-2 h-4 w-4" /> Analytics
              </TabsTrigger>
              <TabsTrigger
                value="battle"
                className="rounded-xl border border-slate-700/80 px-4 py-2 text-sm font-semibold data-[state=active]:border-[#D4AF37] data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black"
              >
                <Target className="mr-2 h-4 w-4" /> Battle Board
              </TabsTrigger>
              <TabsTrigger
                value="risk-deriv"
                className="rounded-xl border border-slate-700/80 px-4 py-2 text-sm font-semibold data-[state=active]:border-[#D4AF37] data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black"
              >
                <Calculator className="mr-2 h-4 w-4" /> Risk Calculator
              </TabsTrigger>
              <TabsTrigger
                value="journal"
                className="rounded-xl border border-slate-700/80 px-4 py-2 text-sm font-semibold data-[state=active]:border-[#D4AF37] data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black"
              >
                <BookOpen className="mr-2 h-4 w-4" /> Trade Journal
              </TabsTrigger>
              <TabsTrigger
                value="calendar"
                className="rounded-xl border border-slate-700/80 px-4 py-2 text-sm font-semibold data-[state=active]:border-[#D4AF37] data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black"
              >
                <CalendarDays className="mr-2 h-4 w-4" /> Calendar
              </TabsTrigger>
              <TabsTrigger
                value="asetups"
                className="rounded-xl border border-slate-700/80 px-4 py-2 text-sm font-semibold data-[state=active]:border-[#D4AF37] data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black"
              >
                <Target className="mr-2 h-4 w-4" /> Planning
              </TabsTrigger>
              <TabsTrigger
                value="checklist"
                className="rounded-xl border border-slate-700/80 px-4 py-2 text-sm font-semibold data-[state=active]:border-[#D4AF37] data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black"
              >
                <ClipboardCheck className="mr-2 h-4 w-4" /> Checklist
              </TabsTrigger>
            </TabsList>
          </div>
          {/* Mobile navigation moved into the compact Menu above so the dashboard starts higher. */}
        </div>

        {/* UST MARKETS BATTLE BOARD */}
        <TabsContent value="battle" className="space-y-4">
          <div className="rounded-3xl border border-[#D4AF37]/25 bg-[radial-gradient(circle_at_top_left,rgba(212,175,55,0.16),transparent_32%),linear-gradient(135deg,#050814_0%,#0B1220_55%,#111827_100%)] p-4 shadow-2xl shadow-black/25 md:p-5">
            <div className="mb-4 flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.35em] text-[#F6C945]">
                  Overall Performance{" "}
                  <span className="text-slate-400">
                    (Across {battleOverallSummary.marketCount} Markets)
                  </span>
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  Combined Battle Board performance from the live markets
                  currently being compared.
                </p>
              </div>
              <div className="text-xs text-slate-400">
                Period: {battlePeriodStart || "Start"} →{" "}
                {battlePeriodEnd || "Today"}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-2xl border border-slate-700/80 bg-black/25 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Total Net PnL
                </div>
                <div
                  className={`mt-2 text-2xl font-black ${battleOverallSummary.totalProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}
                >
                  {currency(battleOverallSummary.totalProfit)}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-800">
                  <div className="h-full w-3/4 rounded-full bg-emerald-400/80" />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-700/80 bg-black/25 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Total Trades
                </div>
                <div className="mt-2 text-2xl font-black text-white">
                  {battleOverallSummary.totalTrades}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-800">
                  <div className="h-full w-2/3 rounded-full bg-sky-400/80" />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-700/80 bg-black/25 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Win Rate
                </div>
                <div className="mt-2 text-2xl font-black text-emerald-300">
                  {fmt(battleOverallSummary.weightedWinRate)}%
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-400/80"
                    style={{
                      width: `${Math.min(100, Math.max(0, battleOverallSummary.weightedWinRate))}%`,
                    }}
                  />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-700/80 bg-black/25 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Profit Factor
                </div>
                <div className="mt-2 text-2xl font-black text-white">
                  {fmt(battleOverallSummary.avgProfitFactor)}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-800">
                  <div className="h-full w-3/5 rounded-full bg-[#D4AF37]/90" />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-700/80 bg-black/25 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Best Market
                </div>
                <div className="mt-2 text-xl font-black text-[#F6C945]">
                  {battleOverallSummary.bestMarket?.market || "—"}
                </div>
                <div
                  className={`mt-1 text-sm font-black ${Number(battleOverallSummary.bestMarket?.profit || 0) >= 0 ? "text-emerald-300" : "text-rose-300"}`}
                >
                  {battleOverallSummary.bestMarket
                    ? currency(battleOverallSummary.bestMarket.profit)
                    : "—"}
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_440px]">
            <div className="overflow-hidden rounded-3xl border border-[#D4AF37]/30 bg-[radial-gradient(circle_at_top_left,rgba(212,175,55,0.20),transparent_32%),linear-gradient(135deg,#050814_0%,#0B1220_55%,#111827_100%)] p-4 shadow-2xl shadow-black/30 md:p-6">
              <p className="text-xs font-black uppercase tracking-[0.35em] text-[#F6C945]">
                UST Research Lab
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-white md:text-4xl">
                Markets Battle Board
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300 md:text-base">
                Five live markets. One race to 100 trades. The goal is not hype
                — it is survival, discipline, drawdown control and repeatable
                performance.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {battleRows.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => void loadBattleTradeExplorer(m.id)}
                    className={`group rounded-2xl border p-3 text-left transition hover:-translate-y-0.5 hover:border-[#D4AF37]/70 ${battleExplorerMarketId === m.id ? "border-[#D4AF37] bg-[#D4AF37]/12" : "border-slate-700/80 bg-black/25"}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl border border-[#D4AF37]/25 bg-slate-950/80 text-xs font-black text-[#F6C945]">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-black text-white">
                          {m.market}
                        </div>
                        <div
                          className={`mt-1 text-sm font-black ${m.profit >= 0 ? "text-emerald-300" : "text-rose-300"}`}
                        >
                          {currency(m.profit)}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              <div className="mt-5 rounded-2xl border border-sky-400/20 bg-sky-500/10 p-3 text-sm text-sky-100">
                Performance is based on closed trades only. Market buttons
                update automatically from the Battle Board markets you configure
                below.
              </div>
            </div>

            <div className="rounded-3xl border border-[#D4AF37]/30 bg-black/30 p-5 text-sm text-slate-300 shadow-2xl shadow-black/25">
              <div className="font-black uppercase tracking-wide text-[#F6C945]">
                Weekly Published Board
              </div>
              <div className="mt-3 text-sm leading-6">
                Only the admin account can publish updates. Everyone else can
                view the same board.
              </div>
              <div className="mt-5 text-sm text-slate-400">
                Period: {battlePeriodStart || "Start"} →{" "}
                {battlePeriodEnd || "Today"}
              </div>
              <div className="mt-1 text-sm text-slate-400">
                Last update: {battleUpdatedAt || "Not published yet"}
              </div>
              <div className="mt-6 grid gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => void loadBattleBoard()}
                  disabled={battleLoading}
                >
                  <RefreshCw className="mr-2 h-4 w-4" /> Refresh Board
                </Button>
                <Button
                  type="button"
                  className="w-full bg-[#D4AF37] font-black text-black hover:bg-[#c9a42f]"
                  onClick={exportBattleBoardPdf}
                >
                  <FileText className="mr-2 h-4 w-4" /> Export PDF Report
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[#D4AF37]/25 bg-[radial-gradient(circle_at_top_left,rgba(212,175,55,0.14),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.96),rgba(2,6,23,0.96))] p-4 shadow-xl shadow-black/25 md:p-5">
            <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.30em] text-[#F6C945]">
                  100 Trade Survival Race
                </p>
                <h3 className="mt-1 text-2xl font-black text-white">
                  Which market can survive the full race?
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Markets are ranked mainly by completed trades, then profit.
                  Drawdown, profit factor and win rate are used as supporting
                  quality checks.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs md:min-w-[360px]">
                <div className="rounded-2xl border border-slate-700 bg-black/25 p-3">
                  <div className="text-slate-400">Leader</div>
                  <div className="mt-1 font-black text-[#F6C945]">
                    {battleSurvivalSummary.leader?.market || "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-700 bg-black/25 p-3">
                  <div className="text-slate-400">Avg Progress</div>
                  <div className="mt-1 font-black text-white">
                    {fmt(battleSurvivalSummary.avgProgress)}%
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-700 bg-black/25 p-3">
                  <div className="text-slate-400">Risk Flags</div>
                  <div className="mt-1 font-black text-amber-300">
                    {battleSurvivalSummary.risk}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-5">
              {battleSurvivalRaceRows.map((m) => {
                const statusStyle =
                  m.raceStatus === "Front Runner" ||
                  m.raceStatus === "Certified"
                    ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-300"
                    : m.raceStatus === "Survival Risk"
                      ? "border-rose-400/35 bg-rose-500/10 text-rose-300"
                      : m.raceStatus === "Evidence Building"
                        ? "border-sky-400/35 bg-sky-500/10 text-sky-300"
                        : "border-amber-400/35 bg-amber-500/10 text-amber-300";
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => void loadBattleTradeExplorer(m.id)}
                    className={`rounded-2xl border p-3 text-left transition hover:-translate-y-0.5 ${battleExplorerMarketId === m.id ? "border-[#D4AF37] bg-[#D4AF37]/10" : "border-slate-800 bg-black/25"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="grid h-9 w-9 place-items-center rounded-xl border border-[#D4AF37]/30 bg-slate-950 text-sm font-black text-[#F6C945]">
                          #{m.raceRank}
                        </span>
                        <div>
                          <div className="font-black text-white">
                            {m.market}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {m.trades}/{m.targetTrades} trades • {m.remaining}{" "}
                            left
                          </div>
                          <div className="mt-0.5 text-[10px] font-bold text-slate-400">
                            {m.evidenceLevel}
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-sm font-black text-white">
                        {m.survivalScore}
                      </div>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#D4AF37]"
                        style={{
                          width: `${Math.min(100, Math.max(0, m.progress))}%`,
                        }}
                      />
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2 py-1 text-[10px] font-black ${statusStyle}`}
                      >
                        {m.raceStatus}
                      </span>
                      <span
                        className={
                          m.profit >= 0
                            ? "text-xs font-black text-emerald-300"
                            : "text-xs font-black text-rose-300"
                        }
                      >
                        {currency(m.profit)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.05fr_1.35fr]">
            <div className="rounded-3xl border border-sky-400/25 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.96),rgba(2,6,23,0.96))] p-4 shadow-xl shadow-black/25 md:p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.30em] text-sky-300">
                    Public Transparency Portal
                  </p>
                  <h3 className="mt-1 text-2xl font-black text-white">
                    Investor-facing proof page preview
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-slate-400">
                    A clean public layer showing what matters: progress, risk
                    disclosure, consistency and certification status.
                  </p>
                </div>
                <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-5 py-4 text-center">
                  <div className="text-xs font-bold uppercase tracking-widest text-slate-400">
                    Public Score
                  </div>
                  <div className="mt-1 text-3xl font-black text-[#F6C945]">
                    {battleTransparencyPortal.publicScore}
                  </div>
                  <div className="text-[11px] font-bold text-slate-400">
                    {battleTransparencyPortal.mode}
                  </div>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-800 bg-black/25 p-3">
                  <div className="text-xs text-slate-400">Race Progress</div>
                  <div className="mt-1 text-xl font-black text-white">
                    {fmt(battleTransparencyPortal.progressPct)}%
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-black/25 p-3">
                  <div className="text-xs text-slate-400">Positive Markets</div>
                  <div className="mt-1 text-xl font-black text-emerald-300">
                    {battleTransparencyPortal.profitable}/
                    {battleTransparencyPortal.markets}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-black/25 p-3">
                  <div className="text-xs text-slate-400">Avg DD</div>
                  <div className="mt-1 text-xl font-black text-amber-300">
                    {fmt(battleTransparencyPortal.avgDd)}%
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2">
                {battleTransparencyPortal.checklist.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-black/20 px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`grid h-6 w-6 place-items-center rounded-full border text-xs font-black ${item.ok ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300" : "border-amber-400/40 bg-amber-500/10 text-amber-300"}`}
                      >
                        {item.ok ? "✓" : "!"}
                      </span>
                      <span className="font-bold text-slate-200">
                        {item.label}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-400">
                      {item.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-[#D4AF37]/25 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.14),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.96),rgba(2,6,23,0.96))] p-4 shadow-xl shadow-black/25 md:p-5">
              <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.30em] text-[#F6C945]">
                    UST Certification System
                  </p>
                  <h3 className="mt-1 text-2xl font-black text-white">
                    Markets must earn certification
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    Certification is not based on hype. A market must survive
                    100 trades, stay profitable and remain inside the drawdown
                    rules.
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-center text-xs">
                  <div className="text-slate-400">Certified</div>
                  <div className="mt-1 text-2xl font-black text-emerald-300">
                    {
                      battleCertificationRows.filter(
                        (r) => r.certificationLevel === "UST Certified",
                      ).length
                    }
                  </div>
                </div>
              </div>

              <div className="grid gap-3 lg:grid-cols-2">
                {battleCertificationRows.slice(0, 6).map((m) => {
                  const levelStyle =
                    m.certificationLevel === "UST Certified"
                      ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                      : m.certificationLevel === "Gold Candidate"
                        ? "border-[#D4AF37]/45 bg-[#D4AF37]/10 text-[#F6C945]"
                        : m.certificationLevel === "Silver Candidate"
                          ? "border-slate-800/80/30 bg-slate-300/10 text-slate-200"
                          : m.certificationLevel === "Bronze Candidate"
                            ? "border-amber-700/40 bg-amber-700/10 text-amber-300"
                            : "border-sky-400/35 bg-sky-500/10 text-sky-300";
                  return (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-slate-800 bg-black/25 p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-black text-white">
                            {m.market}
                          </div>
                          <div
                            className={`mt-1 inline-flex rounded-full border px-2 py-1 text-[10px] font-black ${levelStyle}`}
                          >
                            {m.certificationLevel}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-slate-400">Score</div>
                          <div className="text-xl font-black text-white">
                            {m.certificationScore}
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-[#D4AF37]"
                          style={{
                            width: `${Math.min(100, Math.max(0, m.certificationScore))}%`,
                          }}
                        />
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
                        {m.requirements.map((req) => (
                          <div
                            key={req.label}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-2 py-1.5"
                          >
                            <span
                              className={
                                req.ok
                                  ? "font-bold text-emerald-300"
                                  : "font-bold text-slate-400"
                              }
                            >
                              {req.ok ? "✓" : "○"} {req.label}
                            </span>
                            <span className="text-slate-300">{req.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {battleError && (
            <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-200">
              {battleError}
            </div>
          )}

          <div className="rounded-3xl border border-slate-800 bg-slate-950/70 p-4 shadow-xl shadow-black/20">
            <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-lg font-black text-white">
                  Detailed Market Stats
                </h3>
                <p className="text-sm text-slate-400">
                  Use this section for weekly research reports and public
                  transparency.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={exportBattleBoardPdf}
                >
                  <FileText className="mr-2 h-4 w-4" /> Export PDF
                </Button>
                {isAdmin && (
                  <Button
                    type="button"
                    onClick={() => void publishBattleBoard()}
                    disabled={battleSaving}
                  >
                    {battleSaving ? "Publishing..." : "Publish Battle Board"}
                  </Button>
                )}
              </div>
            </div>
            <div className="grid gap-3 md:hidden">
              {battleRankedRows.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-slate-800 bg-black/25 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-base font-black text-white">
                        {m.market}
                      </div>
                      <div className="text-xs text-slate-400">
                        {m.trades}/{m.targetTrades} trades • Health{" "}
                        {m.discipline}/100
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-1 text-[10px] font-bold ${BATTLE_STATUS_STYLES[m.status] || BATTLE_STATUS_STYLES.Stable}`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-900/70 p-2">
                      <div className="text-slate-400">Profit</div>
                      <div
                        className={`text-sm font-black ${m.profit >= 0 ? "text-emerald-300" : "text-rose-300"}`}
                      >
                        {currency(m.profit)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/70 p-2">
                      <div className="text-slate-400">Win %</div>
                      <div className="text-sm font-black text-white">
                        {fmt(m.winRate)}%
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/70 p-2">
                      <div className="text-slate-400">PF / Avg R</div>
                      <div className="text-sm font-black text-white">
                        {fmt(m.profitFactor)} / {fmt(m.avgR)}R
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/70 p-2">
                      <div className="text-slate-400">Drawdown</div>
                      <div className="text-sm font-black text-amber-300">
                        {fmt(m.maxDd)}%
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-slate-900/80 text-xs uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="px-3 py-3">Market</th>
                    <th className="px-3 py-3">Trades</th>
                    <th className="px-3 py-3">Profit</th>
                    <th className="px-3 py-3">Win %</th>
                    <th className="px-3 py-3">Avg R</th>
                    <th className="px-3 py-3">PF</th>
                    <th className="px-3 py-3">DD %</th>
                    <th className="px-3 py-3">Health</th>
                    <th className="px-3 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {battleRankedRows.map((m) => (
                    <tr key={m.id} className="text-slate-200">
                      <td className="px-3 py-3 font-bold text-white">
                        {m.market}
                      </td>
                      <td className="px-3 py-3">
                        {m.trades}/{m.targetTrades}
                      </td>
                      <td
                        className={`px-3 py-3 font-bold ${m.profit >= 0 ? "text-emerald-300" : "text-rose-300"}`}
                      >
                        {currency(m.profit)}
                      </td>
                      <td className="px-3 py-3">{fmt(m.winRate)}%</td>
                      <td className="px-3 py-3">{fmt(m.avgR)}R</td>
                      <td className="px-3 py-3">{fmt(m.profitFactor)}</td>
                      <td className="px-3 py-3 text-amber-300">
                        {fmt(m.maxDd)}%
                      </td>
                      <td className="px-3 py-3">{m.discipline}/100</td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full border px-2 py-1 text-xs font-bold ${BATTLE_STATUS_STYLES[m.status] || BATTLE_STATUS_STYLES.Stable}`}
                        >
                          {m.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
            <div className="rounded-3xl border border-sky-400/25 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.18),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.95),rgba(2,6,23,0.95))] p-5 shadow-xl shadow-black/25">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-black uppercase tracking-[0.25em] text-sky-200">
                    UST Strategy Intelligence
                  </div>
                  <div className="mt-1 text-sm text-slate-400">
                    AI interpretation based on current market statistics
                  </div>
                </div>
                <span className="rounded-full border border-sky-300/30 bg-sky-400/10 px-3 py-1 text-xs font-black text-sky-200">
                  LIVE ANALYSIS
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {battleAiInsightLines.map((line, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-700/70 bg-black/25 p-4 text-sm leading-6 text-slate-200"
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-sky-400/15 text-xs font-black text-sky-200">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-black uppercase tracking-wide text-sky-200">
                        {battleRows.length < 15
                          ? "INSUFFICIENT DATA"
                          : "AI COMMENTARY"}
                      </span>
                    </div>
                    {line}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-[#D4AF37]/30 bg-[radial-gradient(circle_at_top,rgba(212,175,55,0.16),transparent_34%),linear-gradient(180deg,rgba(15,23,42,0.95),rgba(2,6,23,0.95))] p-5 shadow-xl shadow-black/25">
              <div className="text-xs font-black uppercase tracking-[0.25em] text-[#F6C945]">
                AI Status Board
              </div>
              <div className="mt-1 text-sm text-slate-400">
                System-generated strategic status
              </div>

              <div className="mt-5 space-y-3">
                {battleRankedRows.slice(0, 5).map((m) => {
                  const insufficient = Number(m.trades || 0) < 15;
                  const status = insufficient
                    ? "INSUFFICIENT DATA"
                    : Number(m.profitFactor || 0) >= 1.8
                      ? "ACTIVE"
                      : Number(m.profitFactor || 0) >= 1.2
                        ? "WATCHLIST"
                        : "RESTRICTED";
                  const statusStyle = insufficient
                    ? "border-slate-500/30 bg-slate-900/80 text-slate-200"
                    : status === "ACTIVE"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : status === "WATCHLIST"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                        : "border-rose-500/30 bg-rose-500/10 text-rose-300";

                  return (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-slate-800 bg-black/25 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-white">
                            {m.market}
                          </div>
                          <div className="text-xs text-slate-400">
                            PF {fmt(m.profitFactor)} • WR {fmt(m.winRate)}%
                          </div>
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[10px] font-black ${statusStyle}`}
                        >
                          {status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-800/90 bg-slate-950/80 p-3 shadow-xl shadow-black/20 md:p-4">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-xl font-black text-white">
                  Trade Explorer
                </h3>
                <p className="text-sm text-slate-400">
                  Open the trades behind each market, then analyse setup grades
                  and sessions.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {battleRows.map((m) => (
                  <Button
                    key={m.id}
                    type="button"
                    size="sm"
                    onClick={() => void loadBattleTradeExplorer(m.id)}
                    className={`transition-all duration-300 font-bold border rounded-xl px-4 py-2
    ${
      battleExplorerMarketId === m.id
        ? "bg-gradient-to-r from-yellow-400 to-amber-500 text-black border-yellow-300 shadow-[0_0_22px_rgba(250,204,21,0.55)] scale-105"
        : "bg-[#081225] text-white border-slate-700 hover:border-yellow-400/70 hover:text-yellow-300"
    }`}
                  >
                    {m.market}
                  </Button>
                ))}
              </div>
            </div>

            {battleExplorerError && (
              <div className="mb-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-200">
                {battleExplorerError}
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-800 bg-black/20 p-3">
                <div className="mb-2 text-sm font-black uppercase tracking-wide text-[#F6C945]">
                  Setup Grade Analytics
                </div>
                <div className="grid gap-2 md:hidden">
                  {(battleGradeStats.length
                    ? battleGradeStats
                    : [
                        {
                          label: "No data",
                          trades: 0,
                          profit: 0,
                          winRate: 0,
                          profitFactor: 0,
                          avgR: 0,
                        },
                      ]
                  ).map((g) => (
                    <div
                      key={g.label}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-black text-white">{g.label}</div>
                        <div
                          className={
                            g.profit >= 0
                              ? "font-black text-emerald-300"
                              : "font-black text-rose-300"
                          }
                        >
                          {currency(g.profit)}
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
                        <div>
                          <div className="text-slate-400">Trades</div>
                          <div className="font-bold text-sky-100">
                            {g.trades}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Win</div>
                          <div className="font-bold text-sky-100">
                            {fmt(g.winRate)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">PF</div>
                          <div className="font-bold text-sky-100">
                            {fmt(g.profitFactor)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Avg R</div>
                          <div className="font-bold text-sky-100">
                            {fmt(g.avgR)}R
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-900/80 text-xs uppercase text-slate-400">
                      <tr>
                        <th className="px-3 py-2 text-left">Grade</th>
                        <th className="px-3 py-2 text-left">Trades</th>
                        <th className="px-3 py-2 text-left">Profit</th>
                        <th className="px-3 py-2 text-left">Win %</th>
                        <th className="px-3 py-2 text-left">PF</th>
                        <th className="px-3 py-2 text-left">Avg R</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(battleGradeStats.length
                        ? battleGradeStats
                        : [
                            {
                              label: "No data",
                              trades: 0,
                              profit: 0,
                              winRate: 0,
                              profitFactor: 0,
                              avgR: 0,
                            },
                          ]
                      ).map((g) => (
                        <tr key={g.label} className="border-t border-slate-800">
                          <td className="px-3 py-2 font-black text-white">
                            {g.label}
                          </td>
                          <td className="px-3 py-2 text-sky-100">{g.trades}</td>
                          <td
                            className={
                              g.profit >= 0
                                ? "px-3 py-2 font-bold text-emerald-300"
                                : "px-3 py-2 font-bold text-rose-300"
                            }
                          >
                            {currency(g.profit)}
                          </td>
                          <td className="px-3 py-2 text-sky-100">
                            {fmt(g.winRate)}%
                          </td>
                          <td className="px-3 py-2 text-sky-100">
                            {fmt(g.profitFactor)}
                          </td>
                          <td className="px-3 py-2 text-sky-100">
                            {fmt(g.avgR)}R
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-black/20 p-3">
                <div className="mb-2 text-sm font-black uppercase tracking-wide text-[#F6C945]">
                  Session Intelligence{" "}
                  <span className="text-slate-400">(SAST)</span>
                </div>
                <div className="grid gap-2 md:hidden">
                  {(battleSessionStats.length
                    ? battleSessionStats
                    : [
                        {
                          label: "No data",
                          trades: 0,
                          profit: 0,
                          winRate: 0,
                          profitFactor: 0,
                          avgR: 0,
                        },
                      ]
                  ).map((g) => (
                    <div
                      key={g.label}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-black text-white">{g.label}</div>
                        <div
                          className={
                            g.profit >= 0
                              ? "font-black text-emerald-300"
                              : "font-black text-rose-300"
                          }
                        >
                          {currency(g.profit)}
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
                        <div>
                          <div className="text-slate-400">Trades</div>
                          <div className="font-bold text-sky-100">
                            {g.trades}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Win</div>
                          <div className="font-bold text-sky-100">
                            {fmt(g.winRate)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">PF</div>
                          <div className="font-bold text-sky-100">
                            {fmt(g.profitFactor)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Avg R</div>
                          <div className="font-bold text-sky-100">
                            {fmt(g.avgR)}R
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-900/80 text-xs uppercase text-slate-400">
                      <tr>
                        <th className="px-3 py-2 text-left">Session</th>
                        <th className="px-3 py-2 text-left">Trades</th>
                        <th className="px-3 py-2 text-left">Profit</th>
                        <th className="px-3 py-2 text-left">Win %</th>
                        <th className="px-3 py-2 text-left">PF</th>
                        <th className="px-3 py-2 text-left">Avg R</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(battleSessionStats.length
                        ? battleSessionStats
                        : [
                            {
                              label: "No data",
                              trades: 0,
                              profit: 0,
                              winRate: 0,
                              profitFactor: 0,
                              avgR: 0,
                            },
                          ]
                      ).map((g) => (
                        <tr key={g.label} className="border-t border-slate-800">
                          <td className="px-3 py-2 font-black text-white">
                            {g.label}
                          </td>
                          <td className="px-3 py-2 text-sky-100">{g.trades}</td>
                          <td
                            className={
                              g.profit >= 0
                                ? "px-3 py-2 font-bold text-emerald-300"
                                : "px-3 py-2 font-bold text-rose-300"
                            }
                          >
                            {currency(g.profit)}
                          </td>
                          <td className="px-3 py-2 text-sky-100">
                            {fmt(g.winRate)}%
                          </td>
                          <td className="px-3 py-2 text-sky-100">
                            {fmt(g.profitFactor)}
                          </td>
                          <td className="px-3 py-2 text-sky-100">
                            {fmt(g.avgR)}R
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-3xl border border-slate-800 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.14),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.95),rgba(2,6,23,0.95))] p-4">
              <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <div>
                  <div className="text-sm font-black uppercase tracking-wide text-[#F6C945]">
                    Session Heatmap{" "}
                    <span className="text-slate-400">
                      • {battleSelectedMarket?.market || "Selected Market"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    Day-by-session performance map. Green cells show where the
                    selected market is currently paying best.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 font-bold text-emerald-300">
                    Best:{" "}
                    {battleSessionHeatmap.best
                      ? `${battleSessionHeatmap.best.day} ${battleSessionHeatmap.best.session} ${currency(battleSessionHeatmap.best.profit)}`
                      : "Pending"}
                  </span>
                  <span className="rounded-full border border-rose-400/30 bg-rose-500/10 px-3 py-1 font-bold text-rose-300">
                    Weak:{" "}
                    {battleSessionHeatmap.worst
                      ? `${battleSessionHeatmap.worst.day} ${battleSessionHeatmap.worst.session} ${currency(battleSessionHeatmap.worst.profit)}`
                      : "Pending"}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <div className="min-w-[760px]">
                  <div className="grid grid-cols-[110px_repeat(5,minmax(110px,1fr))] gap-2 text-xs">
                    <div className="rounded-xl border border-slate-800 bg-black/25 p-2 font-black text-slate-400">
                      Session
                    </div>
                    {battleSessionHeatmap.days.map((day) => (
                      <div
                        key={day}
                        className="rounded-xl border border-slate-800 bg-black/25 p-2 text-center font-black text-slate-300"
                      >
                        {day}
                      </div>
                    ))}
                    {battleSessionHeatmap.sessions.map((session) => (
                      <React.Fragment key={session}>
                        <div className="rounded-xl border border-slate-800 bg-black/25 p-3 font-black text-white">
                          {session}
                        </div>
                        {battleSessionHeatmap.days.map((day) => {
                          const cell =
                            battleSessionHeatmap.cells[`${day}-${session}`];
                          const tone = !cell?.trades
                            ? "border-slate-800 bg-slate-950/80 text-slate-400"
                            : cell.profit > 0
                              ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                              : cell.profit < 0
                                ? "border-rose-400/30 bg-rose-500/15 text-rose-200"
                                : "border-slate-700 bg-slate-800/70 text-slate-200";
                          return (
                            <div
                              key={`${day}-${session}`}
                              className={`rounded-xl border p-2 ${tone}`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-black">
                                  {cell?.trades ? currency(cell.profit) : "—"}
                                </span>
                                <span className="text-[10px] opacity-80">
                                  {cell?.trades || 0}T
                                </span>
                              </div>
                              <div className="mt-1 text-[10px] opacity-80">
                                WR{" "}
                                {cell?.trades
                                  ? fmt((cell.wins / cell.trades) * 100)
                                  : "0.00"}
                                % • {fmt(cell?.avgR || 0)}R
                              </div>
                            </div>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div
              className={`mt-4 rounded-2xl border p-4 ${battleCoachSummary.tone}`}
            >
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="text-xs font-black uppercase tracking-[0.28em] text-[#F6C945]">
                    AI Coach Summary
                  </div>
                  <h4 className="mt-1 text-xl font-black text-white">
                    {battleCoachSummary.title}
                  </h4>
                  <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-200">
                    {battleCoachSummary.summary}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/25 p-3 text-xs leading-5 text-slate-200 md:max-w-[360px]">
                  <span className="font-black text-[#F6C945]">
                    Coach Action:
                  </span>{" "}
                  {battleCoachSummary.action}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {battleCoachSummary.chips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-white/10 bg-black/25 px-3 py-1 text-[11px] font-bold text-slate-100"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-800 bg-black/20 p-3">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="text-sm font-black uppercase tracking-wide text-[#F6C945]">
                  Recent Closed Trades
                </div>
                {battleExplorerLoading && (
                  <div className="text-xs text-slate-400">
                    Loading trades...
                  </div>
                )}
              </div>
              <div className="max-h-[420px] overflow-auto">
                <div className="grid gap-2 md:hidden">
                  {battleExplorerTrades.length
                    ? battleExplorerTrades.slice(0, 60).map((t) => (
                        <div
                          key={t.id}
                          className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-black text-white">
                                {t.symbol} • {t.side}
                              </div>
                              <div className="text-slate-400">
                                {t.timestamp
                                  ? new Date(t.timestamp).toLocaleString()
                                  : "-"}
                              </div>
                            </div>
                            <div
                              className={
                                t.pnl >= 0
                                  ? "text-right font-black text-emerald-300"
                                  : "text-right font-black text-rose-300"
                              }
                            >
                              {currency(t.pnl)}
                              <div>{fmt(t.r)}R</div>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <span className="rounded-full bg-slate-800 px-2 py-1 text-sky-100">
                              {t.session}
                            </span>
                            <span className="rounded-full bg-[#D4AF37]/15 px-2 py-1 font-bold text-[#F6C945]">
                              {t.setupGrade}
                            </span>
                            <span
                              className={
                                t.result === "Win"
                                  ? "rounded-full bg-emerald-500/10 px-2 py-1 font-bold text-emerald-300"
                                  : t.result === "Loss"
                                    ? "rounded-full bg-rose-500/10 px-2 py-1 font-bold text-rose-300"
                                    : "rounded-full bg-slate-800 px-2 py-1 font-bold text-slate-300"
                              }
                            >
                              {t.result}
                            </span>
                          </div>
                          {t.comment && (
                            <div className="mt-2 line-clamp-2 text-slate-400">
                              {t.comment}
                            </div>
                          )}
                        </div>
                      ))
                    : !battleExplorerLoading && (
                        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-center text-sm text-slate-400">
                          No closed trades loaded yet. Select a market above.
                        </div>
                      )}
                </div>
                <table className="hidden w-full min-w-[860px] text-sm md:table">
                  <thead className="sticky top-0 bg-slate-900 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2 text-left">Time</th>
                      <th className="px-3 py-2 text-left">Session</th>
                      <th className="px-3 py-2 text-left">Grade</th>
                      <th className="px-3 py-2 text-left">Side</th>
                      <th className="px-3 py-2 text-left">Symbol</th>
                      <th className="px-3 py-2 text-left">Result</th>
                      <th className="px-3 py-2 text-left">Profit</th>
                      <th className="px-3 py-2 text-left">R</th>
                      <th className="px-3 py-2 text-left">Comment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(battleExplorerTrades.length
                      ? battleExplorerTrades.slice(0, 150)
                      : []
                    ).map((t) => (
                      <tr key={t.id} className="border-t border-slate-800">
                        <td className="px-3 py-2 text-slate-300">
                          {t.timestamp
                            ? new Date(t.timestamp).toLocaleString()
                            : "-"}
                        </td>
                        <td className="px-3 py-2 text-sky-100">{t.session}</td>
                        <td className="px-3 py-2 font-black text-[#F6C945]">
                          {t.setupGrade}
                        </td>
                        <td className="px-3 py-2 text-sky-100">{t.side}</td>
                        <td className="px-3 py-2 text-sky-100">{t.symbol}</td>
                        <td
                          className={
                            t.result === "Win"
                              ? "px-3 py-2 font-bold text-emerald-300"
                              : t.result === "Loss"
                                ? "px-3 py-2 font-bold text-rose-300"
                                : "px-3 py-2 font-bold text-slate-300"
                          }
                        >
                          {t.result}
                        </td>
                        <td
                          className={
                            t.pnl >= 0
                              ? "px-3 py-2 font-bold text-emerald-300"
                              : "px-3 py-2 font-bold text-rose-300"
                          }
                        >
                          {currency(t.pnl)}
                        </td>
                        <td
                          className={
                            t.r >= 0
                              ? "px-3 py-2 font-bold text-emerald-300"
                              : "px-3 py-2 font-bold text-rose-300"
                          }
                        >
                          {fmt(t.r)}R
                        </td>
                        <td
                          className="max-w-[260px] truncate px-3 py-2 text-slate-400"
                          title={t.comment}
                        >
                          {t.comment || "-"}
                        </td>
                      </tr>
                    ))}
                    {!battleExplorerTrades.length && !battleExplorerLoading && (
                      <tr>
                        <td
                          colSpan={9}
                          className="px-3 py-6 text-center text-slate-400"
                        >
                          No closed trades loaded yet. Select a market above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {isAdmin && (
            <div className="rounded-3xl border border-[#D4AF37]/30 bg-slate-950 p-4 shadow-xl shadow-black/20">
              <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <h3 className="text-lg font-black text-white">
                    Admin Auto Publisher
                  </h3>
                  <p className="text-sm text-slate-400">
                    Enter market display name, private MT5 account name/number,
                    starting capital and the date range. Click Calculate from
                    Sheet, then Publish.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void syncAllBattleMarkets()}
                    disabled={!!battleSyncing}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />{" "}
                    {battleSyncing
                      ? "Calculating..."
                      : "Calculate All from Sheet"}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void publishBattleBoard()}
                    disabled={battleSaving || !!battleSyncing}
                  >
                    {battleSaving ? "Publishing..." : "Publish Battle Board"}
                  </Button>
                </div>
              </div>

              <div className="mb-4 rounded-2xl border border-sky-400/20 bg-sky-500/10 p-3 text-xs leading-5 text-sky-100">
                Auto-derived stats: trades completed, profit for selected
                period, win rate, drawdown, profit factor, average R estimate,
                best runner estimate, market health score and market status. R
                estimates use 1% of starting capital as the risk unit. Private
                account names/numbers are used only for fetching data and are
                not shown on the public board.
              </div>

              <div className="mb-4 grid gap-3 rounded-2xl border border-[#D4AF37]/20 bg-black/20 p-3 md:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">
                    Battle Start Date
                  </Label>
                  <Input
                    type="date"
                    value={battlePeriodStart}
                    onChange={(e) => setBattlePeriodStart(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">
                    Battle End Date
                  </Label>
                  <Input
                    type="date"
                    value={battlePeriodEnd}
                    onChange={(e) => setBattlePeriodEnd(e.target.value)}
                  />
                </div>
                <div className="md:col-span-2 text-xs text-slate-400">
                  Only trades closed inside this date range are used. Leave end
                  date blank to calculate from start date until today.
                </div>
              </div>

              <div className="grid gap-4">
                {battleDraftRows.map((m, i) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4"
                  >
                    <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                      <div className="font-black text-[#F6C945]">
                        {m.market || "Market"}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void syncBattleMarket(i)}
                        disabled={!!battleSyncing}
                      >
                        <RefreshCw className="mr-2 h-4 w-4" />{" "}
                        {battleSyncing === m.id
                          ? "Calculating..."
                          : "Calculate from Sheet"}
                      </Button>
                    </div>

                    <div className="grid gap-3 md:grid-cols-4">
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-300">
                          Market Name
                        </Label>
                        <Input
                          value={m.market}
                          placeholder="Gold"
                          onChange={(e) =>
                            setBattleDraftRows((prev) =>
                              prev.map((r, idx) =>
                                idx === i
                                  ? { ...r, market: e.target.value }
                                  : r,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-300">
                          Private Account Name / Number
                        </Label>
                        <Input
                          value={m.account}
                          placeholder="Kuda_Gold or 123456"
                          onChange={(e) =>
                            setBattleDraftRows((prev) =>
                              prev.map((r, idx) =>
                                idx === i
                                  ? { ...r, account: e.target.value }
                                  : r,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-300">
                          Starting Capital
                        </Label>
                        <Input
                          type="number"
                          value={m.startingCapital}
                          placeholder="500"
                          onChange={(e) =>
                            setBattleDraftRows((prev) =>
                              prev.map((r, idx) =>
                                idx === i
                                  ? {
                                      ...r,
                                      startingCapital: Number(e.target.value),
                                    }
                                  : r,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-slate-300">
                          Target Trades
                        </Label>
                        <Input
                          type="number"
                          value={m.targetTrades}
                          placeholder="100"
                          onChange={(e) =>
                            setBattleDraftRows((prev) =>
                              prev.map((r, idx) =>
                                idx === i
                                  ? {
                                      ...r,
                                      targetTrades: Number(e.target.value),
                                    }
                                  : r,
                              ),
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs md:grid-cols-6">
                      <div className="rounded-xl border border-slate-800 bg-black/25 p-2">
                        <div className="text-slate-400">Trades</div>
                        <div className="font-black text-white">
                          {m.trades}/{m.targetTrades}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-black/25 p-2">
                        <div className="text-slate-400">Profit</div>
                        <div
                          className={
                            m.profit >= 0
                              ? "font-black text-emerald-300"
                              : "font-black text-rose-300"
                          }
                        >
                          {currency(m.profit)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-black/25 p-2">
                        <div className="text-slate-400">Win Rate</div>
                        <div className="font-black text-white">
                          {fmt(m.winRate)}%
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-black/25 p-2">
                        <div className="text-slate-400">Max DD</div>
                        <div className="font-black text-amber-300">
                          {fmt(m.maxDd)}%
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-black/25 p-2">
                        <div className="text-slate-400">PF</div>
                        <div className="font-black text-white">
                          {fmt(m.profitFactor)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-black/25 p-2">
                        <div className="text-slate-400">Status</div>
                        <div className="font-black text-[#F6C945]">
                          {m.status}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1">
                      <Label className="text-xs text-slate-300">
                        Weekly Admin Notes
                      </Label>
                      <Input
                        value={m.notes}
                        onChange={(e) =>
                          setBattleDraftRows((prev) =>
                            prev.map((r, idx) =>
                              idx === i ? { ...r, notes: e.target.value } : r,
                            ),
                          )
                        }
                        placeholder="Example: Gold is leading with cleaner NY session runners."
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* DASHBOARD */}
        <TabsContent value="dashboard" className="space-y-3">
          <div className="rounded-3xl border border-[#D4AF37]/25 bg-[radial-gradient(circle_at_top_left,rgba(212,175,55,0.13),transparent_30%),linear-gradient(135deg,#050814_0%,#0B1220_55%,#101827_100%)] p-4 shadow-2xl shadow-black/25 md:p-5">
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 text-xs font-black uppercase tracking-[0.24em] text-[#F6C945] sm:tracking-[0.35em]">
                    Trading Command Centre
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setMobileMenuOpen((v) => !v)}
                    className="h-8 shrink-0 rounded-xl border-slate-700/80 bg-slate-950/45 px-3 text-xs font-black text-slate-100 hover:border-[#D4AF37]/70 hover:bg-slate-900 md:hidden"
                  >
                    <MoreHorizontal className="mr-1.5 h-4 w-4 text-[#F6C945]" />
                    Menu
                  </Button>
                </div>
                <h2 className="mt-1 text-[28px] font-black leading-tight tracking-tight text-white md:text-3xl">
                  Dashboard Overview
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
                <DashboardSyncButton addTradesBulkFn={addTradesBulk} />
                <div
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-black shadow-lg ${locked && lockOnHit ? "border-rose-500/50 bg-rose-500/10 text-rose-300 shadow-rose-950/30" : "border-emerald-400/50 bg-emerald-500/10 text-emerald-300 shadow-emerald-950/30"}`}
                >
                  <Activity className="h-4 w-4" />
                  {locked && lockOnHit ? "Trading Locked" : "Trading Active"}
                </div>
              </div>
            </div>

            {mobileMenuOpen && (
              <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-slate-800/80 bg-slate-950/95 p-2 shadow-xl shadow-black/40 md:hidden">
                {[
                  { value: "dashboard", label: "Dashboard", icon: Home },
                  { value: "analytics", label: "Analytics", icon: BarChart3 },
                  { value: "battle", label: "Battle Board", icon: Target },
                  { value: "risk-deriv", label: "Risk Calculator", icon: Calculator },
                  { value: "journal", label: "Trade Journal", icon: BookOpen },
                  { value: "calendar", label: "Calendar", icon: CalendarDays },
                  { value: "asetups", label: "Planning", icon: Target },
                  { value: "checklist", label: "Checklist", icon: ClipboardCheck },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.value);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-left text-xs font-black transition ${
                        active
                          ? "border-[#D4AF37] bg-[#D4AF37] text-black"
                          : "border-slate-700/80 bg-slate-900/60 text-slate-100 hover:border-[#D4AF37]/60"
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${active ? "text-black" : "text-[#F6C945]"}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mb-4 grid grid-cols-2 gap-3 rounded-2xl border border-[#D4AF37]/30 bg-black/25 p-3 sm:grid-cols-2 md:p-4 lg:grid-cols-5">
              <div className="col-span-2 rounded-2xl border border-emerald-400/30 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.18),transparent_45%),rgba(16,185,129,0.06)] p-4 shadow-lg shadow-emerald-950/20 lg:col-span-1 lg:border-r lg:border-slate-700/70 lg:bg-transparent lg:p-0 lg:pr-4 lg:shadow-none">
                <p className="text-xs font-black uppercase tracking-[0.22em] text-[#F6C945]">
                  Live Status
                </p>
                <div
                  className={`mt-2 flex items-center gap-2 text-[24px] font-black ${locked && lockOnHit ? "text-rose-300" : "text-emerald-300"}`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${locked && lockOnHit ? "bg-rose-400" : "bg-emerald-400"}`}
                  />
                  {locked && lockOnHit ? "Locked" : "Active"}
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  Last update: {new Date().toLocaleString()}
                </p>
              </div>
              <TopStatusMetric
                icon="wallet"
                label="Account Equity"
                value={journalMoney(equity)}
              />
              <TopStatusMetric
                icon="trend"
                label="Today’s PnL"
                value={`${todayTradePnl >= 0 ? "+" : ""}${journalMoney(Number(todayTradePnl.toFixed(2)))}`}
                tone={todayTradePnl >= 0 ? "positive" : "negative"}
              />
              <TopStatusMetric
                icon="growth"
                label="Weekly PnL"
                value={`${weeklyProgress >= 0 ? "+" : ""}${journalMoney(Number(weeklyProgress.toFixed(2)))}`}
                tone={weeklyProgress >= 0 ? "positive" : "negative"}
              />
              <TopStatusMetric
                icon="activity"
                label="Monthly PnL"
                value={`${monthlyProgress >= 0 ? "+" : ""}${journalMoney(Number(monthlyProgress.toFixed(2)))}`}
                tone={monthlyProgress >= 0 ? "positive" : "negative"}
              />
            </div>

            <div className="flex justify-end">
              <ShareResults days={historyDays} cash={cashHistory} capital={startBalance} initialDate={historyDays[historyDays.length-1]?.key ?? localDate} />
            </div>
            <div className="grid gap-4 xl:grid-cols-[1fr_390px]">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2 md:gap-4 lg:grid-cols-4">
                  <DashCard
                    title="Account Growth"
                    value={growthCapital?`${allTimeGrowthPct >= 0 ? "+" : ""}${fmt(allTimeGrowthPct)}%`:"—"}
                    hint={`Trading PnL: ${journalMoney(totalTradePnlAllTime)}`}
                    tone={allTimeGrowthPct >= 0 ? "positive" : "negative"}
                    featured
                    icon="growth"
                    spark="up"
                  />
                  <DashCard
                    title="Realised PnL"
                    value={journalMoney(totalTradePnlAllTime)}
                    hint={`All journal trades: ${closed}`}
                    tone={
                      totalTradePnlAllTime > 0
                        ? "positive"
                        : totalTradePnlAllTime < 0
                          ? "negative"
                          : "blue"
                    }
                    featured
                    icon="trend"
                    spark="flat"
                  />
                  <DashCard
                    title="Overall Win Rate"
                    value={`${fmt(winRate)}%`}
                    hint={`${wins}W / ${losses}L / ${bes}BE`}
                    tone={
                      winRate >= 50
                        ? "purple"
                        : closed > 0
                          ? "warning"
                          : "purple"
                    }
                    featured
                    icon="pie"
                  />
                  <DashCard
                    title="Discipline review"
                    value={disciplineText}
                    hint={disciplineHint}
                    tone={disciplineScore===null?"neutral":disciplineScore===100?"positive":disciplineScore>=50?"gold":"negative"}
                    featured
                    icon="shield"
                    progress={disciplineScore ?? undefined}
                  />
                </div>
                <details className="rounded-2xl border border-[#D4AF37]/30 bg-[#0b1423] p-3 text-white">
                  <summary className="cursor-pointer text-sm font-bold text-[#F6C945]">Review my five MT5 rules
                    <span className="my-2 block font-normal text-slate-300">{cue}</span>
                  </summary>
                  {reviewForm}
                </details>
                <InsightStrip days={completedDays} />

                <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20">
                  <CardContent className="p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <h4 className="text-lg font-black uppercase tracking-[0.22em] text-[#F6C945]">
                        Progress Curve{" "}
                        <span className="text-slate-400">(All Time)</span>
                      </h4>
                      <div className="flex rounded-xl border border-slate-700 bg-black/20 p-1 text-xs font-black text-slate-300">
                        <span className="rounded-lg px-3 py-1">7D</span>
                        <span className="rounded-lg bg-[#D4AF37] px-3 py-1 text-black">
                          30D
                        </span>
                        <span className="rounded-lg px-3 py-1">90D</span>
                        <span className="rounded-lg px-3 py-1">ALL</span>
                      </div>
                    </div>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={equitySeries}
                          margin={{ top: 8, right: 12, bottom: 20, left: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#1f2937"
                          />
                          <XAxis stroke="#94a3b8" />
                          <YAxis stroke="#94a3b8" />
                          <RTooltip
                            labelFormatter={(v) =>
                              new Date(v).toLocaleDateString(undefined, {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })
                            }
                          />
                          <Line
                            type="monotone"
                            dataKey="equity"
                            stroke="#D4AF37"
                            dot={false}
                            strokeWidth={3}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-4">
                <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20">
                  <CardContent className="p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <h4 className="text-sm font-black uppercase tracking-[0.24em] text-[#F6C945]">
                        Recent Activity
                      </h4>
                      <button
                        type="button"
                        onClick={() => setActiveTab("journal")}
                        className="text-xs font-bold text-sky-300 hover:text-sky-200"
                      >
                        View Journal →
                      </button>
                    </div>
                    <div className="space-y-3">
                      {recentDashboardTrades.length ? (
                        recentDashboardTrades.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-black/20 p-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`grid h-8 w-8 place-items-center rounded-full border ${Number(t.pnl || 0) >= 0 ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300" : "border-rose-400/40 bg-rose-500/10 text-rose-300"}`}
                                >
                                  <TrendingUp className="h-4 w-4" />
                                </span>
                                <span className="truncate font-black text-white">
                                  {t.symbol || "Market"}
                                </span>
                              </div>
                              <div className="mt-1 text-xs text-slate-400">
                                {t.ts
                                  ? new Date(t.ts).toLocaleString()
                                  : "Manual trade"}
                              </div>
                            </div>
                            <div className="text-right">
                              <div
                                className={`text-sm font-black ${Number(t.pnl || 0) >= 0 ? "text-emerald-300" : "text-rose-300"}`}
                              >
                                {Number(t.pnl || 0) >= 0 ? "+" : ""}
                                {journalMoney(Number(t.pnl || 0))}
                              </div>
                              <div className="text-xs text-slate-400">
                                {Number(t.pnl || 0) >= 0
                                  ? "Win"
                                  : Number(t.pnl || 0) < 0
                                    ? "Loss"
                                    : "BE"}
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-xl border border-slate-800 bg-black/20 p-4 text-sm text-slate-400">
                          No journal trades yet.
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <div className="rounded-2xl border border-[#D4AF37]/25 bg-black/25 p-5">
                  <p className="text-xs font-black uppercase tracking-[0.24em] text-[#F6C945]">
                    Trading Command Centre
                  </p>
                  <div className="mt-4 flex items-center gap-4">
                    <span className="grid h-12 w-12 place-items-center rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#F6C945]">
                      ⚡
                    </span>
                    <p className="text-sm leading-6 text-slate-300">
                      {cue}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <SmartCoachPanel
                locked={locked}
                lockOnHit={lockOnHit}
                closed={closed}
                wins={wins}
                losses={losses}
                bes={bes}
                winRate={winRate}
                disciplineCue={cue}
                pnl={totalTradePnlAllTime}
                maxLoss={maxLoss}
                riskPct={riskPct}
                recommendedRiskPct={recommendedRiskPct}
                ruleBadges={currentRuleBadges}
                sessionTarget={sessionTarget}
                setupsToday={setupsToday}
              />
            </div>
          </div>

          <SectionLabel title="Capital & Growth" icon="bars" />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <DashCard
              title="Starting Capital"
              value={journalMoney(startBalance)}
              icon="wallet"
            />
            <DashCard
              title="All-time Trade PnL"
              value={`${totalTradePnlAllTime >= 0 ? "+" : ""}${journalMoney(Number(totalTradePnlAllTime.toFixed(2)))}`}
              tone={
                totalTradePnlAllTime > 0
                  ? "positive"
                  : totalTradePnlAllTime < 0
                    ? "negative"
                    : "neutral"
              }
              icon="growth"
            />
            <DashCard
              title="Total Deposited"
              value={`+${journalMoney(Number(totalDepositedAllTime.toFixed(2)))}`}
              hint="All time"
              tone={totalDepositedAllTime > 0 ? "positive" : "neutral"}
              icon="growth"
            />
            <DashCard
              title="Total Withdrawn"
              value={`-${journalMoney(Number(totalWithdrawnAllTime.toFixed(2)))}`}
              hint="All time"
              tone={totalWithdrawnAllTime > 0 ? "negative" : "neutral"}
              icon="down"
            />
            <DashCard
              title="Monthly Deposits"
              value={`+${journalMoney(Number(monthlyDeposited.toFixed(2)))}`}
              hint="Current month"
              tone={monthlyDeposited > 0 ? "positive" : "neutral"}
              icon="calendar"
            />
            <DashCard
              title="Monthly Withdrawals"
              value={`-${journalMoney(Number(monthlyWithdrawn.toFixed(2)))}`}
              hint="Current month"
              tone={monthlyWithdrawn > 0 ? "negative" : "neutral"}
              icon="calendar"
            />
            <DashCard
              title="All-time Growth"
              value={growthCapital?`${fmt(allTimeGrowthPct)}%`:"—"}
              hint={startBalance>0?"Based on starting capital":growthCapital?"First deposit "+journalMoney(growthCapital):"Waiting for a deposit"}
              tone={
                allTimeGrowthPct > 0
                  ? "positive"
                  : allTimeGrowthPct < 0
                    ? "negative"
                    : "neutral"
              }
              icon="growth"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20 xl:col-span-1">
              <CardContent className="p-5">
                <div className="mb-4 flex items-center gap-3">
                  <div className="grid h-8 w-8 place-items-center rounded-lg border border-[#F6C945]/35 bg-[#F6C945]/10 text-[#F6C945]">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                  <h4 className="text-base font-extrabold uppercase tracking-wide text-white">
                    Performance Summary
                  </h4>
                </div>
                <div className="space-y-2">
                  <MetricRow
                    label="Best Day"
                    value={journalMoney(
                      Number(performanceSummary.bestDay.toFixed(2)),
                    )}
                    tone="positive"
                    icon="trophy"
                  />
                  <MetricRow
                    label="Worst Day"
                    value={journalMoney(
                      Number(performanceSummary.worstDay.toFixed(2)),
                    )}
                    tone="negative"
                    icon="down"
                  />
                  <MetricRow
                    label="Average Daily PnL"
                    value={journalMoney(
                      Number(performanceSummary.averageDailyPnl.toFixed(2)),
                    )}
                    tone={
                      performanceSummary.averageDailyPnl >= 0
                        ? "blue"
                        : "negative"
                    }
                    icon="bars"
                  />
                  <MetricRow
                    label="Profit Factor"
                    value={fmt(performanceSummary.profitFactor)}
                    tone="purple"
                    icon="scale"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20 xl:col-span-1">
              <CardContent className="p-5">
                <div className="mb-4 flex items-center gap-3">
                  <div className="grid h-8 w-8 place-items-center rounded-lg border border-white/15 bg-white/5 text-white">
                    <Target className="h-4 w-4" />
                  </div>
                  <h4 className="text-base font-extrabold uppercase tracking-wide text-white">
                    Daily Target Progress
                  </h4>
                </div>
                <div className="mb-3 flex items-center justify-between text-sm text-slate-300">
                  <span>Daily Target</span>
                  <span>{journalMoney(dashboardDailyTarget)}</span>
                </div>
                <div className="text-3xl font-black text-[#F6C945]">
                  {dashboardDailyTarget > 0
                    ? fmt(
                        Math.max(0, Math.min(100, (pnl / dashboardDailyTarget) * 100)),
                      )
                    : "0"}
                  %
                </div>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F6C945] to-amber-400"
                    style={{
                      width: `${dashboardDailyTarget > 0 ? Math.max(0, Math.min(100, (pnl / dashboardDailyTarget) * 100)) : 0}%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-xs text-slate-400">
                  <span>{journalMoney(Math.max(0, pnl))} achieved</span>
                  <span>
                    {journalMoney(Math.max(0, dashboardDailyTarget - Math.max(0, pnl)))}{" "}
                    remaining
                  </span>
                </div>
                <div className="mt-4 rounded-lg border border-[#F6C945]/30 bg-[#F6C945]/10 px-3 py-2 text-sm text-slate-200">
                  <Star className="mr-2 inline h-4 w-4 text-[#F6C945]" /> Stay
                  focused. Consistency compounds.
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20 xl:col-span-1">
              <CardContent className="p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-lg border border-[#F6C945]/35 bg-[#F6C945]/10 text-[#F6C945]">
                      <CalendarDays className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-base font-extrabold uppercase tracking-wide text-white">
                        Last Session Summary
                      </h4>
                      <p className="text-xs text-slate-400">
                        {lastSessionSummary
                          ? `${new Date(lastSessionSummary.endedAt).toLocaleString()} • ${lastSessionSummary.topMarket}`
                          : "No previous session recorded"}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-200">
                    {lastSessionSummary ? "Completed" : "No Trades"}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-3 text-center">
                  <MiniStat
                    label="Trades"
                    value={`${lastSessionSummary?.trades ?? 0}`}
                    tone="blue"
                  />
                  <MiniStat
                    label="Win Rate"
                    value={`${fmt(lastSessionSummary?.winRate ?? 0)}%`}
                    tone="positive"
                  />
                  <MiniStat
                    label="Best Trade"
                    value={journalMoney(
                      Math.max(...sessionTrades.map((t) => t.pnl || 0), 0),
                    )}
                    tone="positive"
                  />
                  <MiniStat
                    label="Worst Trade"
                    value={journalMoney(
                      Math.min(...sessionTrades.map((t) => t.pnl || 0), 0),
                    )}
                    tone="negative"
                  />
                </div>
                <div className="mt-5 rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-sm text-blue-200">
                  <Info className="mr-2 inline h-4 w-4" />
                  {closed
                    ? "Review entries with precision. Repeat what worked and remove what failed."
                    : "No trades recorded this session. Execute with precision. Review with purpose."}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-gradient-to-r from-[#0b1220] to-[#111827] px-4 py-3 text-center text-sm text-slate-300 shadow-lg">
            <span className="text-[#F6C945]">⚡</span> Discipline is doing what
            needs to be done, even when you don&apos;t feel like doing it.
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20">
              <CardContent className="p-5 space-y-3">
                <h4 className="text-lg font-semibold text-white">
                  Session Discipline
                </h4>
                <div className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/5 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-200">
                      Daily review · {reviewDay}
                    </span>
                    <span className="text-sm font-bold text-[#F6C945]">
                      {disciplineText}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-2 bg-[#D4AF37]"
                      style={{ width: `${disciplineScore ?? 0}%` }}
                    />
                  </div>
                  {currentRuleBadges.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-xs text-slate-400">
                        Journal settings
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {currentRuleBadges.slice(0, 6).map((b: string) => (
                          <span
                            key={b}
                            className="px-2 py-1 rounded-full text-xs border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-slate-200"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="grid md:grid-cols-3 gap-3 items-end">
                  <div className="md:col-span-1">
                    <Label>Daily Max Loss ({currencyCode})</Label>
                    <Input
                      type="number"
                      value={maxLoss}
                      onChange={(e) => setMaxLoss(Number(e.target.value) || 0)}
                    />
                  </div>
                  <div className="md:col-span-1">
                    <Label>Stop trading at -Max Loss</Label>
                    <Select
                      value={String(lockOnHit)}
                      onValueChange={(v: string) => setLockOnHit(v === "true")}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="z-[70] bg-slate-950 border border-slate-800 text-slate-100 shadow-xl shadow-black/40">
                        <SelectItem value="true">Enabled</SelectItem>
                        <SelectItem value="false">Disabled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="md:col-span-1">
                    <Label>Today PnL</Label>
                    <div
                      className={`h-10 grid place-items-center rounded-md border ${todayTradePnl < 0 ? "border-rose-500/30 bg-rose-500/10 text-rose-300" : todayTradePnl > 0 ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-slate-700 bg-slate-900 text-slate-200"}`}
                    >
                      <strong>
                        {todayTradePnl >= 0 ? "+" : ""}
                        {journalMoney(Number(todayTradePnl.toFixed(2)))}
                      </strong>
                    </div>
                  </div>
                </div>
                <div
                  className={`rounded-md border p-3 text-sm ${locked && lockOnHit ? "bg-rose-500/10 border-rose-500/30 text-rose-300" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      <strong>Status:</strong>{" "}
                      {locked && lockOnHit
                        ? "Locked for today (max loss hit)"
                        : "Active"}
                    </span>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={resetDailyLock}>
                        Reset Lock
                      </Button>
                      {locked && lockOnHit && (
                        <Button
                          onClick={() => {
                            setLockOnHit(false);
                            push({
                              title: "Override",
                              desc: "Lock disabled for today.",
                            });
                          }}
                        >
                          Override
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-400">
                  When enabled, Quick Logger and New Trade are disabled once
                  today&apos;s PnL ≤ -Daily Max Loss. Auto-unlocks at local
                  midnight.
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20">
              <CardContent className="p-5 space-y-4">
                <h4 className="text-lg font-semibold text-white">Goals</h4>
                <div className="grid md:grid-cols-2 gap-3">
                  <div>
                    <Label>Weekly Target ({currencyCode})</Label>
                    <Input
                      type="number"
                      value={weeklyTarget}
                      onChange={(e) =>
                        setWeeklyTarget(Number(e.target.value) || 0)
                      }
                    />
                  </div>
                  <div>
                    <Label>Monthly Target ({currencyCode})</Label>
                    <Input
                      type="number"
                      value={monthlyTarget}
                      onChange={(e) =>
                        setMonthlyTarget(Number(e.target.value) || 0)
                      }
                    />
                  </div>
                </div>
                <GoalProgress
                  label="Weekly Progress"
                  progress={Number(weeklyProgress.toFixed(2))}
                  target={weeklyTarget || 0}
                />
                <GoalProgress
                  label="Monthly Progress"
                  progress={Number(monthlyProgress.toFixed(2))}
                  target={monthlyTarget || 0}
                />
              </CardContent>
            </Card>
          </div>

          <BadgeShowcase badge={badge} tradeCount={badgeTradeCount} />
        </TabsContent>

        {/* ANALYTICS */}
        <TabsContent value="analytics">
          <DisciplineRuns days={completedDays} limit={maxLoss} reviews={reviews} />
          <AnalyticsPanel trades={tradeRows} />
        </TabsContent>

        {/* RISK & SIZING — DERIV */}
        <TabsContent value="risk-deriv" className="space-y-4">
          <RiskCalculatorSelector active={activeTab} setActive={setActiveTab} />
          {currencyCode === "USD" ? (
            <>
              <CapitalAndRiskSummary
                equity={equity}
                riskAmount={riskAmount}
                riskPct={riskPct}
              />

              <Card>
                <CardContent className="p-4 space-y-3">
                  <h4 className="text-lg font-semibold">
                    Per-Market Lot Size (Deriv)
                  </h4>
                  <p className="text-sm text-slate-300">
                    Enter risk pips for each Deriv market. Risk amount uses current
                    equity × risk%.
                  </p>
                  <div className="space-y-3">
                    {MARKET_OPTIONS.map(
                      (mkt) => (
                        <MarketSizerRowDeriv
                          key={mkt}
                          market={mkt}
                          riskAmount={riskAmount}
                        />
                      ),
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <p className="rounded-xl border border-slate-700 p-4 text-sm">
              These lot-size calculators use USD pip values. Select a USD account to use them.
            </p>
          )}
        </TabsContent>

        {/* RISK & SIZING — FX (5 pairs) */}
        <TabsContent value="risk-fx" className="space-y-4">
          <RiskCalculatorSelector active={activeTab} setActive={setActiveTab} />
          {currencyCode === "USD" ? (
            <>
              <CapitalAndRiskSummary
                equity={equity}
                riskAmount={riskAmount}
                riskPct={riskPct}
              />

              <RiskSizerUniversalPanel
                title="FX Pairs (edit symbols if you like)"
                storagePrefix="ust-fx"
                rows={[
                  { id: "1", defaultSymbol: "EURUSD", defaultPipValue: 10 },
                  { id: "2", defaultSymbol: "GBPUSD", defaultPipValue: 10 },
                  { id: "3", defaultSymbol: "USDJPY", defaultPipValue: 9.1 }, // ~ $9.1/pip per lot around 110; user can change
                  { id: "4", defaultSymbol: "AUDUSD", defaultPipValue: 10 },
                  { id: "5", defaultSymbol: "USDCAD", defaultPipValue: 10 },
                ]}
                riskAmount={riskAmount}
              />
            </>
          ) : (
            <p className="rounded-xl border border-slate-700 p-4 text-sm">
              These lot-size calculators use USD pip values. Select a USD account to use them.
            </p>
          )}
        </TabsContent>

        {/* RISK & SIZING — XAU/NAS/US30/BTC */}
        <TabsContent value="risk-majors" className="space-y-4">
          <RiskCalculatorSelector active={activeTab} setActive={setActiveTab} />
          {currencyCode === "USD" ? (
            <>
              <CapitalAndRiskSummary
                equity={equity}
                riskAmount={riskAmount}
                riskPct={riskPct}
              />

              <RiskSizerUniversalPanel
                title="XAU / Indices / Crypto"
                storagePrefix="ust-majors"
                rows={[
                  { id: "xau", defaultSymbol: "XAUUSD", defaultPipValue: 1 }, // placeholder; adjust to broker spec
                  { id: "nas", defaultSymbol: "US Tech 100", defaultPipValue: 1 }, // placeholder
                  { id: "us30", defaultSymbol: "US30", defaultPipValue: 1 }, // placeholder
                  { id: "btc", defaultSymbol: "BTCUSD", defaultPipValue: 1 }, // placeholder
                ]}
                riskAmount={riskAmount}
              />
            </>
          ) : (
            <p className="rounded-xl border border-slate-700 p-4 text-sm">
              These lot-size calculators use USD pip values. Select a USD account to use them.
            </p>
          )}
        </TabsContent>

        {/* JOURNAL */}
        <TabsContent value="journal" className="space-y-4">
          {locked && lockOnHit && (
            <Card>
              <CardContent className="p-3 text-sm text-rose-700 bg-rose-50 border-rose-200">
                Trading is locked for today (max loss hit). Adjust settings on
                Dashboard to override.
              </CardContent>
            </Card>
          )}
          <JournalAccountSetup />
          {/* Auto-Import from Google Sheets */}
          <div className="border rounded-xl p-4 mb-4">
            <h3 className="font-semibold mb-2">
              Auto-Import Closed Trades (Google Sheets)
            </h3>
            <AutoImportPanel
              addTradesBulkFn={addTradesBulk}
              onRemoveDuplicates={removeDuplicateTrades}
            />
          </div>

          {/* Record Withdrawal (does not count as trading loss) */}
          <Card className="border-[#D4AF37]/40 mb-4">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Record Withdrawal</h3>
                <span className="text-xs text-slate-400">
                  Affects equity only (not a trading loss)
                </span>
              </div>

              <div className="grid md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-4">
                  <Label>Amount ({currencyCode})</Label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 250"
                    value={withdrawAmt}
                    onChange={(e) =>
                      setWithdrawAmt(Number(e.target.value) || 0)
                    }
                  />
                </div>

                <div className="md:col-span-6">
                  <Label>Note (optional)</Label>
                  <Input
                    placeholder="e.g. Paid rent / withdrew profits"
                    value={withdrawNote}
                    onChange={(e) => setWithdrawNote(e.target.value)}
                  />
                </div>

                <div className="md:col-span-2">
                  <Button
                    className="w-full bg-[#D4AF37] text-black hover:bg-yellow-400"
                    disabled={withdrawAmt <= 0}
                    onClick={() => {
                      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
                      setTrades((prev) => [
                        {
                          id,
                          ts: Date.now(),
                          kind: "withdrawal",
                          amount: Number(withdrawAmt.toFixed(2)),
                          pnl: 0,
                          symbol: "Withdrawals",
                          notes: withdrawNote || "Withdrawal recorded",
                          source: "manual",
                        },
                        ...prev,
                      ]);
                      setWithdrawAmt(0);
                      setWithdrawNote("");
                      push({
                        title: "Withdrawal recorded",
                        desc: "Saved (does not count as a trading loss).",
                      });
                    }}
                  >
                    Save
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Record Deposit (adds capital, does not count as trading profit) */}
          <Card className="border-emerald-400/40 mb-4">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Record Deposit</h3>
                <span className="text-xs text-slate-400">
                  Adds to equity only (not trading profit)
                </span>
              </div>

              <div className="grid md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-4">
                  <Label>Amount ({currencyCode})</Label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 500"
                    value={depositAmt}
                    onChange={(e) =>
                      setDepositAmt(Number(e.target.value) || 0)
                    }
                  />
                </div>

                <div className="md:col-span-6">
                  <Label>Note (optional)</Label>
                  <Input
                    placeholder="e.g. Added capital / topped up account"
                    value={depositNote}
                    onChange={(e) => setDepositNote(e.target.value)}
                  />
                </div>

                <div className="md:col-span-2">
                  <Button
                    className="w-full bg-emerald-500 text-white hover:bg-emerald-400"
                    disabled={depositAmt <= 0}
                    onClick={() => {
                      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
                      setTrades((prev) => [
                        {
                          id,
                          ts: Date.now(),
                          kind: "deposit",
                          amount: Number(depositAmt.toFixed(2)),
                          pnl: 0,
                          symbol: "Deposits",
                          notes: depositNote || "Deposit recorded",
                          source: "manual",
                        },
                        ...prev,
                      ]);
                      setDepositAmt(0);
                      setDepositNote("");
                      push({
                        title: "Deposit recorded",
                        desc: "Saved (does not count as trading profit).",
                      });
                    }}
                  >
                    Save
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <MultiQuickLogger
            initialRows={1}
            maxRows={1}
            locked={locked && lockOnHit}
            onLogged={(rows) => {
              if (locked && lockOnHit) return;
              rows.forEach((row) =>
                addTrade({
                  symbol: row.market,
                  notes: row.strategy,
                  pnl: row.pnl,
                }),
              );
            }}
          />

          <JournalGrouped
            trades={trades}
            onDelete={deleteTrade}
            sessionId={sessionId}
            startBalance={startBalance}
          />
        </TabsContent>

        {/* CALENDAR */}
        <TabsContent value="calendar">
          <OldCalendar shareCapital={startBalance} startBalance={startBalance > 0 ? startBalance : 1000} trades={tradeRows} withdrawals={withdrawalRows} deposits={depositRows} />
        </TabsContent>

        {/* PLANNING */}
        <TabsContent value="asetups">
          <PlanningPage
            costs={planningCosts}
            setCosts={setPlanningCosts}
            monthlyTarget={monthlyCostTarget}
            dailyTarget={plannedDailyTarget}
            weeklyTarget={weeklyTarget}
            tradingDays={tradingDaysThisMonth}
            monthlyProgress={monthlyProgress}
          />
        </TabsContent>

        {/* CHECKLIST — Review & Targets (standalone tab; no guardrails wired) */}
        <TabsContent value="checklist">
          <Card>
            <CardContent className="p-5 space-y-4">
              <h4 className="text-lg font-semibold">
                🧭 Checklist — Review & Targets
              </h4>
              <p className="text-sm text-slate-300">
                Use this tab to confirm your plan and set your Start Capital +
                Risk % before trading. Copy the summary and paste to
                Telegram/Slack if you like.
              </p>

              {reviewForm}
              {/* Set Start Capital + Risk % here (recommended before every session) */}
              <CapitalAndRiskCard
                startBalance={startBalance}
                setStartBalance={setStartBalance}
                riskPct={riskPct}
                setRiskPct={setRiskPct}
                equity={equity}
                riskAmount={riskAmount}
                tradesCount={trades.length}
                recommendedRiskPct={recommendedRiskPct}
                recommendedRiskAmount={smartRiskAmount}
                targetRiskPct={targetRiskPct}
                targetRiskAmount={targetRiskAmountPerTrade}
                setRecommendedRiskPct={setRiskPct}
                todayTradePnl={todayTradePnl}
                dailyTargetFromPlan={plannedDailyTarget}
              />

              <div className="grid lg:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <Label>1️⃣ Why I Trade</Label>
                    <textarea
                      className="w-full border rounded-md p-2 h-24"
                      value={whyTrade}
                      onChange={(e) => setWhyTrade(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>2️⃣ Mental Readiness</Label>
                    <textarea
                      className="w-full border rounded-md p-2 h-20"
                      value={mentalReady}
                      onChange={(e) => setMentalReady(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>3️⃣ Trading Target</Label>
                    <textarea
                      className="w-full border rounded-md p-2 h-20"
                      value={sessionTarget}
                      onChange={(e) => setSessionTarget(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>6️⃣ Setups I'll Trade</Label>
                    <textarea
                      className="w-full border rounded-md p-2 h-20"
                      value={setupsToday}
                      onChange={(e) => setSetupsToday(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Profit-Only Trigger (info, % of start)</Label>
                      <Input
                        type="number"
                        value={thresholdPct}
                        onChange={(e) =>
                          setThresholdPct(Number(e.target.value) || 0)
                        }
                      />
                      <div className="text-[11px] text-slate-400 mt-1">
                        Default 30%
                      </div>
                    </div>
                    <div>
                      <Label>Giveback Lock (info, % of profit)</Label>
                      <Input
                        type="number"
                        value={givebackPct}
                        onChange={(e) =>
                          setGivebackPct(Number(e.target.value) || 0)
                        }
                      />
                      <div className="text-[11px] text-slate-400 mt-1">
                        E.g. 50%
                      </div>
                    </div>
                  </div>

                  <div className="rounded-md border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3">
                    <div className="mb-2 text-sm font-semibold text-slate-900 dark:text-yellow-200">
                      🧠 Smart Planning Risk
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Planned trades for sizing</Label>
                        <Input
                          type="number"
                          min="1"
                          value={plannedTradesPerDay}
                          onChange={(e) => setPlannedTradesPerDay(Math.max(1, Number(e.target.value) || 1))}
                        />
                      </div>
                      <div>
                        <Label>Expected Average R</Label>
                        <Input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={plannedRewardR}
                          onChange={(e) => setPlannedRewardR(Math.max(0.1, Number(e.target.value) || 1))}
                        />
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                      <div className="text-slate-300">Monthly target remaining</div>
                      <div className="font-medium">{journalMoney(remainingMonthlyTarget)}</div>
                      <div className="text-slate-300">Required daily target</div>
                      <div className="font-medium">{journalMoney(requiredDailyTarget)}</div>
                      <div className="text-slate-300">Target risk needed</div>
                      <div className="font-black text-blue-300">{targetRiskPct.toFixed(2)}% / {journalMoney(targetRiskAmountPerTrade)}</div>
                      <div className="text-slate-300">UST smart risk</div>
                      <div className="font-black text-emerald-300">{recommendedRiskPct.toFixed(2)}% / {journalMoney(smartRiskAmount)}</div>
                    </div>
                    <div className="mt-2 text-[11px] text-slate-400">
                      This sizing estimate does not change the three-setup cap across all charts. Formula: remaining monthly target ÷ remaining Mon–Fri days ÷ planned trades ÷ expected R. UST then applies the giveback safety ceiling when active.
                    </div>
                  </div>

                  <div className="rounded-md border p-3 bg-slate-900/80 text-slate-100 border-slate-800">
                    <div className="text-sm font-medium mb-1">
                      Live Snapshot (read-only)
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                      <div className="text-slate-300">
                        Start Capital
                      </div>
                      <div className="font-medium">
                        {journalMoney(startBalance)}
                      </div>
                      <div className="text-slate-300">
                        Equity
                      </div>
                      <div className="font-medium">{journalMoney(equity)}</div>
                      <div className="text-slate-300">
                        Profit
                      </div>
                      <div className="font-medium">
                        {journalMoney(Math.max(0, equity - startBalance))}
                      </div>
                      <div className="text-slate-300">
                        Threshold
                      </div>
                      <div className="font-medium">
                        {thresholdPct}% (
                        {journalMoney((thresholdPct / 100) * startBalance)})
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={() => {
                        const txt = [
                          "🧭 Trading Checklist",
                          `Why: ${whyTrade || "-"}`,
                          `Ready: ${mentalReady || "-"}`,
                          `Target: ${sessionTarget || "-"}`,
                          `Setups: ${setupsToday || "-"}`,
                          "",
                          `Start: ${journalMoney(startBalance)} • Equity: ${journalMoney(equity)}`,
                          `Profit: ${journalMoney(Math.max(0, equity - startBalance))}`,
                          `Profit-Only threshold: ${thresholdPct}% (${journalMoney((thresholdPct / 100) * startBalance)})`,
                          `Planning target remaining: ${journalMoney(remainingMonthlyTarget)} • Daily needed: ${journalMoney(requiredDailyTarget)}`,
                          `UST smart risk: ${recommendedRiskPct.toFixed(2)}% (${journalMoney(smartRiskAmount)})`,
                          givebackPct
                            ? `Giveback lock (info): ${givebackPct}%`
                            : null,
                          `Time: ${new Date().toLocaleString()}`,
                        ]
                          .filter(Boolean)
                          .join("\n");
                        navigator.clipboard.writeText(txt).then(() => {
                          push({
                            title: "Copied",
                            desc: "Checklist summary copied.",
                          });
                        });
                      }}
                    >
                      Copy Summary
                    </Button>

                    <Button
                      variant="outline"
                      onClick={() => {
                        const id = newSessionId();
                        push({
                          title: "Checklist reset",
                          desc: `Session ID: ${id}`,
                        });
                      }}
                    >
                      Reset Checklist
                    </Button>
                  </div>

                  <div className="rounded-md border p-3 bg-slate-900/80 text-slate-100 border-slate-800">
                    <div className="text-sm font-medium mb-1">
                      Live Snapshot (read-only)
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                      <div className="text-slate-300">
                        Start Capital
                      </div>
                      <div className="font-medium">
                        {journalMoney(startBalance)}
                      </div>

                      <div className="text-slate-300">
                        Equity
                      </div>
                      <div className="font-medium">{journalMoney(equity)}</div>

                      <div className="text-slate-300">
                        Profit
                      </div>
                      <div className="font-medium">
                        {journalMoney(realizedProfit)} (
                        {formatPct(realizedProfit, startBalance)})
                      </div>

                      <div className="text-slate-300">
                        Mode
                      </div>
                      <div className="font-medium">
                        {profitOnlyMode ? "Profit-Only" : "Standard"}
                      </div>

                      <div className="text-slate-300">
                        Max Session Loss (min of profit/4 & giveback)
                      </div>
                      <div className="font-medium">
                        {journalMoney(maxSessionLossGuard)}
                      </div>

                      <div className="text-slate-300">
                        Effective Loss Cap
                      </div>
                      <div className="font-medium">
                        {Number.isFinite(effectiveLossCap)
                          ? journalMoney(effectiveLossCap)
                          : "—"}
                      </div>
                    </div>

                    {/* Giveback Plan — Recommendations */}
                    <div className="mt-3 rounded-md border bg-slate-950/80 p-3 text-slate-100 border-slate-800">
                      <div className="text-sm font-semibold mb-2">
                        🎯 Giveback Plan — Recommendations
                      </div>
                      <div className="grid md:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                        <div className="text-slate-300">
                          Giveback Lock Amount
                        </div>
                        <div className="font-medium">
                          {journalMoney(givebackLockAmt)}
                        </div>

                        <div className="text-slate-300">
                          Per-Trade Budget (×6 losses)
                        </div>
                        <div className="font-medium">
                          {journalMoney(sixLossBudget)}
                        </div>

                        <div className="text-slate-300">
                          Giveback Safety Risk %
                        </div>
                        <div className="font-medium">
                          {givebackRiskPct.toFixed(2)}%
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-2">
                        These are guidance values only for decision-making. This
                        tab does not change risk elsewhere.
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400">
                    Note: This tab is informational only and won't change risk
                    or locks elsewhere.
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsList className="fixed inset-x-3 bottom-3 z-50 grid h-[72px] grid-cols-5 gap-1 rounded-2xl border border-slate-800/80 bg-slate-950/95 p-2 shadow-2xl shadow-black/20 backdrop-blur md:hidden dark:border-slate-700/80 dark:bg-slate-950/95 dark:shadow-black/50">
          <TabsTrigger
            value="dashboard"
            className="group flex h-full flex-col items-center justify-center rounded-xl px-1 py-1 text-[10px] font-bold leading-none text-slate-300 data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black dark:text-slate-400 dark:data-[state=active]:text-black"
          >
            <Home className="mb-1 h-5 w-5 text-[#B68E12] group-data-[state=active]:text-black dark:text-[#F6C945] dark:group-data-[state=active]:text-black" />
            <span>Dashboard</span>
          </TabsTrigger>
          <TabsTrigger
            value="journal"
            className="group flex h-full flex-col items-center justify-center rounded-xl px-1 py-1 text-[10px] font-bold leading-none text-slate-300 data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black dark:text-slate-400 dark:data-[state=active]:text-black"
          >
            <BookOpen className="mb-1 h-5 w-5 text-[#B68E12] group-data-[state=active]:text-black dark:text-[#F6C945] dark:group-data-[state=active]:text-black" />
            <span>Journal</span>
          </TabsTrigger>
          <TabsTrigger
            value="calendar"
            className="group flex h-full flex-col items-center justify-center rounded-xl px-1 py-1 text-[10px] font-bold leading-none text-slate-300 data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black dark:text-slate-400 dark:data-[state=active]:text-black"
          >
            <CalendarDays className="mb-1 h-5 w-5 text-[#B68E12] group-data-[state=active]:text-black dark:text-[#F6C945] dark:group-data-[state=active]:text-black" />
            <span>Calendar</span>
          </TabsTrigger>
          <TabsTrigger
            value="analytics"
            className="group flex h-full flex-col items-center justify-center rounded-xl px-1 py-1 text-[10px] font-bold leading-none text-slate-300 data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black dark:text-slate-400 dark:data-[state=active]:text-black"
          >
            <BarChart3 className="mb-1 h-5 w-5 text-[#B68E12] group-data-[state=active]:text-black dark:text-[#F6C945] dark:group-data-[state=active]:text-black" />
            <span>Stats</span>
          </TabsTrigger>
          <TabsTrigger
            value="checklist"
            className="group flex h-full flex-col items-center justify-center rounded-xl px-1 py-1 text-[10px] font-bold leading-none text-slate-300 data-[state=active]:bg-[#D4AF37] data-[state=active]:text-black dark:text-slate-400 dark:data-[state=active]:text-black"
          >
            <ClipboardCheck className="mb-1 h-5 w-5 text-[#B68E12] group-data-[state=active]:text-black dark:text-[#F6C945] dark:group-data-[state=active]:text-black" />
            <span>Checklist</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}

/* =========================================================================
   Reusable UI blocks
============================================================================ */
type DashTone =
  | "neutral"
  | "positive"
  | "negative"
  | "warning"
  | "gold"
  | "blue"
  | "purple";

function TopStatusMetric({
  icon,
  label,
  value,
  tone = "positive",
}: {
  icon: "wallet" | "trend" | "growth" | "activity";
  label: string;
  value: string;
  tone?: "positive" | "negative" | "neutral";
}) {
  const iconClass = "h-5 w-5 md:h-6 md:w-6";
  const Icon =
    icon === "wallet" ? (
      <Wallet className={iconClass} />
    ) : icon === "trend" ? (
      <TrendingUp className={iconClass} />
    ) : icon === "growth" ? (
      <TrendingUp className={iconClass} />
    ) : (
      <Activity className={iconClass} />
    );
  const valueClass =
    tone === "negative"
      ? "text-rose-300"
      : tone === "neutral"
        ? "text-slate-100"
        : "text-emerald-300";

  return (
    <div className="relative min-w-0 overflow-hidden rounded-2xl border border-slate-700/70 bg-[linear-gradient(135deg,rgba(15,23,42,0.92),rgba(2,6,23,0.96))] p-3 shadow-lg shadow-black/20 lg:flex lg:items-center lg:gap-3 lg:border-r lg:border-y-0 lg:border-l-0 lg:bg-transparent lg:p-0 lg:pr-4 lg:shadow-none last:border-r-0">
      <div className="mb-2 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300/90 sm:h-11 sm:w-11 lg:mb-0 lg:h-auto lg:w-auto lg:border-0 lg:bg-transparent">
        {Icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-black uppercase leading-tight tracking-wide text-slate-400 sm:text-[11px] md:text-xs">
          {label}
        </p>
        <p
          className={`mt-1 max-w-full break-words text-[20px] font-black leading-none tracking-[-0.04em] sm:text-2xl lg:mt-1 lg:text-xl ${valueClass}`}
        >
          {value}
        </p>
      </div>
      <div className="pointer-events-none absolute bottom-2 right-2 h-5 w-14 opacity-60 lg:hidden">
        <div className="h-full w-full rounded-full bg-gradient-to-r from-transparent via-emerald-400/25 to-emerald-300/10" />
      </div>
    </div>
  );
}

type DashIcon =
  | "wallet"
  | "trend"
  | "growth"
  | "down"
  | "calendar"
  | "shield"
  | "pie"
  | "bars"
  | "trophy"
  | "scale";

function SectionLabel({ title, icon }: { title: string; icon?: DashIcon }) {
  return (
    <div className="flex items-center gap-3 pt-1">
      {icon && (
        <div className="grid h-8 w-8 place-items-center rounded-lg border border-[#F6C945]/30 bg-[#F6C945]/10 text-[#F6C945]">
          <DashIconView icon={icon} className="h-4 w-4" />
        </div>
      )}
      <h3 className="text-sm font-extrabold uppercase tracking-[0.18em] text-slate-100">
        {title}
      </h3>
      <div className="h-px flex-1 bg-gradient-to-r from-[#D4AF37]/70 to-transparent" />
    </div>
  );
}

function DashIconView({
  icon,
  className = "h-5 w-5",
}: {
  icon: DashIcon;
  className?: string;
}) {
  switch (icon) {
    case "wallet":
      return <Wallet className={className} />;
    case "trend":
    case "growth":
    case "trophy":
      return <TrendingUp className={className} />;
    case "down":
      return <TrendingDown className={className} />;
    case "calendar":
      return <CalendarDays className={className} />;
    case "shield":
      return <ShieldCheck className={className} />;
    case "pie":
      return <PieChart className={className} />;
    case "scale":
      return <Scale className={className} />;
    case "bars":
    default:
      return <BarChart3 className={className} />;
  }
}

function toneClasses(tone: DashTone = "neutral") {
  switch (tone) {
    case "positive":
      return "border-emerald-500/35 bg-gradient-to-br from-emerald-500/14 to-slate-950 text-emerald-300 shadow-emerald-950/25";
    case "negative":
      return "border-rose-500/35 bg-gradient-to-br from-rose-500/14 to-slate-950 text-rose-300 shadow-rose-950/25";
    case "warning":
      return "border-amber-500/35 bg-gradient-to-br from-amber-500/14 to-slate-950 text-amber-300 shadow-amber-950/25";
    case "gold":
      return "border-[#F6C945]/40 bg-gradient-to-br from-[#F6C945]/14 to-slate-950 text-[#F6C945] shadow-amber-950/25";
    case "blue":
      return "border-blue-500/35 bg-gradient-to-br from-blue-500/14 to-slate-950 text-blue-300 shadow-blue-950/25";
    case "purple":
      return "border-violet-500/35 bg-gradient-to-br from-violet-500/14 to-slate-950 text-violet-300 shadow-violet-950/25";
    default:
      return "border-slate-700/80 bg-gradient-to-br from-slate-900 to-slate-950 text-slate-100 shadow-black/20";
  }
}

function toneText(tone: DashTone = "neutral") {
  switch (tone) {
    case "positive":
      return "text-emerald-400";
    case "negative":
      return "text-rose-400";
    case "warning":
      return "text-amber-300";
    case "gold":
      return "text-[#F6C945]";
    case "blue":
      return "text-blue-400";
    case "purple":
      return "text-violet-400";
    default:
      return "text-white";
  }
}

function SparkLine({
  kind = "flat",
  tone = "positive",
}: {
  kind?: "up" | "flat";
  tone?: DashTone;
}) {
  const stroke =
    tone === "positive"
      ? "#22c55e"
      : tone === "negative"
        ? "#f43f5e"
        : tone === "blue"
          ? "#3b82f6"
          : "#F6C945";
  const points =
    kind === "up"
      ? "0,44 18,42 34,36 50,24 68,30 86,30 104,20 122,27 140,24 158,18 176,29 194,28 212,10 230,14 248,19 266,11 284,2"
      : "0,28 22,28 44,25 66,30 88,27 110,29 132,27 154,28 176,28 198,26 220,30 242,24 264,31 284,23";
  return (
    <svg
      viewBox="0 0 284 48"
      className="mt-3 h-8 w-full opacity-90 sm:mt-4 sm:h-12"
    >
      <polyline
        points={points}
        fill="none"
        stroke={stroke}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="0"
        y1="44"
        x2="284"
        y2="44"
        stroke={stroke}
        strokeOpacity="0.18"
      />
    </svg>
  );
}

function DashCard({
  title,
  value,
  hint,
  tone = "neutral",
  featured = false,
  icon,
  spark,
  progress,
}: {
  title: string;
  value: string;
  hint?: string;
  tone?: DashTone;
  featured?: boolean;
  icon?: DashIcon;
  spark?: "up" | "flat";
  progress?: number;
}) {
  return (
    <Card
      className={`group overflow-hidden border shadow-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-2xl ${toneClasses(tone)}`}
    >
      <CardContent
        className={
          featured
            ? "relative min-h-[125px] p-3 sm:min-h-[150px] sm:p-5"
            : "relative min-h-[105px] p-3 sm:p-4"
        }
      >
        {icon && (
          <div
            className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 sm:right-4 sm:top-4 sm:h-11 sm:w-11 ${toneText(tone)} border-current/30`}
          >
            <DashIconView icon={icon} className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
        )}
        <div className="pr-10 text-xs font-bold text-slate-200 sm:pr-12 sm:text-sm">
          {title}
        </div>
        <div
          className={`${featured ? "text-[22px] sm:text-3xl" : "text-[20px] sm:text-2xl"} mt-2 max-w-full break-words font-black leading-none tracking-[-0.04em] ${toneText(tone)}`}
        >
          {value}
        </div>
        {hint && (
          <div className="mt-1 text-xs leading-snug text-slate-400 sm:text-sm">
            {hint}
          </div>
        )}
        {spark && <SparkLine kind={spark} tone={tone} />}
        {typeof progress === "number" && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800 sm:mt-5 sm:h-3">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F6C945] to-amber-400"
              style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MetricRow({
  label,
  value,
  tone = "neutral",
  icon = "bars",
}: {
  label: string;
  value: string;
  tone?: DashTone;
  icon?: DashIcon;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-800/70 bg-white/[0.03] px-3 py-2">
      <div className="flex items-center gap-3">
        <div
          className={`grid h-8 w-8 place-items-center rounded-lg bg-white/5 ${toneText(tone)}`}
        >
          <DashIconView icon={icon} className="h-4 w-4" />
        </div>
        <span className="font-semibold text-slate-200">{label}</span>
      </div>
      <span className={`font-extrabold ${toneText(tone)}`}>{value}</span>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: DashTone;
}) {
  return (
    <div>
      <div className={`mb-1 text-xl font-black ${toneText(tone)}`}>{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
}

function MiniProgress({
  title,
  current,
  target,
}: {
  title: string;
  current: number;
  target: number;
}) {
  const journalMoney = useJournalMoney();
  const pct =
    target > 0 ? Math.max(0, Math.min(100, (current / target) * 100)) : 0;
  const tone =
    current >= target && target > 0
      ? "text-emerald-400"
      : current < 0
        ? "text-rose-400"
        : "text-[#F6C945]";
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-slate-100">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-white">{title}</div>
          <div className="text-xs text-slate-400">
            Target: {target > 0 ? journalMoney(target) : "Not set"}
          </div>
        </div>
        <div className={`text-right text-lg font-bold ${tone}`}>
          {current >= 0 ? "+" : ""}
          {journalMoney(Number(current.toFixed(2)))}
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-[#D4AF37] transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1 text-right text-xs text-slate-400">
        {target > 0 ? `${fmt(pct)}% reached` : "Add a target in Goals"}
      </div>
    </div>
  );
}

function InfoStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-slate-950/80 p-3 text-slate-100 border-slate-800">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

/* Shared capital/risk header blocks for Risk tabs */
function CapitalAndRiskCard({
  startBalance,
  setStartBalance,
  riskPct,
  setRiskPct,
  equity,
  riskAmount,
  tradesCount,
  recommendedRiskPct = 0,
  recommendedRiskAmount = 0,
  targetRiskPct = 0,
  targetRiskAmount = 0,
  setRecommendedRiskPct,
  todayTradePnl = 0,
  dailyTargetFromPlan = 0,
}: {
  startBalance: number;
  setStartBalance: (v: number) => void;
  riskPct: number;
  setRiskPct: (v: number) => void;
  equity: number;
  riskAmount: number;
  tradesCount: number;
  recommendedRiskPct?: number;
  recommendedRiskAmount?: number;
  targetRiskPct?: number;
  targetRiskAmount?: number;
  setRecommendedRiskPct?: (v: number) => void;
  todayTradePnl?: number;
  dailyTargetFromPlan?: number;
}) {
  const journalMoney = useJournalMoney();
  const { account: autoAccount, storageKey } = useContext(JournalAccountContext);
  const [plannedTrades] = useLocalStorage<number>("ust-checklist-planned-trades-per-day", 3);
  const [plannedRewardR] = useLocalStorage<number>("ust-checklist-planned-reward-r", 2);
  const [monthlyTargetLocal] = useLocalStorage<number>("ust-monthly-target", 0);
  const [pushStatus, setPushStatus] = React.useState<string>("");
  const [tradeControlStatus, setTradeControlStatus] = React.useState<string>("");
  const [isTradeControlBusy, setIsTradeControlBusy] = React.useState(false);
  // UST discipline rule: Daily Target Auto Stop is always ON by default.
  // This avoids old localStorage values accidentally disabling the protection layer.
  const autoStopOnDailyTarget = true;
  const [lastAutoStopDate, setLastAutoStopDate] = useLocalStorage<string>("ust-auto-stop-last-date", "");

  const applySmartRisk = async () => {
    if (!setRecommendedRiskPct || !(recommendedRiskPct > 0)) return;

    const appliedRisk = Number(recommendedRiskPct.toFixed(2));
    setRecommendedRiskPct(appliedRisk);
    setPushStatus("Sending risk to EA bridge...");

    const dailyTarget =
      Number(targetRiskAmount || 0) *
      Math.max(1, Number(plannedTrades || 0)) *
      Math.max(0.1, Number(plannedRewardR || 0));

    const result = await pushSmartRiskToSheets({
      account: autoAccount,
      symbol: "ALL",
      riskPct: appliedRisk,
      dailyTarget,
      monthlyTarget: Number(monthlyTargetLocal || 0),
      plannedTrades: Number(plannedTrades || 0),
      plannedRewardR: Number(plannedRewardR || 0),
      autoStopDailyTarget: autoStopOnDailyTarget,
    });

    setPushStatus(
      result.ok
        ? `Smart Risk ${appliedRisk.toFixed(2)}% sent to EA bridge for account ${autoAccount || "not set"}.`
        : `Smart Risk saved locally, but EA bridge failed: ${result.error}`,
    );
  };


  const setTradingControl = async (allowTrading: boolean) => {
    if (!autoAccount) {
      setTradeControlStatus("Account not set. Confirm the account number first.");
      return;
    }

    setIsTradeControlBusy(true);
    setTradeControlStatus(allowTrading ? "Sending START TRADING command..." : "Sending STOP TRADING command...");

    const result = await pushTradingControlToSheets({
      account: autoAccount,
      symbol: "ALL",
      allowTrading,
      notes: allowTrading ? "Trading allowed from UST Journal" : "Trading stopped from UST Journal",
    });

    if (allowTrading && result.ok) setLastAutoStopDate("");

    setTradeControlStatus(
      result.ok
        ? `${allowTrading ? "Start Trading" : "Stop Trading"} command sent to EA bridge for account ${autoAccount}. EA should update within the next sync cycle.`
        : `Trading control failed: ${result.error}`,
    );
    setIsTradeControlBusy(false);
  };

  const effectiveDailyTarget = Number(dailyTargetFromPlan || 0) > 0
    ? Number(dailyTargetFromPlan || 0)
    : Number(targetRiskAmount || 0) * Math.max(1, Number(plannedTrades || 0)) * Math.max(0.1, Number(plannedRewardR || 0));
  const todayKeyForAutoStop = ymdLocal(new Date());
  const autoStopReady = autoStopOnDailyTarget && autoAccount && effectiveDailyTarget > 0 && Number(todayTradePnl || 0) >= effectiveDailyTarget;

  React.useEffect(() => {
    if (!autoStopReady) return;
    if (lastAutoStopDate === todayKeyForAutoStop) return;

    let cancelled = false;
    (async () => {
      setTradeControlStatus("Daily target hit. Sending AUTO STOP TRADING command...");
      const result = await pushTradingControlToSheets({
        account: autoAccount,
        symbol: "ALL",
        allowTrading: false,
        notes: `AUTO STOP: Daily target hit. Today PnL ${journalMoney(Number(todayTradePnl || 0))} / target ${journalMoney(effectiveDailyTarget)}.`,
      });
      if (cancelled) return;
      if (result.ok) {
        setLastAutoStopDate(todayKeyForAutoStop);
        setTradeControlStatus(`Daily target hit. Auto Stop sent to EA bridge for account ${autoAccount}.`);
      } else {
        setTradeControlStatus(`Daily target hit, but Auto Stop failed: ${result.error}`);
      }
    })();

    return () => { cancelled = true; };
  }, [autoStopReady, lastAutoStopDate, todayKeyForAutoStop, autoAccount, todayTradePnl, effectiveDailyTarget, setLastAutoStopDate, journalMoney]);
  return (
    <Card>
      <CardContent className="p-4 grid md:grid-cols-4 gap-4">
        <div className="md:col-span-1">
          <Label>Starting Capital</Label>
          <Input
            type="number"
            value={startBalance}
            onChange={(e) => setStartBalance(Number(e.target.value) || 0)}
            disabled={tradesCount > 0}
          />
          {tradesCount > 0 && (
            <div className="text-xs text-slate-400 mt-1">
              Locked after first trade.{" "}
              <button
                className="underline text-rose-600"
                onClick={() => {
                  if (
                    confirm(
                      "Reset ALL trades and sessions and unlock starting capital?",
                    )
                  ) {
                    localStorage.removeItem(storageKey("ust-trades"));
                    localStorage.removeItem(storageKey("ust-session-id"));
                    localStorage.removeItem(storageKey("ust-session-history"));
                    location.reload();
                  }
                }}
              >
                Reset equity
              </button>
            </div>
          )}
        </div>
        <div className="md:col-span-1">
          <Label>Risk % per Trade</Label>
          <Input
            type="number"
            step="0.1"
            value={riskPct}
            onChange={(e) => setRiskPct(Number(e.target.value) || 0)}
          />
        </div>
        <InfoStat label="Current Equity" value={journalMoney(equity)} />
        <InfoStat label="Risk Amount (auto)" value={journalMoney(riskAmount)} />
        <div className="md:col-span-4 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-sm font-black text-slate-900 dark:text-yellow-200">
                UST Smart Risk Recommendation
              </div>
              <div className="mt-1 text-xs text-slate-300">
                Planning target requires {targetRiskPct.toFixed(2)}% ({journalMoney(targetRiskAmount)}) per trade.
                Recommended now: {recommendedRiskPct.toFixed(2)}% ({journalMoney(recommendedRiskAmount)}).
              </div>
            </div>
            {setRecommendedRiskPct && recommendedRiskPct > 0 && (
              <Button
                type="button"
                size="sm"
                className="bg-[#D4AF37] text-black hover:bg-[#F6C945]"
                onClick={applySmartRisk}
              >
                Apply Smart Risk
              </Button>
            )}
          </div>
          {pushStatus && (
            <div className="mt-2 text-xs text-slate-300">
              {pushStatus}
            </div>
          )}
        </div>

        <div className="md:col-span-4 rounded-xl border border-rose-400/30 bg-rose-950/20 p-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-sm font-black text-rose-200">
                EA Trading Control
              </div>
              <div className="mt-1 text-xs text-slate-300">
                Use this as the journal-side master switch. Stop Trading blocks new EA entries; Start Trading allows the EA again. Existing open trades remain managed by the EA.
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-rose-400/60 bg-rose-500/10 text-rose-100 hover:bg-rose-500/20"
                disabled={isTradeControlBusy}
                onClick={() => setTradingControl(false)}
              >
                Stop Trading
              </Button>
              <Button
                type="button"
                size="sm"
                className="bg-emerald-500 text-black hover:bg-emerald-400"
                disabled={isTradeControlBusy}
                onClick={() => setTradingControl(true)}
              >
                Start Trading
              </Button>
            </div>
          </div>
          {tradeControlStatus && (
            <div className="mt-2 text-xs text-slate-300">
              {tradeControlStatus}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
function CapitalAndRiskSummary({
  equity,
  riskAmount,
  riskPct,
}: {
  equity: number;
  riskAmount: number;
  riskPct: number;
}) {
  const journalMoney = useJournalMoney();
  return (
    <Card>
      <CardContent className="p-4 grid md:grid-cols-3 gap-4">
        <InfoStat label="Current Equity" value={journalMoney(equity)} />
        <InfoStat label="Risk % per Trade" value={`${fmt(riskPct)}%`} />
        <InfoStat label="Risk Amount (auto)" value={journalMoney(riskAmount)} />
      </CardContent>
    </Card>
  );
}

/* =========================================================================
   Badge Showcase
============================================================================ */
function BadgeShowcase({
  badge,
  tradeCount,
}: {
  badge: { name: string; imagePath: string } | null;
  tradeCount: number;
}) {
  const tiers = [
    {
      key: "Silver",
      name: "Silver • 25 Trades Survived",
      at: 25,
      img: "/badges/silver.png",
    },
    {
      key: "Gold",
      name: "Gold • 50 Trades Logged",
      at: 50,
      img: "/badges/gold.png",
    },
    {
      key: "Platinum",
      name: "Platinum • 75 Trades Logged",
      at: 75,
      img: "/badges/platinum.png",
    },
    {
      key: "Diamond",
      name: "Diamond • 100 Trades Logged",
      at: 100,
      img: "/badges/diamond.png",
    },
    {
      key: "Elite",
      name: "Elite • 150 Trades Logged",
      at: 150,
      img: "/badges/elite.png",
    },
    {
      key: "Legendary",
      name: "Legendary • 200 Trades Proven",
      at: 200,
      img: "/badges/legendary.png",
    },
  ];
  const current =
    badge ??
    (tradeCount >= 25 ? { name: tiers[0].name, imagePath: tiers[0].img } : null);
  const nextTier = tiers.find((t) => tradeCount < t.at);
  const pct = nextTier
    ? Math.min(100, Math.round((tradeCount / nextTier.at) * 100))
    : 100;
  const left = nextTier ? Math.max(0, nextTier.at - tradeCount) : 0;

  return (
    <Card>
      <CardContent className="p-5">
        <div className="grid md:grid-cols-3 gap-5 items-center">
          <div className="flex justify-center">
            <div className="w-36 h-44 rounded-md border border-slate-800 bg-slate-950/80 text-slate-100 grid place-items-center overflow-hidden">
              <img
                src={current?.imagePath || "/badges/silver.png"}
                alt={current?.name || "Silver"}
                className="object-contain w-32 h-40"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <div className="text-xl font-semibold">
              {current?.name || "Starter • Keep building trades"}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Badges are now issued from total journal trade count.
            </div>
            <div className="text-sm text-slate-300 mt-1">
              Journal trades counted: <strong>{tradeCount}</strong>
            </div>
            {nextTier ? (
              <>
                <div className="text-sm text-slate-300 mt-2">
                  Next badge: <strong>{nextTier.key}</strong> at {nextTier.at}{" "}
                  trades.
                </div>
                <div className="w-full h-2 rounded-full bg-slate-900/80 text-slate-100 border-slate-800 dark:bg-slate-800 mt-2 overflow-hidden">
                  <div
                    className="h-2 bg-indigo-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {left} more trade(s) to {nextTier.key}.
                </div>
              </>
            ) : (
              <div className="text-sm text-emerald-600 mt-3">
                You've reached the top tier. 🏆
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* =========================================================================
   Risk rows — Deriv
============================================================================ */
function MarketSizerRowDeriv({
  market,
  riskAmount,
}: {
  market: MarketName;
  riskAmount: number;
}) {
  const journalMoney = useJournalMoney();
  const storageKey = `ust-riskpips-${market}`;
  const [riskPips, setRiskPips] = useState<number>(() => {
    const raw =
      typeof window !== "undefined" ? localStorage.getItem(storageKey) : null;
    return raw ? Number(raw) : 0;
  });
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(storageKey, String(riskPips || 0));
    }
  }, [storageKey, riskPips]);

  const lot = calcLotSizeDeriv(riskAmount, market, riskPips);

  return (
    <div className="grid md:grid-cols-12 gap-3 items-end border rounded-lg p-3 bg-[#D4AF37]/10 border-[#D4AF37]">
      <div className="md:col-span-5 font-medium">{market}</div>
      <div className="md:col-span-3">
        <Label>Risk Pips</Label>
        <Input
          type="number"
          value={riskPips}
          onChange={(e) => setRiskPips(Number(e.target.value) || 0)}
        />
      </div>
      <div className="md:col-span-4">
        <Label>Lot Size (auto)</Label>
        <div className="h-10 grid place-items-center rounded-md border border-slate-800 bg-slate-950/80 text-slate-100">
          <strong>{lot}</strong>
        </div>
        <div className="text-[11px] text-slate-400 mt-1">
          Risk: {journalMoney(riskAmount)}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   Universal Risk Sizer (FX / Majors)
============================================================================ */
function RiskSizerUniversalPanel({
  title,
  storagePrefix,
  rows,
  riskAmount,
}: {
  title: string;
  storagePrefix: string;
  rows: { id: string; defaultSymbol: string; defaultPipValue?: number }[];
  riskAmount: number;
}) {
  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <h4 className="text-lg font-semibold">{title}</h4>
        <p className="text-sm text-slate-300">
          Lot size = Risk Amount ÷ (Risk Pips × Pip Value per 1 lot). Enter your
          broker's pip value per lot.
        </p>
        <div className="space-y-3">
          {rows.map((r) => (
            <UniversalSizerRow
              key={r.id}
              storagePrefix={storagePrefix}
              rowId={r.id}
              defaultSymbol={r.defaultSymbol}
              defaultPipValue={r.defaultPipValue}
              riskAmount={riskAmount}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
function UniversalSizerRow({
  storagePrefix,
  rowId,
  defaultSymbol,
  defaultPipValue,
  riskAmount,
}: {
  storagePrefix: string;
  rowId: string;
  defaultSymbol: string;
  defaultPipValue?: number;
  riskAmount: number;
}) {
  const symKey = `${storagePrefix}-${rowId}-symbol`;
  const pipsKey = `${storagePrefix}-${rowId}-riskpips`;
  const pipValKey = `${storagePrefix}-${rowId}-pipval`;

  const [symbol, setSymbol] = useState<string>(() => {
    const raw =
      typeof window !== "undefined" ? localStorage.getItem(symKey) : null;
    return raw ?? defaultSymbol;
  });
  const [riskPips, setRiskPips] = useState<number>(() => {
    const raw =
      typeof window !== "undefined" ? localStorage.getItem(pipsKey) : null;
    return raw ? Number(raw) : 0;
  });
  const [pipVal, setPipVal] = useState<number>(() => {
    const raw =
      typeof window !== "undefined" ? localStorage.getItem(pipValKey) : null;
    const def = defaultPipValue ?? 0;
    return raw ? Number(raw) : def;
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(symKey, symbol);
      localStorage.setItem(pipsKey, String(riskPips || 0));
      localStorage.setItem(pipValKey, String(pipVal || 0));
    }
  }, [symKey, pipsKey, pipValKey, symbol, riskPips, pipVal]);

  const lot = calcLotSizeUniversal(riskAmount, riskPips, pipVal);

  return (
    <div className="grid md:grid-cols-12 gap-3 items-end border rounded-lg p-3 bg-[#D4AF37]/10 border-[#D4AF37]">
      <div className="md:col-span-4">
        <Label>Symbol</Label>
        <Input
          value={symbol}
          onChange={(e) => setSymbol(e.target.value.toUpperCase())}
        />
      </div>
      <div className="md:col-span-3">
        <Label>Risk Pips</Label>
        <Input
          type="number"
          value={riskPips}
          onChange={(e) => setRiskPips(Number(e.target.value) || 0)}
        />
      </div>
      <div className="md:col-span-3">
        <Label>Pip Value / Lot (USD)</Label>
        <Input
          type="number"
          step="0.01"
          value={pipVal}
          onChange={(e) => setPipVal(Number(e.target.value) || 0)}
        />
      </div>
      <div className="md:col-span-2">
        <Label>Lot Size (auto)</Label>
        <div className="h-10 grid place-items-center rounded-md border border-slate-800 bg-slate-950/80 text-slate-100">
          <strong>{lot}</strong>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   Searchable Combobox Market Picker for Journal
============================================================================ */
function getCustomSymbolsFromStorage() {
  if (typeof window === "undefined") return [] as string[];

  // fetch symbols from stored risk tabs if available
  const fxIds = ["1", "2", "3", "4", "5"];
  const majorIds = ["xau", "nas", "us30", "btc"];
  const grab = (key: string) => {
    const v = localStorage.getItem(key);
    return v && v.trim() ? v.trim().toUpperCase() : null;
  };

  const fx = fxIds
    .map((id) => grab(`ust-fx-${id}-symbol`))
    .filter(Boolean) as string[];
  const majors = majorIds
    .map((id) => grab(`ust-majors-${id}-symbol`))
    .filter(Boolean) as string[];

  // Default built-in markets
  const deriv = [
    "Step Index",
    "Volatility 75 (1s) Index",
    "Volatility 75 Index",
    "Volatility 50 Index", // ✅ ADD THIS
    "Volatility 25 (1s) Index",
    "Volatility 25 Index",
  ];

  // Default FX + Major indices if nothing is stored yet
  const defaults = [
    "EURUSD",
    "GBPUSD",
    "USDJPY",
    "AUDUSD",
    "USDCAD",
    "XAUUSD",
    "US Tech 100",
    "US30",
    "BTCUSD",
  ];

  // Combine and dedupe
  const seen = new Set<string>();
  return [...deriv, ...defaults, ...fx, ...majors].filter((s) =>
    seen.has(s) ? false : (seen.add(s), true),
  );
}

function MarketPicker({
  value,
  onChange,
  placeholder = "Select or type a symbol…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const options = useMemo(() => getCustomSymbolsFromStorage(), []);
  const display = value || placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
        >
          <span className={value ? "" : "text-slate-400"}>{display}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[--radix-popover-trigger-width] p-0 z-[80] bg-slate-950 border border-slate-800 text-slate-100 shadow-xl shadow-black/40"
      >
        <Command>
          <CommandInput placeholder="Search markets or symbols…" />
          <CommandList>
            <CommandEmpty>No results.</CommandEmpty>

            <CommandGroup heading="Saved & Deriv">
              {options.map((opt) => (
                <CommandItem
                  key={opt}
                  value={opt}
                  onSelect={() => {
                    onChange(opt);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={`mr-2 h-4 w-4 ${opt === value ? "opacity-100" : "opacity-0"}`}
                  />
                  {opt}
                </CommandItem>
              ))}
            </CommandGroup>

            {value && !options.includes(value.toUpperCase()) && (
              <CommandGroup heading="Typed">
                <CommandItem
                  value={value.toUpperCase()}
                  onSelect={() => {
                    onChange(value.toUpperCase());
                    setOpen(false);
                  }}
                >
                  <Check className="mr-2 h-4 w-4 opacity-100" />
                  {value.toUpperCase()}
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* =========================================================================
   Multi Quick Logger (updated to use MarketPicker)
============================================================================ */
function MultiQuickLogger({
  initialRows = 3,
  maxRows = 4,
  locked,
  onLogged,
}: {
  initialRows?: number;
  maxRows?: number;
  locked?: boolean;
  onLogged: (
    rows: { market: string; strategy: StrategyName; pnl: number }[],
  ) => void;
}) {
  const { currencyCode } = useContext(JournalAccountContext);
  type Pending = {
    id: string;
    market: string;
    strategy: StrategyName;
    pnl: number;
  };
  const emptyRow = (): Pending => ({
    id: `${Math.random().toString(36).slice(2, 8)}`,
    market: "Volatility 75 (1s) Index",
    strategy: "Ultimate M1 Trend setup",
    pnl: 0,
  });

  const [rows, setRows] = useState<Pending[]>(
    Array.from({ length: initialRows }, emptyRow),
  );

  function updateRow(id: string, patch: Partial<Pending>) {
    setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  function removeRow(id: string) {
    setRows((r) => (r.length > 1 ? r.filter((x) => x.id !== id) : r));
  }

  function logAll() {
    if (locked) return;
    const valid = rows.filter((r) => !isNaN(r.pnl));
    if (!valid.length) return;
    onLogged(valid);
    setRows([emptyRow(), ...rows.slice(0, initialRows - 1)]);
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-lg font-semibold">
            Quick Logger (up to {maxRows})
          </h4>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={rows.length >= maxRows || locked}
              onClick={() => setRows([...rows, emptyRow()])}
            >
              + Add Slot
            </Button>
            <Button onClick={logAll} disabled={locked}>
              Log All
            </Button>
          </div>
        </div>
        {locked && (
          <div className="text-xs text-rose-700">
            Locked due to daily max loss. Adjust on Dashboard.
          </div>
        )}

        <div className="space-y-3">
          {rows.map((r, idx) => (
            <div
              key={r.id}
              className={`grid md:grid-cols-12 gap-3 items-end rounded-lg border p-3 ${
                locked ? "opacity-60 pointer-events-none" : ""
              }`}
            >
              <div className="md:col-span-1 text-xs text-slate-400">
                #{idx + 1}
              </div>

              <div className="md:col-span-3">
                <Label>Market</Label>
                <MarketPicker
                  value={r.market}
                  onChange={(val) => updateRow(r.id, { market: val })}
                />
              </div>

              <div className="md:col-span-5">
                <Label>Strategy</Label>
                <Select
                  value={r.strategy}
                  onValueChange={(v: StrategyName) =>
                    updateRow(r.id, { strategy: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[70] bg-slate-950 border border-slate-800 text-slate-100 shadow-xl shadow-black/40">
                    {STRATEGIES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-2">
                <Label>PnL ({currencyCode})</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={r.pnl}
                  onChange={(e) =>
                    updateRow(r.id, { pnl: Number(e.target.value) || 0 })
                  }
                />
              </div>

              <div className="md:col-span-1">
                <Button
                  variant="outline"
                  className="text-yellow-500 border-yellow-500 hover:bg-yellow-500 hover:text-black transition-colors"
                  onClick={() => removeRow(r.id)}
                  disabled={locked}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* =========================================================================
   Journal (grouped by session) – with % next to totals
============================================================================ */
function JournalGrouped({
  trades,
  onDelete,
  sessionId,
  startBalance,
}: {
  trades: TradeRow[];
  onDelete: (id: string) => void;
  sessionId: string | null;
  startBalance: number;
}) {
  const { storageKey } = useContext(JournalAccountContext);
  const journalMoney = useJournalMoney();
  const [journalSearch, setJournalSearch] = React.useState("");
  const [journalFilter, setJournalFilter] = React.useState<
    "all" | "wins" | "losses" | "withdrawals" | "deposits"
  >("all");
  const [selectedTrade, setSelectedTrade] = React.useState<TradeRow | null>(
    null,
  );

  const histRaw =
    typeof window !== "undefined"
      ? localStorage.getItem(storageKey("ust-session-history"))
      : "[]";
  const hist: string[] = histRaw ? JSON.parse(histRaw) : [];
  const sessionsSorted = [...hist].map(Number).sort((a, b) => a - b);
  const all = [...trades].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const tradeOnly = all.filter((t) => !["withdrawal", "deposit"].includes(t.kind ?? "trade"));
  const withdrawalsOnly = all.filter(
    (t) => (t.kind ?? "trade") === "withdrawal",
  );
  const depositsOnly = all.filter((t) => (t.kind ?? "trade") === "deposit");
  const wins = tradeOnly.filter((t) => (t.pnl || 0) > 0).length;
  const losses = tradeOnly.filter((t) => (t.pnl || 0) < 0).length;
  const be = tradeOnly.filter((t) => (t.pnl || 0) === 0).length;
  const totalPnl = tradeOnly.reduce((a, t) => a + (t.pnl || 0), 0);
  const totalWithdrawn = withdrawalsOnly.reduce(
    (a, t) => a + (t.amount || 0),
    0,
  );
  const totalDeposited = depositsOnly.reduce((a, t) => a + (t.amount || 0), 0);
  const winRate = tradeOnly.length ? (wins / tradeOnly.length) * 100 : 0;
  const avgPnl = tradeOnly.length ? totalPnl / tradeOnly.length : 0;
  const bestTrade = tradeOnly.length
    ? Math.max(...tradeOnly.map((t) => t.pnl || 0))
    : 0;
  const worstTrade = tradeOnly.length
    ? Math.min(...tradeOnly.map((t) => t.pnl || 0))
    : 0;

  const filteredAll = all.filter((t) => {
    const q = journalSearch.trim().toLowerCase();
    const matchesText =
      !q ||
      `${t.symbol} ${t.notes || ""} ${t.source || ""}`
        .toLowerCase()
        .includes(q);
    const kind = t.kind ?? "trade";
    const matchesFilter =
      journalFilter === "all" ||
      (journalFilter === "wins" && !["withdrawal", "deposit"].includes(kind) && (t.pnl || 0) > 0) ||
      (journalFilter === "losses" &&
        !["withdrawal", "deposit"].includes(kind) &&
        (t.pnl || 0) < 0) ||
      (journalFilter === "withdrawals" && kind === "withdrawal") ||
      (journalFilter === "deposits" && kind === "deposit");
    return matchesText && matchesFilter;
  });

  type Bucket = { title: string; rows: TradeRow[]; startTs?: number };
  const buckets: Bucket[] = [];
  function titleFor(ts: number, idx: number) {
    const d = new Date(ts);
    return `Trade Batch ${idx + 1} (${d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })})`;
  }
  if (sessionsSorted.length) {
    for (let i = 0; i < sessionsSorted.length; i++) {
      const start = sessionsSorted[i];
      const end =
        i < sessionsSorted.length - 1 ? sessionsSorted[i + 1] : Infinity;
      const rows = filteredAll.filter(
        (t) => (t.ts || 0) >= start && (t.ts || 0) < end,
      );
      if (rows.length)
        buckets.push({ title: titleFor(start, i), rows, startTs: start });
    }
  } else if (filteredAll.length)
    buckets.push({ title: "All Trades", rows: filteredAll });

  const totalAll = (rows: TradeRow[]) =>
    rows.reduce(
      (a, t) => a + (["withdrawal", "deposit"].includes(t.kind ?? "trade") ? 0 : t.pnl || 0),
      0,
    );
  const priorPnlBefore = (ts: number) =>
    all
      .filter((t) => (t.ts || 0) < ts && !["withdrawal", "deposit"].includes(t.kind ?? "trade"))
      .reduce((a, t) => a + (t.pnl || 0), 0);
  const qualityLabel =
    winRate >= 60 && totalPnl >= 0
      ? "A-Grade Execution"
      : winRate >= 45
        ? "Needs Review"
        : tradeOnly.length
          ? "Protect Capital"
          : "No Trades Yet";
  const qualityTone =
    winRate >= 60 && totalPnl >= 0
      ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
      : winRate >= 45
        ? "border-[#F6C945]/40 bg-[#F6C945]/10 text-[#F6C945]"
        : tradeOnly.length
          ? "border-rose-400/40 bg-rose-500/10 text-rose-300"
          : "border-slate-600 bg-slate-800/60 text-slate-300";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20 xl:col-span-2">
          <CardContent className="p-4 md:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-lg border border-[#F6C945]/35 bg-[#F6C945]/10 text-[#F6C945]">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold uppercase tracking-wide text-white">
                    Trade Log
                  </h4>
                  <p className="text-xs text-slate-400">
                    Clean history of imported and manual trades.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                onClick={() => exportCsv(trades)}
                className="border-[#F6C945]/50 bg-[#F6C945]/10 text-[#F6C945] hover:bg-[#F6C945] hover:text-black"
              >
                Export CSV
              </Button>
            </div>
            <div className="mb-4 grid gap-3 md:grid-cols-[1fr_auto]">
              <Input
                value={journalSearch}
                onChange={(e) => setJournalSearch(e.target.value)}
                placeholder="Search market, notes, source..."
                className="border-slate-700 bg-slate-950/60 text-white placeholder:text-slate-400"
              />
              <div className="flex flex-wrap gap-2">
                {(["all", "wins", "losses", "withdrawals", "deposits"] as const).map(
                  (f) => (
                    <Button
                      key={f}
                      type="button"
                      variant="outline"
                      onClick={() => setJournalFilter(f)}
                      className={`${journalFilter === f ? "border-[#F6C945] bg-[#F6C945] text-black" : "border-slate-700 bg-slate-950/40 text-slate-300 hover:bg-slate-800"} capitalize`}
                    >
                      {f}
                    </Button>
                  ),
                )}
              </div>
            </div>
            {buckets.length ? (
              <div className="space-y-4">
                {buckets
                  .slice()
                  .reverse()
                  .map((b, i) => {
                    const total = totalAll(b.rows);
                    const baseEquity = b.startTs
                      ? startBalance + priorPnlBefore(b.startTs)
                      : startBalance;
                    const pct = formatPct(total, baseEquity);
                    const rowsTradeOnly = b.rows.filter(
                      (r) => !["withdrawal", "deposit"].includes(r.kind ?? "trade"),
                    );
                    const sw = rowsTradeOnly.filter(
                      (r) => (r.pnl || 0) > 0,
                    ).length;
                    const sessionWinRate = rowsTradeOnly.length
                      ? (sw / rowsTradeOnly.length) * 100
                      : 0;
                    return (
                      <div
                        key={i}
                        className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/35"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/70 px-4 py-3">
                          <div>
                            <div className="font-bold text-white">
                              {b.title}
                            </div>
                            <div className="text-xs text-slate-400">
                              {rowsTradeOnly.length} trades •{" "}
                              {fmt(sessionWinRate)}% WR
                            </div>
                          </div>
                          <div className="flex items-baseline gap-2">
                            <div
                              className={`text-xl font-black ${total >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                            >
                              {total >= 0 ? "+" : ""}
                              {journalMoney(Number(total.toFixed(2)))}
                            </div>
                            {pct && (
                              <span className="text-xs text-slate-400">
                                ({pct})
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="hidden grid-cols-12 border-b border-slate-800 bg-slate-950/70 px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-400 md:grid">
                          <div className="col-span-2">Time</div>
                          <div className="col-span-2">Market</div>
                          <div className="col-span-4">Strategy / Notes</div>
                          <div className="col-span-2">Source</div>
                          <div className="col-span-1 text-right">PnL</div>
                          <div className="col-span-1 text-right">Action</div>
                        </div>
                        {b.rows
                          .slice()
                          .reverse()
                          .map((t) => {
                            const kind = t.kind ?? "trade";
                            const isWithdrawal = kind === "withdrawal";
                            const isDeposit = kind === "deposit";
                            const amount = isWithdrawal || isDeposit
                              ? t.amount || 0
                              : t.pnl || 0;
                            const amountTone = isWithdrawal
                              ? "text-[#F6C945]"
                              : isDeposit || amount >= 0
                                ? "text-emerald-400"
                                : "text-rose-400";
                            return (
                              <div
                                key={t.id}
                                onClick={() => setSelectedTrade(t)}
                                className="mx-3 mb-3 grid cursor-pointer grid-cols-1 gap-2 rounded-xl border border-slate-800/80 bg-slate-900/40 px-3 py-3 text-sm text-slate-200 transition hover:bg-slate-800/55 md:mx-0 md:mb-0 md:grid-cols-12 md:items-center md:rounded-none md:border-0 md:border-b md:border-slate-800/70 md:bg-transparent md:px-4"
                              >
                                <div className="text-slate-300 md:col-span-2">
                                  {t.ts
                                    ? new Date(t.ts).toLocaleString(undefined, {
                                        month: "short",
                                        day: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })
                                    : "—"}
                                </div>
                                <div className="flex items-center gap-2 font-bold text-white md:col-span-2">
                                  <span>{t.symbol}</span>
                                  {isWithdrawal && (
                                    <span className="rounded-full bg-[#F6C945] px-2 py-[2px] text-[10px] font-black text-black">
                                      Withdrawal
                                    </span>
                                  )}
                                  {isDeposit && (
                                    <span className="rounded-full bg-emerald-500 px-2 py-[2px] text-[10px] font-black text-white">
                                      Deposit
                                    </span>
                                  )}
                                </div>
                                <div className="text-slate-300 md:col-span-4">
                                  {t.notes || "—"}
                                </div>
                                <div className="md:col-span-2">
                                  <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-1 text-xs capitalize text-slate-300">
                                    {t.source || "manual"}
                                  </span>
                                </div>
                                <div
                                  className={`font-black md:col-span-1 md:text-right ${amountTone}`}
                                >
                                  {isWithdrawal ? "-" : isDeposit || amount >= 0 ? "+" : ""}
                                  {journalMoney(Number(amount.toFixed(2)))}
                                </div>
                                <div className="md:col-span-1 md:text-right">
                                  <Button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDelete(t.id);
                                    }}
                                    size="sm"
                                    className="border border-rose-400/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500 hover:text-white"
                                  >
                                    Delete
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-8 text-center text-sm text-slate-400">
                No matching trades yet. Use Quick Logger above or adjust your
                filter.
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20">
            <CardContent className="p-5">
              <div className="mb-4 flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-lg border border-emerald-400/35 bg-emerald-500/10 text-emerald-300">
                  <Target className="h-4 w-4" />
                </div>
                <h4 className="text-base font-extrabold uppercase tracking-wide text-white">
                  Execution Snapshot
                </h4>
              </div>
              <div className="space-y-2">
                <MetricRow
                  label="Best Trade"
                  value={journalMoney(Number(bestTrade.toFixed(2)))}
                  tone="positive"
                  icon="growth"
                />
                <MetricRow
                  label="Worst Trade"
                  value={journalMoney(Number(worstTrade.toFixed(2)))}
                  tone="negative"
                  icon="down"
                />
                <MetricRow
                  label="Break Even"
                  value={`${be}`}
                  tone="blue"
                  icon="scale"
                />
                <MetricRow
                  label="Total Trades"
                  value={`${tradeOnly.length}`}
                  tone="purple"
                  icon="bars"
                />
              </div>
            </CardContent>
          </Card>
          <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100 shadow-xl shadow-black/20">
            <CardContent className="p-5">
              <div className="mb-4 flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-lg border border-[#F6C945]/35 bg-[#F6C945]/10 text-[#F6C945]">
                  <Info className="h-4 w-4" />
                </div>
                <h4 className="text-base font-extrabold uppercase tracking-wide text-white">
                  Selected Trade
                </h4>
              </div>
              {selectedTrade ? (
                <div className="space-y-3 text-sm">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                    <p className="text-xs uppercase tracking-widest text-slate-400">
                      Market
                    </p>
                    <p className="text-lg font-black text-white">
                      {selectedTrade.symbol}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                      <p className="text-xs uppercase tracking-widest text-slate-400">
                        Result
                      </p>
                      <p
                        className={`text-xl font-black ${(selectedTrade.kind ?? "trade") === "withdrawal" ? "text-[#F6C945]" : (selectedTrade.kind ?? "trade") === "deposit" ? "text-emerald-400" : (selectedTrade.pnl || 0) >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                      >
                        {(selectedTrade.kind ?? "trade") === "withdrawal"
                          ? `-${journalMoney(selectedTrade.amount || 0)}`
                          : (selectedTrade.kind ?? "trade") === "deposit"
                            ? `+${journalMoney(selectedTrade.amount || 0)}`
                            : `${(selectedTrade.pnl || 0) >= 0 ? "+" : ""}${journalMoney(selectedTrade.pnl || 0)}`}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                      <p className="text-xs uppercase tracking-widest text-slate-400">
                        Source
                      </p>
                      <p className="text-lg font-black capitalize text-white">
                        {selectedTrade.source || "manual"}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                    <p className="text-xs uppercase tracking-widest text-slate-400">
                      Notes
                    </p>
                    <p className="mt-1 text-slate-300">
                      {selectedTrade.notes || "No notes captured."}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-sm text-slate-400">
                  Click any trade row to inspect the full journal detail here.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function JournalStat({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "positive" | "negative" | "warning" | "gold" | "blue" | "neutral";
}) {
  const toneCls =
    tone === "positive"
      ? "text-emerald-400 border-emerald-400/25 bg-emerald-500/10"
      : tone === "negative"
        ? "text-rose-400 border-rose-400/25 bg-rose-500/10"
        : tone === "warning" || tone === "gold"
          ? "text-[#F6C945] border-[#F6C945]/25 bg-[#F6C945]/10"
          : tone === "blue"
            ? "text-blue-400 border-blue-400/25 bg-blue-500/10"
            : "text-white border-slate-700 bg-slate-900/70";
  return (
    <div
      className={`rounded-xl border p-3 shadow-lg shadow-black/10 sm:p-4 ${toneCls}`}
    >
      <p className="text-xs font-bold text-slate-300 sm:text-sm">{label}</p>
      <div className="mt-2 break-words text-2xl font-black sm:text-3xl">
        {value}
      </div>
      {hint && <p className="mt-1 text-xs text-slate-400 sm:text-sm">{hint}</p>}
    </div>
  );
}

/* =========================================================================
   Analytics
============================================================================ */
function AnalyticsPanel({ trades }: { trades: TradeRow[] }) {
  const journalMoney = useJournalMoney();
  const analytics = useMemo(() => {
    const tradeOnly = trades
      .filter((t) => !["withdrawal", "deposit"].includes(t.kind ?? "trade"))
      .slice()
      .sort((a, b) => (a.ts || 0) - (b.ts || 0));

    const closed = tradeOnly.length;
    const wins = tradeOnly.filter((t) => (t.pnl || 0) > 0);
    const losses = tradeOnly.filter((t) => (t.pnl || 0) < 0);
    const be = tradeOnly.filter((t) => (t.pnl || 0) === 0);
    const pnl = tradeOnly.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const grossWin = wins.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const grossLossAbs = Math.abs(
      losses.reduce((sum, t) => sum + (t.pnl || 0), 0),
    );
    const winRate = closed ? (wins.length / closed) * 100 : 0;
    const avgWin = wins.length ? grossWin / wins.length : 0;
    const avgLoss = losses.length ? grossLossAbs / losses.length : 0;
    const profitFactor =
      grossLossAbs > 0 ? grossWin / grossLossAbs : grossWin > 0 ? grossWin : 0;
    const expectancy = closed ? pnl / closed : 0;
    const bestTrade = tradeOnly.length
      ? Math.max(...tradeOnly.map((t) => t.pnl || 0))
      : 0;
    const worstTrade = tradeOnly.length
      ? Math.min(...tradeOnly.map((t) => t.pnl || 0))
      : 0;

    const byMarketMap: Record<
      string,
      {
        name: string;
        pnl: number;
        trades: number;
        wins: number;
        losses: number;
      }
    > = {};
    const byStrategyMap: Record<
      string,
      {
        name: string;
        pnl: number;
        trades: number;
        wins: number;
        losses: number;
      }
    > = {};

    tradeOnly.forEach((t) => {
      const market = t.symbol || "Unknown";
      const strategy = t.notes?.toLowerCase().includes("range")
        ? "Ultimate M1 Range setup"
        : "Ultimate M1 Trend setup";
      if (!byMarketMap[market])
        byMarketMap[market] = {
          name: market,
          pnl: 0,
          trades: 0,
          wins: 0,
          losses: 0,
        };
      if (!byStrategyMap[strategy])
        byStrategyMap[strategy] = {
          name: strategy,
          pnl: 0,
          trades: 0,
          wins: 0,
          losses: 0,
        };
      [byMarketMap[market], byStrategyMap[strategy]].forEach((bucket) => {
        bucket.pnl += t.pnl || 0;
        bucket.trades += 1;
        if ((t.pnl || 0) > 0) bucket.wins += 1;
        if ((t.pnl || 0) < 0) bucket.losses += 1;
      });
    });

    const byMarket = Object.values(byMarketMap)
      .map((x) => ({
        ...x,
        pnl: Number(x.pnl.toFixed(2)),
        winRate: x.trades ? (x.wins / x.trades) * 100 : 0,
      }))
      .sort((a, b) => b.pnl - a.pnl);
    const byStrategy = Object.values(byStrategyMap)
      .map((x) => ({
        ...x,
        pnl: Number(x.pnl.toFixed(2)),
        winRate: x.trades ? (x.wins / x.trades) * 100 : 0,
      }))
      .sort((a, b) => b.pnl - a.pnl);

    let running = 0;
    const equityCurve = tradeOnly.map((t, i) => {
      running += t.pnl || 0;
      return {
        trade: i + 1,
        pnl: Number(running.toFixed(2)),
        result: Number((t.pnl || 0).toFixed(2)),
        market: t.symbol || "Unknown",
      };
    });

    const outcomeData = [
      { name: "Wins", count: wins.length },
      { name: "Losses", count: losses.length },
      { name: "BE", count: be.length },
    ];

    return {
      tradeOnly,
      closed,
      wins: wins.length,
      losses: losses.length,
      be: be.length,
      pnl,
      winRate,
      avgWin,
      avgLoss,
      profitFactor,
      expectancy,
      bestTrade,
      worstTrade,
      byMarket,
      byStrategy,
      equityCurve,
      outcomeData,
      bestMarket: byMarket[0],
      bestStrategy: byStrategy[0],
    };
  }, [trades]);

  const coachTone =
    analytics.pnl >= 0
      ? "text-emerald-300 border-emerald-400/25 bg-emerald-500/10"
      : "text-rose-300 border-rose-400/25 bg-rose-500/10";
  const coachMessage =
    analytics.closed === 0
      ? "No closed trades yet. Once trades are logged, this page will identify your best market, best setup and behaviour pattern."
      : analytics.profitFactor >= 1.5
        ? "Performance is healthy. Keep focusing on the highest-confidence A-setups and avoid increasing lot size too early."
        : analytics.winRate >= 50 && analytics.pnl < 0
          ? "Win rate is acceptable, but losses are too large. Tighten stop discipline and reduce average loss."
          : analytics.winRate < 45
            ? "Accuracy is weak. Reduce trades and only execute setups that match the checklist."
            : "Performance is stable but needs sharper filtering. Prioritise the best market and setup below.";

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden border-slate-800/80 bg-gradient-to-br from-[#0b1220] via-[#0d1627] to-[#121827] text-slate-100 shadow-xl shadow-black/20">
        <CardContent className="p-5 md:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.35em] text-[#F6C945]">
                Performance Command Centre
              </p>
              <h3 className="mt-1 text-2xl font-black text-white md:text-3xl">
                Analytics Overview
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                Know what is working, what is costing you, and where to focus
                next.
              </p>
            </div>
            <div
              className={`rounded-2xl border px-4 py-3 text-sm font-bold ${coachTone}`}
            >
              🧠 Coach: {analytics.pnl >= 0 ? "Controlled" : "Review Required"}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <AnalyticsStat
              title="Net PnL"
              value={`${analytics.pnl >= 0 ? "+" : ""}${journalMoney(Number(analytics.pnl.toFixed(2)))}`}
              hint={`${analytics.closed} closed trades`}
              tone={analytics.pnl >= 0 ? "positive" : "negative"}
            />
            <AnalyticsStat
              title="Win Rate"
              value={`${fmt(analytics.winRate)}%`}
              hint={`${analytics.wins}W / ${analytics.losses}L / ${analytics.be}BE`}
              tone={
                analytics.winRate >= 55
                  ? "positive"
                  : analytics.winRate >= 45
                    ? "gold"
                    : "negative"
              }
            />
            <AnalyticsStat
              title="Profit Factor"
              value={
                analytics.profitFactor ? fmt(analytics.profitFactor) : "0.00"
              }
              hint="Gross wins ÷ gross losses"
              tone={
                analytics.profitFactor >= 1.5
                  ? "positive"
                  : analytics.profitFactor >= 1
                    ? "gold"
                    : "negative"
              }
            />
            <AnalyticsStat
              title="Expectancy"
              value={`${analytics.expectancy >= 0 ? "+" : ""}${journalMoney(Number(analytics.expectancy.toFixed(2)))}`}
              hint="Average value per trade"
              tone={analytics.expectancy >= 0 ? "positive" : "negative"}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="border-slate-800/80 bg-[#0b1220] text-slate-100 xl:col-span-2">
          <CardContent className="p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h4 className="text-lg font-black text-white">Progress Curve</h4>
                <p className="text-xs text-slate-400">
                  Cumulative PnL progression across closed trades.
                </p>
              </div>
              <span className="rounded-full border border-blue-400/20 bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-300">
                Live Journal Data
              </span>
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={analytics.equityCurve}
                  margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#334155"
                    opacity={0.55}
                  />
                  <XAxis
                    dataKey="trade"
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: "#334155" }}
                  />
                  <YAxis
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: "#334155" }}
                  />
                  <RTooltip
                    contentStyle={{
                      background: "#020617",
                      border: "1px solid #334155",
                      borderRadius: 12,
                      color: "#fff",
                    }}
                    formatter={(value: number) => [
                      journalMoney(Number(value)),
                      "Cumulative PnL",
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="pnl"
                    stroke="#38bdf8"
                    strokeWidth={3}
                    dot={{ r: 3 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-800/80 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100">
          <CardContent className="p-5">
            <h4 className="text-lg font-black text-white">Coach Diagnosis</h4>
            <p className="mt-1 text-xs text-slate-400">
              Actionable readout from the journal.
            </p>
            <div className="mt-4 rounded-2xl border border-[#F6C945]/20 bg-[#F6C945]/10 p-4 text-sm text-slate-200">
              {coachMessage}
            </div>
            <div className="mt-4 space-y-3">
              <InsightRow
                label="Best Market"
                value={
                  analytics.bestMarket
                    ? `${analytics.bestMarket.name} • ${journalMoney(analytics.bestMarket.pnl)}`
                    : "Waiting for data"
                }
              />
              <InsightRow
                label="Best Setup"
                value={
                  analytics.bestStrategy
                    ? `${analytics.bestStrategy.name} • ${fmt(analytics.bestStrategy.winRate)}% WR`
                    : "Waiting for data"
                }
              />
              <InsightRow
                label="Best Trade"
                value={`${analytics.bestTrade >= 0 ? "+" : ""}${journalMoney(Number(analytics.bestTrade.toFixed(2)))}`}
              />
              <InsightRow
                label="Worst Trade"
                value={`${analytics.worstTrade >= 0 ? "+" : ""}${journalMoney(Number(analytics.worstTrade.toFixed(2)))}`}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-slate-800/80 bg-[#0b1220] text-slate-100">
          <CardContent className="p-5">
            <h4 className="text-lg font-black text-white">PnL by Market</h4>
            <p className="text-xs text-slate-400">
              Shows which markets deserve more focus.
            </p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.byMarket}
                  margin={{ top: 8, right: 12, bottom: 40, left: 0 }}
                  barCategoryGap={18}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#334155"
                    opacity={0.55}
                  />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    height={58}
                    angle={-18}
                    textAnchor="end"
                    tickLine={false}
                    axisLine={{ stroke: "#334155" }}
                    tick={{ fontSize: 12, fill: "#cbd5e1" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={{ stroke: "#334155" }}
                    tick={{ fontSize: 12, fill: "#cbd5e1" }}
                  />
                  <RTooltip
                    contentStyle={{
                      background: "#020617",
                      border: "1px solid #334155",
                      borderRadius: 12,
                      color: "#fff",
                    }}
                    formatter={(value: number) => [
                      journalMoney(Number(value)),
                      "PnL",
                    ]}
                  />
                  <Bar
                    dataKey="pnl"
                    fill="#3b82f6"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={58}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-800/80 bg-[#0b1220] text-slate-100">
          <CardContent className="p-5">
            <h4 className="text-lg font-black text-white">
              Outcome Distribution
            </h4>
            <p className="text-xs text-slate-400">
              Quick view of wins, losses and break-even trades.
            </p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.outcomeData}
                  margin={{ top: 8, right: 12, bottom: 16, left: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#334155"
                    opacity={0.55}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#cbd5e1", fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: "#334155" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "#cbd5e1", fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: "#334155" }}
                  />
                  <RTooltip
                    contentStyle={{
                      background: "#020617",
                      border: "1px solid #334155",
                      borderRadius: 12,
                      color: "#fff",
                    }}
                  />
                  <Bar
                    dataKey="count"
                    fill="#F6C945"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={64}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <PerformanceTable
          title="Strategy Performance"
          rows={analytics.byStrategy}
          empty="No setup data yet."
        />
        <PerformanceTable
          title="Market Performance"
          rows={analytics.byMarket}
          empty="No market data yet."
        />
      </div>
    </div>
  );
}

function AnalyticsStat({
  title,
  value,
  hint,
  tone,
}: {
  title: string;
  value: string;
  hint: string;
  tone: "positive" | "negative" | "gold";
}) {
  const cls =
    tone === "positive"
      ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-300"
      : tone === "negative"
        ? "border-rose-400/25 bg-rose-500/10 text-rose-300"
        : "border-[#F6C945]/25 bg-[#F6C945]/10 text-[#F6C945]";
  return (
    <div className={`rounded-2xl border p-4 ${cls}`}>
      <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
        {title}
      </p>
      <p className="mt-2 text-3xl font-black">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{hint}</p>
    </div>
  );
}

function InsightRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2">
      <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
        {label}
      </span>
      <span className="text-right text-sm font-black text-white">{value}</span>
    </div>
  );
}

function PerformanceTable({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: Array<{
    name: string;
    pnl: number;
    trades: number;
    wins: number;
    losses: number;
    winRate: number;
  }>;
  empty: string;
}) {
  const journalMoney = useJournalMoney();
  return (
    <Card className="border-slate-800/80 bg-[#0b1220] text-slate-100">
      <CardContent className="p-5">
        <h4 className="text-lg font-black text-white">{title}</h4>
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-800">
          <div className="grid grid-cols-12 bg-slate-900/70 px-4 py-3 text-xs font-black uppercase tracking-wider text-slate-400">
            <div className="col-span-5">Name</div>
            <div className="col-span-2 text-right">PnL</div>
            <div className="col-span-2 text-right">Trades</div>
            <div className="col-span-3 text-right">Win Rate</div>
          </div>
          {rows.length ? (
            rows.map((r) => (
              <div
                key={r.name}
                className="grid grid-cols-12 border-t border-slate-800 px-4 py-3 text-sm"
              >
                <div className="col-span-5 font-bold text-white">{r.name}</div>
                <div
                  className={`col-span-2 text-right font-black ${r.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                >
                  {r.pnl >= 0 ? "+" : ""}
                  {journalMoney(r.pnl)}
                </div>
                <div className="col-span-2 text-right text-slate-300">
                  {r.trades}
                </div>
                <div className="col-span-3 text-right font-bold text-blue-300">
                  {fmt(r.winRate)}%
                </div>
              </div>
            ))
          ) : (
            <div className="p-5 text-center text-sm text-slate-400">
              {empty}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/* =========================================================================
   Smart Coach + SaaS polish helpers
============================================================================ */
function SmartCoachPanel({
  locked,
  lockOnHit,
  closed,
  wins,
  losses,
  bes,
  winRate,
  disciplineCue,
  pnl,
  maxLoss,
  riskPct,
  recommendedRiskPct,
  ruleBadges,
  sessionTarget,
  setupsToday,
}: {
  locked: boolean;
  lockOnHit: boolean;
  closed: number;
  wins: number;
  losses: number;
  bes: number;
  winRate: number;
  disciplineCue: string;
  pnl: number;
  maxLoss: number;
  riskPct: number;
  recommendedRiskPct: number;
  ruleBadges: string[];
  sessionTarget: string;
  setupsToday: string;
}) {
  const journalMoney = useJournalMoney();
  const isLocked = locked && lockOnHit;
  const primary = isLocked ? "Journal lock active. Pause and review your plan." : disciplineCue;
  const suggestions = [
    "Use a maximum of three setups across all charts. Count both legs together.",
    "Stop taking setups as soon as the cockpit reaches its daily target.",
    "Respect the planned R, stop and EA protection rules. A planned loss can earn full marks.",
    "Wait for the complete setup before entering.",
    "After a loss, pause and reset. Avoid chasing a recovery.",
  ];

  return (
    <Card className="overflow-hidden border-yellow-500/25 bg-[radial-gradient(circle_at_top_right,rgba(246,201,69,0.16),transparent_30%),linear-gradient(135deg,#07111f,#0b1220)] shadow-2xl shadow-black/25">
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-white">
            🧠 Smart Coach
          </CardTitle>
          <CardDescription className="text-slate-400">
            MT5 reminders · All-time results below
          </CardDescription>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-black ${isLocked ? "border-rose-400/40 bg-rose-500/10 text-rose-300" : "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"}`}
        >
          {isLocked ? "LOCKED" : "REVIEW"}
        </span>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-xl border border-yellow-500/25 bg-yellow-500/10 p-3 text-sm font-semibold text-yellow-200">
          {primary}
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-3 text-slate-300">
            Trades Tracked
            <br />
            <span className="text-lg font-black text-yellow-300">{closed}</span>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-3 text-slate-300">
            Overall Win Rate
            <br />
            <span className="text-lg font-black text-emerald-300">
              {fmt(winRate)}%
            </span>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-3 text-slate-300">
            W/L/BE
            <br />
            <span className="text-lg font-black text-sky-300">
              {wins}/{losses}/{bes}
            </span>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-3 text-slate-300">
            Net PnL
            <br />
            <span
              className={`text-lg font-black ${pnl >= 0 ? "text-emerald-300" : "text-rose-300"}`}
            >
              {journalMoney(pnl)}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
            Coach Signals
          </div>
          {suggestions.map((x) => (
            <div
              key={x}
              className="rounded-lg border border-slate-700/80 bg-slate-950/30 p-2 text-xs text-slate-200"
            >
              {x}
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-sky-400/20 bg-sky-500/10 p-3 text-xs text-sky-200">
          <span className="font-black">Next action:</span>{" "}
          {closed < 10
            ? "Keep importing trades until there is enough sample size."
            : winRate < 50
              ? "Open Analytics and cut the weakest market/setup."
              : "Scale only after win rate and PnL remain stable."}
        </div>

        <div className="flex flex-wrap gap-2">
          {ruleBadges.slice(0, 4).map((b) => (
            <span
              key={b}
              className="rounded-full border border-yellow-500/20 bg-yellow-500/10 px-2 py-1 text-[11px] font-bold text-yellow-200"
            >
              {b}
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* =========================================================================
   A-Setups Gallery
============================================================================ */
function PlanningPage({
  costs,
  setCosts,
  monthlyTarget,
  dailyTarget,
  weeklyTarget,
  tradingDays,
  monthlyProgress,
}: {
  costs: PlanningCost[];
  setCosts: (rows: PlanningCost[]) => void;
  monthlyTarget: number;
  dailyTarget: number;
  weeklyTarget: number;
  tradingDays: number;
  monthlyProgress: number;
}) {
  const journalMoney = useJournalMoney();
  const remaining = Math.max(0, monthlyTarget - monthlyProgress);
  const progressPct = monthlyTarget > 0 ? Math.min(100, (monthlyProgress / monthlyTarget) * 100) : 0;

  function updateCost(id: string, patch: Partial<PlanningCost>) {
    setCosts(costs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  function addCost() {
    setCosts([
      ...costs,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: "New Cost", amount: 0 },
    ]);
  }

  function removeCost(id: string) {
    setCosts(costs.filter((c) => c.id !== id));
  }

  return (
    <div className="grid gap-5">
      <Card className="overflow-hidden border-[#D4AF37]/25 bg-[radial-gradient(circle_at_top_left,rgba(246,201,69,0.14),transparent_30%),#07111f] text-slate-100">
        <CardHeader>
          <CardTitle className="text-white">🧭 UST Planning Page</CardTitle>
          <CardDescription className="text-slate-400">
            Build the month from real life costs first. UST then turns that number into realistic monthly, weekly and daily targets.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-4">
            <DashCard title="Monthly Cost Target" value={journalMoney(monthlyTarget)} hint="Auto-fills monthly target" tone="blue" icon="scale" />
            <DashCard title="Weekly Target" value={journalMoney(weeklyTarget)} hint="Auto-filled from planning" tone="positive" icon="calendar" />
            <DashCard title="Daily Target" value={journalMoney(dailyTarget)} hint={`${tradingDays} Mon–Fri days this month`} tone="positive" icon="growth" />
            <DashCard title="Remaining" value={journalMoney(remaining)} hint={`${fmt(progressPct)}% covered this month`} tone={remaining <= 0 && monthlyTarget > 0 ? "positive" : "neutral"} icon="wallet" />
          </div>

          <div className="rounded-2xl border border-slate-700/70 bg-slate-950/50 p-3">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-black text-white">Monthly Costs</h3>
                <p className="text-xs text-slate-400">Add every expected cost as a row. The total becomes the trading target for the month.</p>
              </div>
              <Button type="button" onClick={addCost} className="bg-[#D4AF37] text-black hover:bg-[#F6C945]">
                Add Cost
              </Button>
            </div>

            <div className="space-y-2">
              {costs.map((cost) => (
                <div key={cost.id} className="grid gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-2 md:grid-cols-[1fr_180px_auto]">
                  <Input
                    value={cost.name}
                    onChange={(e) => updateCost(cost.id, { name: e.target.value })}
                    placeholder="Cost name"
                    className="bg-slate-950/70 text-slate-100"
                  />
                  <Input
                    type="number"
                    value={cost.amount}
                    onChange={(e) => updateCost(cost.id, { amount: Number(e.target.value) || 0 })}
                    placeholder="Amount"
                    className="bg-slate-950/70 text-slate-100"
                  />
                  <Button type="button" variant="outline" onClick={() => removeCost(cost.id)} className="border-rose-500/40 text-rose-300 hover:bg-rose-500/10">
                    Remove
                  </Button>
                </div>
              ))}
              {!costs.length && (
                <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">
                  No costs added yet. Add your first monthly cost to create a plan.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4">
            <h3 className="font-black text-emerald-300">Planning Logic</h3>
            <p className="mt-1 text-sm text-slate-300">
              Monthly target = total planned costs. Daily target = monthly target divided by Monday–Friday trading days in the current month. Weekly target = daily target × 5.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ASetupsGallery() {
  const [items, setItems] = useLocalStorage<ASetup[]>("ust-asetups", []);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function addItem() {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    const id = `${Date.now()}-${Math.random().toString(36).slice(0, 6)}`;
    setItems([{ id, title: title || file.name, dataUrl, notes }, ...items]);
    setTitle("");
    setNotes("");
    setFile(null);
  }

  function conditionsFromNotes(text?: string) {
    return String(text || "")
      .split(/\n|,|;/)
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 8);
  }

  function setupScore(text?: string) {
    const conditions = conditionsFromNotes(text);
    if (!conditions.length) return 55;
    return Math.min(95, 55 + conditions.length * 8);
  }

  function setupStatus(score: number) {
    if (score >= 80)
      return {
        label: "🟢 READY",
        cls: "border-emerald-400/40 bg-emerald-500/10 text-emerald-300",
      };
    if (score >= 65)
      return {
        label: "🟡 FORMING",
        cls: "border-yellow-400/40 bg-yellow-500/10 text-yellow-300",
      };
    return {
      label: "🔵 STUDY",
      cls: "border-sky-400/40 bg-sky-500/10 text-sky-300",
    };
  }

  return (
    <div className="grid gap-5">
      <Card className="overflow-hidden border-yellow-500/20 bg-[radial-gradient(circle_at_top_left,rgba(246,201,69,0.12),transparent_28%),#07111f]">
        <CardHeader>
          <CardTitle className="text-white">
            🎯 A-Setup Execution Library
          </CardTitle>
          <CardDescription className="text-slate-400">
            Turn screenshots into repeatable execution cards with conditions,
            strength score and action status.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <Label>Setup Name</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ultimate Trend Buy A-Setup"
            />
          </div>
          <div className="md:col-span-5">
            <Label>Execution Checklist</Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Price above EMA315, SSL above EMA315, Pullback complete"
            />
          </div>
          <div className="md:col-span-2">
            <Label>Chart Image</Label>
            <input
              className="mt-2 text-sm"
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>
          <div className="md:col-span-2 self-end">
            <Button
              className="w-full bg-yellow-500 text-black hover:bg-yellow-400"
              disabled={!file}
              onClick={addItem}
            >
              Add Setup
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="border-emerald-500/20 bg-emerald-500/5">
          <CardContent className="p-4">
            <div className="text-xs text-slate-400">Execution Rule</div>
            <div className="text-lg font-black text-emerald-300">80%+ only</div>
          </CardContent>
        </Card>
        <Card className="border-yellow-500/20 bg-yellow-500/5">
          <CardContent className="p-4">
            <div className="text-xs text-slate-400">Library Size</div>
            <div className="text-lg font-black text-yellow-300">
              {items.length} setups
            </div>
          </CardContent>
        </Card>
        <Card className="border-sky-500/20 bg-sky-500/5">
          <CardContent className="p-4">
            <div className="text-xs text-slate-400">Purpose</div>
            <div className="text-lg font-black text-sky-300">
              Trade less, better
            </div>
          </CardContent>
        </Card>
      </div>

      {!items.length && (
        <Card>
          <CardContent className="p-6 text-sm text-slate-300">
            Upload screenshots for your A-Setups once. UST will display them as
            execution cards so traders know exactly what is allowed.
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((it) => {
          const conditions = conditionsFromNotes(it.notes);
          const score = setupScore(it.notes);
          const status = setupStatus(score);
          return (
            <Card
              key={it.id}
              className="overflow-hidden border-slate-800 bg-[#0B1220] shadow-xl shadow-black/20"
            >
              <CardContent className="p-0">
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-lg font-black text-white">
                        {it.title}
                      </div>
                      <div className="text-xs text-slate-400">
                        A-Setup execution card
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-1 text-[11px] font-black ${status.cls}`}
                    >
                      {status.label}
                    </span>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-300">
                        Setup Strength
                      </span>
                      <span className="font-black text-yellow-300">
                        {score}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-yellow-400"
                        style={{ width: `${score}%` }}
                      />
                    </div>
                  </div>
                </div>

                <img
                  src={it.dataUrl}
                  alt={it.title}
                  className="w-full border-y border-slate-800 object-contain"
                />

                <div className="p-4 space-y-3">
                  <div className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                    Checklist
                  </div>
                  {conditions.length ? (
                    <ul className="space-y-1 text-xs text-slate-200">
                      {conditions.map((c) => (
                        <li key={c}>✅ {c}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Add conditions so this becomes a true execution rule.
                    </p>
                  )}

                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2 text-xs text-emerald-200">
                    Execute only when live market matches this card and your
                    Smart Coach remains active.
                  </div>

                  <div className="flex justify-end">
                    <Button
                      variant="destructive"
                      onClick={() =>
                        setItems(items.filter((x) => x.id !== it.id))
                      }
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
async function fileToDataUrl(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const blob = new Blob([buf], { type: file.type });
  return await new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.readAsDataURL(blob);
  });
}

/* =========================================================================
   CSV Export
============================================================================ */
function exportCsv(trades: TradeRow[]) {
  try {
    const headers = ["time", "market", "strategy", "pnl"];
    const rows = trades.map((t) => [
      t.ts ? new Date(t.ts).toISOString() : "",
      t.symbol || "",
      t.notes || "",
      (t.pnl || 0).toFixed(2),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map(csvEscape).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ultimate-scalper-trades-${ymdLocal(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    console.error(e);
  }
}
function csvEscape(s: string) {
  if (/[,"\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/* =========================================================================
   Goal Progress
============================================================================ */
function GoalProgress({
  label,
  progress,
  target,
}: {
  label: string;
  progress: number;
  target: number;
}) {
  const journalMoney = useJournalMoney();
  const pct = useMemo(() => {
    if (!target || !isFinite(target)) return 0;
    return Math.max(0, Math.min(100, (progress / target) * 100));
  }, [progress, target]);

  const reached = target > 0 && progress >= target;

  return (
    <div className="rounded-lg border border-slate-700/80 bg-slate-950/70 p-3 text-slate-100 shadow-inner shadow-black/20 dark:border-slate-700/80 dark:bg-slate-950/70">
      <div className="flex items-end justify-between">
        <div className="text-sm font-bold text-slate-100">{label}</div>
        <div className="text-xs font-semibold text-slate-300">
          {target ? `${pct.toFixed(0)}%` : "—"}
        </div>
      </div>

      <div className="w-full h-2 rounded-full bg-slate-800 mt-2 overflow-hidden">
        <div
          className={`h-2 transition-all ${reached ? "bg-emerald-500" : "bg-indigo-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-2 text-xs text-slate-300 flex items-center justify-between gap-3">
        <span>
          Progress:{" "}
          <strong className="text-slate-100">
            {journalMoney(Number(progress.toFixed(2)))}
          </strong>
        </span>
        <span>
          Target:{" "}
          <strong className="text-slate-100">
            {journalMoney(Number((target || 0).toFixed(2)))}
          </strong>
        </span>
      </div>

      {reached && (
        <div className="mt-1 text-[11px] font-semibold text-emerald-300">
          🎯 Goal reached for this period — nice work!
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   Pro Calendar (heatmap + monthly/weekly summaries + click day drill-down)
============================================================================ */
function OldCalendar({
  shareCapital,
  startBalance,
  trades,
  withdrawals,
  deposits,
}: {
  startBalance: number;
  shareCapital: number;
  trades: TradeRow[];
  withdrawals: TradeRow[];
  deposits: TradeRow[];
}) {
  const { currencyCode } = useContext(JournalAccountContext);
  const shareDays = useMemo(() => ustDays(trades), [trades]);
  const shareCash = useMemo(() => [...deposits,...withdrawals], [deposits,withdrawals]);
  const mobileMagnitude = useMemo(() => new Intl.NumberFormat("en-US", {
    notation: "compact", maximumFractionDigits: 1,
  }), []);
  const compactMoney = useMemo(() => new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode,
    currencyDisplay: "narrowSymbol",
    notation: "compact",
    maximumFractionDigits: 1,
    signDisplay: "always",
  }), [currencyCode]);
  const journalMoney = useJournalMoney();
  const signedMoney = (amount: number) => `${amount >= 0 ? "+" : ""}${journalMoney(amount)}`;
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  function startOfMonth(d: Date) {
    const x = new Date(d);
    x.setDate(1);
    x.setHours(0, 0, 0, 0);
    return x;
  }
  function startOfCalendar(d: Date) {
    const x = startOfMonth(d);
    const dow = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - dow);
    return x;
  }
  function keyOf(d: Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function keyFromTs(ts: number) {
    const d = new Date(ts);
    return keyOf(d);
  }


  const days = useMemo(() => {
    const start = startOfCalendar(viewDate);
    const arr: Date[] = [];
    for (let i = 0; i < 42; i++) {
      const x = new Date(start);
      x.setDate(start.getDate() + i);
      arr.push(x);
    }
    return arr;
  }, [viewDate]);
  const weeks = useMemo(() => {
    const out: Date[][] = [];
    for (let i = 0; i < days.length; i += 7) out.push(days.slice(i, i + 7));
    return out;
  }, [days]);

  // Mobile share view: hide the final overflow row from the following month
  // so screenshots look tighter and more premium.
  const mobileDays = useMemo(() => {
    const lastDayOfViewMonth = new Date(
      viewDate.getFullYear(),
      viewDate.getMonth() + 1,
      0,
    );
    return days.filter((d) => {
      const isNextMonthOverflow =
        d.getMonth() !== viewDate.getMonth() &&
        d.getTime() > lastDayOfViewMonth.getTime();
      return !isNextMonthOverflow;
    });
  }, [days, viewDate]);

  const monthLabel = viewDate.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const todayKey = keyOf(new Date());
  const viewMonth = viewDate.getMonth();

  const calendarStats = useMemo(() => {
    const byDay = new Map<
      string,
      {
        pnl: number;
        trades: number;
        wins: number;
        losses: number;
        withdrawals: number;
        deposits: number;
        symbols: Set<string>;
        items: { ts?: number; pnl?: number; symbol?: string; notes?: string }[];
      }
    >();
    const ensure = (key: string) => {
      if (!byDay.has(key))
        byDay.set(key, {
          pnl: 0,
          trades: 0,
          wins: 0,
          losses: 0,
          withdrawals: 0,
          deposits: 0,
          symbols: new Set(),
          items: [],
        });
      return byDay.get(key)!;
    };

    trades.forEach((t) => {
      if (!t.ts) return;
      const d = ensure(keyFromTs(t.ts));
      const pnl = Number(t.pnl || 0);
      d.pnl += pnl;
      d.trades += 1;
      if (pnl > 0) d.wins += 1;
      if (pnl < 0) d.losses += 1;
      if (t.symbol) d.symbols.add(t.symbol);
      d.items.push(t);
    });

    withdrawals.forEach((w) => {
      if (!w.ts) return;
      ensure(keyFromTs(w.ts)).withdrawals += Number(w.amount || 0);
    });

    deposits.forEach((d) => {
      if (!d.ts) return;
      ensure(keyFromTs(d.ts)).deposits += Number(d.amount || 0);
    });

    const monthKeys = Array.from(byDay.keys()).filter((key) => {
      const d = new Date(`${key}T00:00:00`);
      return (
        d.getMonth() === viewDate.getMonth() &&
        d.getFullYear() === viewDate.getFullYear()
      );
    });

    const monthlyPnl = monthKeys.reduce(
      (sum, key) => sum + (byDay.get(key)?.pnl || 0),
      0,
    );
    const monthlyTrades = monthKeys.reduce(
      (sum, key) => sum + (byDay.get(key)?.trades || 0),
      0,
    );
    const monthlyWins = monthKeys.reduce(
      (sum, key) => sum + (byDay.get(key)?.wins || 0),
      0,
    );
    const monthlyWithdrawals = monthKeys.reduce(
      (sum, key) => sum + (byDay.get(key)?.withdrawals || 0),
      0,
    );
    const activeDays = monthKeys.filter(
      (key) => (byDay.get(key)?.trades || 0) > 0,
    ).length;
    const bestDay = monthKeys.reduce(
      (best, key) => Math.max(best, byDay.get(key)?.pnl || 0),
      0,
    );
    const worstDay = monthKeys.reduce(
      (worst, key) => Math.min(worst, byDay.get(key)?.pnl || 0),
      0,
    );

    return {
      byDay,
      monthlyPnl,
      monthlyTrades,
      monthlyWins,
      monthlyWithdrawals,
      activeDays,
      bestDay,
      worstDay,
      monthlyWinRate: monthlyTrades ? (monthlyWins / monthlyTrades) * 100 : 0,
    };
  }, [trades, withdrawals, deposits, viewDate]);

  const selectedDay = selectedKey ? calendarStats.byDay.get(selectedKey) : null;

  function pnlTone(pnl: number) {
    if (pnl > 0) return "text-emerald-300";
    if (pnl < 0) return "text-rose-300";
    return "text-slate-100";
  }

  function heatClass(pnl: number, hasActivity: boolean) {
    if (!hasActivity) return "bg-[#101827] hover:bg-[#142033]";
    if (pnl > 0)
      return pnl >= startBalance * 0.25
        ? "bg-emerald-500/20 border-emerald-400/45 shadow-[0_0_22px_rgba(16,185,129,0.18)]"
        : "bg-emerald-500/10 border-emerald-400/30";
    if (pnl < 0)
      return Math.abs(pnl) >= startBalance * 0.1
        ? "bg-rose-500/20 border-rose-400/45 shadow-[0_0_22px_rgba(244,63,94,0.16)]"
        : "bg-rose-500/10 border-rose-400/30";
    return "bg-slate-700/20 border-slate-500/30";
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-700/70 bg-[#07111f] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-[#F6C945]/35 bg-[#F6C945]/10 text-[#F6C945]">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.32em] text-[#F6C945]">
                Trading Calendar
              </p>
              <h2 className="text-2xl font-extrabold text-slate-100">
                {monthLabel}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="border-slate-700 bg-slate-950/40 text-slate-100 hover:bg-slate-800"
              onClick={() => {
                const d = new Date(viewDate);
                d.setMonth(d.getMonth() - 1);
                setViewDate(startOfMonth(d));
              }}
            >
              ← Prev
            </Button>
            <Button
              variant="outline"
              className="border-slate-700 bg-slate-950/40 text-slate-100 hover:bg-slate-800"
              onClick={() => setViewDate(startOfMonth(new Date()))}
            >
              Today
            </Button>
            <Button
              variant="outline"
              className="border-slate-700 bg-slate-950/40 text-slate-100 hover:bg-slate-800"
              onClick={() => {
                const d = new Date(viewDate);
                d.setMonth(d.getMonth() + 1);
                setViewDate(startOfMonth(d));
              }}
            >
              Next →
            </Button>
          </div>
        </div>

        <div className="mt-3 flex justify-end">
          <ShareResults days={shareDays} cash={shareCash} capital={shareCapital} initialDate={keyOf(viewDate)} initialMode="Calendar" />
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <CalendarMetric
            label="Month PnL"
            value={`${calendarStats.monthlyPnl >= 0 ? "+" : ""}${journalMoney(Number(calendarStats.monthlyPnl.toFixed(2)))}`}
            tone={
              calendarStats.monthlyPnl > 0
                ? "good"
                : calendarStats.monthlyPnl < 0
                  ? "bad"
                  : "neutral"
            }
          />
          <CalendarMetric
            label="Win Rate"
            value={`${calendarStats.monthlyWinRate.toFixed(0)}%`}
            tone="blue"
          />
          <CalendarMetric
            label="Trades"
            value={String(calendarStats.monthlyTrades)}
            tone="neutral"
          />
          <CalendarMetric
            label="Active Days"
            value={String(calendarStats.activeDays)}
            tone="neutral"
          />
          <CalendarMetric
            label="Best Day"
            value={`${calendarStats.bestDay >= 0 ? "+" : ""}${journalMoney(Number(calendarStats.bestDay.toFixed(2)))}`}
            tone="good"
          />
          <CalendarMetric
            label="Withdrawn"
            value={`-${journalMoney(Number(calendarStats.monthlyWithdrawals.toFixed(2)))}`}
            tone="bad"
          />
        </div>
      </div>

      {/* Mobile share-friendly calendar view */}
      <div className="md:hidden min-w-0 [container-type:inline-size] rounded-3xl border border-[#D4AF37]/35 bg-[radial-gradient(circle_at_top_left,rgba(246,201,69,0.18),transparent_34%),linear-gradient(145deg,#07111f,#0b1220_55%,#111827)] px-2 py-4 shadow-[0_18px_55px_rgba(0,0,0,0.45)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-1 px-1">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[#F6C945]">
              UST Calendar
            </p>
            <h3 className="text-[clamp(17px,6.6cqi,24px)] font-black text-white">{monthLabel}</h3>
          </div>
          <div
            className={`rounded-2xl border px-3 py-2 text-right ${calendarStats.monthlyPnl >= 0 ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300" : "border-rose-400/40 bg-rose-500/10 text-rose-300"}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">
              Month PnL
            </div>
            <div className="whitespace-nowrap text-base font-black tabular-nums">
              {calendarStats.monthlyPnl >= 0 ? "+" : ""}
              {journalMoney(Number(calendarStats.monthlyPnl.toFixed(2)))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-slate-700 bg-slate-950/40 py-3 px-1 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Trades
            </div>
            <div className="mt-1 text-xl font-black text-white">
              {calendarStats.monthlyTrades}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-700 bg-slate-950/40 py-3 px-1 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Win Rate
            </div>
            <div className="mt-1 text-xl font-black text-emerald-300">
              {calendarStats.monthlyWinRate.toFixed(0)}%
            </div>
          </div>
          <div className="rounded-2xl border border-slate-700 bg-slate-950/40 py-3 px-1 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Active Days
            </div>
            <div className="mt-1 text-xl font-black text-[#F6C945]">
              {calendarStats.activeDays}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-[3px] text-center text-[10px] font-black uppercase text-slate-400">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, idx) => (
            <div key={`${d}-${idx}`}>{d}</div>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-7 gap-[3px]">
          {mobileDays.map((d, i) => {
            const k = keyOf(d);
            const inMonth = d.getMonth() === viewMonth;
            const isToday = k === todayKey;
            const day = calendarStats.byDay.get(k);
            const dayPnl = day?.pnl || 0;
            const hasActivity =
              !!day && (day.trades > 0 || day.withdrawals > 0 || day.deposits > 0);
            const magnitude = Math.abs(dayPnl);
            const amount = magnitude >= 1000 ? mobileMagnitude.format(magnitude) : magnitude.toFixed(2);
            const label = (dayPnl < 0 ? "−" : "+") + (currencyCode === "ZAR" ? "R" : "$") + amount;
            // Keep the digits together. Only condense when the cell is too narrow.
            const labelWidth = Math.max(30, 10 + amount.length * 5);
            const cellTone = !hasActivity
              ? "border-slate-800 bg-slate-950/35 text-slate-400"
              : dayPnl >= 0
                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.12)]"
                : "border-rose-400/40 bg-rose-500/15 text-rose-200 shadow-[0_0_14px_rgba(251,113,133,0.12)]";
            return (
              <button
                type="button"
                key={i}
                aria-pressed={selectedKey === k}
                onClick={() => setSelectedKey(selectedKey === k ? null : k)}
                className={`relative min-w-0 min-h-[64px] rounded-[10px] border px-0 py-1.5 text-left ${cellTone} ${inMonth ? "opacity-100" : "opacity-25"} ${isToday ? "ring-1 ring-[#F6C945]" : ""} ${selectedKey === k ? "ring-2 ring-[#F6C945]" : ""}`}
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-black">{d.getDate()}</span>
                  {hasActivity ? (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${dayPnl >= 0 ? "bg-emerald-300" : "bg-rose-300"}`}
                    />
                  ) : null}
                </div>
                {hasActivity ? (
                  <div className="mt-1.5 text-center">
                    <svg role="img" preserveAspectRatio="none" aria-label={signedMoney(dayPnl)}
                      viewBox={`0 0 ${labelWidth} 14`}
                      className={`block h-[15px] w-full ${pnlTone(dayPnl)}`}>
                      <text x="50%" y="10.5" textAnchor="middle" fill="currentColor"
                        style={{ fontFamily: "Arial, sans-serif", fontWeight: 700, fontSize: 10 }}
                        textLength={labelWidth - 2} lengthAdjust="spacingAndGlyphs">
                        {label}
                      </text>
                    </svg>
                    <div className="mt-1 text-[9px] font-bold leading-tight text-slate-300">
                      {day?.trades || 0} trades
                    </div>
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>

        {selectedKey && selectedDay && mobileDays.some(d => keyOf(d) === selectedKey) && (
          <div aria-live="polite" className="mt-2 flex flex-wrap items-center justify-between gap-1 rounded-xl border border-slate-700 bg-slate-950/40 px-3 py-2">
            <span className="text-xs font-bold text-slate-300">
              {new Date(selectedKey + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · {selectedDay.trades} {selectedDay.trades === 1 ? "trade" : "trades"}
            </span>
            <strong className={`whitespace-nowrap tabular-nums ${pnlTone(selectedDay.pnl)}`}>{signedMoney(selectedDay.pnl)}</strong>
          </div>
        )}

        <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-950/35 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-widest text-slate-400">
              Best / Worst
            </span>
            <span className="text-xs font-bold text-[#F6C945]">
              Powered by UST
            </span>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,124px),1fr))] gap-2">
            <div className="rounded-xl bg-emerald-500/10 p-2">
              <div className="text-[10px] uppercase text-emerald-200/80">
                Best Day
              </div>
              <div className="whitespace-nowrap text-[clamp(13px,4.5cqi,16px)] font-black text-emerald-300">
                +{journalMoney(Number(calendarStats.bestDay.toFixed(2)))}
              </div>
            </div>
            <div className="rounded-xl bg-rose-500/10 p-2">
              <div className="text-[10px] uppercase text-rose-200/80">
                Worst Day
              </div>
              <div className="whitespace-nowrap text-[clamp(13px,4.5cqi,16px)] font-black text-rose-300">
                {journalMoney(Number(calendarStats.worstDay.toFixed(2)))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="hidden gap-5 md:grid xl:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border border-slate-700/70 bg-[#07111f] p-3 sm:p-4 shadow-[0_18px_60px_rgba(0,0,0,0.28)] overflow-x-auto overscroll-x-contain">
          <div className="min-w-[760px] sm:min-w-0">
            <div className="grid grid-cols-7 text-xs font-bold uppercase tracking-wider text-slate-300">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div key={d} className="p-2 text-center">
                  {d}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-2">
              {days.map((d, i) => {
                const k = keyOf(d);
                const inMonth = d.getMonth() === viewMonth;
                const isToday = k === todayKey;
                const day = calendarStats.byDay.get(k);
                const dayPnl = day?.pnl || 0;
                const hasActivity =
                  !!day && (day.trades > 0 || day.withdrawals > 0 || day.deposits > 0);
                const dayAmount = signedMoney(dayPnl);
                const winRate = day?.trades ? (day.wins / day.trades) * 100 : 0;
                const pct =
                  startBalance > 0 ? (dayPnl / startBalance) * 100 : 0;

                return (
                  <button
                    type="button"
                    key={i}
                    onClick={() => setSelectedKey(k)}
                    className={[
                      "min-w-0 min-h-[112px] sm:min-h-[118px] rounded-xl border border-slate-800 p-2 text-left transition duration-200 hover:-translate-y-0.5 hover:border-[#F6C945]/55",
                      heatClass(dayPnl, hasActivity),
                      inMonth ? "opacity-100" : "opacity-35",
                      isToday
                        ? "ring-2 ring-[#F6C945]/80 shadow-[0_0_26px_rgba(246,201,69,0.20)]"
                        : "",
                      selectedKey === k
                        ? "border-[#F6C945]/80 ring-1 ring-[#F6C945]/45"
                        : "",
                    ].join(" ")}
                  >
                    <div className="flex items-start justify-between">
                      <span className="text-sm font-semibold text-slate-100">
                        {d.getDate()}
                      </span>
                      {hasActivity && (
                        <span
                          className={[
                            "h-2.5 w-2.5 rounded-full",
                            dayPnl > 0
                              ? "bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.7)]"
                              : dayPnl < 0
                                ? "bg-rose-400 shadow-[0_0_12px_rgba(251,113,133,0.7)]"
                                : "bg-slate-400",
                          ].join(" ")}
                        />
                      )}
                    </div>

                    {hasActivity ? (
                      <div className="mt-4 space-y-1.5">
                        <div
                          title={dayAmount}
                          className={`break-all text-xs font-extrabold tabular-nums leading-tight tracking-tight ${pnlTone(dayPnl)}`}
                        >
                          {dayAmount.length > 12 ? compactMoney.format(dayPnl) : dayAmount}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-300">
                          <span>{day?.trades || 0} trades</span>
                          <span>{winRate.toFixed(0)}% WR</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={
                              dayPnl >= 0
                                ? "h-full bg-emerald-400"
                                : "h-full bg-rose-400"
                            }
                            style={{
                              width: `${Math.min(100, Math.max(8, Math.abs(pct)))}%`,
                            }}
                          />
                        </div>
                        <div className="text-right text-[11px] text-slate-400">
                          {dayPnl >= 0 ? "+" : ""}
                          {pct.toFixed(2)}%
                        </div>
                      </div>
                    ) : (
                      <div className="mt-8 text-xs text-slate-400">
                        No trades
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-700/70 bg-[#07111f] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.28)]">
            <div className="flex items-center gap-2 text-slate-100">
              <Activity className="h-5 w-5 text-[#F6C945]" />
              <h3 className="font-extrabold">Day Drill-down</h3>
            </div>

            {selectedKey && selectedDay ? (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-sm text-slate-400">
                    {new Date(`${selectedKey}T00:00:00`).toLocaleDateString(
                      undefined,
                      {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      },
                    )}
                  </p>
                  <p
                    className={`mt-1 text-3xl font-black ${pnlTone(selectedDay.pnl)}`}
                  >
                    {selectedDay.pnl >= 0 ? "+" : ""}
                    {journalMoney(Number(selectedDay.pnl.toFixed(2)))}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-3">
                    <span className="text-slate-400">Trades</span>
                    <strong className="block text-slate-100">
                      {selectedDay.trades}
                    </strong>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-3">
                    <span className="text-slate-400">Win Rate</span>
                    <strong className="block text-slate-100">
                      {selectedDay.trades
                        ? (
                            (selectedDay.wins / selectedDay.trades) *
                            100
                          ).toFixed(0)
                        : 0}
                      %
                    </strong>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-3">
                    <span className="text-slate-400">Best Trade</span>
                    <strong className="block text-emerald-300">
                      {journalMoney(
                        Number(
                          Math.max(
                            0,
                            ...selectedDay.items.map((t) => Number(t.pnl || 0)),
                          ).toFixed(2),
                        ),
                      )}
                    </strong>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-3">
                    <span className="text-slate-400">Worst Trade</span>
                    <strong className="block text-rose-300">
                      {journalMoney(
                        Number(
                          Math.min(
                            0,
                            ...selectedDay.items.map((t) => Number(t.pnl || 0)),
                          ).toFixed(2),
                        ),
                      )}
                    </strong>
                  </div>
                </div>

                {selectedDay.deposits > 0 && (
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                    Deposit: +
                    {journalMoney(Number(selectedDay.deposits.toFixed(2)))}
                  </div>
                )}

                {selectedDay.withdrawals > 0 && (
                  <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
                    Withdrawal: -
                    {journalMoney(Number(selectedDay.withdrawals.toFixed(2)))}
                  </div>
                )}

                <div className="max-h-64 space-y-2 overflow-auto pr-1">
                  {selectedDay.items.slice(0, 12).map((t, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/35 p-3 text-sm"
                    >
                      <div>
                        <div className="font-semibold text-slate-100">
                          {t.symbol || "Unknown"}
                        </div>
                        <div className="text-xs text-slate-400">
                          {t.ts
                            ? new Date(t.ts).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : ""}
                        </div>
                      </div>
                      <div
                        className={`font-extrabold ${pnlTone(Number(t.pnl || 0))}`}
                      >
                        {Number(t.pnl || 0) >= 0 ? "+" : ""}
                        {journalMoney(Number(Number(t.pnl || 0).toFixed(2)))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/35 p-4 text-sm text-slate-400">
                Click any calendar day to review its trades, win rate, best
                trade and worst trade.
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-700/70 bg-[#07111f] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.28)]">
            <div className="flex items-center gap-2 text-slate-100">
              <BarChart3 className="h-5 w-5 text-[#F6C945]" />
              <h3 className="font-extrabold">Weekly Summary</h3>
            </div>
            <div className="mt-4 space-y-2">
              {weeks.map((week, idx) => {
                const keys = week.map(keyOf);
                const pnl = keys.reduce(
                  (sum, key) => sum + (calendarStats.byDay.get(key)?.pnl || 0),
                  0,
                );
                const tradesCount = keys.reduce(
                  (sum, key) =>
                    sum + (calendarStats.byDay.get(key)?.trades || 0),
                  0,
                );
                const wins = keys.reduce(
                  (sum, key) => sum + (calendarStats.byDay.get(key)?.wins || 0),
                  0,
                );
                const wr = tradesCount ? (wins / tradesCount) * 100 : 0;
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-800 bg-slate-950/35 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-300">
                        Week {idx + 1}
                      </span>
                      <span className={`min-w-0 break-all text-right text-sm font-extrabold tabular-nums ${pnlTone(pnl)}`}>
                        {pnl >= 0 ? "+" : ""}
                        {journalMoney(Number(pnl.toFixed(2)))}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                      <span>{tradesCount} trades</span>
                      <span>{wr.toFixed(0)}% WR</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CalendarMetric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "good" | "bad" | "blue" | "neutral";
}) {
  const toneClass =
    tone === "good"
      ? "text-emerald-300 border-emerald-400/25 bg-emerald-500/10"
      : tone === "bad"
        ? "text-rose-300 border-rose-400/25 bg-rose-500/10"
        : tone === "blue"
          ? "text-blue-300 border-blue-400/25 bg-blue-500/10"
          : "text-slate-100 border-slate-700 bg-slate-950/35";

  return (
    <div className={`min-w-0 rounded-xl border p-4 ${toneClass}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="mt-2 break-all text-base font-black tabular-nums">{value}</p>
    </div>
  );
}

function DashboardSyncButton({
  addTradesBulkFn,
}: {
  addTradesBulkFn: (rows: TradeRow[]) => void;
}) {
  const { runImport, lastSync } = useSheetsImporter(addTradesBulkFn);
  const [syncing, setSyncing] = React.useState(false);
  const toast = useToast();

  return (
    <Button
      type="button"
      variant="outline"
      disabled={syncing}
      onClick={async () => {
        setSyncing(true);
        try {
          const result = await runImport();
          toast?.push({
            title: result?.ok ? "Trades refreshed" : "Sync needs attention",
            desc: result?.ok
              ? `Imported ${result.imported} new • Blocked ${result.blocked} duplicate${result.blocked === 1 ? "" : "s"}`
              : "Please check the Sync Control Panel in the Journal.",
          });
        } finally {
          setSyncing(false);
        }
      }}
      className="rounded-lg border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2 text-xs font-bold text-[#F6C945] hover:bg-[#D4AF37]/20"
    >
      <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
      {syncing ? "Refreshing" : "Refresh Trades"}
    </Button>
  );
}

function RiskCalculatorSelector({
  active,
  setActive,
}: {
  active: string;
  setActive: (v: string) => void;
}) {
  const options = [
    {
      value: "risk-deriv",
      label: "Deriv Calculator",
      desc: "Synthetic indices",
    },
    { value: "risk-fx", label: "FX Calculator", desc: "Currency pairs" },
    {
      value: "risk-majors",
      label: "XAU / NAS Calculator",
      desc: "Gold, indices & BTC",
    },
  ];

  return (
    <Card className="border-[#D4AF37]/30 bg-gradient-to-br from-[#0b1220] to-[#111827] text-slate-100">
      <CardContent className="p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F6C945]">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-white">
              Risk Calculator
            </h3>
            <p className="text-xs text-slate-400">
              Choose the calculator that matches the market you are trading.
            </p>
          </div>
        </div>
        <div className="grid gap-2 md:grid-cols-3">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setActive(o.value)}
              className={`rounded-xl border p-3 text-left transition ${
                active === o.value
                  ? "border-[#D4AF37] bg-[#D4AF37] text-black shadow-lg shadow-[#D4AF37]/20"
                  : "border-slate-700 bg-slate-950/50 text-slate-100 hover:border-[#D4AF37]/60"
              }`}
            >
              <div className="text-sm font-black">{o.label}</div>
              <div
                className={`text-xs ${active === o.value ? "text-black/70" : "text-slate-400"}`}
              >
                {o.desc}
              </div>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* =========================================================================
   Auto-Import panel (FIXED to receive the bulk adder via props)
============================================================================ */
function AutoImportPanel({
  addTradesBulkFn,
  onRemoveDuplicates,
}: {
  addTradesBulkFn: (rows: TradeRow[]) => void;
  onRemoveDuplicates?: () => void;
}) {
  const {
    enabled,
    setEnabled,
    account,
    since,
    setSince,
    lastSync,
    runImport,
    lastImported,
    lastBlocked,
    lastError,
  } = useSheetsImporter(addTradesBulkFn);
  const { storageKey } = useContext(JournalAccountContext);

  // Manual backfill/import range. This allows old trades to be pulled even after auto-sync has moved forward.
  const [manualFrom, setManualFrom] = React.useState<string>(since || "");
  const [manualTo, setManualTo] = React.useState<string>("");
  const [manualImporting, setManualImporting] = React.useState(false);
  const [manualResult, setManualResult] = React.useState<{
    imported: number;
    blocked: number;
  } | null>(null);

  async function runManualImport() {
    if (!SHEETS_URL || !SHEETS_TOKEN || !account) return;

    setManualImporting(true);
    setManualResult(null);

    try {
      const url = buildSheetsUrl(account, manualFrom);
      if (!url) return;

      const r = await fetch(url, { cache: "no-store" });
      const data = await r.json();
      if (!data?.ok) return;

      cacheBrokerDays(storageKey("ust-cockpit-days-v3"),data);
      let rows = normalizeToTradeRows(data.items || []);

      // Optional end-date filter for manual backfills.
      if (manualTo) {
        const untilEnd = new Date(`${manualTo}T23:59:59`).getTime();
        rows = rows.filter((t) => (t.ts || 0) <= untilEnd);
      }

      // Dedupe against the actual journal, not the last sync time.
      // This lets you import older dates without creating duplicates.
      const existingRaw = localStorage.getItem(storageKey("ust-trades"));
      const existing: TradeRow[] = existingRaw ? JSON.parse(existingRaw) : [];
      const existingKeys = new Set(existing.map(tradeUniqueKey));

      const freshRows: TradeRow[] = [];
      let blocked = 0;

      for (const row of rows) {
        const key = tradeUniqueKey(row);
        if (existingKeys.has(key)) {
          blocked++;
          continue;
        }
        existingKeys.add(key);
        freshRows.push(row);
      }

      const deduped = dedupeTrades(freshRows);
      blocked += deduped.removed;

      if (deduped.unique.length) {
        addTradesBulkFn(deduped.unique);
      }

      localStorage.setItem(storageKey("ust:lastSync"), JSON.stringify(Date.now()));
      localStorage.setItem(
        storageKey("ust:lastImportedCount"),
        JSON.stringify(deduped.unique.length),
      );
      localStorage.setItem(storageKey("ust:lastDuplicateBlocked"), JSON.stringify(blocked));

      setManualResult({ imported: deduped.unique.length, blocked });
    } catch (e) {
      console.warn("Manual import failed:", e);
    } finally {
      setManualImporting(false);
    }
  }

  const syncHealthy = enabled && !lastError;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-4 text-slate-100">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-black uppercase tracking-wide text-[#F6C945]">
              Sync Control Panel
            </div>
            <div className="text-xs text-slate-400">
              Monitor imports, block duplicates, and clean the journal if
              needed.
            </div>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-xs font-black ${
              syncHealthy
                ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                : "border-rose-400/40 bg-rose-500/10 text-rose-300"
            }`}
          >
            {syncHealthy ? "Healthy" : "Needs Attention"}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Last Sync
            </div>
            <div className="mt-1 text-sm font-black text-white">
              {lastSync ? new Date(lastSync).toLocaleString() : "—"}
            </div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Imported
            </div>
            <div className="mt-1 text-xl font-black text-emerald-300">
              {lastImported}
            </div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Duplicates Blocked
            </div>
            <div className="mt-1 text-xl font-black text-[#F6C945]">
              {lastBlocked}
            </div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Auto Sync
            </div>
            <div className="mt-1 text-sm font-black text-white">
              {enabled ? "ON" : "OFF"}
            </div>
          </div>
        </div>

        {lastError ? (
          <div className="mt-3 rounded-lg border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            {lastError}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={runImport}
            className="bg-[#D4AF37] text-black hover:bg-yellow-400"
          >
            Force Refresh
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onRemoveDuplicates}
            className="border-slate-600 text-slate-100 hover:bg-slate-800"
          >
            Remove Duplicate Trades
          </Button>
        </div>
      </div>

      <div className="grid md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-2">
          <label className="block text-xs mb-1">Enabled</label>
          <select
            value={String(enabled)}
            onChange={(e) => setEnabled(e.target.value === "true")}
            className="w-full border rounded px-2 py-1"
          >
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs mb-1">Auto Since</label>
          <input
            type="date"
            value={since}
            onChange={(e) => setSince(e.target.value)}
            className="w-full border rounded px-2 py-1"
          />
        </div>

        <div className="md:col-span-2">
          <button
            onClick={runImport}
            className="w-full border rounded px-3 py-1"
          >
            Import Now
          </button>
        </div>

        <div className="md:col-span-2 text-xs text-slate-400">
          Last sync: {lastSync ? new Date(lastSync).toLocaleTimeString() : "—"}
        </div>
      </div>

      <div className="rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 p-3">
        <div className="text-sm font-semibold mb-2">
          Manual Import / Backfill by Date
        </div>
        <div className="grid md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs mb-1">Import From</label>
            <input
              type="date"
              value={manualFrom}
              onChange={(e) => setManualFrom(e.target.value)}
              className="w-full border rounded px-2 py-1"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs mb-1">Import To</label>
            <input
              type="date"
              value={manualTo}
              onChange={(e) => setManualTo(e.target.value)}
              className="w-full border rounded px-2 py-1"
            />
          </div>

          <div className="md:col-span-2">
            <button
              onClick={runManualImport}
              disabled={manualImporting || !manualFrom}
              className="w-full border rounded px-3 py-1 bg-[#D4AF37] text-black disabled:opacity-60"
            >
              {manualImporting ? "Importing..." : "Import Dates"}
            </button>
          </div>

          <div className="md:col-span-2 text-xs text-slate-400">
            Use this for missed/older trades.
          </div>
        </div>

        {manualResult ? (
          <div className="mt-3 rounded-lg border border-slate-700 bg-slate-950/40 p-2 text-xs text-slate-200">
            Imported {manualResult.imported} new trade
            {manualResult.imported === 1 ? "" : "s"} • Blocked{" "}
            {manualResult.blocked} duplicate
            {manualResult.blocked === 1 ? "" : "s"}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default PageClientWrapper;
