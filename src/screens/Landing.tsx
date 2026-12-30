import { ArrowDown, ArrowRight, Mic } from 'lucide-react'

interface LandingProps {
  onStart: () => void
}

const STEPS = [
  {
    lane: 'Lane 1',
    title: 'Build your runner',
    copy: 'Pick a country, a team, a kit, and a specialty. Grow seven core attributes with every race and training week.',
  },
  {
    lane: 'Lane 2',
    title: 'Race a living field',
    copy: 'Real runners from Athletic.net line up beside you. Name tags sit over every rival, the crowd moves, and the announcer calls the race.',
  },
  {
    lane: 'Lane 3',
    title: 'Chase the World Tour',
    copy: 'Travel the globe, collect medals, and climb seven tiers from High School JV to the Olympic final.',
  },
]

export function Landing({ onStart }: LandingProps) {
  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <i /><i /><i /><i />
          </span>
          <span className="brand-type">
            <strong>STRIDE</strong>
            <small>World Tour</small>
          </span>
        </div>
        <span className="landing-nav__note">2026 season · Career running game</span>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-copy">
            <p className="landing-kicker">From the first dual meet to the Olympic final</p>
            <h1 className="landing-title">
              <span>STRIDE</span>
              <span>World Tour</span>
            </h1>
            <p className="landing-lede">
              Build a distance runner. Race real fields of athletes under the floodlights. Chase a career that ends in the history books.
            </p>
            <div className="landing-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
                Create your runner
                <ArrowRight size={20} aria-hidden="true" />
              </button>
              <a className="btn btn-quiet btn-lg" href="#how-it-works">
                How it works
                <ArrowDown size={18} aria-hidden="true" />
              </a>
            </div>
            <dl className="landing-facts">
              <div>
                <dt>7</dt>
                <dd>career tiers, from High School JV to the Olympics</dd>
              </div>
              <div>
                <dt>9</dt>
                <dd>track and cross country events</dd>
              </div>
              <div>
                <dt>Real</dt>
                <dd>fields from Athletic.net performance lists</dd>
              </div>
            </dl>
          </div>

          <div className="landing-stage" aria-label="Night meet preview">
            <div className="stage-frame">
              <svg viewBox="0 0 720 640" role="img" aria-label="A floodlit track stadium with runners crossing the finish line">
                <defs>
                  <radialGradient id="floodA" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#fff2d8" stopOpacity="0.85" />
                    <stop offset="55%" stopColor="#ffd59b" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#ffd59b" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="skyFade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0d2335" />
                    <stop offset="100%" stopColor="#07131f" />
                  </linearGradient>
                  <pattern id="crowdDots" width="16" height="16" patternUnits="userSpaceOnUse">
                    <circle cx="4" cy="5" r="2.6" fill="#f6efe2" opacity="0.65" />
                    <circle cx="12" cy="5" r="2.6" fill="#ef6a3a" opacity="0.75" />
                    <circle cx="8" cy="12" r="2.6" fill="#f2c14e" opacity="0.65" />
                    <circle cx="15" cy="12" r="2" fill="#5ca9e6" opacity="0.6" />
                  </pattern>
                  <clipPath id="stageClip">
                    <rect x="0" y="0" width="720" height="640" rx="26" />
                  </clipPath>
                </defs>

                <g clipPath="url(#stageClip)">
                  <rect width="720" height="640" fill="url(#skyFade)" />

                  {/* Floodlight pools */}
                  <circle cx="116" cy="86" r="220" fill="url(#floodA)" />
                  <circle cx="610" cy="112" r="205" fill="url(#floodA)" />

                  {/* Tower silhouettes */}
                  <g fill="#132a3d">
                    <rect x="104" y="84" width="6" height="180" />
                    <rect x="76" y="76" width="62" height="14" rx="4" />
                    <rect x="604" y="102" width="6" height="160" />
                    <rect x="576" y="96" width="62" height="14" rx="4" />
                  </g>
                  {[86, 100, 114, 127].map((x) => (
                    <rect key={`a${x}`} x={x} y="79" width="9" height="8" rx="2" fill="#fff3da" />
                  ))}
                  {[586, 600, 614, 627].map((x) => (
                    <rect key={`b${x}`} x={x} y="99" width="9" height="8" rx="2" fill="#fff3da" />
                  ))}

                  {/* Bunting */}
                  <path d="M0 150 Q 170 188 360 156 T 720 142" fill="none" stroke="#f6efe2" strokeOpacity="0.45" strokeWidth="1.5" />
                  {Array.from({ length: 15 }).map((_, i) => {
                    const x = 22 + i * 47
                    const y = 158 + Math.sin(i * 0.82) * 14
                    const colors = ['#ef6a3a', '#f2c14e', '#f6efe2', '#5ca9e6', '#3d9d75']
                    return <path key={i} d={`M${x} ${y} l15 2 l-6 15 z`} fill={colors[i % colors.length]} opacity="0.9" />
                  })}

                  {/* Grandstand ribbons */}
                  <path d="M-20 270 Q 360 88 740 270 L740 372 Q 360 188 -20 372 Z" fill="#10263a" />
                  <path d="M-20 300 Q 360 118 740 300 L740 366 Q 360 180 -20 366 Z" fill="url(#crowdDots)" opacity="0.95" />
                  <path d="M-20 270 Q 360 88 740 270" fill="none" stroke="#ef6a3a" strokeWidth="5" strokeOpacity="0.9" />
                  {Array.from({ length: 9 }).map((_, i) => (
                    <rect key={i} x={56 + i * 72} y={188 + Math.abs(i - 4) * 14} width="34" height="4" rx="2" fill="#fff1d6" opacity="0.7" transform={`rotate(${(i - 4) * 5} ${56 + i * 72} ${188 + Math.abs(i - 4) * 14})`} />
                  ))}

                  {/* Stadium ground and track */}
                  <rect y="362" width="720" height="300" fill="#0a1a28" />
                  <g transform="rotate(-9 360 420)">
                    <ellipse cx="360" cy="426" rx="344" ry="185" fill="#c55530" />
                    <ellipse cx="360" cy="426" rx="344" ry="185" fill="none" stroke="#f6efe2" strokeOpacity="0.88" strokeWidth="3" />
                    <ellipse cx="360" cy="426" rx="304" ry="158" fill="none" stroke="#f6efe2" strokeOpacity="0.62" strokeWidth="2" />
                    <ellipse cx="360" cy="426" rx="264" ry="132" fill="none" stroke="#f6efe2" strokeOpacity="0.62" strokeWidth="2" />
                    <ellipse cx="360" cy="426" rx="224" ry="106" fill="#2f8555" />
                    <ellipse cx="360" cy="426" rx="224" ry="106" fill="none" stroke="#f6efe2" strokeOpacity="0.8" strokeWidth="2.5" />
                    <ellipse cx="360" cy="426" rx="170" ry="76" fill="none" stroke="#f6efe2" strokeOpacity="0.2" strokeWidth="2" strokeDasharray="4 10" />

                    {/* Finish line checkers */}
                    <g transform="translate(566 268) rotate(4)">
                      {Array.from({ length: 12 }).map((_, i) => (
                        <rect key={i} x="0" y={i * 22} width="20" height="22" fill={i % 2 === 0 ? '#f6efe2' : '#0b1a28'} />
                      ))}
                    </g>

                    {/* Lane numbers */}
                    <g fill="#f6efe2" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="26" opacity="0.9">
                      <text x="176" y="562">4</text>
                      <text x="266" y="590">5</text>
                      <text x="360" y="608">6</text>
                    </g>

                    {/* Three stylized runners */}
                    <g transform="translate(232 470)">
                      <circle cx="0" cy="-49" r="9" fill="#f2c9a5" />
                      <path d="M-9 -38 L8 -30 L5 1 L-5 -4 Z" fill="#ef6a3a" />
                      <path d="M-4 0 L-19 26 M4 2 L19 18" stroke="#f2c9a5" strokeWidth="7" strokeLinecap="round" />
                      <path d="M-4 -34 L-24 -18 M6 -31 L25 -42" stroke="#f2c9a5" strokeWidth="5.5" strokeLinecap="round" />
                    </g>
                    <g transform="translate(306 486) scale(1.08)">
                      <circle cx="0" cy="-49" r="9" fill="#9f6947" />
                      <path d="M-9 -38 L8 -30 L5 1 L-5 -4 Z" fill="#f6efe2" />
                      <path d="M-4 0 L-21 18 M4 2 L16 28" stroke="#9f6947" strokeWidth="7" strokeLinecap="round" />
                      <path d="M-4 -34 L-22 -44 M6 -31 L24 -14" stroke="#9f6947" strokeWidth="5.5" strokeLinecap="round" />
                    </g>
                    <g transform="translate(382 492) scale(1.12)">
                      <circle cx="0" cy="-49" r="9" fill="#d79f70" />
                      <path d="M-9 -38 L8 -30 L5 1 L-5 -4 Z" fill="#f2c14e" />
                      <path d="M-4 0 L-20 22 M4 2 L21 14" stroke="#d79f70" strokeWidth="7" strokeLinecap="round" />
                      <path d="M-4 -34 L-26 -26 M6 -31 L24 -46" stroke="#d79f70" strokeWidth="5.5" strokeLinecap="round" />
                    </g>
                  </g>

                  {/* Bottom fade for overlay cards */}
                  <rect y="480" width="720" height="160" fill="#07131f" opacity="0.55" />
                </g>
              </svg>

              <div className="stage-card">
                <span className="stage-card__label">Tonight’s feature</span>
                <strong>World Championships · 1500 m</strong>
                <span>Faith Kipyegon · Gudaf Tsegay · Jessica Hull</span>
              </div>
              <div className="stage-announcer">
                <span className="stage-announcer__icon" aria-hidden="true"><Mic size={15} /></span>
                <p>
                  <small>Track announcer</small>
                  “There’s the bell! Faith Kipyegon leads, with Jessica Hull giving chase — one lap to go!”
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="landing-how" aria-labelledby="how-title">
          <div className="landing-how__head">
            <p className="meta-line">How it works</p>
            <h2 id="how-title">One career. Three lanes.</h2>
          </div>
          <div className="landing-lanes">
            {STEPS.map((step) => (
              <article key={step.lane} className="landing-lane">
                <span className="landing-lane__tag">{step.lane}</span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </article>
            ))}
          </div>
          <div className="landing-how__cta">
            <p>Your first meet is a home cross country race. Your first field is real.</p>
            <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
              Start a career
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      <footer className="landing-foot">
        <span>STRIDE: World Tour</span>
        <span>Fields verified on Athletic.net · Performance lists from the 2024–2026 seasons</span>
      </footer>
    </div>
  )
}
