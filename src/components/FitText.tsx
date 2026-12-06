import { useLayoutEffect, useRef } from 'react'

/**
 * Текст, который всегда виден целиком: если не помещается в отведённое место
 * (ширина родителя и max-height из CSS), уменьшается шрифт, а не обрезается текст.
 */
export function FitText({ text, className, max, min = 6 }: { text: string; className: string; max: number; min?: number }) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = ref.current!
    const overflows = () => el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth
    const fit = () => {
      // Сначала переносим только по пробелам; слова рвём, лишь когда мельче уже некуда.
      el.style.overflowWrap = 'normal'
      let size = max
      el.style.fontSize = `${size}px`
      while (size > min && overflows()) {
        size -= 0.5
        el.style.fontSize = `${size}px`
      }
      if (overflows()) el.style.overflowWrap = 'anywhere'
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el.parentElement!)
    return () => observer.disconnect()
  }, [text, max, min])

  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  )
}
