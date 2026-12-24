import * as T from 'three'
import { body, finish } from './cosmicMetal.js'

export function createRocketEngine() {
  const root = new T.Group()
  root.name = 'Rocket engine'
  const m = body(root),
    tau = Math.PI * 2
  const alloy = finish(0x91a0b3, 0.72, 0.29),
    chrome = finish(0xcdd1d6, 0.78, 0.18)
  const collar = finish(0x424850, 0.68, 0.39),
    bronze = finish(0xae7145, 0.74, 0.31)
  const dark = finish(0x23262a, 0.57, 0.52),
    lining = finish(0x393842, 0.39, 0.49)
  lining.emissive.setRGB(0.11, 0.24, 0.66)
  const jacket = finish(0x888179, 0.58, 0.32)
  jacket.onBeforeCompile = shader => {
    shader.vertexShader =
      'varying vec3 metal;\n'
      + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nmetal=position;')
    shader.fragmentShader =
      'varying vec3 metal;\n'
      + shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float ax=metal.x;
      float ang=atan(metal.y,metal.z);
      float k=sin(ang*168.);
      float brushing=fract(sin(dot(floor(vec2(ax*830.,ang*310.)),vec2(71.27,17.37)))*4181.31);
      float pattern=.55+.13*k+.17*brushing+.102*sin(147.*ax+.21*k);
      float wear=ax+.035*sin(13.*ang)+.021*sin(29.*ang);
      vec3 plating=mix(vec3(.29,.35,.45),vec3(.54,.29,.14),smoothstep(.21,.59,wear));
      plating=mix(plating,vec3(.138,.138,.252),smoothstep(.65,1.02,wear));
      diffuseColor.rgb=plating*pattern;
    `
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
      #include <emissivemap_fragment>
      vec3 R=reflect(-normalize(vViewPosition),normal);
      float strip=exp2(-abs(R.y-.41)*14.)+.25*exp2(-abs(R.y+.24)*46.);
      totalEmissiveRadiance+=strip*vec3(.41,.51,.64)*(.49+.51*pattern)+vec3(.063,.14,.48)*exp(-ax*17.);
    `
        )
  }
  function section(mat, profile) {
    const points = profile.map(([x, r]) => new T.Vector2(r, x))
    m.add(new T.LatheGeometry(points, 128).rotateZ(-Math.PI / 2), mat)
  }
  const ring = (mat, x, r, t) => m.add(new T.TorusGeometry(r, t, 8, 112).rotateY(Math.PI / 2), mat, x, 0, 0)
  const cylinder = (mat, x, r, len, y = 0, z = 0, n = 56) =>
    m.tube(mat, x, y, z, r, r, len, n, 0, -Math.PI / 2)
  const radial = (x, r, a) => [x, Math.sin(a) * r, Math.cos(a) * r]
  const radius = x => 0.206 + 0.358 * (1 - Math.pow(Math.min(1, x / 1.47), 1.37))
  const profile = Array.from({ length: 35 }, (_, j) => [(j * 1.43) / 34, radius((j * 1.43) / 34)])
  profile.push([1.485, 0.214], [1.54, 0.224], [1.69, 0.324], [1.76, 0.343], [2.16, 0.343])
  section(jacket, profile)
  section(
    lining,
    profile.slice(0, 35).map(([x, r]) => [x, r - 0.042])
  )
  cylinder(lining, 1.396, 0.19, 0.06)
  ring(chrome, 0, 0.542, 0.028)
  for (let i = 0; i < 112; i++) {
    const a = (i * tau) / 112
    m.path(
      i % 14 ? jacket : alloy,
      i % 14 ? 0.0047 : 0.009,
      profile
        .slice(0, 35)
        .filter((_, j) => j % 4 === 0)
        .map(([x, r]) => radial(x, r, a)),
      16
    )
  }
  for (const x of [0.037, 0.091, 0.359, 0.676, 0.923, 1.18, 1.36]) {
    const r = radius(x)
    ring(collar, x, r + 0.012, 0.019)
    ring(chrome, x - 0.012, r + 0.022, 0.006)
    ring(alloy, x + 0.012, r + 0.024, 0.006)
  }
  for (const [x, r] of [
    [0.12, 0.593],
    [1.49, 0.266],
    [1.78, 0.39],
    [2.13, 0.407],
    [2.46, 0.43]
  ]) {
    cylinder(alloy, x, r, 0.052)
    ring(dark, x, r, 0.009)
    for (let i = 0; i < 32; i++) {
      const a = (tau * i) / 32
      cylinder(
        i % 3 ? chrome : bronze,
        x,
        r * 0.041,
        0.078,
        Math.sin(a) * (r - 0.016),
        Math.cos(a) * (r - 0.016),
        6
      )
    }
  }
  for (let i = 0; i < 15; i++) ring(i % 3 ? bronze : chrome, 1.81 + 0.02 * i, 0.344, 0.009)
  cylinder(dark, 2.3, 0.32, 0.31)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    m.path(
      i % 3 ? alloy : bronze,
      0.029,
      [
        [1.06, 0.36],
        [1.24, 0.34],
        [1.59, 0.43],
        [1.87, 0.495],
        [2.2, 0.473],
        [2.31, 0.327]
      ].map(([x, r]) => radial(x, r, a + 0.4 * x)),
      22
    )
  }
  for (const sign of [-1, 1]) {
    cylinder(collar, 1.86, 0.156, 0.508, 0.185, sign * 0.532)
    cylinder(chrome, 1.857, 0.167, 0.049, 0.185, sign * 0.532)
    for (let i = 0; i < 4; i++)
      cylinder(i % 2 ? alloy : bronze, 1.637 + i * 0.133, 0.161, 0.018, 0.185, sign * 0.532)
    m.path(
      chrome,
      0.068,
      [
        [1.578, 0.185, 0.532],
        [1.41, 0.212, 0.51],
        [1.38, 0.432, 0.31],
        [1.66, 0.578, 0.254],
        [1.92, 0.609, 0.233],
        [2.26, 0.491, 0.209],
        [2.31, 0.28, 0.122]
      ].map(([x, y, z]) => [x, y, z * sign]),
      36
    )
    m.link(alloy, 0.049, [1.99, -0.39, 0.42 * sign], [0.68, -0.29, 0.386 * sign], 18)
    m.link(bronze, 0.074, [1.82, -0.38, 0.416 * sign], [1.15, -0.326, 0.4 * sign], 18)
    for (let j = 0; j < 6; j++) {
      const a = 0.031 * j
      m.path(
        j % 2 ? bronze : alloy,
        0.011,
        [
          [0.37, 0.04, 0.58],
          [0.59, 0.07, 0.54],
          [0.99, 0.24, 0.43],
          [1.351, 0.34, 0.44],
          [1.62, 0.27, 0.58]
        ].map(([x, y, z]) => [x, y - a, z * sign]),
        30
      )
    }
  }
  m.end()
  return root
}
