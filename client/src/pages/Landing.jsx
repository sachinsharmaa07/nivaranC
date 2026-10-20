import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Circle, CircleMarker, MapContainer, Polygon, TileLayer, Tooltip } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

const signals = [
  { label: 'Roads', value: '142', color: 'bg-orange-400' },
  { label: 'Water', value: '68', color: 'bg-cyan-400' },
  { label: 'Sanitation', value: '91', color: 'bg-emerald-400' },
]

const steps = [
  {
    number: '01',
    title: 'Spot it',
    body: 'See something broken? Capture it in seconds with a photo, location, and a little context.',
    icon: '⌁',
  },
  {
    number: '02',
    title: 'Route it',
    body: 'Nivaran sends every report to the right civic team and keeps you in the loop.',
    icon: '↗',
  },
  {
    number: '03',
    title: 'Solve it',
    body: 'Track the fix from first response to verified resolution. No black holes. No guesswork.',
    icon: '✓',
  },
]

const liveReports = [
  { id: 'NIV-9824', title: 'Road surface breakdown', location: 'Sector 18 · Central', status: 'Crew en route', tone: 'orange' },
  { id: 'NIV-9818', title: 'Transformer sparking', location: 'Adarsh Nagar · South', status: 'Power isolated', tone: 'cyan' },
  { id: 'NIV-9812', title: 'Community dump overflow', location: 'Railway Colony · West', status: 'Resolved today', tone: 'green' },
]

const pathways = [
  { eyebrow: 'FOR CITIZENS', title: 'Make your street visible', body: 'Report a pothole, leak, light, or anything that keeps your neighbourhood from working.', image: '/pothole_before.jpg', link: '/register', action: 'Report an issue' },
  { eyebrow: 'FOR COMMUNITIES', title: 'See what is changing', body: 'Explore a living public record of the problems being solved around you.', image: '/ward_radar_hud.jpg', link: '/transparency', action: 'Explore the ledger' },
  { eyebrow: 'FOR CITIES', title: 'Move from noise to signal', body: 'Give every department one clear operating picture and every citizen one clear answer.', image: '/hero_city_grid.jpg', link: '/login', action: 'Open city access' },
]

const chapters = [
  { label: 'The signal', title: 'Notice the details.', body: 'A loose manhole. A streetlight gone quiet. The things that shape a day are often the things easiest to overlook.', image: '/pothole_before.jpg', accent: 'orange' },
  { label: 'The response', title: 'Make the invisible visible.', body: 'Nivaran gives every issue a place, a priority, and a clear next step—so the right people can act.', image: '/hero_city_grid.jpg', accent: 'cyan' },
  { label: 'The outcome', title: 'Leave a better trace.', body: 'When a fix is complete, the record stays open. Progress becomes something a neighbourhood can see and share.', image: '/pothole_after.jpg', accent: 'green' },
]

const mapIncidents = [
  { position: [28.6358, 77.2249], label: 'Road hazard', tone: '#f6a15b' },
  { position: [28.6129, 77.2295], label: 'Water leak', tone: '#67e8f9' },
  { position: [28.6042, 77.1911], label: 'Street light', tone: '#f6a15b' },
  { position: [28.6517, 77.1881], label: 'Waste overflow', tone: '#6ee7b7' },
  { position: [28.5755, 77.2073], label: 'Road surface', tone: '#f6a15b' },
  { position: [28.6262, 77.2089], label: 'Drainage', tone: '#67e8f9' },
]

function Arrow() {
  return <span aria-hidden="true">↗</span>
}

