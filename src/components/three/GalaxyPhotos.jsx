import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { MEMORIES } from '../../data/memories'
import { img } from '../../lib/placeholder'

const TARGET_ASPECT = 1.15 / 1.45

// Shared geometries across all photo stars (avoids 36 allocations)
const GLOW_GEO = new THREE.PlaneGeometry(1.65, 2.0)
const PHOTO_GEO = new THREE.PlaneGeometry(1.15, 1.45)
const FRAME_GEO = new THREE.PlaneGeometry(1.24, 1.54)

let cachedGlowTex = null
function getGlowTexture() {
  if (cachedGlowTex) return cachedGlowTex
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32)
  g.addColorStop(0, 'rgba(231, 210, 168, 0.9)')
  g.addColorStop(0.55, 'rgba(231, 210, 168, 0.3)')
  g.addColorStop(1, 'rgba(231, 210, 168, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  cachedGlowTex = new THREE.CanvasTexture(c)
  return cachedGlowTex
}

/** Distribute points on a sphere (Fibonacci) for an even, galactic spread. */
function fibSphere(n, radius) {
  const pts = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const theta = golden * i
    pts.push([
      Math.cos(theta) * r * radius,
      y * radius * 0.72,
      Math.sin(theta) * r * radius,
    ])
  }
  return pts
}

function PhotoStar({ memory, position, index, hovered, onHover, onSelect, groupRefs, glowRefs, frameRefs, glowTex }) {
  const tex = useTexture(img(memory.image, memory.title, index, 500, 650))

  // Cover-crop UV coordinates so portrait & landscape photos never look stretched
  useEffect(() => {
    const im = tex?.image
    if (!im || !im.width || !im.height) return
    const imgAspect = im.width / im.height
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    if (imgAspect > TARGET_ASPECT) {
      const rx = TARGET_ASPECT / imgAspect
      tex.repeat.set(rx, 1)
      tex.offset.set((1 - rx) / 2, 0)
    } else {
      const ry = imgAspect / TARGET_ASPECT
      tex.repeat.set(1, ry)
      tex.offset.set(0, (1 - ry) * 0.72)
    }
    tex.needsUpdate = true
  }, [tex])

  return (
    <group
      ref={(el) => { groupRefs.current[index] = el }}
      position={position}
    >
      {/* soft golden glow halo */}
      <mesh geometry={GLOW_GEO} position={[0, 0, -0.05]}>
        <meshBasicMaterial
          ref={(el) => { glowRefs.current[index] = el }}
          map={glowTex}
          color="#e7d2a8"
          transparent
          opacity={0.32}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* photo */}
      <mesh
        geometry={PHOTO_GEO}
        onPointerOver={(e) => {
          e.stopPropagation()
          onHover(index)
        }}
        onPointerOut={() => onHover(-1)}
        onClick={(e) => {
          e.stopPropagation()
          onSelect(memory)
        }}
      >
        <meshBasicMaterial map={tex} toneMapped={false} transparent />
      </mesh>
      {/* thin frame */}
      <mesh geometry={FRAME_GEO} position={[0, 0, -0.02]}>
        <meshBasicMaterial
          ref={(el) => { frameRefs.current[index] = el }}
          color="#d9b870"
          transparent
          opacity={hovered ? 0.9 : 0.45}
        />
      </mesh>
    </group>
  )
}

export default function GalaxyPhotos({ onSelect }) {
  const radius = 5
  const [hoveredIdx, setHoveredIdx] = useState(-1)
  const positions = useMemo(() => fibSphere(MEMORIES.length, radius), [])
  const phases = useMemo(() => MEMORIES.map((_, i) => (i * 1.37) % (Math.PI * 2)), [])
  const glowTex = useMemo(() => getGlowTexture(), [])

  const groupRefs = useRef([])
  const glowRefs = useRef([])
  const frameRefs = useRef([])
  const lineRef = useRef()

  // Connect each node to its 2 nearest neighbors (computed once on base positions).
  const pairs = useMemo(() => {
    const result = new Set()
    positions.forEach((p, i) => {
      const dists = positions
        .map((q, j) => ({ j, d: (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 }))
        .filter((o) => o.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2)
      dists.forEach((o) => result.add([Math.min(i, o.j), Math.max(i, o.j)].join('-')))
    })
    return [...result].map((s) => s.split('-').map(Number))
  }, [positions])

  const lineGeom = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pairs.length * 6), 3))
    return g
  }, [pairs])

  // Single consolidated frame loop for all photo stars, billboarding, and constellation lines
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const camQuat = state.camera.quaternion
    const groups = groupRefs.current
    const glows = glowRefs.current

    for (let i = 0; i < positions.length; i++) {
      const g = groups[i]
      if (!g) continue
      const base = positions[i]
      const ph = phases[i]
      g.position.set(
        base[0] + Math.sin(t * 0.3 + ph) * 0.12,
        base[1] + Math.cos(t * 0.25 + ph) * 0.12,
        base[2] + Math.sin(t * 0.2 + ph) * 0.12
      )
      g.quaternion.copy(camQuat)

      const isHovered = hoveredIdx === i
      const targetScale = isHovered ? 1.34 : 1
      const nextScale = g.scale.x + (targetScale - g.scale.x) * 0.12
      g.scale.setScalar(nextScale)

      const gm = glows[i]
      if (gm) {
        const go = isHovered ? 0.85 : 0.28 + Math.sin(t * 1.5 + ph) * 0.08
        gm.opacity += (go - gm.opacity) * 0.1
      }
    }

    const arr = lineGeom.attributes.position.array
    let idx = 0
    for (let p = 0; p < pairs.length; p++) {
      const [a, b] = pairs[p]
      const ga = groups[a]
      const gb = groups[b]
      if (!ga || !gb) {
        idx += 6
        continue
      }
      arr[idx++] = ga.position.x
      arr[idx++] = ga.position.y
      arr[idx++] = ga.position.z
      arr[idx++] = gb.position.x
      arr[idx++] = gb.position.y
      arr[idx++] = gb.position.z
    }
    lineGeom.attributes.position.needsUpdate = true
    if (lineRef.current) {
      lineRef.current.material.opacity = 0.18 + Math.sin(t * 0.8) * 0.06
    }
  })

  return (
    <group>
      <lineSegments ref={lineRef} geometry={lineGeom}>
        <lineBasicMaterial color="#d9b870" transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
      {MEMORIES.map((m, i) => (
        <PhotoStar
          key={m.key}
          memory={m}
          index={i}
          position={positions[i]}
          hovered={hoveredIdx === i}
          onHover={setHoveredIdx}
          onSelect={onSelect}
          groupRefs={groupRefs}
          glowRefs={glowRefs}
          frameRefs={frameRefs}
          glowTex={glowTex}
        />
      ))}
    </group>
  )
}
