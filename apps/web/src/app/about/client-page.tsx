import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { MarketingLayout } from "@/components/marketing/layout";

const CDN = "https://cdn1.angisoft.co.ke/mboqara/images/mboqara/about";

const chapters = [
  {
    number: "01",
    title: "The search after Kabarak",
    body: (
      <>
        <p>
          After graduating from Kabarak University, I began looking for work. I
          searched hundreds of companies around the world and tried freelancing
          platforms, hoping to find a well-paying opportunity. The search was
          exhausting, and I was not getting the results I needed.
        </p>
        <p>
          I applied to so many places that I sometimes lost track of where I had
          sent my applications. Then a company would call to invite me to an
          interview. I would ask, “Who are you?” I thought it might be a scam.
          When they named the company, I sometimes told them I had never applied
          there. I had applied; I had simply forgotten.
        </p>
      </>
    ),
  },
  {
    number: "02",
    title: "It started in a spreadsheet",
    body: (
      <>
        <p>
          I first built an Excel application tracker so I could remember each
          role, employer, application date, and follow-up. It helped with one
          part of the problem, but the rest of the process was still scattered.
        </p>
        <p>
          I had seen international websites that handled parts of a job search,
          but I still had to find roles, write or tailor my résumé with tools
          such as Resumonk, and then apply manually on another site. I wanted a
          more connected experience, from discovering an opportunity to keeping
          track of the application.
        </p>
      </>
    ),
  },
  {
    number: "03",
    title: "Turning a personal tool into MboQara",
    body: (
      <>
        <p>
          That idea became MboQara: one place to discover opportunities, make
          sense of how they fit, prepare application materials, and keep the
          search organised. The goal is to reduce the busywork and missed
          follow-ups that made my own search harder.
        </p>
        <p>
          I am building it as a software developer at AngiSoft Technologies.
          What began as a solution to a problem I lived through is becoming a
          product I hope can help other people navigate their own job searches
          with more clarity and control.
        </p>
      </>
    ),
  },
];

