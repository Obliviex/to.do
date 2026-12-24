const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (v) => Math.min(1, Math.max(0, v))

// ---- blur-in text: headings word by word, everything else as one piece ----
for (const h of document.querySelectorAll('h1[data-blur], h2[data-blur]')) {
  // styled words (data-word) stay whole so their shape and glow blur in with them
  const walk = document.createTreeWalker(h, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) =>
    node.dataset?.word !== undefined ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
  const texts = []
  while (walk.nextNode()) if (walk.currentNode.nodeType === 3) texts.push(walk.currentNode)
  for (const t of texts) {
    t.replaceWith(...t.data.split(/(\s+)/).filter(Boolean).map((word) => {
      if (!word.trim()) return ' '
      const span = document.createElement('span')
      span.className = 'w'
      span.textContent = word
      return span
    }))
  }
  h.querySelectorAll('.w').forEach((el, i) => el.style.setProperty('--i', i))
}

// ---- leaves drifting off "here" ----
const here = document.querySelector('.here')
if (!still) for (let i = 0; i < 16; i++) {
  const leaf = document.createElement('i')
  const r = Math.random
  leaf.setAttribute('aria-hidden', 'true')
  leaf.style.cssText = `left:${-12 + r() * 118}%;--x:${(r() * 2 - 0.7).toFixed(2)}em;--s:${(0.06 + r() * 0.06).toFixed(3)}em;animation-duration:${(4 + r() * 4).toFixed(1)}s;animation-delay:${(-r() * 8).toFixed(1)}s`
  here.append(leaf)
}

const seen = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue
    e.target.classList.add('in')
    seen.unobserve(e.target)
  }
}, { rootMargin: '0px 0px -12% 0px' })
document.querySelectorAll('[data-blur]').forEach((el) => seen.observe(el))

// ---- tour: moves on by itself while on screen, with a button per part ----
const demo = document.querySelector('.demo')
const slides = [...demo.querySelectorAll('.slides img')]
const chapters = [...demo.querySelectorAll('.chapters button')]
const playButton = demo.querySelector('.play')
const SLIDE_MS = 5000
let current = 0
let elapsed = 0
let playing = !still
let visible = false
let last = 0
let frame = 0

function draw() {
  slides.forEach((img, i) => img.classList.toggle('on', i === current))
  chapters.forEach((b, i) => {
    b.style.setProperty('--done', i < current ? 1 : i > current ? 0 : still ? 1 : elapsed / SLIDE_MS)
    b.classList.toggle('on', i === current)
  })
  demo.classList.toggle('playing', playing)
  playButton.setAttribute('aria-label', playing ? 'Pause the tour' : 'Play the tour')
}
function tick(now) {
  elapsed += now - last
  last = now
  if (elapsed >= SLIDE_MS) {
    elapsed = 0
    current = (current + 1) % slides.length
  }
  draw()
  frame = requestAnimationFrame(tick)
}
function run() {
  cancelAnimationFrame(frame)
  if (playing && visible) {
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  draw()
}
playButton.addEventListener('click', () => { playing = !playing; run() })
chapters.forEach((b, i) => b.addEventListener('click', () => { current = i; elapsed = 0; run() }))
new IntersectionObserver(([e]) => { visible = e.isIntersecting; run() }, { threshold: 0.3 }).observe(demo)

// ---- themes: scroll position wipes from one screenshot to the next ----
const section = document.querySelector('.themes')
const pin = document.querySelector('.pin')
const shots = [...document.querySelectorAll('.stack img')]
const buttons = [...document.querySelectorAll('.picker button')]
const ease = (v) => v * v * (3 - 2 * v)
const select = (i) => buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === i))
const step = () => (section.offsetHeight - pin.offsetHeight) / (shots.length - 1 + 0.6)

function onScroll() {
  const at = Math.max(0, -section.getBoundingClientRect().top / step()) // 2.0 = resting on the third theme
  let active = 0
  shots.forEach((img, i) => {
    // each theme rests for a while, then the next one wipes up over it
    const shown = i === 0 ? 1 : ease(clamp((at - (i - 1) - 0.4) / 0.6))
    img.style.setProperty('--cut', `${(1 - shown) * 100}%`)
    if (shown > 0.5) active = i
  })
  select(active)
}

if (still) {
  const show = (i) => {
    shots.forEach((img, k) => img.style.setProperty('--cut', k <= i ? '0%' : '100%'))
    select(i)
  }
  show(0)
  buttons.forEach((b, i) => b.addEventListener('click', () => show(i)))
} else {
  let queued = false
  const queue = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; onScroll() })
  }
  addEventListener('scroll', queue, { passive: true })
  addEventListener('resize', queue)
  onScroll()
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    scrollTo({ top: section.getBoundingClientRect().top + scrollY + step() * (i + (i ? 0.1 : 0)), behavior: 'smooth' })
  }))
}
