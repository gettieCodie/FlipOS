import type { Transition, Variants } from 'motion/react'

export const duration = { instant: .1, fast: .15, standard: .22, page: .26, layout: .32, drawer: .38, chart: .48 }
export const enterEase = [.22, 1, .36, 1] as const
export const exitEase = [.4, 0, 1, 1] as const
export const spring = { type: 'spring', stiffness: 360, damping: 32, mass: .8 } as const satisfies Transition
export const sharedLayout = { layout: spring } satisfies Transition
export const buttonPress = { scale: .98 }

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: duration.fast } },
  away: { opacity: 0, transition: { duration: duration.fast, ease: exitEase } },
}
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 6 },
  shown: { opacity: 1, y: 0, transition: { duration: duration.standard, ease: enterEase } },
}
export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: .97 },
  shown: { opacity: 1, scale: 1, transition: { ...spring, opacity: { duration: duration.fast } } },
}
export const pageTransition = {
  keyframes: { opacity: [.6, 1], y: [8, 0] },
  transition: { duration: duration.page, ease: enterEase },
}
export const staggerContainer: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: .038 } },
}
export const staggerItem = fadeUp

export function slideIn(sheet: boolean, reduced = false): Variants {
  const offset = reduced ? {} : sheet ? { y: 28 } : { x: 32 }
  const rest = reduced ? {} : sheet ? { y: 0 } : { x: 0 }
  return {
    hidden: { opacity: 0, ...offset },
    shown: { opacity: 1, ...rest, transition: reduced ? { duration: 0 } : { ...spring, opacity: { duration: duration.standard, ease: enterEase } } },
    away: { opacity: 0, ...offset, transition: { duration: reduced ? 0 : duration.fast, ease: exitEase } },
  }
}
export const toastTransition: Variants = {
  ...fadeUp,
  away: { opacity: 0, y: 4, transition: { duration: duration.fast, ease: exitEase } },
}
