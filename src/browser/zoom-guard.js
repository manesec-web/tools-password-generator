export const MOBILE_MEDIA_QUERY = '(hover: none) and (pointer: coarse)';

const MOBILE_UA_RE =
  /Android.*Mobile|iPhone|iPod|Windows Phone|IEMobile|Opera Mini/i;

/**
 * Returns true if the provided environment metrics indicate a mobile device.
 */
export function isMobileDevice({
  coarseHoverNone,
  userAgentDataMobile,
  userAgent,
} = {}) {
  if (userAgentDataMobile === true) {
    return true;
  }
  if (coarseHoverNone === true) {
    return true;
  }
  if (typeof userAgent === 'string' && MOBILE_UA_RE.test(userAgent)) {
    return true;
  }
  return false;
}

/**
 * Detects whether the current window environment is a mobile device.
 */
export function detectMobile(
  win = typeof window !== 'undefined' ? window : undefined,
) {
  if (!win) {
    return false;
  }
  let coarseHoverNone = false;
  if (typeof win.matchMedia === 'function') {
    try {
      coarseHoverNone = win.matchMedia(MOBILE_MEDIA_QUERY).matches;
    } catch {
      coarseHoverNone = false;
    }
  }
  const nav = win.navigator;
  return isMobileDevice({
    coarseHoverNone,
    userAgentDataMobile: nav?.userAgentData?.mobile,
    userAgent: nav?.userAgent,
  });
}

/**
 * Blocks mobile pinch-to-zoom and WebKit gesture zoom while preserving single-finger scroll and desktop zoom.
 */
export function installMobileZoomGuard(
  doc = typeof document !== 'undefined' ? document : undefined,
  win = typeof window !== 'undefined' ? window : undefined,
) {
  if (!doc || typeof doc.addEventListener !== 'function') {
    return () => {};
  }

  const preventIfMobile = (event) => {
    if (event.cancelable !== false && detectMobile(win)) {
      event.preventDefault();
    }
  };

  const onTouchMove = (event) => {
    if ((event.touches?.length ?? 0) > 1) {
      preventIfMobile(event);
    }
  };

  doc.addEventListener('gesturestart', preventIfMobile, { passive: false });
  doc.addEventListener('gesturechange', preventIfMobile, { passive: false });
  doc.addEventListener('touchmove', onTouchMove, { passive: false });

  return () => {
    doc.removeEventListener('gesturestart', preventIfMobile);
    doc.removeEventListener('gesturechange', preventIfMobile);
    doc.removeEventListener('touchmove', onTouchMove);
  };
}
