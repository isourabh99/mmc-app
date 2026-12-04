// Firebase Cloud Messaging Service Worker for MMC App
importScripts("https://www.gstatic.com/firebasejs/10.13.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.13.0/firebase-messaging-compat.js");

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCGoZ-coUFTMUoUcAat5aQUzAu7mj8g26g",
  authDomain: "motor-market-connect-a2eff.firebaseapp.com",
  projectId: "motor-market-connect-a2eff",
  storageBucket: "motor-market-connect-a2eff.firebasestorage.app",
  messagingSenderId: "361839663402",
  appId: "1:361839663402:web:7ad55d5dac8adcb1e96653",
};

const urlParams = new URLSearchParams(self.location.search);

const rawProjectId = urlParams.get("projectId") || DEFAULT_FIREBASE_CONFIG.projectId;
const cleanProjectId = rawProjectId
  .replace(/\.firebaseapp\.com$/i, "")
  .replace(/\.firebasestorage\.app$/i, "")
  .trim();

const firebaseConfig = {
  apiKey: urlParams.get("apiKey") || DEFAULT_FIREBASE_CONFIG.apiKey,
  authDomain: urlParams.get("authDomain") || (cleanProjectId ? `${cleanProjectId}.firebaseapp.com` : DEFAULT_FIREBASE_CONFIG.authDomain),
  projectId: cleanProjectId,
  storageBucket: urlParams.get("storageBucket") || (cleanProjectId ? `${cleanProjectId}.firebasestorage.app` : DEFAULT_FIREBASE_CONFIG.storageBucket),
  messagingSenderId: urlParams.get("messagingSenderId") || DEFAULT_FIREBASE_CONFIG.messagingSenderId,
  appId: urlParams.get("appId") || DEFAULT_FIREBASE_CONFIG.appId,
};

// Initialize Firebase App only once when valid configuration exists
if (!firebase.apps.length && firebaseConfig.apiKey && firebaseConfig.projectId) {
  try {
    firebase.initializeApp(firebaseConfig);
    console.log("[FCM SW] firebase.initializeApp succeeded with project:", firebaseConfig.projectId);
  } catch (err) {
    console.error("[FCM SW] firebase.initializeApp error:", err);
  }
}

let messaging = null;
try {
  messaging = firebase.messaging();
} catch (err) {
  console.warn("[FCM SW] firebase.messaging() init error:", err);
}

/**
 * Extracts and resolves complete image URL from FCM notification or data payload
 */
function extractImageUrlFromPayload(payload) {
  if (!payload) return null;

  const data = payload.data || {};
  const notification = payload.notification || {};

  const candidates = [
    notification.image,
    data.image_full_path,
    data.cover_image_full_path,
    data.image,
    data.cover_image,
    data.notification_image,
    data.attachment,
    data.attachment_full_path,
    data.banner,
    data.banner_full_path,
    notification.icon,
    data.icon,
  ];

  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) {
      const trimmed = c.trim();
      if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:")) {
        return trimmed;
      }
      if (trimmed.startsWith("/")) {
        return `https://mmcclub.co.uk${trimmed}`;
      }
      if (trimmed.startsWith("storage/")) {
        return `https://mmcclub.co.uk/backend/${trimmed}`;
      }
      if (trimmed.endsWith(".png") || trimmed.endsWith(".jpg") || trimmed.endsWith(".jpeg") || trimmed.endsWith(".webp")) {
        if (trimmed.includes("push-notification")) {
          return `https://mmcclub.co.uk/backend/storage/app/public/push-notification/${trimmed.split("/").pop()}`;
        }
        return `https://mmcclub.co.uk/backend/storage/app/public/notification/${trimmed.split("/").pop()}`;
      }
    }
  }

  return null;
}

// Track recently shown notifications to prevent any duplicates within 60 seconds
const seenSwNotificationKeys = new Set();
function hasRecentlyShown(tag) {
  if (!tag) return false;
  if (seenSwNotificationKeys.has(tag)) return true;
  seenSwNotificationKeys.add(tag);
  setTimeout(() => seenSwNotificationKeys.delete(tag), 60000);
  return false;
}

