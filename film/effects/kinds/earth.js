import { lightning } from './earthLightning.js'
import { volcano } from './earthEvents.js'
import { meteor } from './meteor.js'
import { tornado } from './whirl.js'
import { charge } from './charge.js'
import { tanker } from './tanker.js'

export const earth = {
  Lightning: lightning,
  MeteorImpact: meteor,
  VolcanicEruption: volcano,
  FireTornado: tornado,
  HighExplosive: charge,
  FuelTanker: tanker
}
