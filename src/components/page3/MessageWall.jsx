import { useEffect, useRef } from 'react'
import { gsap } from '../../lib/gsap'
import { LOVE_LETTER } from '../../data/messages'
import './MessageWall.css'

export default function MessageWall() {
  const ref = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.msg-letter', {
        opacity: 0,
        y: 44,
        scale: 0.96,
        duration: 1,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.msg-letter', start: 'top 80%' },
      })
    }, ref)
    return () => ctx.revert()
  }, [])

  return (
    <section className="msg-sec" ref={ref}>
      <div className="container">
        <p className="eyebrow" style={{ textAlign: 'center' }}>From the Heart</p>
        <h2 className="msg-heading">A Few Words <span className="gold-text">For You</span></h2>
        <figure className="msg-letter">
          <span className="msg-quote" aria-hidden>“</span>
          <blockquote className="msg-body">{LOVE_LETTER.text}</blockquote>
          <figcaption className="msg-sign gold-text">{LOVE_LETTER.sign}</figcaption>
        </figure>
      </div>
    </section>
  )
}