const SW_CATEGORY_ID_ROUTE_MAP = {
  "e1fb2dae-c233-4b45-852b-8253373e06d7": "/services/alloy-wheel",
  "dbafef35-cfa4-4757-90f4-ddbf568d5d83": "/services/bodywork",
  "35f3a758-c66b-444e-83fb-9325a345e2db": "/car-hire",
  "fd6a04cf-3803-4a9b-a830-6cfa9c3c48d4": "/services/Chauffeur",
  "860791e7-ed6d-46ca-992c-1348dd4c42ad": "/emergency-assistance",
  "b0a78f28-5281-4284-a50d-781d4592b1c4": "/services/mechanical",
  "675fb918-9d0c-4ee5-9a0a-904b42651033": "/services/modification",
  "5d98d5c9-509e-4ab7-859d-806174384e27": "/services/tyre-fittings",
  "812a149b-2ccd-43ef-901a-a665f2ff78ea": "/services/valet-wash",
};

function normalizeSwUrl(u) {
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
}

function resolveSwTargetUrl(payload, title, body) {
  const data = payload?.data || {};
  const candidates = [
    data.targetUrl,
    data.url,
    data.estimate_url,
    data.link,
    data.click_action,
    payload?.click_action,
  ];
  const explicitUrl = candidates.map(normalizeSwUrl).find(Boolean);
  if (explicitUrl) return explicitUrl;

  const estToken = data.link_token || data.estimate_token || data.token;
  if (estToken) {
    return `/estimate/${encodeURIComponent(String(estToken))}`;
  }

  const categoryId = String(data.category_id || "").trim().toLowerCase();
  if (categoryId) {
    return SW_CATEGORY_ID_ROUTE_MAP[categoryId] || `/services?categoryId=${encodeURIComponent(categoryId)}`;
  }

  const onTapAction = String(data.on_tap_action || "").trim().toLowerCase();
  if (onTapAction === "quote_form") return "/services";
  if (onTapAction === "general") return "/";
  if (onTapAction === "estimates" || onTapAction === "estimate") {
    const estId = data.link_token || data.estimate_token || data.token || data.estimate_id || data.id || data.reference_id;
    return estId ? `/estimate/${encodeURIComponent(String(estId))}` : "/estimate";
  }
  if (onTapAction === "quotes" || onTapAction === "my_quotes") return "/account?tab=quotes";
  if (onTapAction === "bookings" || onTapAction === "booking") {
    const bId = data.booking_id || data.reference_id;
    return bId ? `/account?tab=bookings&bookingId=${encodeURIComponent(String(bId))}` : "/account?tab=bookings";
  }
  if (onTapAction === "wallet") return "/account?tab=wallet";
  if (onTapAction === "profile") return "/account?tab=profile";

  const lower = `${title || ""} ${body || ""} ${data.type || ""}`.toLowerCase();
  if (lower.includes("estimate") || lower.includes("quotation")) {
    const estId = data.link_token || data.estimate_token || data.token || data.estimate_id || data.id;
    return estId ? `/estimate/${encodeURIComponent(String(estId))}` : "/estimate";
  }
  if (lower.includes("quote") || lower.includes("bid") || lower.includes("question") || lower.includes("inquiry")) {
    return "/account?tab=quotes";
  }
  if (data.booking_id) {
    return `/account?tab=bookings&bookingId=${encodeURIComponent(String(data.booking_id))}`;
  }
  return "/";
}

function getStableTag(data, title, body) {
  const idPart =
    data?.notification_id ||
    data?.id ||
    data?.estimate_id ||
    data?.post_id ||
    data?.booking_id;
  if (idPart) return `tag_${idPart}`.slice(0, 32);
  const text = `${title || ""}_${body || ""}`;
  return `tag_${text.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 28)}`;
}

