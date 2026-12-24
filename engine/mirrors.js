import * as T from 'three'

export function mirrorView(A, { depth = false } = {}) {
  const { renderer: r, cam, scene } = A,
    rt = new T.WebGLRenderTarget(4, 4, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      depthBuffer: true
    })
  if (depth) {
    rt.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType)
    rt.depthTexture.minFilter = rt.depthTexture.magFilter = T.NearestFilter
  }
  A.gpuTargets.add(rt)
  const eye = new T.PerspectiveCamera(),
    matrix = new T.Matrix4(),
    back = new T.Matrix4(),
    plane = new T.Plane(),
    clip = new T.Vector4(),
    q = new T.Vector4(),
    look = new T.Vector3(),
    up = new T.Vector3()
  const empty = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  empty.needsUpdate = true
  const place = (P, N) => {
    const flip = v => v.addScaledVector(N, -2 * (v.dot(N) - P.dot(N)))
    eye.position.copy(cam.position)
    look.set(0, 0, -1).applyQuaternion(cam.quaternion).add(cam.position)
    flip(eye.position)
    flip(look)
    up.set(0, 1, 0)
      .applyQuaternion(cam.quaternion)
      .addScaledVector(N, -2 * up.dot(N))
    eye.up.copy(up)
    eye.lookAt(look)
    eye.near = cam.near
    eye.far = cam.far
    eye.projectionMatrix.copy(cam.projectionMatrix)
    eye.updateMatrixWorld()
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
  }
  const him = (P, N) => {
    if (!A.person?.root.visible) return false
    place(P, N)
    const n = A.person.inMirror(eye)
    A.person.offMirror()
    return n > 0
  }
  const draw = (P, N, side, part, gap, slot) => {
    const w = Math.ceil(r.domElement.width * part),
      h = Math.ceil(r.domElement.height * part)
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h)
    place(P, N)
    eye.layers.set(0)
    A.person?.inMirror(eye)
    matrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(eye.projectionMatrix)
      .multiply(eye.matrixWorldInverse)
    plane
      .setFromNormalAndCoplanarPoint(N.clone().multiplyScalar(side), P.clone().addScaledVector(N, side * gap))
      .applyMatrix4(eye.matrixWorldInverse)
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const p = eye.projectionMatrix,
      e = p.elements
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])
    clip.multiplyScalar(2 / clip.dot(q))
    e[2] = clip.x
    e[6] = clip.y
    e[10] = clip.z + 1
    e[14] = clip.w
    eye.projectionMatrixInverse.copy(p).invert()
    back.copy(eye.matrixWorld).multiply(eye.projectionMatrixInverse)
    const auto = r.shadowMap.autoUpdate
    r.shadowMap.autoUpdate = false
    A.floorWater(false)
    for (const m of A.covering) m.blendDstAlpha = T.OneFactor
    try {
      slot.value = empty
      A.briefLight(true)
      r.setRenderTarget(rt)
      r.render(scene, eye)
    } finally {
      slot.value = rt.texture
      A.briefLight(false)
      r.setRenderTarget(null)
      r.shadowMap.autoUpdate = auto
      A.floorWater(true)
      A.person?.offMirror()
      for (const m of A.covering) m.blendDstAlpha = T.OneMinusSrcAlphaFactor
    }
  }
  return { rt, matrix, back, draw, him }
}
