import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, BookOpen, CalendarCheck2, HeartHandshake, ShieldCheck, Sparkles, Users } from 'lucide-react'
import PageHero from '../components/PageHero'
import { Member } from '../data/memberStore'
import { getMembers } from '../data/api'
import { useRefreshOnFocus } from '../data/refresh'

const normalizeRole = (role: string) => role.trim().toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ')

const memberDisplayRank = (role: string) => {
  const normalized = normalizeRole(role)
  if (/\bpresident\b/u.test(normalized) && !/\bvice president\b/u.test(normalized)) return 0
  if (/\bvice president\b/u.test(normalized)) return 1
  if (/\bsecretary\b/u.test(normalized) && !/\bjoint secretary\b/u.test(normalized)) return 2
  if (/\bjoint secretary\b/u.test(normalized)) return 3
  if (/\btreasury\b/u.test(normalized) || /\btreasurer\b/u.test(normalized)) return 4
  if (/\badvisor\b/u.test(normalized)) return 5
  if (/\belder\b/u.test(normalized)) return 6
  if (normalized === 'ydm members' || normalized === 'ydm member' || normalized === 'members' || normalized === 'member') return 7
  if (normalized === 'ydm children' || normalized === 'children') return 8
  return 6.5
}

const pillars = [
  { icon: ShieldCheck, title: 'Leadership Team', text: 'Prayerfully guiding the movement throughout the year.' },
  { icon: BookOpen, title: 'Senior & Junior Youth', text: 'Growing together in Scripture, worship and service.' },
  { icon: HeartHandshake, title: 'YDM Children', text: 'Building a joyful foundation of faith from young age.' },
]