// Handle background messages when website tab is closed / in background
if (messaging) {
  messaging.onBackgroundMessage((payload) => {
    console.log("[FCM SW] Background push received:", payload);

    const notificationTitle =
      payload?.notification?.title ||
      payload?.data?.title ||
      payload?.data?.notification_title ||
      "Motor Market Club Notification";

    const notificationBody =
      payload?.notification?.body ||
      payload?.data?.body ||
      payload?.data?.notification_body ||
      payload?.data?.message ||
      "You have a new update.";

    const notifTag = getStableTag(payload?.data, notificationTitle, notificationBody);
    if (hasRecentlyShown(notifTag)) {
      console.log("[FCM SW] Duplicate suppressed by tag:", notifTag);
      return;
    }

    const targetUrl = resolveSwTargetUrl(payload, notificationTitle, notificationBody);

    const imageUrl = extractImageUrlFromPayload(payload);

    const notifId =
      payload?.data?.notification_id ||
      payload?.data?.notificationId ||
      payload?.data?.id ||
      payload?.data?.estimate_id ||
      payload?.data?.booking_id ||
      "";

    const notificationOptions = {
      body: notificationBody,
      icon: imageUrl || "/mmc-logo.png",
      badge: "/mmc-logo.png",
      tag: notifTag,
      renotify: false,
      vibrate: [200, 100, 200],
      data: {
        ...(payload?.data || {}),
        notification_id: notifId,
        image: imageUrl || undefined,
        url: targetUrl,
        click_action: targetUrl,
      },
    };

    // Broadcast message to active tabs
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      clients.forEach((client) => {
        client.postMessage({
          type: "FCM_BACKGROUND_PUSH",
          payload: {
            ...payload,
            data: {
              ...(payload?.data || {}),
              targetUrl,
            },
          },
        });
      });
    }).catch(() => {});

    return self.registration.showNotification(notificationTitle, notificationOptions);
  });
}

// Handle standard push events if sent as raw Web Push or if onBackgroundMessage did not handle it
self.addEventListener("push", (event) => {
  if (!event.data) return;

  try {
    let data;
    try {
      data = event.data.json();
    } catch {
      data = { body: event.data.text() };
    }
    const title =
      data.notification?.title ||
      data.title ||
      data.data?.title ||
      data.data?.notification_title ||
      "Motor Market Club Notification";
    const body =
      data.notification?.body ||
      data.body ||
      data.data?.body ||
      data.data?.message ||
      "";

    const notifTag = getStableTag(data.data, title, body);
    if (hasRecentlyShown(notifTag)) {
      return;
    }

    const clickAction = resolveSwTargetUrl(data, title, body);

    const imageUrl = extractImageUrlFromPayload(data);

    event.waitUntil(
      self.registration.showNotification(title, {
        body: body || "",
        icon: imageUrl || "/mmc-logo.png",
        badge: "/mmc-logo.png",
        tag: notifTag,
        renotify: false,
        vibrate: [200, 100, 200],
        data: { url: clickAction, click_action: clickAction, image: imageUrl || undefined },
      })
    );
  } catch (e) {
    // text fallback
    const text = event.data.text();
    if (text) {
      const notifTag = `tag_raw_${text.slice(0, 20)}`;
      if (hasRecentlyShown(notifTag)) return;
      event.waitUntil(
        self.registration.showNotification("Motor Market Club", {
          body: text,
          icon: "/mmc-logo.png",
          badge: "/mmc-logo.png",
          tag: notifTag,
          renotify: false,
          data: { url: "/account?tab=bookings" },
        })
      );
    }
  }
});

// Handle notification click event
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const notifData = event.notification.data || {};
  const notifId =
    notifData.notification_id ||
    notifData.notificationId ||
    notifData.id ||
    notifData.estimate_id ||
    notifData.booking_id ||
    "";

  const clickCandidates = [
    notifData.targetUrl,
    notifData.url,
    notifData.estimate_url,
    notifData.link,
    notifData.click_action,
  ];
  let clickUrl =
    clickCandidates.map(normalizeSwUrl).find(Boolean) || "/account?tab=bookings";

  let finalUrl = clickUrl;
  if (notifId) {
    const separator = finalUrl.includes("?") ? "&" : "?";
    finalUrl = `${finalUrl}${separator}track_click=${encodeURIComponent(notifId)}`;
  }

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) {
          client.postMessage({
            type: "FCM_NOTIFICATION_CLICKED",
            notificationId: notifId,
            url: clickUrl,
          });
          client.focus();
          if ("navigate" in client && finalUrl && !client.url.includes(clickUrl)) {
            client.navigate(finalUrl);
          }
          return;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(finalUrl);
      }
    })
  );
});
