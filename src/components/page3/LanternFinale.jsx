import { Suspense, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import { motion, useInView } from 'framer-motion'
import { useInViewport } from '../../lib/useInViewport'
import { COUPLE } from '../../data/config'
import Lanterns from '../three/Lanterns'
import './LanternFinale.css'

/** Starry sky with a slow lantern release and the closing message. */
export default function LanternFinale() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.3 })
  const active = useInViewport(ref, '60px 0px')

  return (
    <section className="lantern-sec" ref={ref}>
      <Canvas
        className="lantern-canvas"
        frameloop={active ? 'always' : 'demand'}
        dpr={[1, 1.25]}
        camera={{ position: [0, 1.5, 12], fov: 55 }}
        gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#070611']} />
        <fog attach="fog" args={['#070611', 12, 34]} />
        <Suspense fallback={null}>
          <Lanterns count={30} />
          <EffectComposer enableNormalPass={false} multisampling={0}>
            <Bloom intensity={1.35} luminanceThreshold={0.08} luminanceSmoothing={0.9} mipmapBlur levels={4} radius={0.8} />
          </EffectComposer>
        </Suspense>
      </Canvas>

      <div className="lantern-ui">
        <motion.span
          className="lantern-heart"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={inView ? { opacity: 1, scale: 1 } : {}}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        >
          ❤
        </motion.span>
        <motion.h2
          className="lantern-title gold-text"
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 1.4, delay: 0.3 }}
        >
          Forever Yours,
          <br />
          {COUPLE.signature}
        </motion.h2>
        <motion.p
          className="lantern-sub"
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 1.6, delay: 0.9 }}
        >
          Since January 1, 2025 — here’s to us, and every beautiful forever still ahead.
        </motion.p>
      </div>
    </section>
  )
}
