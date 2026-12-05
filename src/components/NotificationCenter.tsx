"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  RefreshCw,
  X,
  Car,
  Wrench,
  Siren,
  Sparkles,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Disc,
  CircleDot,
  Radio,
  UserRound,
  Tag,
  Receipt,
} from "lucide-react";
import {
  BookingNotification,
  fetchBookingNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  dismissNotification,
  clearAllNotifications,
  trackNotificationClick,
} from "@/lib/service/notifications.api";
import { formatToNumericBookingId } from "@/lib/service/bookings.api";
import NotificationDetailModal from "@/components/NotificationDetailModal";

interface NotificationCenterProps {
  variant?: "desktop" | "mobile";
  onCloseMobileMenu?: () => void;
}

export default function NotificationCenter({
  variant = "desktop",
  onCloseMobileMenu,
}: NotificationCenterProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState<BookingNotification[]>([]);
  const [selectedNotification, setSelectedNotification] = useState<BookingNotification | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLive, setIsLive] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return Boolean(
      localStorage.getItem("token") ||
        localStorage.getItem("auth_token") ||
        localStorage.getItem("mmc_token") ||
        localStorage.getItem("user")
    );
  });
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Sync auth state directly with localStorage
  const checkAuth = useCallback(() => {
    if (typeof window === "undefined") return false;
    const hasAuth = Boolean(
      localStorage.getItem("token") ||
        localStorage.getItem("auth_token") ||
        localStorage.getItem("mmc_token") ||
        localStorage.getItem("user")
    );
    setIsAuthenticated(hasAuth);
    return hasAuth;
  }, []);

  // Load notifications from API / local storage
  const loadNotifications = useCallback(async (showSpinner = false) => {
    const isAuthed = checkAuth();
    if (!isAuthed) {
      setIsAuthenticated(false);
      setNotifications([]);
      setUnreadCount(0);
      setIsLive(false);
      return;
    }

    if (showSpinner) setLoading(true);
    try {
      const data = await fetchBookingNotifications(showSpinner);
      const resolvedAuth = data.isAuthenticated || checkAuth();
      setIsAuthenticated(resolvedAuth);
      if (resolvedAuth) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
        setIsLive(data.isLive || false);
      } else {
        setNotifications([]);
        setUnreadCount(0);
        setIsLive(false);
      }
    } catch (err) {
      console.warn("Could not load notifications:", err);
      setIsAuthenticated(checkAuth());
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [checkAuth]);

  // Initial fetch and event listener for notifications updates
  useEffect(() => {
    checkAuth();
    loadNotifications(false);

    const handleUpdate = () => {
      checkAuth();
      loadNotifications(true);
    };

    window.addEventListener("mmc-notifications-updated", handleUpdate);
    window.addEventListener("mmc-bookings-updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);
    window.addEventListener("auth-change", handleUpdate);

    // Auto refresh every 2 minutes
    const interval = setInterval(() => {
      loadNotifications(false);
    }, 120000);

    return () => {
      window.removeEventListener("mmc-notifications-updated", handleUpdate);
      window.removeEventListener("mmc-bookings-updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("auth-change", handleUpdate);
      clearInterval(interval);
    };
  }, [checkAuth, loadNotifications]);

  // Sync selected notification from URL query on load or change
  useEffect(() => {
    if (typeof window !== "undefined" && notifications.length > 0) {
      const urlParams = new URLSearchParams(window.location.search);
      const queryId = urlParams.get("notificationId");
      if (queryId) {
        const found = notifications.find(
          (n) =>
            String(n.id) === queryId ||
            String(n.bookingId) === queryId ||
            String(n.readableId) === queryId
        );
        if (found) {
          setSelectedNotification(found);
        }
      }
    }
  }, [notifications]);

  useEffect(() => {
    const handlePopState = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const queryId = urlParams.get("notificationId");
      if (!queryId) {
        setSelectedNotification(null);
      } else {
        const found = notifications.find(
          (n) =>
            String(n.id) === queryId ||
            String(n.bookingId) === queryId ||
            String(n.readableId) === queryId
        );
        if (found) setSelectedNotification(found);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [notifications]);

  // Click outside to close dropdown
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Handlers
  const handleMarkAllRead = async () => {
    await markAllNotificationsAsRead(notifications);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  const handleNotificationClick = (item: BookingNotification) => {
    const backendId =
      item.backendNotificationId ||
      (item.raw?.id ? String(item.raw.id) : undefined);

    if (backendId) {
      trackNotificationClick(backendId);
      markNotificationAsRead(item.id, backendId);
    } else {
      markNotificationAsRead(item.id);
    }

    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    setIsOpen(false);
    if (onCloseMobileMenu) onCloseMobileMenu();

    // If Provider Estimate -> redirect directly to Estimate detail page (or /estimate)
    if (item.actionType === "estimate" || item.category === "estimate" || item.targetUrl?.includes("tab=estimates")) {
      const tokenOrId =
        item.raw?.link_token ||
        item.raw?.estimate_token ||
        item.raw?.id ||
        item.bookingId;
      if (item.targetUrl && item.targetUrl.startsWith("/estimate")) {
        router.push(item.targetUrl);
      } else if (tokenOrId) {
        router.push(`/estimate/${encodeURIComponent(String(tokenOrId))}`);
      } else {
        router.push("/estimate");
      }
      return;
    }

    // If Customer Quote Request / Bid / Question -> redirect to My Quotes tab
    if (
      item.actionType === "quote" ||
      item.actionType === "question" ||
      item.category === "quote" ||
      item.targetUrl?.includes("tab=quotes")
    ) {
      router.push(item.targetUrl || "/account?tab=quotes");
      return;
    }

    // Direct navigation to booking or target page (including bookingId=...)
    if (item.targetUrl) {
      router.push(item.targetUrl);
      return;
    }

    if (item.bookingId) {
      router.push(`/account?tab=bookings&bookingId=${encodeURIComponent(String(item.bookingId))}`);
      return;
    }

    setSelectedNotification(item);
  };

  const handleMarkSingleRead = async (e: React.MouseEvent, item: BookingNotification) => {
    e.stopPropagation();
    const backendId =
      item.backendNotificationId ||
      (item.raw?.id ? String(item.raw.id) : undefined);
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    setUnreadCount((prev) => (!item.read ? Math.max(0, prev - 1) : prev));
    await markNotificationAsRead(item.id, backendId);
  };

  const handleDismiss = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    dismissNotification(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setUnreadCount((prev) => {
      const target = notifications.find((n) => n.id === id);
      return target && !target.read ? Math.max(0, prev - 1) : prev;
    });
  };

  // Filter items
  const filteredNotifications = notifications.filter((item) => {
    if (activeTab === "unread") return !item.read;
    return true;
  });

  // Icon selector
  const getCategoryIcon = (category: BookingNotification["category"]) => {
    switch (category) {
      case "estimate":
        return <Receipt className="w-4 h-4 text-[#e0b777]" />;
      case "quote":
        return <Sparkles className="w-4 h-4 text-[#e0b777] animate-pulse" />;
      case "car_hire":
      case "chauffeur":
        return <Car className="w-4 h-4 text-[#FAD293]" />;
      case "tyre":
        return <Disc className="w-4 h-4 text-amber-400" />;
      case "emergency":
        return <Siren className="w-4 h-4 text-red-400 animate-pulse" />;
      case "mechanical":
        return <Wrench className="w-4 h-4 text-blue-400" />;
      case "bodywork":
      case "alloy":
        return <Sparkles className="w-4 h-4 text-[#e0b777]" />;
      default:
        return <CircleDot className="w-4 h-4 text-[#FAD293]" />;
    }
  };

  // Status badge styling
  const getStatusBadge = (status: BookingNotification["status"]) => {
    switch (status) {
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 size={10} /> Completed
          </span>
        );
      case "accepted":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 size={10} /> Accepted
          </span>
        );
      case "ongoing":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/15 text-sky-400 border border-sky-500/30">
            <Clock size={10} /> In Progress
          </span>
        );
      case "canceled":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/15 text-red-400 border border-red-500/30">
            <X size={10} /> Canceled
          </span>
        );
      case "pending":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Clock size={10} /> Pending
          </span>
        );
    }
  };

  return (
    <div className="relative inline-block">
      {/* =========================================================
          TRIGGER BUTTON
      ========================================================= */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) loadNotifications(true);
        }}
        aria-label="Notifications"
        aria-expanded={isOpen}
        className={`
          relative flex items-center justify-center
          transition-all duration-300 active:scale-95 cursor-pointer
          ${variant === "desktop"
            ? `w-10 h-10 rounded-full border ${isOpen
              ? "border-[#FAD293] bg-[#FAD293]/15 text-[#FAD293] ring-2 ring-[#FAD293]/20 shadow-[0_0_15px_rgba(250,210,147,0.3)]"
              : "border-white/10 bg-white/[0.04] text-white/80 hover:text-[#FAD293] hover:border-[#FAD293]/40 hover:bg-white/10"
            }`
            : `w-9 h-9 rounded-xl border border-white/15 bg-white/[0.06] text-white/90 hover:text-[#FAD293] hover:border-[#FAD293]/40`
          }
        `}
      >
        <Bell size={variant === "desktop" ? 18 : 17} />

        {/* Unread Badge Counter */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-lg border border-black animate-pulse">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* =========================================================
          NOTIFICATION DROPDOWN / DRAWER
      ========================================================= */}
      {isOpen && (
        <>
          {/* Backdrop for mobile */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setIsOpen(false)}
          />

          <div
            ref={panelRef}
            className={`
              z-50
              bg-[#120F0D]/98
              border border-[#FAD293]/25
              shadow-[0_25px_60px_rgba(0,0,0,0.9)]
              backdrop-blur-2xl
              flex flex-col
              animate-in fade-in zoom-in-95 duration-200
              ${variant === "mobile"
                ? "fixed top-16 left-3 right-3 max-h-[82vh] rounded-3xl"
                : "fixed sm:absolute top-16 sm:top-full right-2 sm:right-0 mt-2 sm:mt-3 w-[calc(100vw-1rem)] sm:w-[410px] max-h-[85vh] sm:max-h-[580px] rounded-3xl"
              }
            `}
            style={{
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.9), 0 0 30px rgba(250, 210, 147, 0.08)",
            }}
          >
            {/* 1. HEADER */}
            <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between bg-white/[0.02] rounded-t-3xl">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#FAD293]/20 to-[#CEA46B]/10 border border-[#FAD293]/30 flex items-center justify-center text-[#FAD293]">
                  <Bell size={15} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-white tracking-wide">
                      Notifications
                    </h2>
                    {unreadCount > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAD293]/20 text-[#FAD293] border border-[#FAD293]/30">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-white/50">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-ping" />
                    <span>Live Booking Updates</span>
                  </div>
                </div>
              </div>

              {/* Actions: Refresh & Close */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => loadNotifications(true)}
                  disabled={loading}
                  title="Refresh bookings"
                  className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
                >
                  <RefreshCw
                    size={14}
                    className={loading ? "animate-spin text-[#FAD293]" : ""}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Close"
                  className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {!isAuthenticated ? (
              <div className="py-12 px-6 text-center flex flex-col items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#FAD293]/20 to-[#CEA46B]/10 border border-[#FAD293]/30 flex items-center justify-center text-[#FAD293] mb-3.5 shadow-lg">
                  <UserRound size={26} />
                </div>
                <h3 className="text-base font-bold text-white mb-1.5">
                  Sign In Required
                </h3>
                <p className="text-xs text-white/60 max-w-[260px] mb-5 leading-relaxed">
                  Please sign in to your account to view your bookings and receive real-time notifications.
                </p>
                <Link
                  href="/login"
                  onClick={() => {
                    setIsOpen(false);
                    if (onCloseMobileMenu) onCloseMobileMenu();
                  }}
                  className="px-6 py-2.5 rounded-full font-bold text-xs text-black shadow-[0_0_20px_rgba(250,210,147,0.35)] hover:scale-105 active:scale-95 transition"
                  style={{
                    background: "linear-gradient(135deg, #FAD293, #CEA46B)",
                  }}
                >
                  Sign In to Account
                </Link>
              </div>
            ) : (
              <>
                {/* 2. FILTER TABS */}
                <div className="px-3 pt-2.5 pb-2 border-b border-white/5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setActiveTab("all")}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${activeTab === "all"
                        ? "bg-[#FAD293] text-black font-semibold shadow-sm"
                        : "bg-white/[0.05] text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                  >
                    All ({notifications.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("unread")}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${activeTab === "unread"
                        ? "bg-[#FAD293] text-black font-semibold shadow-sm"
                        : "bg-white/[0.05] text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                  >
                    Unread ({unreadCount})
                  </button>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="ml-auto text-[11px] font-semibold text-[#FAD293] hover:underline flex items-center gap-1 whitespace-nowrap pl-2"
                    >
                      <CheckCheck size={13} />
                      <span>Mark all read</span>
                    </button>
                  )}
                </div>

                {/* 3. NOTIFICATION LIST */}
                <div className="flex-1 overflow-y-auto px-2 py-2 space-y-2 max-h-[380px] divide-y divide-white/[0.04]">
                  {filteredNotifications.length === 0 ? (
                    <div className="py-12 px-4 text-center flex flex-col items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-white/[0.04] border border-white/10 flex items-center justify-center text-white/30 mb-3">
                        <Bell size={20} />
                      </div>
                      <p className="text-sm font-semibold text-white/90">
                        No notifications
                      </p>
                      <p className="text-xs text-white/50 max-w-[220px] mt-1">
                        {activeTab === "unread"
                          ? "You've read all your booking notifications."
                          : "Booking updates and reservation details will show up here."}
                      </p>
                    </div>
                  ) : (
                    filteredNotifications.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => handleNotificationClick(item)}
                        className={`
                          group relative p-3.5 sm:p-4 rounded-2xl cursor-pointer transition-all duration-200 border
                          ${item.read
                            ? "bg-[#14110e]/80 border-[#2a221a] hover:border-[#d9a85f]/30 hover:bg-[#191410]"
                            : "bg-[#18130e] border-[#3d2e1d] hover:border-[#d9a85f]/60 hover:bg-[#1f1812] shadow-md"
                          }
                        `}
                      >
                        <div className="flex items-start gap-3.5">
                          {/* Left: Circle / Rounded Avatar (Matching mobile app: Tag for quotes, Calendar for bookings, or Image) */}
                          {item.image ? (
                            <div className="relative w-11 h-11 rounded-2xl overflow-hidden shrink-0 border border-[#d9a85f]/35 bg-black/40 shadow-sm mt-0.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.image}
                                alt={item.title}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  const target = e.currentTarget as HTMLImageElement;
                                  const currentSrc = target.src;
                                  if (currentSrc.includes("/storage/app/public/notification/")) {
                                    target.src = currentSrc.replace(
                                      "/storage/app/public/notification/",
                                      "/storage/app/public/push-notification/"
                                    );
                                  } else if (currentSrc.includes("/storage/app/public/push-notification/")) {
                                    target.src = currentSrc.replace(
                                      "/storage/app/public/push-notification/",
                                      "/storage/app/public/"
                                    );
                                  } else {
                                    (target.parentElement as HTMLElement).style.display = "none";
                                  }
                                }}
                              />
                            </div>
                          ) : item.actionType === "estimate" || item.category === "estimate" ? (
                            <div className="w-11 h-11 rounded-2xl bg-[#231b13] border border-[#d9a85f]/30 flex items-center justify-center text-[#d9a85f] shrink-0 shadow-sm mt-0.5">
                              <Receipt size={19} />
                            </div>
                          ) : item.actionType === "quote" || item.category === "quote" ? (
                            <div className="w-11 h-11 rounded-2xl bg-[#231b13] border border-[#d9a85f]/30 flex items-center justify-center text-[#d9a85f] shrink-0 shadow-sm mt-0.5">
                              <Tag size={19} />
                            </div>
                          ) : (
                            <div className="w-11 h-11 rounded-2xl bg-[#231b13] border border-[#d9a85f]/30 flex items-center justify-center text-[#d9a85f] shrink-0 shadow-sm mt-0.5">
                              <Calendar size={19} />
                            </div>
                          )}

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            {/* Title & Unread indicator (Matching mobile app: title on left, gold dot on right) */}
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-bold text-white leading-tight line-clamp-1">
                                {item.title}
                              </h3>
                              {!item.read && (
                                <span className="w-2.5 h-2.5 rounded-full bg-[#d9a85f] shrink-0 mt-0.5 shadow-[0_0_8px_rgba(217,168,95,0.8)]" />
                              )}
                            </div>

                            {/* Description (Exact text e.g. "Your booking #100159 status has been updated to Completed." or quotation text) */}
                            <p className="text-xs text-white/70 mt-1 leading-relaxed line-clamp-2">
                              {item.description || (item.bookingId ? `Your booking #${formatToNumericBookingId(item.readableId || item.bookingId)} status has been updated.` : "")}
                            </p>

                            {/* Footer: Time ago on left, View Estimate / View Bids / View Details on right */}
                            <div className="flex items-center justify-between text-xs text-white/40 mt-2.5 pt-0.5">
                              <span className="font-medium text-[11px] text-white/40">
                                {item.timeAgo}
                              </span>

                              <div className="flex items-center gap-2">
                                {!item.read && (
                                  <button
                                    type="button"
                                    onClick={(e) => handleMarkSingleRead(e, item)}
                                    title="Mark as read"
                                    className="px-2 py-0.5 rounded-full bg-[#FAD293]/15 hover:bg-[#FAD293]/25 border border-[#FAD293]/35 text-[#FAD293] text-[10px] font-semibold flex items-center gap-1 transition"
                                  >
                                    <Check size={10} />
                                    <span>Mark as read</span>
                                  </button>
                                )}

                                {item.actionType === "estimate" || item.category === "estimate" ? (
                                  <span className="text-[#d9a85f] text-xs font-bold hover:underline flex items-center gap-0.5">
                                    View Estimate &gt;
                                  </span>
                                ) : item.actionType === "quote" ? (
                                  <span className="text-[#d9a85f] text-xs font-bold hover:underline flex items-center gap-0.5">
                                    View Bids &gt;
                                  </span>
                                ) : item.actionType === "booking" || (item.bookingId && item.bookingId !== "N/A") || item.targetUrl ? (
                                  <span className="text-[#d9a85f] text-xs font-bold hover:underline flex items-center gap-0.5">
                                    View Details &gt;
                                  </span>
                                ) : null}

                                <button
                                  type="button"
                                  onClick={(e) => handleDismiss(e, item.id)}
                                  title="Dismiss"
                                  className="text-white/25 hover:text-red-400 p-0.5 rounded transition"
                                >
                                  <X size={13} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* 4. FOOTER */}
                <div className="px-4 py-3 border-t border-white/10 bg-white/[0.02] rounded-b-3xl flex items-center justify-between">
                  <Link
                    href="/account?tab=bookings"
                    onClick={() => {
                      setIsOpen(false);
                      if (onCloseMobileMenu) onCloseMobileMenu();
                    }}
                    className="text-xs font-semibold text-[#FAD293] hover:text-[#FFF] transition-colors flex items-center gap-1.5"
                  >
                    <span>View all my bookings</span>
                    <ExternalLink size={12} />
                  </Link>

                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => clearAllNotifications(notifications)}
                      className="text-[11px] text-white/40 hover:text-red-400 transition-colors"
                    >
                      Clear history
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* Comprehensive Notification Detail Modal */}
      <NotificationDetailModal
        notification={selectedNotification}
        onClose={() => setSelectedNotification(null)}
        onDismiss={(id) => {
          dismissNotification(id);
          setNotifications((prev) => prev.filter((n) => n.id !== id));
        }}
        urlParamKey="notificationId"
      />
    </div>
  );
}
