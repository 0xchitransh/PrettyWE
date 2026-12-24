import type { Metadata } from "next";
import { PageIntro } from "@/components/catalog/catalog-view";
import { AdminClient } from "./admin-client";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export default function AdminPage() {
  return (
    <div className="container-pw py-8">
      <PageIntro eyebrow="Owner" title="Admin" />
      <AdminClient />
    </div>
  );
}
