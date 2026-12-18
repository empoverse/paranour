function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function isLocalDevHost() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  // Never register SW in local/dev. Do NOT unregister here during React
  // mount — that races webpack chunk loads and loops as options.factory
  // undefined. Root layout clears leftover SW before hydration instead.
  if (process.env.NODE_ENV === "development" || isLocalDevHost()) {
    return null;
  }

  try {
    const reg = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    await navigator.serviceWorker.ready;
    if (reg.waiting) {
      reg.waiting.postMessage({ type: "SKIP_WAITING" });
    }
    return reg;
  } catch {
    return null;
  }
}

/** Show a real OS/mobile notification popup via the active service worker. */
export async function showNotificationViaSW(title: string, options: NotificationOptions) {
  if (typeof window === "undefined") return;
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const merged: NotificationOptions = {
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    ...options,
  };

  try {
    const reg = await ensureServiceWorker();
    if (reg?.showNotification) {
      await reg.showNotification(title, merged);
      return;
    }
  } catch {
    /* fall through */
  }

  try {
    const n = new Notification(title, merged);
    n.onclick = () => {
      const data =
        typeof merged.data === "object" && merged.data
          ? (merged.data as { link?: string; href?: string })
          : {};
      const link = String(data.link || data.href || "/admin");
      window.focus();
      window.location.href = link;
      n.close();
    };
  } catch {
    /* ignored */
  }
}

export async function subscribeDevicePush(audience: "admin" | "customer" = "admin"): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (typeof window === "undefined") {
    return { ok: false, error: "Fenêtre indisponible" };
  }
  if (!("Notification" in window)) {
    return {
      ok: false,
      error: "Ce navigateur ne gère pas les notifications système.",
    };
  }
  if (!("serviceWorker" in navigator)) {
    return {
      ok: false,
      error: "Service Worker indisponible (utilisez Chrome/Safari PWA).",
    };
  }

  const isIos =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    // @ts-expect-error iOS Safari
    window.navigator.standalone === true;
  if (isIos && !isStandalone) {
    return {
      ok: false,
      error:
        "Sur iPhone : Partager → Sur l’écran d’accueil, puis rouvrez paranour et activez Push.",
    };
  }

  let permission = Notification.permission;
  if (permission !== "granted") {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") {
    return {
      ok: false,
      error: "Permission refusée. Autorisez les notifications dans Réglages.",
    };
  }

  const reg = await ensureServiceWorker();
  if (!reg) {
    return { ok: false, error: "Impossible d’enregistrer le service worker." };
  }

  await reg.showNotification("paranour — notifications actives", {
    body: "Les nouvelles commandes apparaîtront ici.",
    tag: "paranour-push-test",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { link: "/admin", href: "/admin" },
  });

  if (!("PushManager" in window)) {
    return { ok: true };
  }

  const keyRes = await fetch("/api/push/vapid-public-key");
  if (!keyRes.ok) {
    return {
      ok: true,
      error: "Clé VAPID absente — popup locale OK, push distant limité.",
    };
  }
  const { publicKey } = (await keyRes.json()) as { publicKey: string };
  if (!publicKey) {
    return {
      ok: true,
      error: "Clé VAPID absente — popup locale OK, push distant limité.",
    };
  }

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return { ok: false, error: "Abonnement push incomplet." };
  }

  const saveRes = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      audience,
      sendTest: true,
    }),
  });
  if (!saveRes.ok) {
    const err = await saveRes.json().catch(() => ({}));
    return {
      ok: false,
      error: (err as { error?: string }).error || "Échec d’enregistrement de l’appareil.",
    };
  }

  return { ok: true };
}