export default function AboutPage() {
  return (
    <MarketingLayout>
      <>
        <section className="mk-section pt-12 sm:pt-16 lg:pt-24" aria-labelledby="about-title">
          <div className="mk-container">
            <div className="grid items-center gap-10 lg:grid-cols-[1fr_0.78fr] lg:gap-16">
              <div className="max-w-[45rem]">
                <p className="mk-eyebrow mk-eyebrow--signal">The story behind MboQara</p>
                <h1 id="about-title" className="mk-display mt-5">
                  I built the tool I needed when I was looking for work.
                </h1>
                <p className="mk-lede mt-6 max-w-prose-wide">
                  MboQara began with a difficult job search after university, a
                  spreadsheet, and a simple question: what if the steps of
                  finding and managing work opportunities lived in one place?
                </p>
                <a
                  href="#my-story"
                  className="mk-btn mk-btn--signal mk-btn--lg mt-7"
                >
                  Read my story <ArrowRight className="mk-btn__icon" aria-hidden="true" />
                </a>
              </div>

              <figure className="m-0">
                <div className="relative overflow-hidden rounded-[var(--mk-radius-lg)] border border-hairline bg-surface-soft">
                  <Image
                    src={`${CDN}/silas-angisoft.jpeg`}
                    alt="Silas, software developer at AngiSoft Technologies"
                    width={853}
                    height={1280}
                    priority
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    className="aspect-[4/5] w-full object-cover object-top"
                  />
                </div>
                <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-text-muted">
                  <span>
                    <strong className="text-text">Silas</strong> · Software developer,
                    AngiSoft Technologies
                  </span>
                  <span>Nairobi, Kenya</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section id="my-story" className="mk-section" aria-labelledby="story-title">
          <div className="mk-container">
            <div className="grid gap-12 lg:grid-cols-[0.62fr_1.38fr] lg:gap-20">
              <header className="max-w-sm">
                <p className="mk-eyebrow mk-eyebrow--insight">From experience to an idea</p>
                <h2 id="story-title" className="mk-display mk-display--sm mt-4">
                  A job search should not depend on remembering every tab.
                </h2>
                <p className="mt-5 text-base leading-7 text-text-soft">
                  This is the personal experience that set MboQara in motion.
                </p>
              </header>

              <ol className="m-0 list-none border-l border-hairline p-0">
                {chapters.map((chapter) => (
                  <li key={chapter.number} className="relative pb-10 pl-7 last:pb-0 sm:pl-10">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[1px] top-1 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-signal"
                    />
                    <p className="m-0 text-sm font-semibold text-signal">{chapter.number}</p>
                    <h3 className="mt-2 text-xl font-bold tracking-tight text-text sm:text-2xl">
                      {chapter.title}
                    </h3>
                    <div className="mt-4 max-w-prose-wide space-y-4 text-[1rem] leading-8 text-text-soft">
                      {chapter.body}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="mk-statement" aria-label="Why we are building MboQara">
          <div className="mk-container">
            <p className="mk-statement__text">
              Opportunity should be easier to find, understand, and follow through on.
            </p>
          </div>
        </section>

        <section className="mk-section" aria-labelledby="mission-title">
          <div className="mk-container">
            <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
              <div>
                <p className="mk-eyebrow mk-eyebrow--signal">Built in Kenya, with Africa in mind</p>
                <h2 id="mission-title" className="mk-display mk-display--sm mt-4">
                  More visibility for African talent and opportunity.
                </h2>
              </div>
              <div className="max-w-prose-wide space-y-5 text-base leading-8 text-text-soft">
                <p>
                  AngiSoft believes technology can make practical tools more
                  accessible to people facing real barriers. MboQara is being
                  built and tested in Kenya, with African job seekers at the
                  centre of its priorities.
                </p>
                <p>
                  That means working to surface opportunities across African
                  countries and make remote-work location and eligibility clearer
                  when employers state them. A “remote” label alone is not enough:
                  people need to know whether a role is open to applicants where
                  they live. Coverage is a work in progress, and we intend to keep
                  expanding it responsibly.
                </p>
                <p>
                  Our hope is that MboQara helps people spend less time losing
                  track of applications and more time pursuing roles that are
                  genuinely open to them.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mk-section pt-0" aria-labelledby="angisoft-title">
          <div className="mk-container">
            <div className="grid overflow-hidden rounded-[var(--mk-radius-lg)] border border-hairline bg-surface-soft lg:grid-cols-[1fr_1.1fr]">
              <div className="flex min-h-64 items-center justify-center bg-[#020a1d] p-8 sm:p-12">
                <Image
                  src={`${CDN}/angisoft-dark-background.png`}
                  alt="AngiSoft Technologies — Innovate, Build, Empower"
                  width={1983}
                  height={793}
                  sizes="(max-width: 1024px) 90vw, 40vw"
                  className="h-auto w-full max-w-md"
                />
              </div>
              <div className="flex flex-col items-start justify-center p-7 sm:p-10 lg:p-14">
                <p className="mk-eyebrow mk-eyebrow--insight">The team behind the product</p>
                <h2 id="angisoft-title" className="mk-display mk-display--sm mt-4">
                  Need a website, mobile app, or software system?
                </h2>
                <p className="mt-5 max-w-prose-wide text-base leading-8 text-text-soft">
                  AngiSoft Technologies also works with organisations and founders
                  to design and build websites, mobile applications, and custom
                  software systems. If you have a product idea or a process that
                  needs a better digital tool, let’s talk about what you need.
                </p>
                <Link href="/contact" className="mk-btn mk-btn--ghost mk-btn--lg mt-7">
                  Discuss a project <ArrowUpRight className="mk-btn__icon" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="mk-section pt-0" aria-label="Get started with MboQara">
          <div className="mk-container">
            <div className="flex flex-col items-start justify-between gap-6 border-t border-hairline pt-8 sm:flex-row sm:items-center">
              <div>
                <h2 className="m-0 text-2xl font-bold tracking-tight text-text">
                  Start bringing your search together.
                </h2>
                <p className="mb-0 mt-2 max-w-prose-wide text-text-soft">
                  Build your profile and keep your opportunities and applications organised.
                </p>
              </div>
              <Link href="/signup" className="mk-btn mk-btn--signal mk-btn--lg shrink-0">
                Create your profile <ArrowRight className="mk-btn__icon" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </>
    </MarketingLayout>
  );
}
