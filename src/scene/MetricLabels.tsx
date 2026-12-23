import { useEffect, useMemo } from 'react'
import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three'
import type { MetricLabel } from './labels'

interface MetricLabelsProps {
  labels: MetricLabel[]
}

interface LabelSprite {
  id: string
  position: [number, number, number]
  texture: CanvasTexture
  aspect: number
}

/** Draw one label into a small canvas texture (rounded pill + text). */
function createTexture(label: MetricLabel): { texture: CanvasTexture; aspect: number } | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return null

  const text = `${label.symbol} ${label.text}`
  const fontSize = 28
  context.font = `600 ${fontSize}px sans-serif`
  const width = Math.ceil(context.measureText(text).width) + 20
  const height = fontSize + 16
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.font = `600 ${fontSize}px sans-serif`
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'
  ctx.strokeStyle = '#475569'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(1, 1, width - 2, height - 2, height / 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#e2e8f0'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 10, height / 2)

  const texture = new CanvasTexture(canvas)
  texture.minFilter = LinearFilter
  texture.colorSpace = SRGBColorSpace
  return { texture, aspect: width / height }
}

/**
 * Billboarded metric labels as textured sprites. Sprites need no DOM portal,
 * so they are safe to unmount with the canvas. (Confidence and source for each
 * label live in the accessible MetricLabelList.)
 */
export default function MetricLabels({ labels }: MetricLabelsProps) {
  const sprites = useMemo<LabelSprite[]>(
    () =>
      labels.flatMap((label) => {
        const created = createTexture(label)
        return created
          ? [{ id: label.id, position: label.position, texture: created.texture, aspect: created.aspect }]
          : []
      }),
    [labels],
  )

  useEffect(
    () => () => {
      for (const sprite of sprites) sprite.texture.dispose()
    },
    [sprites],
  )

  return (
    <>
      {sprites.map((sprite) => (
        <sprite key={sprite.id} position={sprite.position} scale={[0.55 * sprite.aspect, 0.55, 1]}>
          <spriteMaterial map={sprite.texture} transparent depthTest={false} />
        </sprite>
      ))}
    </>
  )
}
