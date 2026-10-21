"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Icon } from "@/components/icons";
import {
  BUDGET_ALERT_THRESHOLD,
  buildNotifications,
  loadReadNotificationIds,
  saveReadNotificationIds,
  sortNotifications,
  type AppNotification,
} from "@/lib/header-controls";
import { useBudgets } from "@/lib/budgets-store";
import { useTransactions } from "@/lib/transactions-store";
import { useCurrentMonth } from "@/lib/use-current-month";

// Read state lives in localStorage. Reading an external store during render
// is done through useSyncExternalStore (SSR-safe: the server snapshot is
// empty), and same-tab writes bump a version counter so the badge refreshes
// without a storage event.
function useReadNotificationIds(email: string | null): {
  readIds: string[];
  markAllRead: (ids: string[]) => void;
} {
  const [version, setVersion] = useState(0);

  const subscribe = useCallback((onChange: () => void) => {
    // Fires when another tab writes; same-tab writes bump `version`.
    window.addEventListener("storage", onChange);
    return () => window.removeEventListener("storage", onChange);
  }, []);

  const getSnapshot = useCallback(
    () => `${version}:${JSON.stringify(loadReadNotificationIds(email))}`,
    [email, version],
  );
  const getServerSnapshot = useCallback(() => "", []);

  const cached = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const readIds = useMemo(() => {
    const start = cached.indexOf("[");
    if (start === -1) return [];
    try {
      const parsed: unknown = JSON.parse(cached.slice(start));
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  }, [cached]);

  const markAllRead = useCallback(
    (ids: string[]) => {
      saveReadNotificationIds(email, ids);
      setVersion((value) => value + 1);
    },
    [email],
  );

  return { readIds, markAllRead };
}

function NotificationItem({
  notification,
  unread,
}: {
  notification: AppNotification;
  unread: boolean;
}) {
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <span
        className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl"
        style={{ backgroundColor: `${notification.color}22` }}
      >
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: notification.color }}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-white">
            {notification.title}
          </span>
          {unread && (
            <span
              aria-label="Unread"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400"
            />
          )}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">
          {notification.message}
        </span>
      </span>
    </li>
  );
}

export default function NotificationsBell({ email }: { email: string | null }) {
  const { transactions, ready: txReady } = useTransactions();
  const { settings, ready: budgetReady } = useBudgets();
  const month = useCurrentMonth();

  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const { readIds, markAllRead: persistAllRead } = useReadNotificationIds(email);

  const notifications = useMemo(
    () => sortNotifications(buildNotifications(transactions, settings, month)),
    [transactions, settings, month],
  );

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const ready = txReady && budgetReady;
  const unread = notifications.filter((item) => !readIds.includes(item.id));
  const unreadCount = ready ? unread.length : 0;

  function markAllRead() {
    persistAllRead(notifications.map((item) => item.id));
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
        className="glass relative grid h-11 w-11 place-items-center rounded-2xl text-slate-300 transition hover:text-white"
      >
        <Icon name="bell" size={19} />
        {unreadCount > 0 && (
          <span className="absolute right-3 top-3 h-1.5 w-1.5 rounded-full bg-brand-400" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/10 bg-navy-900/95 shadow-2xl shadow-navy-950/60 backdrop-blur-xl"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <p className="text-sm font-semibold text-white">Notifications</p>
            {ready && notifications.length > 0 && unread.length > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="rounded-lg px-2 py-1 text-xs font-medium text-brand-300 transition hover:bg-white/5 hover:text-brand-200"
              >
                Mark all as read
              </button>
            )}
          </div>

          {!ready ? (
            <p className="px-4 py-4 text-sm text-slate-400">
              Loading notifications…
            </p>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/5 text-slate-400">
                <Icon name="bell" size={18} />
              </span>
              <p className="text-sm font-medium text-white">
                You&apos;re all caught up
              </p>
              <p className="text-xs text-slate-400">
                {settings.monthlyLimit > 0 ||
                settings.categories.some((item) => item.limit > 0)
                  ? `Nothing is close to a limit right now. Alerts appear when spending nears ${Math.round(
                      BUDGET_ALERT_THRESHOLD * 100,
                    )}% of a limit.`
                  : "Set a monthly budget or category limits on the Budgets page to get spending alerts here."}
              </p>
              {(settings.monthlyLimit > 0 ||
                settings.categories.some((item) => item.limit > 0)) && (
                <Link
                  href="/budgets"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setOpen(false)}
                  className="mt-1 rounded-xl bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  Review budgets
                </Link>
              )}
            </div>
          ) : (
            <ul className="max-h-96 overflow-y-auto divide-y divide-white/5">
              {notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  unread={readIds.includes(notification.id) === false}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
