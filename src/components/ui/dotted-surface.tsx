'use client'

import { cn } from '@/lib/utils'
import { useTheme } from 'next-themes'
import React, { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { cancelFrame, frame, type FrameData, type MotionValue } from 'framer-motion'
import { mergeProgress, remainingScroll } from '@/lib/aboutTiming'

/**
 * How crowded the bouncing stage looks. 1 uses exactly the wave's dots; 1.5 adds half as many again;
 * 0.6 hides some while they play. The resting waves and the finished portrait never change
 */
const PLAY_DENSITY = 1

type DottedSurfaceProps = Omit<React.ComponentProps<'div'>, 'ref'> & {
  /** 0 keeps the calm wave surface; as it rises the dots break loose and bounce, then form the portrait */
  flow?: MotionValue<number>
}

// Stable pseudo-random value in [0, 1) for particle n
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}
const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1)
const smoothstep = (v: number) => v * v * (3 - 2 * v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function DottedSurface({ className, flow, ...props }: DottedSurfaceProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const { resolvedTheme } = useTheme()
  const themeRef = useRef(resolvedTheme)
  const redrawRef = useRef<() => void>(() => {})

  useEffect(() => {
    themeRef.current = resolvedTheme
    // Repaint in case the loop is stopped (reduced motion or off-screen)
    redrawRef.current()
  }, [resolvedTheme])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const SEPARATION = 100
    const AMOUNTX = 60
    const AMOUNTY = 80

    const REPULSION_RADIUS   = 350
    const REPULSION_STRENGTH = 180

    // Dark-mode rainbow drift. Full colour cycle ≈ 1 / (HUE_SPEED * 0.02 * 60) seconds at 60fps.
    // 0.6 ≈ 1.4s (original), 0.1 ≈ 8s, 0.05 ≈ 17s, 0.02 ≈ 42s. Doesn't affect wave motion.
    const HUE_SPEED = 0.1

    const scene = new THREE.Scene()

    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 10000)
    camera.position.set(0, 355, 1220)

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)

    const positions: number[] = []
    const colors: number[] = []
    for (let ix = 0; ix < AMOUNTX; ix++) {
      for (let iy = 0; iy < AMOUNTY; iy++) {
        positions.push(
          ix * SEPARATION - (AMOUNTX * SEPARATION) / 2,
          0,
          iy * SEPARATION - (AMOUNTY * SEPARATION) / 2,
        )
        colors.push(0.1, 0.1, 0.1)
      }
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))

    const material = new THREE.PointsMaterial({
      size: 6, vertexColors: true, transparent: true, opacity: 0.75, sizeAttenuation: true,
    })
    const maxPoint = { value: 1000 }
    material.onBeforeCompile = (shader) => {
      shader.uniforms.maxPoint = maxPoint
      shader.vertexShader = 'uniform float maxPoint;\n' + shader.vertexShader.replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\n\tgl_PointSize = min(gl_PointSize, maxPoint);',
      )
    }
    const points = new THREE.Points(geometry, material)
    points.frustumCulled = false // positions move far from where they started
    scene.add(points)

    const COUNT = AMOUNTX * AMOUNTY

    // A faint tail behind each dot, drawn only while it travels into the portrait
    const trailGeometry = new THREE.BufferGeometry()
    trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(COUNT * 6), 3))
    trailGeometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(COUNT * 6), 3))
    const trailMaterial = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false })
    const trails = new THREE.LineSegments(trailGeometry, trailMaterial)
    trails.frustumCulled = false
    scene.add(trails)

    // Extra dots that exist only during the bouncing stage, when PLAY_DENSITY is above 1
    const EXTRA = Math.round(Math.max(PLAY_DENSITY - 1, 0) * COUNT)
    const extraGeometry = new THREE.BufferGeometry()
    extraGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(EXTRA * 3), 3))
    extraGeometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(EXTRA * 3), 3))
    const extras = new THREE.Points(extraGeometry, material)
    extras.frustumCulled = false
    scene.add(extras)

    // Fixed traits for each bouncing dot: where it starts, how fast and which way it goes, how deep it sits
    const drops = Array.from({ length: COUNT + EXTRA }, (_, n) => ({
      r: hash(n),
      r2: hash(n + 0.37),
      // 0 to 2 covers a whole there-and-back, so the crowd stays evenly spread
      startX: 2 * hash(n + 1.13),
      startY: 2 * hash(n + 2.71),
      speedX: (0.05 + 0.13 * hash(n + 3.9)) * (hash(n + 4.4) < 0.5 ? -1 : 1),
      speedY: (0.07 + 0.17 * hash(n + 5.2)) * (hash(n + 6.8) < 0.5 ? -1 : 1),
      distance: 950 + 1250 * hash(n + 7.6),
    }))

    const FOV_SPAN = 2 * Math.tan(Math.PI / 6)
    // Goes back and forth between 0 and 1, with the turn rounded slightly, like a soft bounce
    const bounce = (v: number) => 0.5 + Math.asin(0.97 * Math.sin(v * Math.PI)) / (2 * Math.asin(0.97))

    // Where bouncing dot d is at a given moment
    const playAt = (d: (typeof drops)[number], time: number, out: THREE.Vector3) => {
      const near = 1500 / d.distance // closer dots cross the screen faster
      const sx = bounce(d.startX + time * d.speedX * near + Math.sin(time * 0.9 + d.r * 6.28) * 0.05)
      const sy = bounce(d.startY + time * d.speedY * near + Math.cos(time * 0.7 + d.r2 * 6.28) * 0.07)
      const tall = FOV_SPAN * d.distance
      return out.set(
        (sx * 1.04 - 0.52) * tall * camera.aspect,
        355 + (0.52 - sy * 1.04) * tall,
        1220 - d.distance,
      )
    }

    const raycaster  = new THREE.Raycaster()
    const mouse      = new THREE.Vector2(99999, 99999)
    const wavePlane  = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const mouseWorld = new THREE.Vector3(99999, 0, 99999)

    const handleMouseMove = (e: MouseEvent) => {
      mouse.x =  (e.clientX / window.innerWidth)  * 2 - 1
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1
      raycaster.setFromCamera(mouse, camera)
      raycaster.ray.intersectPlane(wavePlane, mouseWorld)
    }

    const handleMouseLeave = () => {
      mouse.set(99999, 99999)
      mouseWorld.set(99999, 0, 99999)
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseleave', handleMouseLeave)

    let count = 0
    let looping = false
    const r2 = REPULSION_RADIUS * REPULSION_RADIUS
    const color = new THREE.Color()
    const pixel = new THREE.Color()
    const streak = new THREE.Color()
    let playClock = 0 // runs slower as the dots calm down to gather

    // The portrait the dots settle into: one dot per cell of a grid matching the dot grid
    let portrait: Float32Array | null = null
    const photo = new Image()
    photo.onload = () => {
      const sheet = document.createElement('canvas')
      sheet.width = AMOUNTX
      sheet.height = AMOUNTY
      const ctx = sheet.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      // Same crop and tone as the photo in About: 4:5 box, object-position 50% 30%, grayscale
      const cropHeight = Math.min(photo.height, photo.width / 0.8)
      ctx.drawImage(photo, 0, (photo.height - cropHeight) * 0.3, photo.width, cropHeight, 0, 0, AMOUNTX, AMOUNTY)
      const data = ctx.getImageData(0, 0, AMOUNTX, AMOUNTY).data
      portrait = new Float32Array(COUNT)
      for (let n = 0; n < COUNT; n++) {
        const grey = (0.2126 * data[n * 4] + 0.7152 * data[n * 4 + 1] + 0.0722 * data[n * 4 + 2]) / 255
        portrait[n] = clamp01((grey - 0.5) * 1.05 + 0.5)
      }
    }
    photo.src = '/me.png'
    // Each dot's own cell in the portrait; the stride scatters neighbours across the picture
    const cellFor = (n: number) => (n * 1931) % COUNT
    const GATHER_DISTANCE = 1400
    const MAX_TAIL = 80
    const here = new THREE.Vector3()
    let amount = 0 // eased copy of the scroll value
    let frameTime = 1 / 60

    const draw = () => {
      const target = reducedMotion.matches ? 0 : clamp01(flow?.get() ?? 0)
      const vw = window.innerWidth
      const vh = window.innerHeight

      // The layer is fixed over the page, so it can follow About's photo as that scrolls in.
      // "arrive" is shared with About, which times its text and photo by it
      let arrive = 0
      let aboutIn = 0
      let box: DOMRect | undefined
      if (!reducedMotion.matches && flow) {
        const about = document.getElementById('about')
        box = about?.querySelector('figure')?.getBoundingClientRect()
        if (about) {
          aboutIn = clamp01((vh - about.getBoundingClientRect().top) / vh)
          arrive = mergeProgress(remainingScroll(about), vh)
        }
      }
      // On narrow screens the photo sits far below the text, so the dots just clear instead
      const formsPortrait = portrait !== null && box !== undefined && vw > 900
      const finished = formsPortrait ? arrive >= 1.02 : aboutIn >= 0.85
      renderer.domElement.style.visibility = finished ? 'hidden' : 'visible'
      if (finished) return
      renderer.domElement.style.opacity = String(
        formsPortrait ? 1 - clamp01((arrive - 0.84) / 0.18) : 1 - clamp01((aboutIn - 0.25) / 0.6),
      )
      const halfTall = Math.tan(Math.PI / 6) * GATHER_DISTANCE
      let gathered = 0
      // 0 while the dots play freely, 1 once they have turned to gathering
      const calm = formsPortrait ? smoothstep(clamp01((arrive + 0.3) / 0.6)) : 0
      const ease = (target - amount) * (1 - Math.exp(-frameTime * 7))
      const limit = frameTime * 0.55
      amount = reducedMotion.matches ? 0 : amount + Math.max(-limit, Math.min(limit, ease))
      if (Math.abs(target - amount) < 0.001) amount = target
      playClock += (looping ? frameTime : 0) * lerp(1, 0.3, calm)
      // Scrolling drives the bouncing too, so it answers the visitor's hand
      const time = playClock + amount * 3.2
      const trailPos = trailGeometry.attributes.position.array as Float32Array
      const trailCol = trailGeometry.attributes.color.array as Float32Array

      // The resting wave grid is recomputed from indices, since positions are overwritten below
      const pos = geometry.attributes.position.array as Float32Array
      const col = geometry.attributes.color.array as Float32Array
      const isDark = themeRef.current === 'dark'
      let i = 0

      for (let ix = 0; ix < AMOUNTX; ix++) {
        for (let iy = 0; iy < AMOUNTY; iy++) {
          const idx = i * 3
          const x   = ix * SEPARATION - (AMOUNTX * SEPARATION) / 2
          const z   = iy * SEPARATION - (AMOUNTY * SEPARATION) / 2

          const wave =
            Math.sin((ix + count) * 0.3) * 50 +
            Math.sin((iy + count) * 0.5) * 50

          const dx = x - mouseWorld.x
          const dz = z - mouseWorld.z
          const repulsion = REPULSION_STRENGTH * Math.exp(-(dx * dx + dz * dz) / r2)

          const waveY = wave + repulsion

          if (isDark) {
            const hue = ((ix * 0.04 + iy * 0.025 + count * HUE_SPEED) % 1 + 1) % 1
            color.setHSL(hue, 1.0, 0.5)
          } else {
            const lightness = 0.08 + 0.06 * ((Math.sin((ix + count) * 0.3) + Math.sin((iy + count) * 0.5)) / 4 + 0.5)
            color.setHSL(0, 0, lightness)
          }

          // Each dot breaks free at its own moment, sweeping from the horizon towards the viewer
          const d = drops[i]
          const nearness = iy / AMOUNTY
          const m = smoothstep(clamp01((amount - 0.015 - nearness * 0.09 - d.r * 0.09) / 0.2))
          let px = x, py = waveY, pz = z

          if (m > 0) {
            playAt(d, time, here)
            const pop = Math.sin(m * Math.PI) * 260 * d.r2 // it leaps off the wave as it leaves
            px = lerp(x, here.x, m)
            py = lerp(waveY, here.y, m) + pop
            pz = lerp(z, here.z, m)
          }
          let tx = px, ty = py, tz = pz

          // The dot keeps its wave colour while it travels; only on landing does it take the photo's shade
          streak.copy(color)

          // Leave the play and settle into a place in the portrait
          let g = 0
          if (formsPortrait && box && portrait) {
            const cell = cellFor(i)
            const column = cell % AMOUNTX
            const row = Math.floor(cell / AMOUNTX)
            // Lower rows land first, so the picture fills from the bottom up
            const delay = (1 - row / AMOUNTY) * 0.28 + d.r * 0.1
            g = smoothstep(clamp01((arrive - delay) / 0.42))
            if (g > 0) {
              const sx = box.left + ((column + 0.5) / AMOUNTX) * box.width
              const sy = box.top + ((row + 0.5) / AMOUNTY) * box.height
              const gx = (sx / vw - 0.5) * 2 * halfTall * camera.aspect
              const gy = 355 + (0.5 - sy / vh) * 2 * halfTall
              const gz = 1220 - GATHER_DISTANCE
              const fromX = px, fromY = py, fromZ = pz
              const swirl = (at: number) => Math.sin(at * Math.PI) * (d.r2 - 0.5) * 420
              px = lerp(fromX, gx, g) + swirl(g)
              py = lerp(fromY, gy, g)
              pz = lerp(fromZ, gz, g)
              // The tail is where the dot was a moment earlier on its way in
              const was = Math.max(g - 0.12, 0)
              tx = lerp(fromX, gx, was) + swirl(was)
              ty = lerp(fromY, gy, was)
              tz = lerp(fromZ, gz, was)
              // Keep the tail short, so a long journey never draws a line across the screen
              // and shrink it away before the dot lands, so no haze is left around the face
              const reach = Math.hypot(tx - px, ty - py, tz - pz)
              const keep = Math.min(1, MAX_TAIL / (reach || 1)) * clamp01((0.82 - g) * 3)
              tx = px + (tx - px) * keep
              ty = py + (ty - py) * keep
              tz = pz + (tz - pz) * keep
              const grey = portrait[cell]
              color.lerp(pixel.setRGB(grey, grey, grey, THREE.SRGBColorSpace), g * g)
            }
          }
          gathered += g

          // Below a density of 1, some dots step out while the rest play, and return to gather
          if (PLAY_DENSITY < 1 && d.r2 > PLAY_DENSITY) {
            const away = m * (1 - calm)
            if (away > 0.95) pz = tz = 5000 // behind the camera
            else color.lerp(pixel.setScalar(isDark ? 0.004 : 1), away)
          }

          pos[idx]     = px
          pos[idx + 1] = py
          pos[idx + 2] = pz

          col[idx]     = color.r
          col[idx + 1] = color.g
          col[idx + 2] = color.b

          const v = i * 6
          trailPos[v]     = px
          trailPos[v + 1] = py
          trailPos[v + 2] = pz
          trailPos[v + 3] = tx
          trailPos[v + 4] = ty
          trailPos[v + 5] = tz
          trailCol[v]     = trailCol[v + 3] = streak.r
          trailCol[v + 1] = trailCol[v + 4] = streak.g
          trailCol[v + 2] = trailCol[v + 5] = streak.b

          i++
        }
      }

      // Extra dots fade in with the bouncing and fade out before the portrait forms
      const extraShow = smoothstep(clamp01((amount - 0.08) / 0.2)) * (1 - calm)
      extras.visible = EXTRA > 0 && extraShow > 0.02
      if (extras.visible) {
        const extraPos = extraGeometry.attributes.position.array as Float32Array
        const extraCol = extraGeometry.attributes.color.array as Float32Array
        const page = isDark ? 0.004 : 1
        for (let n = 0; n < EXTRA; n++) {
          playAt(drops[COUNT + n], time, here)
          extraPos[n * 3] = here.x
          extraPos[n * 3 + 1] = here.y
          extraPos[n * 3 + 2] = here.z
          if (isDark) color.setHSL((((n * 0.013 + count * HUE_SPEED) % 1) + 1) % 1, 1, 0.5)
          else color.setHSL(0, 0, 0.11)
          extraCol[n * 3] = lerp(page, color.r, extraShow)
          extraCol[n * 3 + 1] = lerp(page, color.g, extraShow)
          extraCol[n * 3 + 2] = lerp(page, color.b, extraShow)
        }
        extraGeometry.attributes.position.needsUpdate = true
        extraGeometry.attributes.color.needsUpdate = true
      }

      geometry.attributes.position.needsUpdate = true
      geometry.attributes.color.needsUpdate = true
      const playing = smoothstep(clamp01((amount - 0.04) / 0.24))
      const settled = gathered / COUNT
      trails.visible = settled > 0 && arrive < 0.97
      trailMaterial.opacity =
        (isDark ? 0.55 : 0.28) * smoothstep(clamp01(settled / 0.12)) * (1 - clamp01((arrive - 0.66) / 0.3))
      material.opacity = lerp(0.75 + 0.15 * playing, 1, settled)
      // World size that makes one dot cover one portrait cell on screen
      const cellSize = formsPortrait && box ? ((box.width / AMOUNTX) * 1.12 * 2 * GATHER_DISTANCE) / vh : 6
      material.size = lerp(6 + 4 * playing, cellSize, settled * settled)
      trailGeometry.attributes.position.needsUpdate = true
      trailGeometry.attributes.color.needsUpdate = true
      // No limit on the resting waves; small while playing; roomy again for the portrait mosaic
      const ratio = renderer.getPixelRatio()
      maxPoint.value = amount < 0.01 ? 1000 : lerp(lerp(14, 11, clamp01(amount / 0.2)), 60, settled) * ratio
      renderer.render(scene, camera)
    }

    // Drawn in the frame loop's "postRender" stage: after any automatic scrolling and after About
    // has moved, so the dots land exactly where the photo is painted in that same frame
    const animate = ({ delta }: FrameData) => {
      // Time-based, so the motion runs at the same speed on any refresh rate
      frameTime = Math.min(delta / 1000, 0.05)
      draw()
      count += 0.02
    }
    const stopLoop = () => {
      cancelFrame(animate)
      looping = false
    }

    // The loop runs only while the surface is on screen and motion is allowed
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let onScreen = true

    const syncLoop = () => {
      stopLoop()
      if (reducedMotion.matches) {
        handleMouseLeave()
        draw()
      } else if (onScreen) {
        looping = true
        frame.postRender(animate, true)
      } else {
        renderer.domElement.style.visibility = 'hidden'
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      syncLoop()
    })

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, window.innerHeight)
      draw() // resizing clears the canvas
    }

    window.addEventListener('resize', handleResize)
    reducedMotion.addEventListener('change', syncLoop)
    // Build both shaders and upload the buffers now, so the first scroll does not stutter
    renderer.compile(scene, camera)
    renderer.render(scene, camera)
    redrawRef.current = draw
    syncLoop()
    observer.observe(container.closest('header') ?? container)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseleave', handleMouseLeave)
      window.removeEventListener('resize', handleResize)
      reducedMotion.removeEventListener('change', syncLoop)
      observer.disconnect()
      redrawRef.current = () => {}
      stopLoop()
      photo.onload = null
      geometry.dispose()
      material.dispose()
      trailGeometry.dispose()
      trailMaterial.dispose()
      extraGeometry.dispose()
      renderer.dispose()
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement)
    }
  }, [flow])

  return (
    <div
      ref={containerRef}
      className={cn('pointer-events-none absolute inset-0 z-0 overflow-hidden', className)}
      {...props}
    />
  )
}
