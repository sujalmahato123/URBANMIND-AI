import { useTheme } from '../../context/ThemeContext'
import SoftAurora from '../ui/SoftAurora'
import { WordmarkRevealFooter, type FooterColumn } from '../ui/wordmark-reveal-footer'

const COLUMNS: FooterColumn[] = [
  {
    title: 'Modules',
    links: [
      { label: 'Traffic Intelligence', href: '/dashboard/traffic' },
      { label: 'Air Quality', href: '/dashboard/air' },
      { label: 'Noise Mapping', href: '/dashboard/noise' },
      { label: 'Green Space', href: '/dashboard/green' },
    ],
  },
  {
    title: 'Explore',
    links: [
      { label: 'Console Overview', href: '/dashboard' },
      { label: 'Platform', href: '#platform' },
      { label: 'Kolkata Sites', href: '#signature-landmarks' },
      { label: 'Process', href: '#process' },
    ],
  },
  {
    title: 'Data Notes',
    links: [
      { label: 'All readings simulated' },
      { label: 'Times in Asia/Kolkata' },
      { label: 'Map © OpenStreetMap', href: 'https://www.openstreetmap.org/copyright' },
    ],
  },
]

const MARK = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
  </svg>
)

export function LandingFooter() {
  const { theme } = useTheme()
  const dark = theme === 'dark'
  return (
    <div id="docs" className="relative w-full bg-surface-container-lowest scroll-mt-20 overflow-hidden isolate">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <SoftAurora
          key={theme}
          color1="#f7f7f7"
          color2="#e100ff"
          spectrum={1}
          speed={0.6}
          scale={1.5}
          brightness={1}
          bandHeight={0.3}
          bandSpread={1}
          enableMouseInteraction
          mouseInfluence={0.25}
          lightMode={!dark}
        />
      </div>
      <WordmarkRevealFooter
        wordmark="URBANMIND"
        brand={{
          name: 'UrbanMind AI',
          mark: MARK,
          blurb: 'Urban planning intelligence for Kolkata: traffic congestion, air pollution, noise levels and satellite-based vegetation analysis, shown with clearly labeled demo data.',
        }}
        columns={COLUMNS}
        status={{ label: 'Demo data · Simulated', tone: 'warn' }}
        offices={[{ city: 'Kolkata', timeZone: 'Asia/Kolkata' }]}
        legal={[{ label: 'No live sensors or trained models connected' }]}
      />
    </div>
  )
}
