"use client";

import { useEffect, useCallback } from "react";
import {
  getFCMToken,
  onForegroundMessage,
  triggerDevicePushNotification,
} from "@/lib/firebase";
import { useToast } from "@/components/ToastProvider";
import { updateFCMTokenToBackend } from "@/lib/auth.api";
import {
  saveIncomingFCMNotification,
  trackNotificationClick,
  markNotificationAsRead,
  resolveNotificationActionType,
} from "@/lib/service/notifications.api";

export default function FirebaseNotificationListener() {
  const { showToast } = useToast();

  const syncToken = useCallback(async (force = false) => {
    try {
      const token = await getFCMToken(force);
      if (token) {
        const authToken =
          typeof window !== "undefined"
            ? localStorage.getItem("token") ||
              localStorage.getItem("auth_token") ||
              localStorage.getItem("mmc_token") ||
              localStorage.getItem("user_token")
            : null;
        if (authToken) {
          const lastSynced =
            typeof window !== "undefined"
              ? sessionStorage.getItem("mmc_synced_fcm_token")
              : null;
          if (force || lastSynced !== token) {
            await updateFCMTokenToBackend(token);
            if (typeof window !== "undefined") {
              sessionStorage.setItem("mmc_synced_fcm_token", token);
            }
          }
        }
      }
    } catch (e) {
      console.warn("[FCM] Token sync warning:", e);
    }
  }, []);

  useEffect(() => {
    // 1. Initial sync on mount & check for URL track_click param
    syncToken();

    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const trackClickId = urlParams.get("track_click");
      if (trackClickId) {
        trackNotificationClick(trackClickId);
        markNotificationAsRead(`notif-fcm-${trackClickId}`, trackClickId);
        urlParams.delete("track_click");
        const newSearch = urlParams.toString();
        const cleanUrl =
          window.location.pathname +
          (newSearch ? `?${newSearch}` : "") +
          window.location.hash;
        window.history.replaceState({}, "", cleanUrl);
      }
    }

    // 2. Sync whenever auth state changes (e.g. user logs in)
    const handleAuthChange = () => {
      syncToken(true);
    };

    const handleTrackClickEvent = (e: any) => {
      const notifId = e.detail?.notificationId;
      if (notifId) {
        trackNotificationClick(notifId);
        markNotificationAsRead(`notif-fcm-${notifId}`, notifId);
      }
    };

    window.addEventListener("auth-change", handleAuthChange);
    window.addEventListener("storage", handleAuthChange);
    window.addEventListener("mmc-track-notification-click", handleTrackClickEvent);

    // 3. Listen for Service Worker background push broadcast & notification click messages
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "FCM_NOTIFICATION_CLICKED") {
        const { notificationId, url } = event.data;
        if (notificationId) {
          trackNotificationClick(notificationId);
          markNotificationAsRead(`notif-fcm-${notificationId}`, notificationId);
        }
        if (url && typeof window !== "undefined") {
          window.location.href = url;
        }
      } else if (event.data?.type === "FCM_BACKGROUND_PUSH" && event.data?.payload) {
        saveIncomingFCMNotification(event.data.payload);
        window.dispatchEvent(new CustomEvent("mmc-notifications-updated"));
        window.dispatchEvent(new CustomEvent("mmc-bookings-updated"));
      }
    };
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }

    // 4. Listen for foreground push messages while the website is active
    let unsubscribe: (() => void) | undefined = undefined;

    onForegroundMessage((payload) => {
      console.log("[FCM] Foreground push message received:", payload);
      const title =
        payload?.notification?.title ||
        payload?.data?.title ||
        payload?.data?.notification_title ||
        "Motor Market Club Notification";

      const body =
        payload?.notification?.body ||
        payload?.data?.body ||
        payload?.data?.notification_body ||
        payload?.data?.message ||
        "";

      // Detect smart redirection target using valid URL fields or payload context
      const normalizeTargetUrl = (u: any): string => {
        if (typeof u !== "string") return "";
        const t = u.trim();
        if (!t || t === "FLUTTER_NOTIFICATION_CLICK") return "";
        if (t.startsWith("/")) return t;
        if (t.startsWith("http://") || t.startsWith("https://")) {
          try {
            const parsed = new URL(t);
            if (
              parsed.hostname === "mmcclub.co.uk" ||
              parsed.hostname === "www.mmcclub.co.uk"
            ) {
              return `${parsed.pathname}${parsed.search}${parsed.hash}` || "/";
            }
          } catch {}
          return t;
        }
        return "";
      };

      const rawCandidates = [
        payload?.data?.targetUrl,
        payload?.data?.url,
        payload?.data?.estimate_url,
        payload?.data?.link,
        payload?.data?.click_action,
      ];
      let targetUrl = rawCandidates.map(normalizeTargetUrl).find(Boolean) || "";

      if (!targetUrl) {
        const token =
          payload?.data?.link_token ||
          payload?.data?.estimate_token ||
          payload?.data?.token ||
          "";
        if (token) {
          targetUrl = `/estimate/${encodeURIComponent(String(token))}`;
        }
      }

      if (!targetUrl) {
        const resolved = resolveNotificationActionType({
          title,
          description: body,
          ...(payload || {}),
          ...(payload?.data || {}),
        });
        targetUrl = resolved.targetUrl || "/";
      }

      // Extract image URL from notification or data payload
      const rawImage: string | null =
        payload?.notification?.image ||
        payload?.data?.image_full_path ||
        payload?.data?.cover_image_full_path ||
        payload?.data?.image ||
        payload?.data?.cover_image ||
        payload?.data?.notification_image ||
        payload?.data?.attachment ||
        payload?.data?.attachment_full_path ||
        payload?.data?.banner ||
        payload?.data?.banner_full_path ||
        payload?.notification?.icon ||
        payload?.data?.icon ||
        null;

      let resolvedImageUrl: string | null = null;
      if (rawImage && typeof rawImage === "string" && rawImage.trim().length > 0) {
        const trimmed = rawImage.trim();
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:")) {
          resolvedImageUrl = trimmed;
        } else if (trimmed.startsWith("/")) {
          resolvedImageUrl = `https://mmcclub.co.uk${trimmed}`;
        } else if (trimmed.startsWith("storage/")) {
          resolvedImageUrl = `https://mmcclub.co.uk/backend/${trimmed}`;
        } else if (
          trimmed.endsWith(".png") ||
          trimmed.endsWith(".jpg") ||
          trimmed.endsWith(".jpeg") ||
          trimmed.endsWith(".webp")
        ) {
          if (trimmed.includes("push-notification")) {
            resolvedImageUrl = `https://mmcclub.co.uk/backend/storage/app/public/push-notification/${trimmed.split("/").pop()}`;
          } else {
            resolvedImageUrl = `https://mmcclub.co.uk/backend/storage/app/public/notification/${trimmed.split("/").pop()}`;
          }
        }
      }

      const notifId =
        payload?.data?.notification_id ||
        payload?.data?.notificationId ||
        payload?.data?.id ||
        payload?.data?.estimate_id ||
        payload?.data?.booking_id ||
        "";

      // Save notification to local in-app store so it immediately shows in the notification bell and list
      saveIncomingFCMNotification({
        ...payload,
        data: {
          ...(payload?.data || {}),
          notification_id: notifId,
          targetUrl,
        },
      });

      // Show in-app toast notification with click handler
      showToast(
        body ? `${title}: ${body}` : title,
        "info",
        resolvedImageUrl,
        () => {
          if (notifId) {
            trackNotificationClick(notifId);
            markNotificationAsRead(`notif-fcm-${notifId}`, notifId);
          }
          if (targetUrl && typeof window !== "undefined") {
            window.location.href = targetUrl;
          }
        }
      );

      // Always trigger native OS popup notification as well if permission is granted
      const notifDedupKey = `fcm_${payload?.data?.id || payload?.data?.notification_id || `${title}:${body}`}`
        .toLowerCase()
        .replace(/\s+/g, "_");

      triggerDevicePushNotification(title, body, targetUrl, notifDedupKey, true, resolvedImageUrl, notifId);

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("mmc-notifications-updated"));
        window.dispatchEvent(new CustomEvent("mmc-bookings-updated"));
      }
    }).then((unsub) => {
      if (typeof unsub === "function") {
        unsubscribe = unsub;
      }
    });

    return () => {
      window.removeEventListener("auth-change", handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
      window.removeEventListener("mmc-track-notification-click", handleTrackClickEvent);
      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [showToast, syncToken]);

  return null;
}
