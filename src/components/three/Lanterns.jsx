import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const BODY_GEO = new THREE.CylinderGeometry(0.26, 0.32, 0.6, 10, 1, true)
const CAP_GEO = new THREE.CylinderGeometry(0.18, 0.26, 0.12, 10)
const BODY_MAT = new THREE.MeshBasicMaterial({
  color: '#ff9d4d',
  transparent: true,
  opacity: 0.85,
  side: THREE.DoubleSide,
  toneMapped: false,
})
const CAP_MAT = new THREE.MeshBasicMaterial({
  color: '#d9b870',
  toneMapped: false,
})

const STAR_COUNT = 90

export default function Lanterns({ count = 30 }) {
  const bodyRef = useRef()
  const capRef = useRef()
  const glowGeomRef = useRef()
  const glowMatRef = useRef()
  const starMatRef = useRef()

  const dummy = useMemo(() => new THREE.Object3D(), [])

  const { lanterns, glowPos, glowScale, glowPhase } = useMemo(() => {
    const items = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 16,
      z: (Math.random() - 0.5) * 10 - 2,
      y0: Math.random() * 26 - 6,
      speed: 0.6 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
      scale: 0.7 + Math.random() * 0.8,
    }))
    const gPos = new Float32Array(count * 3)
    const gScale = new Float32Array(count)
    const gPhase = new Float32Array(count)
    items.forEach((d, i) => {
      gPos[i * 3] = d.x
      gPos[i * 3 + 1] = d.y0
      gPos[i * 3 + 2] = d.z
      gScale[i] = d.scale
      gPhase[i] = d.phase
    })
    return { lanterns: items, glowPos: gPos, glowScale: gScale, glowPhase: gPhase }
  }, [count])

  const { starPos, starSeed } = useMemo(() => {
    const sPos = new Float32Array(STAR_COUNT * 3)
    const sSeed = new Float32Array(STAR_COUNT)
    for (let i = 0; i < STAR_COUNT; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 38
      sPos[i * 3 + 1] = (Math.random() - 0.3) * 26
      sPos[i * 3 + 2] = -10 - Math.random() * 14
      sSeed[i] = Math.random() * 10
    }
    return { starPos: sPos, starSeed: sSeed }
  }, [])

  const glowUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const starUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  // Single consolidated loop: updates 30 lantern instances, glow halos, stars, and camera drift
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const span = 26
    const bMesh = bodyRef.current
    const cMesh = capRef.current
    const gArr = glowGeomRef.current?.attributes.position.array

    if (bMesh && cMesh && gArr) {
      for (let i = 0; i < lanterns.length; i++) {
        const d = lanterns[i]
        const y = ((d.y0 + t * d.speed) % span) - 6
        const x = d.x + Math.sin(t * 0.4 + d.phase) * 0.5
        const z = d.z + Math.cos(t * 0.3 + d.phase) * 0.4
        const ry = Math.sin(t * 0.3 + d.phase) * 0.2

        dummy.position.set(x, y, z)
        dummy.rotation.set(0, ry, 0)
        dummy.scale.setScalar(d.scale)
        dummy.updateMatrix()
        bMesh.setMatrixAt(i, dummy.matrix)

        dummy.position.set(x, y + 0.34 * d.scale, z)
        dummy.updateMatrix()
        cMesh.setMatrixAt(i, dummy.matrix)

        gArr[i * 3] = x
        gArr[i * 3 + 1] = y
        gArr[i * 3 + 2] = z
      }
      bMesh.instanceMatrix.needsUpdate = true
      cMesh.instanceMatrix.needsUpdate = true
      glowGeomRef.current.attributes.position.needsUpdate = true
    }

    if (glowMatRef.current) glowMatRef.current.uniforms.uTime.value = t
    if (starMatRef.current) starMatRef.current.uniforms.uTime.value = t

    const cam = state.camera
    cam.position.y += (Math.sin(t * 0.1) * 1.5 + 1.5 - cam.position.y) * 0.01
    cam.position.x += (state.pointer.x * 1.2 - cam.position.x) * 0.02
    cam.lookAt(0, cam.position.y + 2, 0)
  })

  return (
    <group>
      {/* Twinkling starfield inside the WebGL scene */}
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" array={starPos} count={STAR_COUNT} itemSize={3} />
          <bufferAttribute attach="attributes-aSeed" array={starSeed} count={STAR_COUNT} itemSize={1} />
        </bufferGeometry>
        <shaderMaterial
          ref={starMatRef}
          uniforms={starUniforms}
          transparent
          depthWrite={false}
          vertexShader={`
            uniform float uTime;
            attribute float aSeed;
            varying float vAlpha;
            void main() {
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mv;
              float tw = 0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * 1.8 + aSeed * 6.28));
              gl_PointSize = (1.6 + mod(aSeed, 1.8)) * (14.0 / -mv.z);
              vAlpha = tw;
            }
          `}
          fragmentShader={`
            varying float vAlpha;
            void main() {
              vec2 c = gl_PointCoord - 0.5;
              float d = length(c);
              if (d > 0.5) discard;
              float a = smoothstep(0.5, 0.0, d) * vAlpha;
              gl_FragColor = vec4(1.0, 0.96, 0.9, a);
            }
          `}
        />
      </points>

      {/* Warm flickering lantern halos (1 draw call) */}
      <points frustumCulled={false}>
        <bufferGeometry ref={glowGeomRef}>
          <bufferAttribute attach="attributes-position" array={glowPos} count={count} itemSize={3} />
          <bufferAttribute attach="attributes-aScale" array={glowScale} count={count} itemSize={1} />
          <bufferAttribute attach="attributes-aPhase" array={glowPhase} count={count} itemSize={1} />
        </bufferGeometry>
        <shaderMaterial
          ref={glowMatRef}
          uniforms={glowUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader={`
            uniform float uTime;
            attribute float aScale;
            attribute float aPhase;
            varying float vFlicker;
            void main() {
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mv;
              float f = 0.8 + sin(uTime * 6.0 + aPhase) * 0.12 + sin(uTime * 11.0 + aPhase) * 0.06;
              vFlicker = 0.7 * f;
              gl_PointSize = aScale * (1800.0 / -mv.z);
            }
          `}
          fragmentShader={`
            varying float vFlicker;
            void main() {
              vec2 c = gl_PointCoord - 0.5;
              float d = length(c);
              if (d > 0.5) discard;
              float g = smoothstep(0.5, 0.0, d);
              vec3 col = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.86, 0.62), g);
              gl_FragColor = vec4(col, g * g * vFlicker);
            }
          `}
        />
      </points>

      {/* Instanced lantern bodies & caps (2 draw calls total) */}
      <instancedMesh ref={bodyRef} args={[BODY_GEO, BODY_MAT, count]} frustumCulled={false} />
      <instancedMesh ref={capRef} args={[CAP_GEO, CAP_MAT, count]} frustumCulled={false} />
    </group>
  )
}
