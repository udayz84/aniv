import { Suspense, useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import { gsap } from '../../lib/gsap'
import { useInViewport } from '../../lib/useInViewport'
import ParticleMorphText from '../three/ParticleMorphText'
import Dust from '../three/Dust'
import './ParticleFinale.css'

const PHRASES = ['YOU\n&\nME']
// Captions shown beneath each stage (stage 0 = heart).
const CAPTIONS = [
  'From the moment we met…',
  'to you & me — always…',
]

export default function ParticleFinale() {
  const ref = useRef(null)
  const capRef = useRef(null)
  const anim = useRef({ progress: 0 }).current
  const active = useInViewport(ref, '60px 0px')

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.to(anim, {
        progress: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1,
          onUpdate: (self) => {
            // Swap the HTML caption to match the active stage.
            const idx = Math.min(Math.round(self.progress * (CAPTIONS.length - 1)), CAPTIONS.length - 1)
            if (capRef.current && capRef.current.dataset.idx !== String(idx)) {
              capRef.current.dataset.idx = String(idx)
              gsap.fromTo(
                capRef.current,
                { opacity: 0, y: 14 },
                { opacity: 1, y: 0, duration: 0.6, overwrite: true }
              )
              capRef.current.textContent = CAPTIONS[idx]
            }
          },
        },
      })
    }, ref)
    return () => ctx.revert()
  }, [anim])

  return (
    <section className="finale-sec" ref={ref}>
      <div className="finale-sticky">
        <Canvas
          className="finale-canvas"
          frameloop={active ? 'always' : 'demand'}
          dpr={[1, 1.25]}
          camera={{ position: [0, 0, 9], fov: 50 }}
          gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={['#05040a']} />
          <Suspense fallback={null}>
            <ParticleMorphText anim={anim} phrases={PHRASES} />
            <Dust count={180} radius={18} color="#cdd6ff" size={0.04} />
            <Dust count={100} radius={14} color="#d9b870" size={0.05} />
            <EffectComposer enableNormalPass={false} multisampling={0}>
              <Bloom intensity={1.3} luminanceThreshold={0.04} luminanceSmoothing={0.9} mipmapBlur levels={4} radius={0.75} />
            </EffectComposer>
          </Suspense>
        </Canvas>
        <div className="finale-vignette" aria-hidden />
        <p className="finale-caption" ref={capRef} data-idx="0">
          {CAPTIONS[0]}
        </p>
      </div>
    </section>
  )
}
