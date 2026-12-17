/**
 * Returns true when the current window is embedded inside an iframe.
 */
export function isInIframe(
  win = typeof window !== 'undefined' ? window : undefined,
) {
  if (!win) {
    return false;
  }
  try {
    const selfRef = win.self ?? win;
    return Boolean(win.top) && selfRef !== win.top;
  } catch {
    return true;
  }
}