function CivicRadarMap() {
  return (
    <div className="landing-map-shell absolute inset-0">
      <MapContainer
        center={[28.6139, 77.2090]}
        zoom={12}
        minZoom={11}
        maxZoom={14}
        zoomControl={false}
        attributionControl={false}
        dragging={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        keyboard={false}
        className="h-full w-full"
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution="&copy; OpenStreetMap &copy; CARTO"
        />
        <Polygon
          positions={[
            [28.668, 77.154],
            [28.674, 77.262],
            [28.594, 77.274],
            [28.558, 77.186],
          ]}
          pathOptions={{ color: '#67e8f9', weight: 1, opacity: 0.55, fillColor: '#164e63', fillOpacity: 0.12 }}
        />
        <Circle center={[28.6139, 77.2090]} radius={4400} pathOptions={{ color: '#67e8f9', weight: 1, opacity: 0.35, fillOpacity: 0 }} />
        <Circle center={[28.6139, 77.2090]} radius={2200} pathOptions={{ color: '#f6a15b', weight: 1, opacity: 0.32, fillOpacity: 0 }} />
        {mapIncidents.map((incident) => (
          <CircleMarker
            key={incident.label + incident.position.join('-')}
            center={incident.position}
            radius={6}
            pathOptions={{ color: incident.tone, fillColor: incident.tone, fillOpacity: 0.95, weight: 2 }}
          >
            <Tooltip direction="top" offset={[0, -6]} opacity={0.95}>{incident.label}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
      <div className="landing-map-vignette pointer-events-none absolute inset-0" />
      <div className="landing-map-scan pointer-events-none absolute left-1/2 top-1/2 h-[115%] w-[115%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-200/20" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-px w-[58%] -translate-x-1/2 bg-cyan-200/20" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[58%] w-px -translate-y-1/2 bg-cyan-200/20" />
      <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-[9px] font-bold uppercase tracking-[.16em] text-white/60">
        <span><i className="mr-2 inline-block h-2 w-2 rounded-full bg-orange-300" />6 active reports</span>
        <span className="rounded bg-[#07111f]/80 px-2 py-1 backdrop-blur">28.6139° N · 77.2090° E</span>
      </div>
    </div>
  )
}

export default function Landing() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [pointer, setPointer] = useState({ x: 0, y: 0 })
  const [activeReport, setActiveReport] = useState(0)
  const [visibleSections, setVisibleSections] = useState({})
  const [activePathway, setActivePathway] = useState(0)
  const [activeChapter, setActiveChapter] = useState(0)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      setScrollProgress(maxScroll > 0 ? (window.scrollY / maxScroll) * 100 : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const sections = document.querySelectorAll('[data-reveal]')
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setVisibleSections((current) => ({ ...current, [entry.target.id]: true }))
          observer.unobserve(entry.target)
        }
      }),
      { threshold: 0.14 },
    )
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveReport((current) => (current + 1) % liveReports.length)
    }, 3500)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <main
      className="landing-page min-h-screen overflow-hidden bg-[#07111f] text-white"
      onPointerMove={(event) => {
        if (event.pointerType === 'touch') return
        setPointer({
          x: (event.clientX / window.innerWidth - 0.5) * 2,
          y: (event.clientY / window.innerHeight - 0.5) * 2,
        })
      }}
    >
      <div className="landing-noise" />
      <div className="landing-scroll-progress fixed left-0 right-0 top-0 z-[70]">
        <span style={{ width: `${scrollProgress}%` }} />
      </div>
      <header className={`landing-nav fixed inset-x-0 top-0 z-50 transition-all duration-500 ${scrolled ? 'landing-nav-scrolled' : ''}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
          <a href="#top" className="flex items-center gap-3" aria-label="Nivaran home">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-400 font-display text-lg font-bold text-[#07111f]">N</span>
            <span className="font-display text-xl font-bold tracking-tight">nivaran<span className="text-orange-300">.</span></span>
          </a>
          <nav className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
            <a href="#how-it-works" className="transition hover:text-white">How it works</a>
            <a href="#impact" className="transition hover:text-white">The impact</a>
            <Link to="/transparency" className="transition hover:text-white">Public ledger</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="hidden text-sm font-semibold text-slate-300 transition hover:text-white sm:block">Sign in</Link>
            <Link to="/register" className="rounded-full bg-orange-400 px-4 py-2.5 text-sm font-bold text-[#07111f] transition hover:-translate-y-0.5 hover:bg-orange-300">
              Join Nivaran <Arrow />
            </Link>
            <button type="button" aria-label="Toggle navigation menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-full border border-white/20 md:hidden">
              <span className={`h-px w-4 bg-white transition ${menuOpen ? 'translate-y-1 rotate-45' : ''}`} />
              <span className={`h-px w-4 bg-white transition ${menuOpen ? '-rotate-45' : ''}`} />
            </button>
          </div>
        </div>
        <div className={`overflow-hidden border-t border-white/10 bg-[#07111f]/95 transition-all duration-300 md:hidden ${menuOpen ? 'max-h-72 opacity-100' : 'max-h-0 opacity-0'}`}>
          <nav className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-4 text-sm text-slate-300">
            {[
              ['How it works', '#how-it-works'],
              ['Explore pathways', '#pathways'],
              ['The journal', '#chapters'],
              ['Public ledger', '/transparency'],
            ].map(([label, href]) => href.startsWith('#') ? (
              <a key={label} href={href} onClick={() => setMenuOpen(false)} className="border-b border-white/10 py-3 transition hover:text-white">{label}</a>
            ) : <Link key={label} to={href} onClick={() => setMenuOpen(false)} className="border-b border-white/10 py-3 transition hover:text-white">{label}</Link>)}
          </nav>
        </div>
      </header>
      <div className="landing-utility fixed inset-x-0 top-[76px] z-40 hidden border-y border-white/10 bg-[#07111f]/55 px-5 py-2 text-[9px] font-bold uppercase tracking-[.18em] text-slate-500 backdrop-blur-md lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <span>National civic response network</span>
          <span className="flex items-center gap-6"><span>28 active incidents</span><span>8,429 citizens online</span><span className="text-orange-300">India · English</span></span>
        </div>
      </div>

      <section id="top" className="relative isolate min-h-[760px] overflow-hidden pt-32 lg:min-h-[850px]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_22%,rgba(21,113,148,.28),transparent_34%),radial-gradient(circle_at_15%_15%,rgba(245,116,35,.16),transparent_28%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(110deg,rgba(7,17,31,.98)_10%,rgba(7,17,31,.78)_46%,rgba(7,17,31,.18)),linear-gradient(0deg,#07111f_0%,transparent_42%)]" />
        <div className="landing-grid absolute inset-0 opacity-30" />
        <div className="landing-hero-orbit absolute right-[-10%] top-28 -z-10 h-[560px] w-[560px] rounded-full border border-cyan-300/20 lg:right-[4%]" style={{ '--pointer-x': `${pointer.x * -16}px`, '--pointer-y': `${pointer.y * -10}px` }}>
          <div className="absolute inset-10 rounded-full border border-cyan-300/20" />
          <div className="absolute inset-24 rounded-full border border-orange-300/20" />
          <div className="landing-orbit absolute inset-0 rounded-full border border-dashed border-cyan-200/20" />
          <span className="absolute left-[9%] top-[31%] h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_20px_8px_rgba(103,232,249,.45)]" />
          <span className="absolute right-[18%] top-[17%] h-2 w-2 rounded-full bg-orange-300 shadow-[0_0_20px_8px_rgba(253,186,116,.4)]" />
        </div>
        <div className="landing-hero-card absolute right-[6%] top-44 hidden h-[420px] w-[490px] overflow-hidden rounded-[2rem] border border-white/20 bg-[#081624]/70 shadow-2xl shadow-cyan-950/40 lg:block" style={{ '--pointer-x': `${pointer.x * 10}px`, '--pointer-y': `${pointer.y * 7}px` }}>
          <CivicRadarMap />
          <div className="absolute left-6 top-6 flex items-center gap-2 rounded-full border border-cyan-200/30 bg-[#07111f]/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-200 backdrop-blur">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300" /> Live civic radar
          </div>
          <div className="absolute bottom-6 left-6 right-6 grid grid-cols-3 gap-2 text-[10px]">
            {signals.map((signal) => <div key={signal.label} className="rounded-xl border border-white/10 bg-[#07111f]/75 p-3 backdrop-blur"><span className={`mb-2 block h-1 w-8 rounded-full ${signal.color}`} /><strong className="block text-lg text-white">{signal.value}</strong><span className="text-slate-500">{signal.label}</span></div>)}
          </div>
        </div>
        <div className="absolute right-[27%] top-[57%] hidden rounded-xl border border-orange-200/30 bg-[#07111f]/90 px-4 py-3 shadow-xl backdrop-blur lg:block">
          <p className="text-[10px] uppercase tracking-widest text-orange-300">Live response</p>
          <p className="mt-1 font-mono text-sm text-white">Crew 05 · 04 min away</p>
        </div>
        <Link to="/register" className="landing-report-orb group absolute bottom-24 right-5 flex h-24 w-24 items-center justify-center rounded-full border border-orange-200/50 bg-orange-300 text-center text-[10px] font-bold uppercase leading-4 tracking-wider text-[#07111f] shadow-[0_0_0_10px_rgba(253,186,116,.08),0_0_50px_rgba(253,186,116,.25)] transition hover:scale-105 hover:bg-white sm:right-10 lg:bottom-32 lg:right-[11%]">
          <span>Report<br />an issue <span className="block text-base transition group-hover:translate-x-1"><Arrow /></span></span>
        </Link>
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="max-w-3xl">
            <p className="landing-reveal mb-7 flex items-center gap-3 text-xs font-bold uppercase tracking-[.25em] text-orange-300">
              <span className="h-px w-10 bg-orange-300" /> Civic intelligence, in public
            </p>
            <h1 className="landing-reveal landing-delay-1 max-w-4xl font-display text-5xl font-semibold leading-[.98] tracking-[-.06em] text-white sm:text-7xl lg:text-[6.8rem]">
              Better cities<br /><span className="text-slate-400">start with</span> <span className="text-orange-300">you.</span>
            </h1>
            <p className="landing-reveal landing-delay-2 mt-8 max-w-xl text-base leading-8 text-slate-300 sm:text-lg">
              Nivaran turns everyday civic problems into visible action. Report what matters, follow the fix, and help your city move forward.
            </p>
            <div className="landing-reveal landing-delay-3 mt-10 flex flex-wrap items-center gap-4">
              <Link to="/register" className="group rounded-full bg-orange-400 px-6 py-3.5 text-sm font-bold text-[#07111f] transition hover:-translate-y-1 hover:bg-orange-300">
                Report an issue <span className="ml-2 inline-block transition group-hover:translate-x-1"><Arrow /></span>
              </Link>
              <a href="#how-it-works" className="rounded-full border border-white/20 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-white/50 hover:bg-white/5">See how it works</a>
            </div>
          </div>

          <div className="landing-reveal landing-delay-3 mt-20 grid max-w-2xl grid-cols-3 border-y border-white/10 py-5 sm:mt-28">
            <div><p className="font-display text-2xl font-semibold">24/7</p><p className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-500">Always open</p></div>
            <div className="border-l border-white/10 pl-5"><p className="font-display text-2xl font-semibold">8.4k<span className="text-orange-300">+</span></p><p className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-500">Active citizens</p></div>
            <div className="border-l border-white/10 pl-5"><p className="font-display text-2xl font-semibold">94<span className="text-orange-300">%</span></p><p className="mt-1 text-[10px] uppercase tracking-[.16em] text-slate-500">Issues resolved</p></div>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 hidden border-t border-white/10 bg-[#07111f]/55 backdrop-blur-md lg:block">
          <div className="mx-auto grid max-w-7xl grid-cols-3 px-10">
            {['Report what matters', 'Track every response', 'Verify the outcome'].map((item, index) => (
              <div key={item} className="group flex items-center gap-4 border-r border-white/10 px-6 py-5 first:pl-0 last:border-0">
                <span className="font-mono text-xs text-orange-300">0{index + 1}</span>
                <span className="text-xs font-semibold text-slate-300 transition group-hover:text-white">{item}</span>
                <Arrow />
              </div>
            ))}
          </div>
        </div>
        <div className="absolute bottom-7 left-1/2 hidden -translate-x-1/2 items-center gap-3 text-[10px] uppercase tracking-[.22em] text-slate-500 md:flex"><span className="h-10 w-px bg-gradient-to-b from-orange-300 to-transparent" /> Scroll to explore</div>
      </section>

      <div className="landing-ticker overflow-hidden border-y border-white/10 bg-[#071421] py-3 text-[10px] font-bold uppercase tracking-[.22em] text-slate-400">
        <div className="landing-ticker-track flex min-w-max gap-12"><span>Built for the everyday</span><span>•</span><span>Made transparent by design</span><span>•</span><span>One report can move a city</span><span>•</span><span>Built for the everyday</span><span>•</span><span>Made transparent by design</span></div>
      </div>

      <section id="how-it-works" data-reveal className={`rr-paper relative bg-[#e8e5df] py-28 text-[#15191c] transition-all duration-1000 sm:py-40 ${visibleSections['how-it-works'] ? 'landing-visible' : 'landing-hidden'}`}>
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="rr-kicker mb-20 flex items-center gap-4 text-[10px] font-bold uppercase tracking-[.28em] text-slate-500"><span className="font-mono text-orange-700">01</span><span className="h-px w-12 bg-orange-400" />The Nivaran method</div>
          <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr] lg:gap-24">
            <div>
              <p className="mb-6 text-xs font-bold uppercase tracking-[.22em] text-orange-700">A simple civic loop</p>
              <h2 className="max-w-md font-serif text-5xl font-normal leading-[.98] tracking-[-.04em] sm:text-7xl">From “someone should” to <span className="text-orange-700">done.</span></h2>
              <p className="mt-8 max-w-md text-sm leading-7 text-slate-600">Good civic systems make it easy to participate—and impossible for important problems to disappear.</p>
              <Link to="/transparency" className="rr-link mt-10 inline-flex items-center gap-3 border-b border-[#15191c] pb-2 text-xs font-bold uppercase tracking-[.16em]">Explore the public ledger <Arrow /></Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {steps.map((step) => (
                <article key={step.number} className="rr-step group border-t border-[#15191c]/25 pt-5">
                  <div className="flex items-start justify-between"><span className="font-mono text-xs text-orange-700">{step.number}</span><span className="text-xl text-orange-700 transition group-hover:translate-x-1">{step.icon}</span></div>
                  <h3 className="mt-16 font-serif text-3xl font-normal">{step.title}</h3>
                  <p className="mt-4 text-sm leading-7 text-slate-600">{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section data-reveal id="pathways" className={`rr-ivory relative bg-[#f6f5f2] py-28 text-[#15191c] transition-all duration-1000 sm:py-40 ${visibleSections.pathways ? 'landing-visible' : 'landing-hidden'}`}>
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mb-14 flex items-end justify-between gap-8">
            <div><p className="mb-5 text-xs font-bold uppercase tracking-[.22em] text-orange-700">Find your starting point</p><h2 className="max-w-2xl font-serif text-5xl font-normal leading-[.98] tracking-[-.04em] sm:text-7xl">There’s a role for<br /><span className="text-slate-400">everyone in the fix.</span></h2></div>
            <div className="hidden gap-2 sm:flex">{pathways.map((pathway, index) => <button key={pathway.eyebrow} type="button" aria-label={`Show ${pathway.eyebrow.toLowerCase()}`} onClick={() => setActivePathway(index)} className={`h-2 rounded-full transition-all ${activePathway === index ? 'w-10 bg-orange-500' : 'w-2 bg-slate-300'}`} />)}</div>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {pathways.map((pathway, index) => (
              <Link to={pathway.link} key={pathway.eyebrow} onMouseEnter={() => setActivePathway(index)} className={`group relative min-h-[410px] overflow-hidden transition duration-700 lg:min-h-[540px] ${activePathway === index ? 'lg:-translate-y-2' : 'opacity-70 hover:opacity-100'}`}>
                <img src={pathway.image} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07111f] via-[#07111f]/25 to-transparent" />
                <div className="relative flex h-full flex-col justify-between p-6 text-white sm:p-8">
                  <div className="flex items-center justify-between"><span className="rounded-full border border-white/30 bg-black/10 px-3 py-1.5 text-[10px] font-bold tracking-[.16em] backdrop-blur">{pathway.eyebrow}</span><span className="text-xl transition group-hover:translate-x-1 group-hover:-translate-y-1"><Arrow /></span></div>
                  <div><h3 className="max-w-xs font-display text-3xl font-semibold leading-tight">{pathway.title}</h3><p className="mt-3 max-w-sm text-sm leading-6 text-slate-300">{pathway.body}</p><span className="mt-6 inline-block border-b border-orange-300 pb-1 text-xs font-bold text-orange-300">{pathway.action}</span></div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section data-reveal id="chapters" className={`relative min-h-[760px] overflow-hidden bg-black transition-all duration-1000 sm:min-h-[880px] ${visibleSections.chapters ? 'landing-visible' : 'landing-hidden'}`}>
        {chapters.map((chapter, index) => (
          <img key={chapter.label} src={chapter.image} alt="" className={`absolute inset-0 h-full w-full object-cover transition-all duration-[1400ms] ${activeChapter === index ? 'scale-100 opacity-100' : 'scale-110 opacity-0'}`} />
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/35 to-black/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
        <div className="relative mx-auto flex min-h-[760px] max-w-7xl flex-col justify-between px-5 py-14 sm:min-h-[880px] sm:px-8 sm:py-20 lg:px-10">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[.25em] text-white/60">
            <span className="flex items-center gap-4"><span className="font-mono text-orange-300">04</span><span className="h-px w-12 bg-orange-300/70" />A civic atelier</span>
            <span className="hidden sm:block">The Nivaran journal · 2026</span>
          </div>
          <div className="grid gap-12 lg:grid-cols-[1fr_280px] lg:items-end">
            <div className="max-w-2xl text-white">
              <p className="mb-5 text-xs font-bold uppercase tracking-[.24em] text-orange-300">{chapters[activeChapter].label}</p>
              <h2 key={chapters[activeChapter].title} className="landing-chapter-title font-serif text-5xl font-normal leading-[.98] tracking-[-.04em] sm:text-7xl lg:text-[6.5rem]">{chapters[activeChapter].title}</h2>
              <p className="mt-7 max-w-md text-sm leading-7 text-white/70 sm:text-base">{chapters[activeChapter].body}</p>
              <Link to="/register" className="mt-9 inline-flex items-center gap-3 border-b border-orange-300 pb-2 text-xs font-bold uppercase tracking-[.16em] text-orange-300 transition hover:border-white hover:text-white">Begin your report <Arrow /></Link>
            </div>
            <div className="border-l border-white/30 pl-5 text-white sm:pl-8">
              <p className="mb-6 text-[10px] uppercase tracking-[.2em] text-white/50">The journey</p>
              <div className="space-y-5">
                {chapters.map((chapter, index) => (
                  <button key={chapter.label} type="button" onClick={() => setActiveChapter(index)} className={`group flex w-full items-center gap-3 text-left text-xs transition ${activeChapter === index ? 'text-white' : 'text-white/40 hover:text-white/70'}`}>
                    <span className={`h-px transition-all ${activeChapter === index ? 'w-8 bg-orange-300' : 'w-4 bg-white/30 group-hover:w-6'}`} />
                    <span>{String(index + 1).padStart(2, '0')} — {chapter.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="impact" data-reveal className={`rr-night relative overflow-hidden bg-[#080a0b] py-28 transition-all duration-1000 sm:py-40 ${visibleSections.impact ? 'landing-visible' : 'landing-hidden'}`}>
        <div className="absolute right-0 top-0 h-full w-1/2 bg-[radial-gradient(circle_at_60%_50%,rgba(43,162,182,.15),transparent_60%)]" />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mb-20 flex items-center gap-4 text-[10px] font-bold uppercase tracking-[.24em] text-white/40"><span className="font-mono text-cyan-300">02</span><span className="h-px w-12 bg-cyan-300/40" />The city, in motion</div>
          <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
            <div><p className="mb-5 text-xs font-bold uppercase tracking-[.22em] text-cyan-300">City pulse · live</p><h2 className="max-w-2xl font-serif text-5xl font-normal leading-[.98] tracking-[-.04em] sm:text-7xl">Every report leaves a <span className="text-cyan-300">signal.</span></h2></div>
            <span className="flex items-center gap-2 pb-2 text-xs font-semibold text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" /> Live network</span>
          </div>
          <div className="mt-16 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
            <div className="relative min-h-[390px] overflow-hidden rounded-3xl border border-white/10 bg-[#071421] p-6 sm:p-8">
              <img src="/ward_radar_hud.jpg" alt="Civic command centre radar" className="absolute inset-0 h-full w-full object-cover opacity-45 mix-blend-screen" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071421] via-[#071421]/50 to-transparent" />
              <div className="relative flex h-full flex-col justify-between">
                <div className="flex justify-between text-xs text-slate-300"><span>METRO GIS MONITOR</span><span className="font-mono text-cyan-300">23:45 IST</span></div>
                <div><div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1.5 text-xs text-cyan-200"><span className="h-1.5 w-1.5 rounded-full bg-cyan-300" /> 28 active incidents</div><p className="max-w-sm font-display text-3xl font-semibold">A clearer view of what your city needs next.</p></div>
              </div>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/[.04] p-6 sm:p-8">
              <div className="flex items-center justify-between border-b border-white/10 pb-5"><p className="text-sm font-semibold">Active reports</p><span className="font-mono text-xs text-slate-500">LAST 24H</span></div>
              <div className="divide-y divide-white/10">
                {liveReports.map((report, index) => (
                  <button type="button" onClick={() => setActiveReport(index)} key={report.id} className={`flex w-full items-start gap-4 py-5 text-left transition ${activeReport === index ? 'opacity-100' : 'opacity-45 hover:opacity-80'}`}>
                    <span className={`mt-1 h-2.5 w-2.5 rounded-full ${report.tone === 'orange' ? 'bg-orange-300' : report.tone === 'cyan' ? 'bg-cyan-300' : 'bg-emerald-300'}`} />
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{report.title}</span><span className="mt-1 block text-xs text-slate-400">{report.location}</span></span>
                    <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-wider text-slate-400">{report.status}</span>
                  </button>
                ))}
              </div>
              <Link to="/register" className="mt-4 flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 text-xs font-bold transition hover:bg-white/10">View all reports <Arrow /></Link>
            </div>
          </div>
        </div>
      </section>

      <section data-reveal id="proof" className={`rr-paper bg-[#e8e5df] py-28 text-[#15191c] transition-all duration-1000 sm:py-40 ${visibleSections.proof ? 'landing-visible' : 'landing-hidden'}`}>
        <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:items-center lg:gap-20 lg:px-10">
          <div className="mb-0 flex items-center gap-4 text-[10px] font-bold uppercase tracking-[.24em] text-slate-500 lg:col-span-2"><span className="font-mono text-orange-700">03</span><span className="h-px w-12 bg-orange-400" />What progress looks like</div>
          <div><p className="mb-5 text-xs font-bold uppercase tracking-[.22em] text-orange-700">Proof over promises</p><h2 className="font-serif text-5xl font-normal leading-[.98] tracking-[-.04em] sm:text-7xl">See the change.<br /><span className="text-slate-500">Feel the trust.</span></h2><p className="mt-8 max-w-md text-sm leading-7 text-slate-600">Every resolved issue is a small but visible contract between a citizen and their city.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="group relative overflow-hidden rounded-3xl sm:col-span-2"><img src="/pothole_before.jpg" alt="A pothole before repair" className="h-64 w-full object-cover grayscale transition duration-700 group-hover:scale-105 sm:h-80" /><div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" /><span className="absolute bottom-5 left-5 rounded-full bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#102136]">Reported · 08:42</span></div>
            <div className="group relative overflow-hidden rounded-3xl"><img src="/pothole_after.jpg" alt="Road repaired after a civic report" className="h-56 w-full object-cover transition duration-700 group-hover:scale-105" /><span className="absolute bottom-4 left-4 rounded-full bg-emerald-300 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#102136]">Resolved · 36h later</span></div>
            <div className="flex min-h-[224px] flex-col justify-between rounded-3xl bg-[#102136] p-6 text-white"><p className="font-display text-5xl font-semibold">36<span className="text-orange-300">h</span></p><p className="max-w-[180px] text-sm leading-6 text-slate-300">Average response time for a verified road issue.</p><span className="text-xs font-bold uppercase tracking-wider text-orange-300">Central zone · Q2</span></div>
          </div>
        </div>
      </section>

      <section className="rr-closing relative overflow-hidden bg-[#bda98d] py-28 text-[#15191c] sm:py-40">
        <div className="absolute -right-20 -top-32 h-96 w-96 rounded-full border border-[#07111f]/10" /><div className="absolute -right-4 -top-16 h-64 w-64 rounded-full border border-[#07111f]/10" />
        <div className="relative mx-auto flex max-w-7xl flex-col justify-between gap-10 px-5 sm:px-8 lg:flex-row lg:items-end lg:px-10">
          <div><p className="mb-6 text-xs font-bold uppercase tracking-[.22em] text-[#15191c]/60">Your city is listening</p><h2 className="max-w-3xl font-serif text-6xl font-normal leading-[.9] tracking-[-.05em] sm:text-8xl">The next fix<br />starts here.</h2></div>
          <Link to="/register" className="rr-dark-link group inline-flex w-fit items-center gap-3 border-b border-[#15191c] pb-3 text-xs font-bold uppercase tracking-[.16em] transition hover:border-white hover:text-white">Create your free account <span className="transition group-hover:translate-x-1"><Arrow /></span></Link>
        </div>
      </section>

      <footer className="bg-[#07111f] px-5 py-10 text-slate-400 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-400 font-display font-bold text-[#07111f]">N</span><span className="font-display font-bold text-white">nivaran<span className="text-orange-300">.</span></span></div>
          <div className="flex gap-6 text-xs"><Link to="/login" className="transition hover:text-white">Sign in</Link><Link to="/register" className="transition hover:text-white">Register</Link><Link to="/transparency" className="transition hover:text-white">Transparency</Link></div>
          <p className="text-xs text-slate-600">Built for better neighbourhoods.</p>
        </div>
      </footer>
    </main>
  )
}
