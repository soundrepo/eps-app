import { CloudOff } from "lucide-react";
import type { Metadata } from "next";
import { RetryButton, SavedLessonsList } from "@/components/pwa/offline";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ne } from "@/i18n";

export const metadata: Metadata = { title: ne.offline.pageTitle };

/**
 * Static fallback the service worker shows when a page isn't saved and there is no connection.
 * It reads no learner data, so it can be cached safely; the saved-lesson list comes from this
 * browser's own cache.
 */
export default function OfflinePage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-2">
            <CloudOff aria-hidden="true" className="size-4" />
            {ne.offline.pageTitle}
          </span>
        }
        title={ne.offline.pageHeading}
        description={ne.offline.pageBody}
        actions={<RetryButton />}
      />
      <div className="flex flex-col gap-6">
        <Card aria-labelledby="offline-saved-title">
          <CardHeader>
            <CardTitle id="offline-saved-title">{ne.offline.savedHeading}</CardTitle>
          </CardHeader>
          <SavedLessonsList />
        </Card>
        <Card aria-labelledby="offline-works-title">
          <CardHeader>
            <CardTitle id="offline-works-title">{ne.offline.whatWorksHeading}</CardTitle>
            <CardDescription>{ne.offline.whatWorks}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    </>
  );
}
