"use client"

import { useEffect, useState } from "react"

/** How much of the page the phone's keyboard covers, in pixels. An iPhone does not make the page smaller for it. */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0)

  useEffect(() => {
    const visible = window.visualViewport
    if (!visible) return
    const update = () => {
      // While zoomed in, the visible part is also smaller, without a keyboard
      const covered = visible.scale > 1.01 ? 0 : window.innerHeight - visible.height - visible.offsetTop
      setHeight(Math.max(0, Math.round(covered)))
    }
    visible.addEventListener("resize", update)
    visible.addEventListener("scroll", update)
    return () => {
      visible.removeEventListener("resize", update)
      visible.removeEventListener("scroll", update)
    }
  }, [])

  return height
}
