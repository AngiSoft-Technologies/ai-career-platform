import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Banknote,
  BriefcaseBusiness,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { CompanyMark } from "@/components/app-art";
import { MarketingLayout } from "@/components/marketing/layout";
import {
  JsonLd,
  breadcrumbSchema,
  itemListSchema,
  webPageSchema,
} from "@/components/seo/json-ld";
import { formatDate, formatSalary, titleCase } from "@/lib/format";
import { fetchPublicOpportunityPage } from "@/lib/server-content";
import { pageMetadata } from "@/lib/seo";
import type { FeaturedJob } from "@/lib/types";

export const revalidate = 30;

const PAGE_SIZE = 12;
const PAGE_PATH = "/opportunities";

export const metadata = pageMetadata({
  title: "Opportunities — read live roles before you sign up",
  description:
    "Find jobs in Kenya, across Africa and remotely. Filter by role, country and work arrangement, then read every posting in full before creating an account.",
  path: PAGE_PATH,
  keywords: [
    "live jobs Kenya",
    "browse opportunities Africa",
    "remote jobs Africa",
    "job descriptions before signup",
  ],
});

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function cleanText(value: string | undefined, maxLength: number): string | undefined {
  const clean = value?.trim().slice(0, maxLength);
  return clean || undefined;
}

function positiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0
    ? Math.min(parsed, Math.floor(1_000_000 / PAGE_SIZE) + 1)
    : fallback;
}

function roleLocation(job: FeaturedJob): string {
  return [job.city, job.country].filter(Boolean).join(", ") || "Location not stated";
}

