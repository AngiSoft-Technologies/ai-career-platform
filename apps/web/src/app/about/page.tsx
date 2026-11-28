import ClientPage from "./client-page";
import { metadata } from "./page-metadata";
import {
  JsonLd,
  breadcrumbSchema,
  organizationSchema,
  webPageSchema,
} from "@/components/seo/json-ld";

export { metadata };

export default function Page() {
  return (
    <>
      <JsonLd
        data={[
          webPageSchema({
            name: "The story behind MboQara",
            description:
              "After losing track of job applications following graduation from Kabarak University, Silas built an Excel tracker that inspired MboQara at AngiSoft Technologies in Kenya.",
            path: "/about",
            type: "AboutPage",
          }),
          organizationSchema(),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "About", path: "/about" },
          ]),
        ]}
      />
      <ClientPage />
    </>
  );
}
