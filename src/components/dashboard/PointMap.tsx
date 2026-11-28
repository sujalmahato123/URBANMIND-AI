import { useEffect } from 'react'
import { useState } from 'react'
import { Circle, CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import type { MapPoint, Status } from '../../services/types'
import { useTheme } from '../../context/ThemeContext'
import { STATUS_COLOR, STATUS_HEX } from './ui'

export type MapLayerPoint = MapPoint

function Recenter({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 0.8 })
  }, [center[0], center[1], zoom]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

interface Props {
  center: [number, number]
  points: MapLayerPoint[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  unit: string
  zoom?: number
  height?: string
  dimBelow?: number
  /** Legend text per status; shown bottom-left and always matches the layer being displayed. */
  legend: Record<Status, string>
  legendTitle: string
}

/** OpenStreetMap-based point layer. `radius` (metres) renders area circles, otherwise pixel markers sized by status. */
export function PointMap({ center, points, selectedId, onSelect, unit, zoom = 14, height = 'h-[380px]', dimBelow, legend, legendTitle }: Props) {
  const { theme } = useTheme()
  const [tilesFailed, setTilesFailed] = useState(false)
  // On touch screens a one-finger drag must scroll the page, not pan the map (Leaflet would otherwise trap the gesture).
  // Two fingers still pan and pinch-zoom the map.
  const [touch] = useState(() => typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches || navigator.maxTouchPoints > 0 || window.innerWidth < 768))
  return (
    <>
    <div className={`um-map ${height} w-full rounded-lg overflow-hidden relative`}>
      <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} dragging={!touch} className="h-full w-full" attributionControl>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{ tileerror: () => setTilesFailed(true), tileload: () => setTilesFailed(false) }}
        />
        <Recenter center={center} zoom={zoom} />
        {points.map((p) => {
          const dim = dimBelow !== undefined && p.value !== null && p.value < dimBelow
          const color = STATUS_HEX[theme][p.status]
          const sel = p.id === selectedId
          const common = {
            pathOptions: { color: sel ? (theme === 'dark' ? '#ffffff' : '#0d0e11') : color, fillColor: color, fillOpacity: dim ? 0.08 : 0.55, weight: sel ? 2.5 : 1, opacity: dim ? 0.25 : 1 },
            eventHandlers: { click: () => onSelect?.(p.id) },
          }
          const tip = (
            <Tooltip>
              <span style={{ fontFamily: 'JetBrains Mono', fontSize: 11 }}>
                {p.label}: {p.value === null ? 'no reading' : `${p.value} ${unit}`}
              </span>
            </Tooltip>
          )
          if (p.path)
            return (
              <Polyline key={p.id} positions={p.path} pathOptions={{ color: sel ? (theme === 'dark' ? '#ffffff' : '#0d0e11') : color, weight: sel ? 9 : 6, opacity: dim ? 0.3 : 0.9, lineCap: 'round' }} eventHandlers={common.eventHandlers}>
                {tip}
              </Polyline>
            )
          return p.radius ? (
            <Circle key={p.id} center={[p.lat, p.lng]} radius={p.radius} {...common}>
              {tip}
            </Circle>
          ) : (
            <CircleMarker key={p.id} center={[p.lat, p.lng]} radius={sel ? 11 : 8} {...common}>
              {tip}
            </CircleMarker>
          )
        })}
      </MapContainer>
      <div className="absolute bottom-6 left-3 z-[500] max-w-[calc(100%-1.5rem)] bg-surface-container-lowest/85 backdrop-blur px-3 py-1.5 rounded font-label-badge text-label-badge text-on-surface-variant uppercase">
        <span className="block text-outline mb-1">{legendTitle}</span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {(['optimal', 'watch', 'critical'] as const).map((s) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ background: STATUS_COLOR[s] }} />
              {legend[s]}
            </span>
          ))}
          {points.some((p) => p.status === 'missing') && (
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ background: STATUS_COLOR.missing }} />
              No reading
            </span>
          )}
        </div>
      </div>
      {tilesFailed && (
        <div role="status" className="absolute top-3 left-3 right-3 z-[500] rounded bg-surface-container-lowest/90 px-3 py-1.5 font-label-badge text-label-badge text-on-surface-variant uppercase">
          Map tiles could not load. Markers are still shown; use the location list to select an area.
        </div>
      )}
    </div>
    {touch && <p className="mt-2 font-label-badge text-label-badge text-outline uppercase">Swipe to scroll the page · use two fingers to move or zoom the map</p>}
    </>
  )
}
