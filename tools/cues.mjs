import fs from 'node:fs'
import { pose, TIME, footfalls, floorAt } from '../film/path.js'

const R = 60,
  ear = []

for (let i = 0; i <= TIME.end * R; i++) {
  const t = i / R,
    p = pose(Math.min(t, TIME.last))
  ear.push([+p.at.x.toFixed(3), +p.at.y.toFixed(3), +p.at.z.toFixed(3), +p.yaw.toFixed(3)])
}

const feet = footfalls().map(([t, v]) => {
  const p = pose(t).at
  return [+t.toFixed(3), +v.toFixed(2), floorAt(p.x, p.z) ? (p.z < -11.1 ? 2 : 1) : 0]
})

fs.writeFileSync(process.argv[2], JSON.stringify({ time: TIME, rate: R, ear, feet }))

console.log(
  ear.length,
  'ear points',
  feet.length,
  'footfalls',
  feet.filter(f => f[2] === 2).length,
  'indoors'
)
