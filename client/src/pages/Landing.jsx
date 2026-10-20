import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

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

function Arrow() {
  return <span aria-hidden="true">↗</span>
}

export default function Landing() {
  const [scrolled, setScrolled] = useState(false)
  const [activeReport, setActiveReport] = useState(0)
  const [visibleSections, setVisibleSections] = useState({})
  const [theme, setTheme] = useState(() => localStorage.getItem('nivaran_landing_theme') || 'dark')
  const isLight = theme === 'light'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    localStorage.setItem('nivaran_landing_theme', theme)
  }, [theme])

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
    <main className={`landing-page min-h-screen overflow-hidden text-white ${isLight ? 'landing-light' : 'landing-dark'}`}>
      <div className="landing-noise" />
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
            <button type="button" onClick={() => setTheme(isLight ? 'dark' : 'light')} className="landing-theme-toggle" aria-label={`Switch to ${isLight ? 'dark' : 'light'} mode`}>
              <span aria-hidden="true">{isLight ? '☾' : '☼'}</span>
              <span className="hidden sm:inline">{isLight ? 'Dark' : 'Light'}</span>
            </button>
            <Link to="/register" className="rounded-full bg-orange-400 px-4 py-2.5 text-sm font-bold text-[#07111f] transition hover:-translate-y-0.5 hover:bg-orange-300">
              Join Nivaran <Arrow />
            </Link>
          </div>
        </div>
      </header>

      <section id="top" className="landing-hero relative isolate min-h-[820px] overflow-hidden pt-32 lg:min-h-screen">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_22%,rgba(21,113,148,.28),transparent_34%),radial-gradient(circle_at_15%_15%,rgba(245,116,35,.16),transparent_28%)]" />
        <div className="landing-hero-shade absolute inset-0" />
        <div className="landing-grid absolute inset-0 opacity-30" />
        <div className="absolute right-[-10%] top-28 -z-10 h-[560px] w-[560px] rounded-full border border-cyan-300/20 lg:right-[4%]">
          <div className="absolute inset-10 rounded-full border border-cyan-300/20" />
          <div className="absolute inset-24 rounded-full border border-orange-300/20" />
          <div className="landing-orbit absolute inset-0 rounded-full border border-dashed border-cyan-200/20" />
          <span className="absolute left-[9%] top-[31%] h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_20px_8px_rgba(103,232,249,.45)]" />
          <span className="absolute right-[18%] top-[17%] h-2 w-2 rounded-full bg-orange-300 shadow-[0_0_20px_8px_rgba(253,186,116,.4)]" />
        </div>
        <div className="absolute right-[6%] top-44 hidden h-[420px] w-[490px] overflow-hidden rounded-[2rem] border border-white/20 bg-[#081624]/70 shadow-2xl shadow-cyan-950/40 lg:block">
          <img src="/hero_city_grid.jpg" alt="Nivaran city operations grid" className="h-full w-full object-cover opacity-70 mix-blend-screen" />
          <div className="absolute inset-0 bg-gradient-to-tr from-[#07111f] via-transparent to-cyan-300/10" />
          <div className="absolute left-6 top-6 flex items-center gap-2 rounded-full border border-cyan-200/30 bg-[#07111f]/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-200 backdrop-blur">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300" /> City systems online
          </div>
          <div className="absolute bottom-6 left-6 right-6 grid grid-cols-3 gap-2 text-[10px]">
            {signals.map((signal) => <div key={signal.label} className="rounded-xl border border-white/10 bg-[#07111f]/75 p-3 backdrop-blur"><span className={`mb-2 block h-1 w-8 rounded-full ${signal.color}`} /><strong className="block text-lg text-white">{signal.value}</strong><span className="text-slate-500">{signal.label}</span></div>)}
          </div>
        </div>
        <div className="absolute right-[27%] top-[57%] hidden rounded-xl border border-orange-200/30 bg-[#07111f]/90 px-4 py-3 shadow-xl backdrop-blur lg:block">
          <p className="text-[10px] uppercase tracking-widest text-orange-300">Live response</p>
          <p className="mt-1 font-mono text-sm text-white">Crew 05 · 04 min away</p>
        </div>
        <div className="landing-chapter-rail absolute bottom-16 right-6 z-10 hidden flex-col gap-5 text-right lg:flex">
          <span className="landing-chapter-active font-mono text-xs">01 <i /></span>
          <span className="font-mono text-xs">02 <i /></span>
          <span className="font-mono text-xs">03 <i /></span>
          <span className="font-mono text-xs">04 <i /></span>
        </div>
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="max-w-3xl">
            <p className="landing-reveal mb-7 flex items-center gap-3 text-xs font-bold uppercase tracking-[.25em] text-orange-300">
              <span className="h-px w-10 bg-orange-300" /> Civic intelligence, in public
            </p>
            <h1 className="landing-reveal landing-delay-1 max-w-4xl font-display text-5xl font-semibold leading-[.98] tracking-[-.06em] sm:text-7xl lg:text-[6.8rem]">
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
        <div className="landing-hero-footer absolute bottom-7 left-5 right-5 flex items-center justify-between text-[10px] uppercase tracking-[.22em] sm:left-8 sm:right-8 lg:left-10 lg:right-10"><span className="flex items-center gap-3"><span className="h-10 w-px bg-gradient-to-b from-orange-300 to-transparent" /> Scroll to explore</span><span className="hidden font-mono tracking-normal sm:block">NIVARAN / CIVIC OS 01.26</span></div>
      </section>

      <div className="landing-ticker overflow-hidden border-y border-white/10 bg-[#071421] py-3 text-[10px] font-bold uppercase tracking-[.22em] text-slate-400">
        <div className="landing-ticker-track flex min-w-max gap-12"><span>Built for the everyday</span><span>•</span><span>Made transparent by design</span><span>•</span><span>One report can move a city</span><span>•</span><span>Built for the everyday</span><span>•</span><span>Made transparent by design</span></div>
      </div>

      <section id="mission" className="landing-mission relative min-h-[720px] overflow-hidden">
        <img src="/hero_city_grid.jpg" alt="A city operations grid showing civic systems working together" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="landing-mission-shade absolute inset-0" />
        <div className="relative mx-auto flex min-h-[720px] max-w-7xl flex-col justify-between px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[.24em]"><span><b className="mr-4 font-mono text-orange-300">01</b>One shared view</span><span className="hidden sm:block">Civic systems / 24.592° N</span></div>
          <div className="max-w-2xl">
            <p className="mb-6 text-xs font-bold uppercase tracking-[.22em] text-orange-300">The city is a living system</p>
            <h2 className="font-display text-5xl font-semibold leading-[.96] tracking-[-.05em] sm:text-7xl">Make the invisible<br /><span className="text-cyan-200">impossible to ignore.</span></h2>
            <p className="mt-7 max-w-lg text-base leading-7 text-slate-300 sm:text-lg">A beautiful interface for the work that keeps neighbourhoods moving—connecting the people who notice with the teams who can act.</p>
          </div>
          <div className="grid max-w-2xl grid-cols-3 border-t border-white/20 pt-5">
            <div><strong className="font-display text-2xl">01</strong><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-400">Observe</p></div>
            <div><strong className="font-display text-2xl">02</strong><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-400">Coordinate</p></div>
            <div><strong className="font-display text-2xl">03</strong><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-400">Resolve</p></div>
          </div>
        </div>
      </section>

      <section id="how-it-works" data-reveal className={`landing-method relative py-24 transition-all duration-1000 sm:py-32 ${visibleSections['how-it-works'] ? 'landing-visible' : 'landing-hidden'}`}>
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mb-16 flex items-center gap-4 text-[10px] font-bold uppercase tracking-[.24em] text-slate-400"><span className="font-mono text-orange-600">01</span><span className="h-px w-12 bg-orange-300" />The Nivaran method</div>
          <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr] lg:gap-24">
            <div>
              <p className="mb-5 text-xs font-bold uppercase tracking-[.22em] text-orange-600">A simple civic loop</p>
              <h2 className="max-w-md font-display text-4xl font-semibold leading-[1.05] tracking-[-.04em] sm:text-6xl">From “someone should” to <span className="text-orange-600">done.</span></h2>
              <p className="mt-6 max-w-md leading-7 text-slate-600">Good civic systems make it easy to participate—and impossible for important problems to disappear.</p>
              <Link to="/transparency" className="mt-8 inline-flex items-center gap-2 border-b border-[#102136] pb-2 text-sm font-bold">Explore the public ledger <Arrow /></Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {steps.map((step) => (
                <article key={step.number} className="landing-step-card group rounded-2xl border p-5 transition duration-500 hover:-translate-y-2 hover:shadow-xl">
                  <div className="flex items-start justify-between"><span className="font-mono text-xs text-orange-600">{step.number}</span><span className="text-2xl text-orange-600 transition group-hover:rotate-12">{step.icon}</span></div>
                  <h3 className="mt-14 font-display text-2xl font-semibold">{step.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="impact" data-reveal className={`landing-impact relative overflow-hidden py-24 transition-all duration-1000 sm:py-32 ${visibleSections.impact ? 'landing-visible' : 'landing-hidden'}`}>
        <div className="absolute right-0 top-0 h-full w-1/2 bg-[radial-gradient(circle_at_60%_50%,rgba(43,162,182,.15),transparent_60%)]" />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mb-16 flex items-center gap-4 text-[10px] font-bold uppercase tracking-[.24em] text-slate-500"><span className="font-mono text-cyan-300">02</span><span className="h-px w-12 bg-cyan-300/40" />The city, in motion</div>
          <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
            <div><p className="mb-5 text-xs font-bold uppercase tracking-[.22em] text-cyan-300">City pulse · live</p><h2 className="max-w-2xl font-display text-4xl font-semibold leading-tight tracking-[-.04em] sm:text-6xl">Every report leaves a <span className="text-cyan-300">signal.</span></h2></div>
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

      <section data-reveal id="proof" className={`landing-proof py-24 transition-all duration-1000 sm:py-32 ${visibleSections.proof ? 'landing-visible' : 'landing-hidden'}`}>
        <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:items-center lg:gap-20 lg:px-10">
          <div className="mb-0 flex items-center gap-4 text-[10px] font-bold uppercase tracking-[.24em] text-slate-400 lg:col-span-2"><span className="font-mono text-orange-600">03</span><span className="h-px w-12 bg-orange-300" />What progress looks like</div>
          <div><p className="mb-5 text-xs font-bold uppercase tracking-[.22em] text-orange-600">Proof over promises</p><h2 className="font-display text-4xl font-semibold leading-[1.05] tracking-[-.04em] sm:text-6xl">See the change.<br /><span className="text-slate-400">Feel the trust.</span></h2><p className="mt-6 max-w-md leading-7 text-slate-600">Every resolved issue is a small but visible contract between a citizen and their city.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="group relative overflow-hidden rounded-3xl sm:col-span-2"><img src="/pothole_before.jpg" alt="A pothole before repair" className="h-64 w-full object-cover grayscale transition duration-700 group-hover:scale-105 sm:h-80" /><div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" /><span className="absolute bottom-5 left-5 rounded-full bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#102136]">Reported · 08:42</span></div>
            <div className="group relative overflow-hidden rounded-3xl"><img src="/pothole_after.jpg" alt="Road repaired after a civic report" className="h-56 w-full object-cover transition duration-700 group-hover:scale-105" /><span className="absolute bottom-4 left-4 rounded-full bg-emerald-300 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#102136]">Resolved · 36h later</span></div>
            <div className="flex min-h-[224px] flex-col justify-between rounded-3xl bg-[#102136] p-6 text-white"><p className="font-display text-5xl font-semibold">36<span className="text-orange-300">h</span></p><p className="max-w-[180px] text-sm leading-6 text-slate-300">Average response time for a verified road issue.</p><span className="text-xs font-bold uppercase tracking-wider text-orange-300">Central zone · Q2</span></div>
          </div>
        </div>
      </section>

      <section className="landing-cta relative overflow-hidden py-20 sm:py-28">
        <div className="absolute -right-20 -top-32 h-96 w-96 rounded-full border border-[#07111f]/10" /><div className="absolute -right-4 -top-16 h-64 w-64 rounded-full border border-[#07111f]/10" />
        <div className="relative mx-auto flex max-w-7xl flex-col justify-between gap-10 px-5 sm:px-8 lg:flex-row lg:items-end lg:px-10">
          <div><p className="mb-5 text-xs font-bold uppercase tracking-[.22em] text-[#07111f]/60">Your city is listening</p><h2 className="max-w-3xl font-display text-5xl font-semibold leading-[.98] tracking-[-.05em] sm:text-7xl">The next fix<br />starts here.</h2></div>
          <Link to="/register" className="group inline-flex w-fit items-center gap-3 rounded-full bg-[#07111f] px-6 py-4 text-sm font-bold text-white transition hover:-translate-y-1 hover:bg-[#102136]">Create your free account <span className="text-orange-300 transition group-hover:translate-x-1"><Arrow /></span></Link>
        </div>
      </section>

      <footer className="landing-footer px-5 py-10 text-slate-400 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-400 font-display font-bold text-[#07111f]">N</span><span className="font-display font-bold text-white">nivaran<span className="text-orange-300">.</span></span></div>
          <div className="flex gap-6 text-xs"><Link to="/login" className="transition hover:text-white">Sign in</Link><Link to="/register" className="transition hover:text-white">Register</Link><Link to="/transparency" className="transition hover:text-white">Transparency</Link></div>
          <p className="text-xs text-slate-600">Built for better neighbourhoods.</p>
        </div>
      </footer>
    </main>
  )
}
