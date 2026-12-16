/** 是否为手机竖屏宽度（iPhone 直板机 / 标准 375–430pt 档） */
export function isPhoneViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(max-width: 600px)').matches
}
