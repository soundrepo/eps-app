import { SubNav } from "@/components/shell/sub-nav";
import { ne } from "@/i18n";

export function RevisionNav() {
  return (
    <SubNav
      label={ne.revision.subnavLabel}
      items={[
        { href: "/revision", label: ne.revision.tabHub, exact: true },
        { href: "/revision/flashcards", label: ne.revision.tabFlashcards },
        { href: "/revision/lists", label: ne.revision.tabLists },
        { href: "/revision/games", label: ne.games.title },
      ]}
    />
  );
}
