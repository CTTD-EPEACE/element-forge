/**
 * Performance guards for the 3D scene (EF-32).
 *
 * Three quality presets cap geometry detail and instance counts. The starting
 * level comes from the atom count; a runtime guard measures FPS and steps the
 * level down (or back up, never above what the atom count allows) so quality
 * degrades gracefully instead of stuttering.
 */

export const QUALITY_LEVELS = ['high', 'medium', 'low'] as const
export type QualityLevel = (typeof QUALITY_LEVELS)[number]

export interface QualitySettings {
  /** Sphere width/height segments. */
  sphereSegments: number
  /** Cylinder radial segments for bonds. */
  bondRadialSegments: number
  /** Hard cap on rendered atoms. */
  maxAtoms: number
  /** Draw the silhouette outline shell. */
  outline: boolean
}

export const QUALITY_PRESETS: Record<QualityLevel, QualitySettings> = {
  high: { sphereSegments: 24, bondRadialSegments: 12, maxAtoms: 1500, outline: true },
  medium: { sphereSegments: 16, bondRadialSegments: 8, maxAtoms: 800, outline: true },
  low: { sphereSegments: 8, bondRadialSegments: 6, maxAtoms: 300, outline: false },
}

/** Below this FPS the guard drops a level; above the upper one it can rise. */
export const DEGRADE_FPS = 40
export const UPGRADE_FPS = 55

/** The best level that can handle this many atoms. */
export function qualityForAtomCount(atoms: number): QualityLevel {
  if (atoms <= 300) return 'high'
  if (atoms <= 800) return 'medium'
  return 'low'
}

export function degrade(level: QualityLevel): QualityLevel {
  return level === 'high' ? 'medium' : 'low'
}

export function upgrade(level: QualityLevel): QualityLevel {
  return level === 'low' ? 'medium' : 'high'
}

/** The worse of two levels (higher index in QUALITY_LEVELS = lower quality). */
export function clampQuality(level: QualityLevel, ceiling: QualityLevel): QualityLevel {
  return QUALITY_LEVELS.indexOf(level) >= QUALITY_LEVELS.indexOf(ceiling) ? level : ceiling
}

/**
 * Next quality level after an FPS sample. Upgrades are capped by what the atom
 * count can handle, so the guard cannot oscillate forever.
 */
export function nextQuality(
  level: QualityLevel,
  fps: number,
  atomCount: number,
): QualityLevel {
  const ceiling = qualityForAtomCount(atomCount)
  if (fps < DEGRADE_FPS && level !== 'low') return degrade(level)
  if (fps > UPGRADE_FPS) {
    const candidate = upgrade(level)
    // Only move up if the atom count allows that level.
    return QUALITY_LEVELS.indexOf(candidate) >= QUALITY_LEVELS.indexOf(ceiling)
      ? candidate
      : level
  }
  return level
}
