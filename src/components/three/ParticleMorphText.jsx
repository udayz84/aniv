import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sampleText, sampleHeart } from '../../lib/textPoints'

const COUNT = 3200

/**
 * A field of golden particles that morphs on the GPU through a sequence of
 * shapes/phrases. `anim.progress` (0→1) scrubs through the stages; a single
 * smoothed scalar uniform drives the vertex shader with zero per-frame CPU loops.
 */
export default function ParticleMorphText({ anim, phrases }) {
  const geomRef = useRef()
  const matRef = useRef()
  const [targets, setTargets] = useState(null)
  const smoothProgress = useRef(0)
  const lastStage = useRef(-1)

  const { fromBuf, toBuf, posBuf, seeds } = useMemo(() => {
    const s = new Float32Array(COUNT)
    for (let i = 0; i < COUNT; i++) s[i] = Math.random()
    return {
      fromBuf: new Float32Array(COUNT * 3),
      toBuf: new Float32Array(COUNT * 3),
      posBuf: new Float32Array(COUNT * 3),
      seeds: s,
    }
  }, [])

  useEffect(() => {
    let alive = true
    const build = () => {
      if (!alive) return
      const t = [sampleHeart(COUNT, { worldWidth: 5.2 })]
      phrases.forEach((p) =>
        t.push(sampleText(p, COUNT, { worldWidth: p.includes('\n') ? 4.4 : 7.6, fontSize: 150 }))
      )
      fromBuf.set(t[0])
      toBuf.set(t[Math.min(1, t.length - 1)])
      posBuf.set(t[0])
      lastStage.current = 0
      if (geomRef.current) {
        geomRef.current.attributes.aFrom.needsUpdate = true
        geomRef.current.attributes.aTo.needsUpdate = true
        geomRef.current.attributes.position.needsUpdate = true
      }
      setTargets(t)
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build)
    else build()
    return () => {
      alive = false
    }
  }, [phrases, fromBuf, toBuf, posBuf])

  useFrame((state, delta) => {
    if (!targets || !matRef.current) return
    const dt = Math.min(delta, 0.05)
    const ease = 1 - Math.pow(0.0001, dt)
    smoothProgress.current += (THREE.MathUtils.clamp(anim.progress, 0, 1) - smoothProgress.current) * ease

    const S = targets.length
    const scaled = smoothProgress.current * (S - 1)
    const cur = Math.min(Math.floor(scaled), Math.max(S - 2, 0))
    const next = Math.min(cur + 1, S - 1)
    let blend = scaled - cur
    blend = blend * blend * (3 - 2 * blend)

    // Only touch buffers if integer stage changed (never when S === 2)
    if (cur !== lastStage.current && geomRef.current) {
      fromBuf.set(targets[cur])
      toBuf.set(targets[next])
      geomRef.current.attributes.aFrom.needsUpdate = true
      geomRef.current.attributes.aTo.needsUpdate = true
      lastStage.current = cur
    }

    const u = matRef.current.uniforms
    u.uTime.value = state.clock.elapsedTime
    u.uBlend.value = blend
  })

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBlend: { value: 0 },
      uColorA: { value: new THREE.Color('#f3e0b0') },
      uColorB: { value: new THREE.Color('#e3b7a0') },
    }),
    []
  )

  return (
    <points frustumCulled={false}>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute attach="attributes-position" array={posBuf} count={COUNT} itemSize={3} />
        <bufferAttribute attach="attributes-aFrom" array={fromBuf} count={COUNT} itemSize={3} />
        <bufferAttribute attach="attributes-aTo" array={toBuf} count={COUNT} itemSize={3} />
        <bufferAttribute attach="attributes-aSeed" array={seeds} count={COUNT} itemSize={1} />
      </bufferGeometry>
      <shaderMaterial
        ref={matRef}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={`
          uniform float uTime;
          uniform float uBlend;
          attribute vec3 aFrom;
          attribute vec3 aTo;
          attribute float aSeed;
          varying float vAlpha;
          varying float vSeed;
          void main() {
            vSeed = aSeed;
            vec3 pos = mix(aFrom, aTo, uBlend);
            pos.y += sin(uTime * 1.5 + aSeed * 12.0) * 0.012;
            vec4 mv = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mv;
            float tw = 0.6 + 0.4 * sin(uTime * 2.0 + aSeed * 20.0);
            gl_PointSize = tw * (1.0 / -mv.z) * 28.0;
            vAlpha = tw;
          }
        `}
        fragmentShader={`
          varying float vAlpha;
          varying float vSeed;
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          void main() {
            vec2 c = gl_PointCoord - 0.5;
            float d = length(c);
            if (d > 0.5) discard;
            float glow = smoothstep(0.5, 0.0, d);
            vec3 col = mix(uColorA, uColorB, vSeed);
            gl_FragColor = vec4(col, glow * vAlpha);
          }
        `}
      />
    </points>
  )
}
