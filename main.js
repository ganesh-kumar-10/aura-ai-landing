import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

// ── Canvas Setup ──────────────────────────────────────────
const canvas = document.getElementById('hero-canvas')
const ctx    = canvas.getContext('2d')

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect()
  canvas.width  = Math.round(rect.width)  || window.innerWidth
  canvas.height = Math.round(rect.height) || Math.round(window.innerHeight * 0.85)
}
window.addEventListener('resize', () => { resizeCanvas(); renderFrame(frameState.index) })

const FRAME_COUNT = 240
const FPS         = 24          // playback speed
const images      = new Array(FRAME_COUNT)

// Playback state
const frameState = {
  index:     0,          // current frame (0-based)
  lastTime:  0,          // last rAF timestamp
  rafId:     null,       // animation frame handle
  running:   false,
}

const pad      = (n) => String(n).padStart(3, '0')
const frameUrl = (i) => `/frames/ezgif-frame-${pad(i)}.jpg`

// ── Render ────────────────────────────────────────────────
function renderFrame(idx) {
  const img = images[idx]
  if (!img || !img.complete || img.naturalWidth === 0) return

  const iw = img.naturalWidth,  ih = img.naturalHeight
  const cw = canvas.width,      ch = canvas.height
  const imgR = iw / ih,         canR = cw / ch

  // Contain — full frame always visible
  let sw, sh, sx = 0, sy = 0
  if (canR < imgR) { sw = cw; sh = cw / imgR; sy = (ch - sh) / 2 }
  else             { sh = ch; sw = ch * imgR;  sx = (cw - sw) / 2 }

  ctx.clearRect(0, 0, cw, ch)
  ctx.drawImage(img, sx, sy, sw, sh)
}

// ── Animation Loop ────────────────────────────────────────
function tick(timestamp) {
  frameState.rafId = requestAnimationFrame(tick)

  const elapsed = timestamp - frameState.lastTime
  if (elapsed < 1000 / FPS) return   // throttle to target FPS

  frameState.lastTime = timestamp
  frameState.index    = (frameState.index + 1) % FRAME_COUNT
  renderFrame(frameState.index)
}

function startLoop() {
  if (frameState.running) return
  frameState.running = true
  frameState.rafId   = requestAnimationFrame(tick)
}

// ── Preloader ─────────────────────────────────────────────
const loaderProgress = document.getElementById('loader-progress')
const loadingScreen  = document.getElementById('loading-screen')
let loadedCount = 0
let launched    = false

function onImageSettled() {
  loadedCount++
  if (loaderProgress)
    loaderProgress.style.width = (loadedCount / FRAME_COUNT * 100) + '%'
  if (loadedCount === FRAME_COUNT && !launched)
    launchExperience()
}

function launchExperience() {
  if (launched) return
  launched = true

  resizeCanvas()
  renderFrame(0)        // show first frame immediately

  // Dismiss loading screen
  if (loadingScreen) {
    gsap.to(loadingScreen, {
      opacity: 0, duration: 0.9, ease: 'power1.inOut',
      onComplete: () => {
        loadingScreen.remove()
        startLoop()         // begin looping only after loader gone
      }
    })
  } else {
    startLoop()
  }

  initLenis()
  initSectionAnimations()
  initChat()
}

// Preload — handlers BEFORE src
for (let i = 0; i < FRAME_COUNT; i++) {
  const img = new Image()
  img.onload  = onImageSettled
  img.onerror = onImageSettled
  img.src     = frameUrl(i + 1)
  images[i]   = img
}

// Hard fallback — 12-second timeout
setTimeout(() => { if (!launched) launchExperience() }, 12000)

// ── Lenis smooth scroll (for below-fold sections) ─────────
function initLenis() {
  const lenis = new Lenis({ lerp: 0.09, smoothWheel: true })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
}

// ── Section Scroll Animations ─────────────────────────────
function initSectionAnimations() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return
      const el    = entry.target
      const delay = parseInt(el.dataset.delay || '0', 10)
      setTimeout(() => el.classList.add('is-visible'), delay)
      observer.unobserve(el)
    })
  }, { threshold: 0.12 })

  document.querySelectorAll('[data-animate]').forEach(el => observer.observe(el))
}

// ── Chat Demo ─────────────────────────────────────────────
const REPLIES = [
  "Of course. Anything on your mind?",
  "I'll take care of that. Would you like a reminder when it's done?",
  "Understood. I've adjusted the environment settings accordingly.",
  "Your schedule looks clear for the next two hours — a good time to focus.",
  "Playing something calm. Let me know if you'd like to change the mood.",
  "I noticed some tension in your schedule. Want me to reschedule the 4 PM?",
  "Done. Is there anything else before your session ends?",
]

function initChat() {
  const input    = document.getElementById('chat-input')
  const sendBtn  = document.getElementById('chat-send')
  const messages = document.getElementById('chat-messages')
  if (!input || !sendBtn || !messages) return

  function addMsg(text, isUser) {
    const el = document.createElement('div')
    el.className = `chat-msg ${isUser ? 'user-msg' : 'aura-msg'}`
    el.innerHTML = `<span class="msg-sender">${isUser ? 'YOU' : 'AURA'}</span><p>${text}</p>`
    messages.appendChild(el)
    messages.scrollTop = messages.scrollHeight
  }

  function addTyping() {
    const el = document.createElement('div')
    el.className = 'chat-msg aura-msg'
    el.innerHTML = `<span class="msg-sender">AURA</span>
      <div class="typing-indicator"><span></span><span></span><span></span></div>`
    messages.appendChild(el)
    messages.scrollTop = messages.scrollHeight
    return el
  }

  function send() {
    const text = input.value.trim()
    if (!text) return
    input.value = ''
    addMsg(text, true)
    const typing = addTyping()
    setTimeout(() => {
      typing.remove()
      addMsg(REPLIES[Math.floor(Math.random() * REPLIES.length)], false)
    }, 900 + Math.random() * 600)
  }

  sendBtn.addEventListener('click', send)
  input.addEventListener('keydown', e => { if (e.key === 'Enter') send() })
}
