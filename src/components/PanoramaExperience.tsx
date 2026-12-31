import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { panoramaFrames } from '../data/siteData'

export default function PanoramaExperience() {
  const reduceMotion = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(false)
  const stage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 })
    if (stage.current) observer.observe(stage.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (reduceMotion || paused || !visible) return
    const timer = window.setInterval(() => setIndex(current => (current + 1) % panoramaFrames.length), 4500)
    return () => window.clearInterval(timer)
  }, [reduceMotion, paused, visible])

  const changeView = (direction: number) => {
    setPaused(true)
    setIndex(current => (current + direction + panoramaFrames.length) % panoramaFrames.length)
  }

  return <div ref={stage} role="region" aria-label="JSC campus photographs" className="bg-[#071f19] text-white">
    <div id="panorama-stage" className="relative h-[72svh] min-h-[360px] overflow-hidden bg-black sm:min-h-[560px]">
      <AnimatePresence initial={false}>
        <motion.img loading="lazy" decoding="async" key={panoramaFrames[index]} src={panoramaFrames[index]} alt={`JSC campus view ${index + 1}`} initial={reduceMotion ? false : { opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1.01 }} exit={{ opacity: 0, scale: 1.03 }} transition={{ duration: reduceMotion ? 0 : .9, ease: [0.22, 1, 0.36, 1] }} className="panorama-image absolute inset-0 h-full w-full object-cover" draggable={false} />
      </AnimatePresence>
    </div>
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
      <p className="text-sm font-semibold">Campus view {index + 1} of {panoramaFrames.length}</p>
      <div className="flex gap-2 text-sm">
        <button type="button" aria-label="Previous campus view" onClick={() => changeView(-1)} className="inline-flex items-center gap-1 rounded-full border border-white/40 px-3 py-2 hover:bg-white/10"><ChevronLeft size={18} className="hidden sm:block" /> Previous</button>
        {!reduceMotion && <button type="button" aria-label={paused ? 'Play campus slideshow' : 'Pause campus slideshow'} onClick={() => setPaused(current => !current)} className="inline-flex items-center gap-2 rounded-full border border-white/40 px-3 py-2 hover:bg-white/10">{paused ? <Play size={16} className="hidden sm:block" /> : <Pause size={16} className="hidden sm:block" />}{paused ? 'Play' : 'Pause'}</button>}
        <button type="button" aria-label="Next campus view" onClick={() => changeView(1)} className="inline-flex items-center gap-1 rounded-full border border-white/40 px-3 py-2 hover:bg-white/10">Next <ChevronRight size={18} className="hidden sm:block" /></button>
      </div>
    </div>
  </div>
}
