import { SubNav } from "@/components/shell/sub-nav";
import { ne } from "@/i18n";

/** Sub-navigation shared by the Study centre pages. */
export function StudyNav() {
  return (
    <SubNav
      label={ne.study.subnavLabel}
      items={[
        { href: "/study", label: ne.study.tabPath, exact: true },
        { href: "/study/vocabulary", label: ne.study.tabVocabulary },
        { href: "/study/grammar", label: ne.study.tabGrammar },
        { href: "/study/listening", label: ne.study.tabListening },
        { href: "/study/hangul", label: ne.hangul.title },
      ]}
    />
  );
}
