import { SearchEngineAgent } from "./search-agent.js";

interface SpecialistDefinition {
  key: string;
  name: string;
}

const SPECIALISTS: SpecialistDefinition[] = [
  { key: "kenya_employer_search", name: "Kenya Employer Discovery Agent" },
  { key: "kenya_government_search", name: "Kenya National Government Jobs Agent" },
  { key: "kenya_county_search", name: "Kenya County Government Jobs Agent" },
  { key: "kenya_ngo_search", name: "Kenya NGO and Development Jobs Agent" },
  { key: "africa_ngo_search", name: "Africa NGO and Development Jobs Agent" },
  { key: "kenya_university_search", name: "Kenya University and Research Jobs Agent" },
  { key: "africa_employer_search", name: "African Employer Discovery Agent" },
  { key: "africa_remote_search", name: "Africa Remote Jobs Agent" },
  { key: "global_remote_africa_search", name: "Global Remote Africa Eligibility Agent" },
  { key: "new_employer_signal_search", name: "New Employer Signal Agent" },
  { key: "career_page_locator_search", name: "Career Page Locator Agent" },
  { key: "ats_board_discovery_search", name: "ATS Board Discovery Agent" },
  { key: "public_social_jobs_search", name: "Public Social Jobs Signal Agent" },
  { key: "kenya_graduate_jobs_search", name: "Kenya Graduate and Entry Level Jobs Agent" },
];

/**
 * Each instance owns a narrow search remit and its own persisted query set.
 * Search results still flow through the shared browse, extraction, dedup,
 * eligibility, and promotion pipeline.
 */
export const SPECIALIST_SEARCH_AGENT_CLASSES = SPECIALISTS.map(
  ({ key, name }) =>
    class extends SearchEngineAgent {
      readonly key = key;
      readonly name = name;
      readonly kind = "specialist_search";
      readonly scheduleIntervalMinutes = 30;
    },
);
