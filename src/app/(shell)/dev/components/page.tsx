import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComponentGallery } from "@/components/dev/component-gallery";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "UI components (dev)" };

/** Development-only component gallery for visual review. Returns 404 in production builds. */
export default function ComponentGalleryPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <PageHeader eyebrow="Development only" title="UI components" description="Primitives in both themes. Not part of the production app." />
      <ComponentGallery />
    </>
  );
}
