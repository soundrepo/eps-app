import { z } from "zod";

/**
 * Official links shown in About. From a later phase these become editable rows (useful_links);
 * this list is the seed. `lastCheckedOn` records when the link was last confirmed reachable —
 * never invent a date. Annual exam dates are deliberately NOT stored anywhere in the app.
 */

const linkSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  owner: z.enum(["nepal_eps", "hrdk"]),
  labelNe: z.string().min(1),
  descriptionNe: z.string().min(1),
  url: z.url().refine((u) => u.startsWith("https://"), "official links must use https"),
  lastCheckedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

export type OfficialLink = z.infer<typeof linkSchema>;

const rawLinks: OfficialLink[] = [
  {
    id: "eps-nepal",
    owner: "nepal_eps",
    labelNe: "EPS कोरिया शाखा, नेपाल",
    descriptionNe: "नेपालमा EPS-TOPIK दर्ता, परीक्षा तालिका र नतिजाका आधिकारिक सूचनाहरू।",
    url: "https://www.epsnepal.gov.np/",
    lastCheckedOn: "2026-11-22",
  },
  {
    id: "hrdk-test-structure",
    owner: "hrdk",
    labelNe: "HRD Korea — EPS-TOPIK परीक्षा संरचना",
    descriptionNe: "प्रश्न सङ्ख्या, अङ्क र समयसीमाको आधिकारिक विवरण।",
    url: "https://epstopik.hrdkorea.or.kr/epstopik/abot/exam/selectTopikDesc.do?lang=en",
    lastCheckedOn: "2026-11-22",
  },
  {
    id: "hrdk-question-types",
    owner: "hrdk",
    labelNe: "HRD Korea — परीक्षाका प्रश्न प्रकार",
    descriptionNe: "पढाइ र सुनाइमा मूल्याङ्कन हुने क्षेत्रहरू।",
    url: "https://epstopik.hrdkorea.or.kr/epstopik/abot/exam/selectStandardDesc.do?lang=en",
    lastCheckedOn: "2026-11-22",
  },
  {
    id: "hrdk-textbook",
    owner: "hrdk",
    labelNe: "HRD Korea — मानक पाठ्यपुस्तक र अडियो",
    descriptionNe: "२०२४ को परिमार्जित मानक पाठ्यपुस्तक र सुनाइ अडियो डाउनलोड।",
    url: "https://epstopik.hrdkorea.or.kr/epstopik/book/std/standardBookList.do?lang=en",
    lastCheckedOn: "2026-11-22",
  },
  {
    id: "hrdk-sample-questions",
    owner: "hrdk",
    labelNe: "HRD Korea — सार्वजनिक नमुना प्रश्न",
    descriptionNe: "प्रश्नको प्रकार र स्तर बुझ्नका लागि; वास्तविक परीक्षाका प्रश्न होइनन्।",
    url: "https://epstopik.hrdkorea.or.kr/epstopik/book/pub/publicbookDesc.do?lang=en",
    lastCheckedOn: "2026-11-22",
  },
];

export const OFFICIAL_LINKS: readonly OfficialLink[] = z.array(linkSchema).parse(rawLinks);
