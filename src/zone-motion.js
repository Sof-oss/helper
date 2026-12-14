/* Выбор режима живого фона: по умолчанию отключён на мобильных, слабых устройствах и при экономии трафика. */
export const MOBILE_BG_QUERY = "(max-width: 760px), (pointer: coarse) and (max-width: 1024px)";

export function shouldEnableLiveBackground({
  storedPref = null,
  reducedMotion = false,
  saveData = false,
  isMobile = false,
  deviceMemory = null,
  hardwareConcurrency = null
} = {}) {
  if (reducedMotion) return false;
  if (storedPref === "off") return false;
  if (storedPref === "on") return true;
  if (isMobile || saveData) return false;
  if (deviceMemory && deviceMemory <= 2) return false;
  if (hardwareConcurrency && hardwareConcurrency <= 2) return false;
  return true;
}

export function backgroundProfile({ compact = false, full = false, loaded = false } = {}) {
  if (compact) {
    return {
      budget: 450000,
      maxDpr: 1.25,
      fps: loaded ? (full ? 24 : 15) : full ? 18 : 12
    };
  }
  return {
    budget: 1750000,
    maxDpr: 1.12,
    fps: loaded ? (full ? 30 : 18) : full ? 24 : 15
  };
}
