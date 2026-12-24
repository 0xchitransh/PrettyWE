import type { Metadata } from "next";
import { Suspense } from "react";
import { PageIntro } from "@/components/catalog/catalog-view";
import { Skeleton } from "@/components/ui/primitives";
import { ResetForm } from "./reset-form";
export const metadata: Metadata = { title: "Reset password", robots: { index: false, follow: false } };
// The token is read at request time and never cached.
async function Content({ searchParams }: PageProps<"/account/reset">) {
  const sp = await searchParams;
  return <ResetForm token={typeof sp.token === "string" ? sp.token : ""} />;
}
export default function ResetPage(props: PageProps<"/account/reset">) {
  return (
    <div className="container-pw max-w-xl py-10">
      <PageIntro eyebrow="Your account" title="Choose a new password" />
      <Suspense fallback={<Skeleton className="h-48" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
