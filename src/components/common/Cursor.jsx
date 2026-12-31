import { useEffect, useRef } from 'react'
import { gsap } from '../../lib/gsap'
import './Cursor.css'

const GOLD = ['255,235,170', '217,184,112', '240,200,180', '231,210,168']
const MAX_PARTICLES = 48
const SPRITE_SIZE = 32

function createGoldSprites() {
  return GOLD.map((rgb) => {
    const c = document.createElement('canvas')
    c.width = SPRITE_SIZE
    c.height = SPRITE_SIZE
    const g = c.getContext('2d')
    const half = SPRITE_SIZE / 2
    const grad = g.createRadialGradient(half, half, 0, half, half, half)
    grad.addColorStop(0, `rgba(${rgb}, 0.65)`)
    grad.addColorStop(0.45, `rgba(${rgb}, 0.2)`)
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    g.fillStyle = grad
    g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE)
    return c
  })
}

/**
 * Custom golden cursor: a soft glowing ring + a canvas particle trail that
 * spawns pre-rendered sparkles as the pointer moves. Auto-disables on touch devices.
 */
export default function Cursor() {
  const ringRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    if (window.matchMedia('(hover: none), (pointer: coarse)').matches) return

    const ring = ringRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const sprites = createGoldSprites()

    let w = (canvas.width = window.innerWidth)
    let h = (canvas.height = window.innerHeight)
    const onResize = () => {
      w = canvas.width = window.innerWidth
      h = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', onResize, { passive: true })

    const mouse = { x: w / 2, y: h / 2 }
    const ringPos = { x: w / 2, y: h / 2 }
    let lastX = mouse.x
    let lastY = mouse.y
    const particles = []
    let dirty = false
    let ringDirty = false

    const onMove = (e) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
      ringDirty = true
      const dx = mouse.x - lastX
      const dy = mouse.y - lastY
      const speed = Math.min(Math.hypot(dx, dy), 36)
      const count = Math.min(Math.round(speed / 7), MAX_PARTICLES - particles.length)
      for (let i = 0; i < count; i++) {
        particles.push({
          x: mouse.x + (Math.random() - 0.5) * 6,
          y: mouse.y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 0.8 - dx * 0.04,
          vy: (Math.random() - 0.5) * 0.8 - dy * 0.04,
          life: 1,
          size: Math.random() * 2.2 + 0.8,
          sprite: sprites[(Math.random() * sprites.length) | 0],
        })
      }
      if (count > 0) dirty = true
      lastX = mouse.x
      lastY = mouse.y
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    // Grow the ring over interactive elements
    const onOver = (e) => {
      if (e.target.closest('a, button, [data-hover]')) ring.classList.add('is-active')
      else ring.classList.remove('is-active')
    }
    window.addEventListener('pointerover', onOver, { passive: true })

    const render = () => {
      if (ringDirty) {
        const dx = mouse.x - ringPos.x
        const dy = mouse.y - ringPos.y
        if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) {
          ringPos.x = mouse.x
          ringPos.y = mouse.y
          ringDirty = false
        } else {
          ringPos.x += dx * 0.18
          ringPos.y += dy * 0.18
        }
        ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0) translate(-50%, -50%)`
      }

      if (!dirty) return
      ctx.clearRect(0, 0, w, h)
      if (particles.length === 0) {
        dirty = false
        return
      }

      ctx.globalCompositeOperation = 'lighter'
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.012
        p.life -= 0.025
        if (p.life <= 0) {
          particles.splice(i, 1)
          continue
        }
        const radius = p.size * (0.6 + p.life) * 3
        ctx.globalAlpha = p.life
        ctx.drawImage(p.sprite, p.x - radius, p.y - radius, radius * 2, radius * 2)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }

    gsap.ticker.add(render)
    return () => {
      gsap.ticker.remove(render)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerover', onOver)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="cursor-canvas" aria-hidden />
      <div ref={ringRef} className="cursor-ring" aria-hidden />
    </>
  )
}
