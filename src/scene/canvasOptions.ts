/**
 * Shared WebGL options for every scene canvas.
 *
 * `preserveDrawingBuffer` keeps the rendered frame readable after the frame
 * ends, which is what makes "Capture PNG" produce the scene instead of a
 * blank image. It costs a little memory, not correctness.
 */
export const SCENE_GL = { preserveDrawingBuffer: true } as const
