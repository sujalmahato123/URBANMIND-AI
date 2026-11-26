import { Link, useNavigate } from 'react-router-dom'
import { useCity } from '../../context/CityContext'
import { ScrollWords } from '../motion/ScrollWords'
import { Icon } from '../ui/Icon'
import { PHOTO_CREDITS, type PhotoCredit } from '../../data/photoCredits'

interface Mark {
  credit: PhotoCredit
  pos: string
  n: string
  tag: string
  color: string
  dot: string
  title: string
  body: string
  stats: [string, string, string?][]
  img: string
  loc: string
  zone: string
  to: string
}

const MARKS: Mark[] = [
  {
    n: '01', tag: 'DEMO SCENARIO', color: 'text-primary-container', dot: 'bg-primary-container',
    title: 'Meridian Tower & Sector V Ring',
    body: 'Multi-objective neural controller coordinating 38 connected intersections and 4 corporate park arteries. Synchronous real-time signal throttling reduces idle combustion spikes by 24.8%.',
    stats: [['TYPE', 'CIVIC CORE'], ['SENSORS', '1,420 UNITS'], ['LATENCY', '18ms EDGE', 'text-primary-container']],
    img: '/images/meridian.jpg', loc: 'LOC // 22.5833° N, 88.4285° E', zone: 'sector-v', to: '/dashboard/traffic',
    credit: PHOTO_CREDITS.meridian, pos: 'center 30%',
  },
  {
    n: '02', tag: 'ECOLOGICAL BUFFER', color: 'text-secondary-fixed', dot: 'bg-secondary-fixed',
    title: 'Nalban Wetland Fringe & EM Bypass',
    body: 'Autonomous eco-acoustic buffer model integrating natural wetlands with high-speed arterial bypasses. Directs moisture-rich evaporative cooling vectors directly into adjacent commercial hubs.',
    stats: [['TYPE', 'ECO-BUFFER'], ['CANOPY', '182 HECTARES'], ['COOLING', '-3.2°C AIR TEMP', 'text-secondary-fixed']],
    img: '/images/nalban.jpg', loc: 'LOC // 22.5691° N, 88.4230° E', zone: 'nalban', to: '/dashboard/green',
    credit: PHOTO_CREDITS.nalban, pos: 'center 60%',
  },
  {
    n: '03', tag: 'HEALTHCARE SHIELD', color: 'text-tertiary-fixed-dim', dot: 'bg-tertiary-fixed-dim',
    title: 'AMRI Healthcare Critical Corridor',
    body: 'Active acoustic dampening zone with emergency vehicle priority green-waves and heavy logistics noise rerouting, ensuring sub-50dB ambient stability during acute care hours.',
    stats: [['TYPE', 'SANCTUARY'], ['ATTENUATION', '-14.2 dB(A)'], ['EMERGENCY RT', '< 4.2 MINS', 'text-tertiary-fixed-dim']],
    img: '/images/amri.jpg', loc: 'LOC // 22.5714° N, 88.4069° E', zone: 'amri', to: '/dashboard/noise',
    credit: PHOTO_CREDITS.amri, pos: 'center 40%',
  },
]

export function Landmarks() {
  const { setZoneId } = useCity()
  const navigate = useNavigate()
  return (
    <section id="signature-landmarks" className="w-full px-gutter md:px-margin py-space-xl flex flex-col gap-space-lg scroll-mt-20">
      <ScrollWords
        className="font-headline-lg text-headline-lg-mobile md:text-headline-lg uppercase text-primary tracking-tight font-bold"
        lines={[{ text: 'Signature Landmarks' }]}
      />
      {MARKS.map((m, i) => {
        const flip = i % 2 === 1
        return (
          <div key={m.n} className="lg:sticky" style={{ top: 96 + i * 18 }}>
            <article className="w-full rounded-lg bg-surface-container overflow-hidden grid grid-cols-1 lg:grid-cols-12 group transition-colors duration-300 hover:bg-surface-container-high shadow-[0_-18px_40px_-12px_rgba(0,0,0,0.3)]">
              <div className={`lg:col-span-6 p-space-lg md:p-space-xl flex flex-col justify-between ${flip ? 'order-1 lg:order-2' : ''}`}>
                <div>
                  <div className="flex items-center justify-between mb-space-md">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${m.dot}`} />
                      <span className={`font-label-badge text-label-badge ${m.color} uppercase`}>{m.tag}</span>
                    </div>
                    <span className="font-display-hero text-headline-lg text-surface-container-highest font-bold">{m.n}</span>
                  </div>
                  <h3 className="font-headline-md text-headline-md uppercase text-primary font-bold">{m.title}</h3>
                  <p className="font-body-md text-body-md text-on-surface-variant mt-space-sm max-w-lg">{m.body}</p>
                </div>
                <div className="pt-space-lg mt-space-lg">
                  <div className="grid grid-cols-3 gap-space-sm mb-space-md">
                    {m.stats.map(([k, v, c]) => (
                      <div key={k}>
                        <span className="font-label-badge text-label-badge text-outline uppercase block">{k}</span>
                        <span className={`font-label-code text-label-code ${c ?? 'text-on-surface'} font-semibold`}>{v}</span>
                      </div>
                    ))}
                  </div>
                  <Link
                    to={m.to}
                    onClick={(e) => {
                      e.preventDefault()
                      setZoneId(m.zone)
                      navigate(m.to)
                    }}
                    className={`inline-flex items-center gap-1.5 font-label-code text-label-code uppercase tracking-wider ${m.color} font-semibold hover:underline`}
                  >
                    OPEN IN CONSOLE <Icon name="arrow_outward" size={16} />
                  </Link>
                </div>
              </div>
              <div className={`lg:col-span-6 min-h-[300px] lg:min-h-full relative overflow-hidden bg-surface-container-low ${flip ? 'order-2 lg:order-1' : ''}`}>
                <div
                  className="absolute inset-0 bg-cover group-hover:scale-105 transition-transform duration-700"
                  style={{ backgroundImage: `url('${m.img}')`, backgroundPosition: m.pos }}
                  role="img"
                  aria-label={`Photograph: ${m.credit.subject}`}
                />
                <div className={`absolute inset-0 bg-gradient-to-t ${flip ? 'lg:bg-gradient-to-l' : 'lg:bg-gradient-to-r'} from-surface-container via-transparent to-transparent`} />
                <div className={`absolute bottom-4 ${flip ? 'left-4' : 'right-4'} bg-surface-container-lowest/80 backdrop-blur-md px-3 py-1 rounded font-label-badge text-label-badge text-outline`}>
                  {m.loc}
                </div>
                <a
                  href={m.credit.page}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={`absolute top-4 ${flip ? 'left-4' : 'right-4'} bg-surface-container-lowest/80 backdrop-blur-md px-2.5 py-1 rounded font-label-badge text-label-badge text-on-surface-variant hover:text-primary-container`}
                >
                  PHOTO: {m.credit.author} · {m.credit.license}
                </a>
              </div>
            </article>
          </div>
        )
      })}
    </section>
  )
}