function EmptyMembersShowcase({ year }: { year: string }) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-[2rem] border border-emerald-900/10 bg-gradient-to-b from-[#fffdf8] via-white to-[#f2f8f5] px-6 py-14 shadow-[0_24px_60px_rgba(7,31,25,0.08)] sm:px-10 sm:py-16"
    >
      {/* Subtle decorative corner glow */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#e3bc62]/15 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-600/10 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-[1.5rem] border border-[#e3bc62]/30" />

      <div className="relative mx-auto max-w-3xl text-center">
        {/* Animated fellowship orbital emblem */}
        <div className="relative mx-auto mb-8 flex h-32 w-32 items-center justify-center">
          {/* Outer slow-rotating ring */}
          <motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0 rounded-full border border-dashed border-[#c9a24b]/60"
          >
            <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#e3bc62] shadow-[0_0_12px_rgba(227,188,98,0.85)]" />
            <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-emerald-600/70" />
          </motion.div>

          {/* Soft pulsing inner halo */}
          <motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { scale: [1, 1.12, 1], opacity: [0.45, 0.2, 0.45] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-3 rounded-full bg-gradient-to-br from-emerald-500/20 to-[#e3bc62]/25"
          />

          {/* Center crest */}
          <motion.div
            animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
            className="relative grid h-20 w-20 place-items-center rounded-3xl border border-[#e3bc62]/70 bg-gradient-to-br from-[#071f19] to-[#0f4c3a] text-[#e3bc62] shadow-[0_14px_28px_rgba(7,31,25,0.22)]"
          >
            <Users size={34} strokeWidth={1.8} />
          </motion.div>

          {/* Subtle sparkle accent */}
          <motion.span
            aria-hidden="true"
            animate={reduceMotion ? undefined : { scale: [0.9, 1.15, 0.9], opacity: [0.65, 1, 0.65] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute right-2 top-3 grid h-7 w-7 place-items-center rounded-full border border-[#e3bc62]/60 bg-white text-[#9c761f] shadow-sm"
          >
            <Sparkles size={14} />
          </motion.span>
        </div>

        {/* Status pill */}
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-800">
          <span className="relative flex h-2 w-2">
            {!reduceMotion && (
              <motion.span
                animate={{ scale: [1, 2.1], opacity: [0.75, 0] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                className="absolute inline-flex h-full w-full rounded-full bg-[#d4a93d]"
              />
            )}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#c9972c]" />
          </span>
          YDM Fellowship · {year}
        </div>

        <h2 className="mt-5 font-serif text-3xl font-bold tracking-tight text-[#071f19] sm:text-4xl">
          Our {year} YDM family is coming together
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
          Member profiles are being updated for the new ministry year. Check back soon to meet the young people serving together in faith, worship, and fellowship.
        </p>

        {/* Scripture banner */}
        <blockquote className="mx-auto mt-7 max-w-xl rounded-2xl border-l-4 border-[#e3bc62] bg-emerald-50/75 px-5 py-3.5 text-left font-serif text-sm italic leading-relaxed text-emerald-950">
          “For where two or three are gathered together in my name, there am I in the midst of them.”
          <span className="mt-1 block font-sans text-[11px] font-bold not-italic uppercase tracking-[0.14em] text-emerald-800">
            — Matthew 18:20
          </span>
        </blockquote>

        {/* Three ministry pillars */}
        <div className="mt-9 grid gap-3 text-left sm:grid-cols-3">
          {pillars.map(({ icon: Icon, title, text }, index) => (
            <motion.div
              key={title}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.14 + index * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border border-emerald-900/10 bg-white/90 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#e3bc62]/60 hover:shadow-md"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
                <Icon size={18} />
              </span>
              <h3 className="mt-3 text-sm font-black text-[#071f19]">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{text}</p>
            </motion.div>
          ))}
        </div>

        {/* Helpful navigation actions */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link to="/programs" className="primary-btn">
            Explore programs <ArrowRight size={16} />
          </Link>
          <Link to="/attendance" className="secondary-dark-btn">
            <CalendarCheck2 size={16} /> View attendance
          </Link>
        </div>
      </div>
    </motion.div>
  )
}

export default function Members() {
  const [members, setMembers] = useState<Member[]>([])
  const [loaded, setLoaded] = useState(false)
  const currentYear = String(new Date().getFullYear())

  useRefreshOnFocus(() => {
    void getMembers()
      .then(setMembers)
      .catch(() => undefined)
      .finally(() => setLoaded(true))
  })

  const orderedMembers = useMemo(() => members
    .map((member, index) => ({ member, index }))
    .sort((a, b) => memberDisplayRank(a.member.role) - memberDisplayRank(b.member.role) || a.index - b.index)
    .map(({ member }) => member), [members])

  return (
    <>
      <PageHero
        eyebrow="Our people"
        title="YDM Members"
        description="Meet the young people serving together with different gifts and one purpose — to glorify Christ and strengthen the youth community."
        icon={<Users size={15} />}
      />
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          {!loaded ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading members">
              {[0, 1, 2].map(item => (
                <div key={item} className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
                  <div className="h-52 animate-pulse bg-emerald-950/10" />
                  <div className="space-y-2 p-6">
                    <div className="h-3 w-24 animate-pulse rounded bg-emerald-100" />
                    <div className="h-6 w-40 animate-pulse rounded bg-slate-200" />
                  </div>
                </div>
              ))}
            </div>
          ) : members.length === 0 ? (
            <EmptyMembersShowcase year={currentYear} />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {orderedMembers.map((member) => (
                <article key={member.id} className="soft-card overflow-hidden p-0">
                  <div className="member-photo-panel h-52">
                    {member.photo ? (
                      <img loading="lazy" decoding="async" width="640" height="416" src={member.photo} alt={member.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center text-5xl font-black text-[#e3bc62]">{member.name.slice(0, 2).toUpperCase()}</div>
                    )}
                  </div>
                  <div className="p-6">
                    <p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700">{member.role}</p>
                    <h2 className="member-display-name mt-2 text-2xl font-black">{member.name}</h2>
                  </div>
                </article>
              ))}
            </div>
          )}
          <div className="mt-10 rounded-3xl bg-[#071f19] p-7 text-center text-white">
            <p className="eyebrow text-[#e3bc62]">Join the community</p>
            <p className="mt-2 text-lg font-bold">There is a place for your gifts, your questions and your story.</p>
          </div>
        </div>
      </section>
    </>
  )
}