function catalogueHref(
  page: number,
  filters: { q?: string; country?: string; workMode?: string; employmentType?: string },
): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.country) params.set("country", filters.country);
  if (filters.workMode) params.set("workMode", filters.workMode);
  if (filters.employmentType) params.set("employmentType", filters.employmentType);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${PAGE_PATH}?${query}` : PAGE_PATH;
}

function PageLink({
  page,
  currentPage,
  filters,
}: {
  page: number;
  currentPage: number;
  filters: { q?: string; country?: string; workMode?: string; employmentType?: string };
}) {
  return (
    <Link
      href={catalogueHref(page, filters)}
      prefetch={false}
      aria-current={page === currentPage ? "page" : undefined}
      className={`op-page-number${page === currentPage ? " is-current" : ""}`}
    >
      {page}
    </Link>
  );
}

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const raw = await searchParams;
  const filters = {
    q: cleanText(first(raw.q), 120),
    country: cleanText(first(raw.country), 100),
    workMode: ["onsite", "hybrid", "remote"].includes(first(raw.workMode) ?? "")
      ? first(raw.workMode)
      : undefined,
    employmentType: [
      "full_time",
      "part_time",
      "contract",
      "internship",
      "trainee",
      "industrial_attachment",
      "freelance",
    ].includes(first(raw.employmentType) ?? "")
      ? first(raw.employmentType)
      : undefined,
  };
  const page = positiveInteger(first(raw.page), 1);
  const feed = await fetchPublicOpportunityPage({ ...filters, page, pageSize: PAGE_SIZE });
  const jobs = feed?.jobs ?? [];
  const total = feed?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (feed && page > pageCount) {
    redirect(catalogueHref(pageCount, filters));
  }
  const firstResult = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(page * PAGE_SIZE, total);
  const visiblePages = Array.from(
    new Set([1, pageCount, page - 2, page - 1, page, page + 1, page + 2]),
  )
    .filter((number) => number >= 1 && number <= pageCount)
    .sort((left, right) => left - right);
  const hasFilters = Boolean(
    filters.q || filters.country || filters.workMode || filters.employmentType,
  );

  return (
    <MarketingLayout>
      <JsonLd
        data={[
          webPageSchema({
            name: "Opportunities — MboQara",
            description:
              "Find jobs in Kenya, Africa and worldwide, then read the full role before signing up.",
            path: PAGE_PATH,
            type: "CollectionPage",
          }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Opportunities", path: PAGE_PATH },
          ]),
          ...(jobs.length
            ? [
                itemListSchema({
                  name: "Live opportunities on MboQara",
                  items: jobs.map((job) => ({
                    name: job.title,
                    description: `${job.company} · ${roleLocation(job)} · ${titleCase(job.workMode)}`,
                    url: `/opportunities/${encodeURIComponent(job.id)}`,
                  })),
                }),
              ]
            : []),
        ]}
      />

      <section className="op-discovery-hero" aria-labelledby="op-hero-title">
        <div className="mk-container op-discovery-hero__inner">
          <div className="op-discovery-hero__copy">
            <span className="mk-eyebrow mk-eyebrow--signal">
              <span className="mk-eyebrow__rule" aria-hidden="true" />
              Work across Kenya, Africa and beyond
            </span>
            <h1 id="op-hero-title" className="mk-display">
              Find a role worth your next application.
            </h1>
            <p className="mk-lede">
              Search real openings, check where you can work, and read the full
              employer description before you decide.
            </p>
            <a href="#live-roles" className="mk-btn mk-btn--signal mk-btn--lg">
              Explore {total.toLocaleString()} live roles
              <ArrowDown aria-hidden="true" size={17} />
            </a>
            <ul className="op-discovery-hero__signals" aria-label="What you can check">
              <li><MapPin aria-hidden="true" size={16} /> Kenya-first results</li>
              <li><Sparkles aria-hidden="true" size={16} /> Remote and hybrid roles</li>
              <li><Banknote aria-hidden="true" size={16} /> Pay when employers share it</li>
            </ul>
          </div>
          <figure className="op-discovery-visual">
            <Image
              src="https://cdn1.angisoft.co.ke/mboqara/images/mboqara/career-fair.webp"
              alt="A job seeker speaking with a photographer at a career event"
              fill
              priority
              sizes="(max-width: 760px) 100vw, 46vw"
              className="op-discovery-visual__image"
            />
            <figcaption className="op-discovery-visual__caption">
              <span className="op-discovery-visual__icon"><BriefcaseBusiness aria-hidden="true" size={17} /></span>
              <span><strong>Read the whole role.</strong><small>Decide before you apply.</small></span>
              <span className="op-discovery-visual__count">{total.toLocaleString()} <small>open</small></span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="op-list-section op-catalogue" id="live-roles" aria-labelledby="op-list-title">
        <div className="mk-container">
          <header className="op-catalogue__heading">
            <div>
              <span className="mk-eyebrow mk-eyebrow--verified">
                <span className="mk-eyebrow__rule" aria-hidden="true" />
                The live board
              </span>
              <h2 id="op-list-title" className="mk-section-heading">Your next opportunity starts here.</h2>
              <p className="mk-lede">Narrow the list by role, location, and how you want to work.</p>
            </div>
            <div className="op-catalogue__scope" aria-label="Catalogue scope">
              <span className="op-catalogue__scope-mark"><MapPin aria-hidden="true" size={17} /></span>
              <span><strong>Kenya + Africa</strong><small>Kenyan and African roles lead</small></span>
            </div>
          </header>

          <search className="op-filter-panel" aria-labelledby="op-filter-title">
            <form action={PAGE_PATH} method="get" className="op-filter-form">
              <h3 id="op-filter-title" className="op-filter-form__title">
                <Search aria-hidden="true" size={18} /> Find matching roles
              </h3>
              <div className="op-filter-form__fields">
                <div className="op-filter-field op-filter-field--query">
                  <label htmlFor="op-query">Role or company</label>
                  <input
                    id="op-query"
                    name="q"
                    type="search"
                    maxLength={120}
                    defaultValue={filters.q ?? ""}
                    placeholder="e.g. software engineer"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                </div>
                <div className="op-filter-field">
                  <label htmlFor="op-country">Country or city</label>
                  <input
                    id="op-country"
                    name="country"
                    type="search"
                    maxLength={100}
                    defaultValue={filters.country ?? ""}
                    placeholder="e.g. Kenya, Nairobi"
                    autoCapitalize="words"
                  />
                </div>
                <div className="op-filter-field">
                  <label htmlFor="op-work-mode">Work arrangement</label>
                  <select id="op-work-mode" name="workMode" defaultValue={filters.workMode ?? ""}>
                    <option value="">Any arrangement</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">On-site</option>
                  </select>
                </div>
                <div className="op-filter-field">
                  <label htmlFor="op-employment-type">Employment type</label>
                  <select id="op-employment-type" name="employmentType" defaultValue={filters.employmentType ?? ""}>
                    <option value="">Any type</option>
                    <option value="full_time">Full-time</option>
                    <option value="part_time">Part-time</option>
                    <option value="contract">Contract</option>
                    <option value="internship">Internship</option>
                    <option value="trainee">Trainee</option>
                    <option value="industrial_attachment">Industrial attachment</option>
                    <option value="freelance">Freelance</option>
                  </select>
                </div>
                <button type="submit" className="mk-btn mk-btn--signal op-filter-submit">
                  Search roles <ArrowRight aria-hidden="true" size={16} />
                </button>
              </div>
            </form>
          </search>

          <div className="op-results-bar" aria-live="polite">
            <p>
              <strong>{total.toLocaleString()}</strong> {total === 1 ? "role" : "roles"}
              {hasFilters ? " match your search" : " available to explore"}
            </p>
            {hasFilters ? (
              <Link href={PAGE_PATH} className="op-clear-filters">
                <ArrowLeft aria-hidden="true" size={14} /> Clear filters
              </Link>
            ) : (
              <span className="op-results-bar__freshness">Kenya and African roles shown first</span>
            )}
          </div>

          {jobs.length ? (
            <ol className="op-role-list" aria-label="Job opportunities">
              {jobs.map((job) => (
                <li key={job.id}>
                  <Link href={`/opportunities/${encodeURIComponent(job.id)}`} className="op-role">
                    <CompanyMark name={job.company} size={48} className="op-role__mark" />
                    <span className="op-role__body">
                      <span className="op-role__company">{job.company}</span>
                      <span className="op-role__title">{job.title}</span>
                      <span className="op-role__meta">
                        <span className="op-role__meta-item"><MapPin aria-hidden="true" size={14} />{roleLocation(job)}</span>
                        <span className="op-role__meta-item"><BriefcaseBusiness aria-hidden="true" size={14} />{titleCase(job.workMode)}</span>
                        {job.employmentType ? <span className="op-role__meta-item">{titleCase(job.employmentType)}</span> : null}
                      </span>
                    </span>
                    <span className="op-role__side">
                      <span className="op-role__salary">{formatSalary(job.salaryMin, job.salaryMax, job.currency)}</span>
                      <span className="op-role__posted"><CalendarDays aria-hidden="true" size={13} /> Posted {formatDate(job.postedAt)}</span>
                      <ArrowRight className="op-role__arrow" aria-hidden="true" size={18} />
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <div className="op-empty op-empty--catalogue">
              <span className="op-empty__visual"><Search aria-hidden="true" size={26} /></span>
              <h3>
                {!feed
                  ? "Live roles could not be loaded."
                  : hasFilters
                    ? "No roles match those filters yet."
                    : "New roles are being added."}
              </h3>
              <p>
                {!feed
                  ? "The opportunity feed did not respond. Try loading it again in a moment."
                  : hasFilters
                    ? "Try a broader title, country, or work arrangement."
                    : "Check back soon for new opportunities across Kenya and Africa."}
              </p>
              {!feed ? (
                <Link href={catalogueHref(page, filters)} className="mk-btn mk-btn--ghost">Try again</Link>
              ) : hasFilters ? (
                <Link href={PAGE_PATH} className="mk-btn mk-btn--ghost">See all live roles</Link>
              ) : null}
            </div>
          )}

          {total > PAGE_SIZE ? (
            <nav className="op-pagination" aria-label="Opportunity pages">
              <p className="op-pagination__summary">
                Showing <strong>{firstResult.toLocaleString()}–{lastResult.toLocaleString()}</strong> of <strong>{total.toLocaleString()}</strong>
              </p>
              <div className="op-pagination__controls">
                {page > 1 ? (
                  <Link href={catalogueHref(page - 1, filters)} prefetch={false} className="op-page-arrow" aria-label="Previous page">
                    <ChevronLeft aria-hidden="true" size={17} /><span>Previous</span>
                  </Link>
                ) : <span className="op-page-arrow is-disabled" aria-disabled="true"><ChevronLeft aria-hidden="true" size={17} /><span>Previous</span></span>}
                <div className="op-pagination__numbers">
                  {visiblePages.map((number, index) => (
                    <span key={number} className="op-pagination__slot">
                      {index > 0 && number - visiblePages[index - 1] > 1 ? <span className="op-page-gap" aria-hidden="true">…</span> : null}
                      <PageLink page={number} currentPage={page} filters={filters} />
                    </span>
                  ))}
                </div>
                {page < pageCount ? (
                  <Link href={catalogueHref(page + 1, filters)} prefetch={false} className="op-page-arrow" aria-label="Next page">
                    <span>Next</span><ChevronRight aria-hidden="true" size={17} />
                  </Link>
                ) : <span className="op-page-arrow is-disabled" aria-disabled="true"><span>Next</span><ChevronRight aria-hidden="true" size={17} /></span>}
              </div>
            </nav>
          ) : total > 0 ? (
            <p className="op-pagination__short-summary">Showing all {total.toLocaleString()} {total === 1 ? "role" : "roles"}</p>
          ) : null}
        </div>
      </section>
    </MarketingLayout>
  );
}
