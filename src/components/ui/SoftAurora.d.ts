import type { CSSProperties } from 'react'

export interface SoftAuroraProps {
  color1?: string
  color2?: string
  spectrum?: number
  speed?: number
  colorSpeed?: number
  scale?: number
  brightness?: number
  noiseFrequency?: number
  noiseAmplitude?: number
  bandHeight?: number
  bandSpread?: number
  tilt?: number
  octaveDecay?: number
  layerOffset?: number
  enableMouseInteraction?: boolean
  mouseInfluence?: number
  clickPulse?: boolean
  intro?: boolean
  lightMode?: boolean
  opacity?: number
  className?: string
  style?: CSSProperties
}

declare const SoftAurora: (props: SoftAuroraProps) => JSX.Element
export default SoftAurora
