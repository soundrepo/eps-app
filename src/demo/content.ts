/**
 * DEMO CONTENT — original sample material written for this app to show the screen designs.
 * It is NOT taken from the user's textbook and is never presented as such: every screen that
 * shows it carries a "डेमो" badge and banner, and nothing here has a textbook source reference.
 * From Phase 3 the same records are seeded with origin = "demo" and can be removed in Settings.
 */
import type {
  DialogueView as DialogueViewFull,
  ExpressionView,
  GrammarPatternView as GrammarPatternViewFull,
  InfoNoteView,
  LessonSummaryView,
  LessonView as LessonViewFull,
  TopicView,
  VocabItemView as VocabItemViewFull,
} from "@/domain/views/content";

type VocabItemView = Omit<VocabItemViewFull, "origin">;
type GrammarPatternView = Omit<GrammarPatternViewFull, "origin">;
type DialogueView = Omit<DialogueViewFull, "origin">;
type LessonView = Omit<LessonViewFull, "origin" | "vocabulary" | "grammar" | "dialogues"> & {
  vocabulary: readonly VocabItemView[];
  grammar: readonly GrammarPatternView[];
  dialogues: readonly DialogueView[];
};
interface LearningPartView {
  key: LessonSummaryView["part"];
  lessons: readonly LessonSummaryView[];
}

export const DEMO_TOPICS: readonly TopicView[] = [
  { id: "greeting", labelNe: "अभिवादन र परिचय" },
  { id: "work", labelNe: "काम र कार्यस्थल" },
  { id: "safety", labelNe: "सुरक्षा" },
  { id: "daily", labelNe: "दैनिक जीवन" },
  { id: "time", labelNe: "समय र अङ्क" },
];

const v = (
  id: string,
  hangul: string,
  meaningNe: string,
  partOfSpeech: VocabItemView["partOfSpeech"],
  topicId: string,
  exampleKo: string,
  exampleNe: string,
): VocabItemView => ({ id, hangul, meaningNe, partOfSpeech, topicId, exampleKo, exampleNe, source: null });

export const DEMO_VOCABULARY: readonly VocabItemView[] = [
  v("demo-v01", "안녕하세요", "नमस्ते (भेट हुँदा)", "expression", "greeting", "안녕하세요? 만나서 반갑습니다.", "नमस्ते! तपाईंलाई भेटेर खुसी लाग्यो।"),
  v("demo-v02", "이름", "नाम", "noun", "greeting", "제 이름은 비나예요.", "मेरो नाम बिना हो।"),
  v("demo-v03", "나라", "देश", "noun", "greeting", "어느 나라에서 왔어요?", "तपाईं कुन देशबाट आउनुभएको हो?"),
  v("demo-v04", "네팔", "नेपाल", "noun", "greeting", "저는 네팔에서 왔어요.", "म नेपालबाट आएको हुँ।"),
  v("demo-v05", "학생", "विद्यार्थी", "noun", "greeting", "저는 한국어 학생이에요.", "म कोरियाली भाषाको विद्यार्थी हुँ।"),
  v("demo-v06", "감사합니다", "धन्यवाद", "expression", "greeting", "도와주셔서 감사합니다.", "सहयोग गर्नुभएकोमा धन्यवाद।"),
  v("demo-v07", "근로자", "कामदार, श्रमिक", "noun", "work", "이 공장에는 외국인 근로자가 많아요.", "यो कारखानामा विदेशी कामदार धेरै छन्।"),
  v("demo-v08", "공장", "कारखाना", "noun", "work", "공장은 아침 여덟 시에 시작해요.", "कारखाना बिहान आठ बजे सुरु हुन्छ।"),
  v("demo-v09", "동료", "सहकर्मी", "noun", "work", "동료와 같이 점심을 먹어요.", "सहकर्मीसँगै दिउँसोको खाना खान्छु।"),
  v("demo-v10", "반장", "टोली नाइके (सुपरभाइजर)", "noun", "work", "반장님에게 먼저 물어보세요.", "पहिले टोली नाइकेलाई सोध्नुहोस्।"),
  v("demo-v11", "일하다", "काम गर्नु", "verb", "work", "저는 공장에서 일해요.", "म कारखानामा काम गर्छु।"),
  v("demo-v12", "쉬다", "आराम गर्नु", "verb", "work", "열두 시에 쉬어요.", "हामी बाह्र बजे आराम गर्छौँ।"),
  v("demo-v13", "안전모", "सुरक्षा हेलमेट", "noun", "safety", "작업장에서는 안전모를 쓰세요.", "काम गर्ने ठाउँमा सुरक्षा हेलमेट लगाउनुहोस्।"),
  v("demo-v14", "장갑", "पन्जा", "noun", "safety", "장갑을 끼고 상자를 옮기세요.", "पन्जा लगाएर बाकस सार्नुहोस्।"),
  v("demo-v15", "조심하다", "होसियार हुनु", "verb", "safety", "바닥이 미끄러워요. 조심하세요!", "भुइँ चिप्लो छ। होसियार हुनुहोस्!"),
  v("demo-v16", "위험하다", "खतरनाक हुनु", "adjective", "safety", "기계 가까이 가면 위험해요.", "मेसिनको नजिक जानु खतरनाक हुन्छ।"),
  v("demo-v17", "배우다", "सिक्नु", "verb", "daily", "매일 한국어를 배워요.", "म हरेक दिन कोरियाली भाषा सिक्छु।"),
  v("demo-v18", "물", "पानी", "noun", "daily", "물 좀 주세요.", "अलिकति पानी दिनुहोस्।"),
  v("demo-v19", "빨리", "छिटो", "adverb", "daily", "빨리 오세요.", "छिटो आउनुहोस्।"),
  v("demo-v20", "을/를", "कर्म विभक्ति (काम कुन वस्तुमा भयो)", "particle", "daily", "사과를 사요.", "स्याउ किन्छु।"),
  v("demo-v21", "시간", "समय", "noun", "time", "지금 시간 있어요?", "अहिले तपाईंसँग समय छ?"),
  v("demo-v22", "다섯", "पाँच (कोरियाली मौलिक सङ्ख्या)", "number", "time", "사과 다섯 개 주세요.", "पाँचवटा स्याउ दिनुहोस्।"),
];

export const DEMO_GRAMMAR: readonly GrammarPatternView[] = [
  {
    id: "demo-g1",
    pattern: "-아요/어요",
    titleNe: "वर्तमान काल (विनम्र, सहज शैली)",
    meaningNe: "दैनिक कुराकानीमा विनम्र रूपमा ‘गर्छु / गर्छ / हो’ भन्ने अर्थ दिन्छ।",
    formNe: [
      "क्रियाको जराको अन्तिम स्वर ㅏ वा ㅗ भए → -아요 (가다 → 가요)",
      "अरू स्वर भए → -어요 (먹다 → 먹어요)",
      "하다 ले टुङ्गिने क्रिया → 해요 (일하다 → 일해요)",
    ],
    explanationNe:
      "कोरियालीमा क्रिया वाक्यको अन्त्यमा आउँछ। -아요/어요 लगाएपछि वाक्य विनम्र तर सहज हुन्छ — सहकर्मी, पसले वा नचिनेका मान्छेसँग बोल्न उपयुक्त। प्रश्न बनाउन लेख्दा प्रश्नचिन्ह राख्ने र बोल्दा अन्त्यको स्वर माथि उठाउने मात्र गरे पुग्छ।",
    examples: [
      { ko: "저는 공장에서 일해요.", ne: "म कारखानामा काम गर्छु।" },
      { ko: "동료가 점심을 먹어요.", ne: "सहकर्मी दिउँसोको खाना खाँदैछन्।" },
      { ko: "내일 시간 있어요?", ne: "भोलि समय छ?" },
    ],
    mistakes: [
      { wrongKo: "먹아요", rightKo: "먹어요", noteNe: "먹다 को स्वर ㅓ हो, त्यसैले -어요 लाग्छ।" },
      { wrongKo: "일하어요", rightKo: "일해요", noteNe: "하다 ले टुङ्गिने क्रिया सधैं 해요 बन्छ।" },
    ],
    level: 1,
    source: null,
  },
  {
    id: "demo-g2",
    pattern: "N을/를",
    titleNe: "कर्म विभक्ति",
    meaningNe: "क्रियाको असर पर्ने वस्तु (कर्म) देखाउँछ — ‘के खान्छु?’ को ‘के’।",
    formNe: ["नामको अन्त्यमा 받침 (तलको व्यञ्जन) छ → 을 (밥을)", "받침 छैन → 를 (사과를)"],
    explanationNe:
      "नेपालीमा ‘म भात खान्छु’ भन्दा ‘भात’ पछि केही नलगाए पनि हुन्छ, तर कोरियालीमा कर्मपछि 을/를 राखिन्छ। बोलचालमा कहिलेकाहीँ छोडिन्छ, तर लेख्दा र परीक्षामा राख्नुहोस्।",
    examples: [
      { ko: "한국어를 배워요.", ne: "कोरियाली भाषा सिक्छु।" },
      { ko: "장갑을 끼세요.", ne: "पन्जा लगाउनुहोस्।" },
      { ko: "사과를 사요.", ne: "स्याउ किन्छु।" },
    ],
    mistakes: [{ wrongKo: "밥를 먹어요", rightKo: "밥을 먹어요", noteNe: "밥 मा 받침 ㅂ छ, त्यसैले 을 लाग्छ।" }],
    level: 1,
    source: null,
  },
  {
    id: "demo-g3",
    pattern: "-(으)세요",
    titleNe: "विनम्र अनुरोध र निर्देशन",
    meaningNe: "कसैलाई विनम्र रूपमा केही गर्न भन्दा प्रयोग हुन्छ — ‘गर्नुहोस्’।",
    formNe: [
      "क्रियाको जरामा 받침 छैन → -세요 (가다 → 가세요)",
      "받침 छ → -으세요 (앉다 → 앉으세요)",
      "ㄹ 받침 भए ㄹ हट्छ → 만들다 → 만드세요",
    ],
    explanationNe:
      "कार्यस्थलका निर्देशन धेरैजसो यही रूपमा आउँछन्: ‘यहाँ आउनुहोस्’, ‘हेलमेट लगाउनुहोस्’। यो आदरयुक्त भाषा भएकाले हाकिमले कामदारलाई र कामदारले ग्राहकलाई — दुवैले प्रयोग गर्छन्।",
    examples: [
      { ko: "여기에 앉으세요.", ne: "यहाँ बस्नुहोस्।" },
      { ko: "안전모를 쓰세요.", ne: "सुरक्षा हेलमेट लगाउनुहोस्।" },
      { ko: "천천히 말해 주세요.", ne: "बिस्तारै बोलिदिनुहोस्।" },
    ],
    mistakes: [{ wrongKo: "앉세요", rightKo: "앉으세요", noteNe: "앉다 मा 받침 छ, त्यसैले -으세요 लाग्छ।" }],
    level: 1,
    source: null,
  },
  {
    id: "demo-g4",
    pattern: "-지 마세요",
    titleNe: "निषेध: ‘नगर्नुहोस्’",
    meaningNe: "कसैलाई केही नगर्न विनम्र रूपमा भन्दा प्रयोग हुन्छ।",
    formNe: ["क्रियाको जरा + -지 마세요 (만지다 → 만지지 마세요)"],
    explanationNe:
      "सुरक्षा सूचना र चेतावनीमा धेरै देखिन्छ: ‘नछुनुहोस्’, ‘धूम्रपान नगर्नुहोस्’। 받침 भए पनि नभए पनि बनावट एउटै हुन्छ, त्यसैले सम्झन सजिलो छ।",
    examples: [
      { ko: "기계를 만지지 마세요.", ne: "मेसिन नछुनुहोस्।" },
      { ko: "여기에서 담배를 피우지 마세요.", ne: "यहाँ धूम्रपान नगर्नुहोस्।" },
      { ko: "뛰지 마세요.", ne: "नदौडनुहोस्।" },
    ],
    mistakes: [
      { wrongKo: "안 만지세요", rightKo: "만지지 마세요", noteNe: "‘नगर्नुहोस्’ भन्ने आदेशका लागि 안 होइन, -지 마세요 चाहिन्छ।" },
    ],
    level: 2,
    source: null,
  },
  {
    id: "demo-g5",
    pattern: "N에서",
    titleNe: "काम हुने ठाउँ (‘मा’, ‘बाट’)",
    meaningNe: "कुनै काम कहाँ हुन्छ, वा कहाँबाट आयो भनेर देखाउँछ।",
    formNe: ["ठाउँको नाम + 에서 — 받침 भए पनि नभए पनि एउटै (공장에서, 회사에서)"],
    explanationNe:
      "‘कहाँ छ’ भन्दा 에, ‘कहाँ गर्छ’ भन्दा 에서। ‘म कारखानामा छु’ = 공장에 있어요, तर ‘म कारखानामा काम गर्छु’ = 공장에서 일해요। ‘नेपालबाट आएँ’ जस्ता वाक्यमा पनि 에서 प्रयोग हुन्छ।",
    examples: [
      { ko: "공장에서 일해요.", ne: "कारखानामा काम गर्छु।" },
      { ko: "식당에서 밥을 먹어요.", ne: "भोजनालयमा खाना खान्छु।" },
      { ko: "네팔에서 왔어요.", ne: "नेपालबाट आएँ।" },
    ],
    mistakes: [{ wrongKo: "공장에 일해요", rightKo: "공장에서 일해요", noteNe: "काम गर्ने ठाउँ देखाउन 에서 चाहिन्छ।" }],
    level: 1,
    source: null,
  },
];

export const DEMO_DIALOGUES: readonly DialogueView[] = [
  {
    id: "demo-d1",
    titleKo: "첫 출근",
    titleNe: "कामको पहिलो दिन",
    contextNe: "बिना कारखानामा पहिलो दिन आइपुग्नुहुन्छ र टोली नाइके किम मिन्सुसँग भेट्नुहुन्छ।",
    audioId: null,
    source: null,
    lines: [
      { id: "d1-1", speaker: "비나", ko: "안녕하세요. 저는 비나예요. 오늘부터 여기에서 일해요.", ne: "नमस्ते। म बिना हुँ। आजदेखि यहाँ काम गर्छु।" },
      { id: "d1-2", speaker: "김민수", ko: "반가워요. 저는 김민수예요. 이 라인의 반장이에요.", ne: "भेटेर खुसी लाग्यो। म किम मिन्सु हुँ। यो लाइनको टोली नाइके हुँ।" },
      { id: "d1-3", speaker: "비나", ko: "잘 부탁해요. 무엇을 먼저 해요?", ne: "राम्ररी सिकाइदिनुहोला। पहिले के गर्ने?" },
      { id: "d1-4", speaker: "김민수", ko: "먼저 안전모를 쓰세요. 그리고 장갑도 끼세요.", ne: "पहिले सुरक्षा हेलमेट लगाउनुहोस्। अनि पन्जा पनि लगाउनुहोस्।" },
      { id: "d1-5", speaker: "비나", ko: "네, 알겠습니다. 이 기계는 어떻게 써요?", ne: "हुन्छ, बुझेँ। यो मेसिन कसरी चलाउने?" },
      { id: "d1-6", speaker: "김민수", ko: "오늘은 기계를 만지지 마세요. 내일 같이 배워요.", ne: "आज मेसिन नछुनुहोस्। भोलि सँगै सिकौँ।" },
    ],
  },
  {
    id: "demo-d2",
    titleKo: "편의점에서",
    titleNe: "सुविधा पसलमा",
    contextNe: "काम सकेर साँझ राज पसलमा पानी र खाना किन्न जानुहुन्छ।",
    audioId: null,
    source: null,
    lines: [
      { id: "d2-1", speaker: "직원", ko: "어서 오세요.", ne: "स्वागत छ।" },
      { id: "d2-2", speaker: "라지", ko: "물 두 병하고 김밥 하나 주세요.", ne: "दुई बोतल पानी र एउटा किम्बाप दिनुहोस्।" },
      { id: "d2-3", speaker: "직원", ko: "모두 오천 원이에요.", ne: "जम्मा पाँच हजार वोन भयो।" },
      { id: "d2-4", speaker: "라지", ko: "카드로 해도 돼요?", ne: "कार्डले तिर्न मिल्छ?" },
      { id: "d2-5", speaker: "직원", ko: "네, 여기에 대 주세요.", ne: "हजुर, यहाँ छुवाउनुहोस्।" },
      { id: "d2-6", speaker: "라지", ko: "감사합니다. 안녕히 계세요.", ne: "धन्यवाद। बस्नुहोस् है।" },
    ],
  },
];

export const DEMO_EXPRESSIONS: readonly ExpressionView[] = [
  {
    id: "demo-e1",
    ko: "처음 뵙겠습니다.",
    ne: "पहिलो पटक भेट्दा भनिने औपचारिक अभिवादन",
    situationNe: "नयाँ मान्छेसँग पहिलो भेटमा, विशेष गरी कार्यालय वा औपचारिक ठाउँमा।",
  },
  {
    id: "demo-e2",
    ko: "다시 한번 말해 주세요.",
    ne: "एक पटक फेरि भनिदिनुहोस्।",
    situationNe: "कुरा बुझिएन भने। कार्यस्थलमा अनुमान गरेर काम गर्नुभन्दा फेरि सोध्नु सुरक्षित हुन्छ।",
  },
  {
    id: "demo-e3",
    ko: "잠깐만요.",
    ne: "एकछिन पर्खनुहोस्।",
    situationNe: "कसैलाई रोक्न, वा जवाफ दिनुअघि एकछिन समय माग्न।",
  },
  {
    id: "demo-e4",
    ko: "수고하셨습니다.",
    ne: "दिनभरको मेहनतका लागि धन्यवाद।",
    situationNe: "काम सकेर घर जाँदा सहकर्मी वा हाकिमलाई भनिन्छ।",
  },
];

export const DEMO_INFO: readonly InfoNoteView[] = [
  {
    titleNe: "कोरियाली अभिवादन",
    bodyNe:
      "कोरियामा भेट्दा हल्का शिर झुकाएर अभिवादन गरिन्छ। आफूभन्दा ठूला वा हाकिमलाई अलि बढी झुकिन्छ। हात मिलाउँदा अर्को हातले आफ्नै हात वा पाखुरा समात्नुले थप आदर देखाउँछ।",
  },
  {
    titleNe: "नाम बोलाउने तरिका",
    bodyNe:
      "सहकर्मीलाई नामपछि ‘씨’ जोडेर बोलाइन्छ (비나 씨)। पद भएका व्यक्तिलाई पदको नामले बोलाइन्छ — 반장님, 사장님। ‘님’ ले आदर देखाउँछ, त्यसैले हाकिमलाई नाम मात्र भनेर नबोलाउनुहोस्।",
  },
];

const byIds = <T extends { id: string }>(items: readonly T[], ids: readonly string[]) =>
  ids.map((id) => {
    const found = items.find((i) => i.id === id);
    if (!found) throw new Error(`demo fixture missing ${id}`);
    return found;
  });

export const DEMO_LESSON_ID = "demo-first-day";

export const DEMO_LESSONS: readonly LessonView[] = [
  {
    id: DEMO_LESSON_ID,
    number: 2,
    part: "basics",
    titleKo: "첫 만남",
    titleNe: "पहिलो भेट र परिचय",
    status: "in_progress",
    progressPercent: 40,
    available: true,
    objectivesNe: [
      "आफ्नो नाम र देश कोरियालीमा भन्न",
      "नयाँ सहकर्मी र टोली नाइकेसँग विनम्र रूपमा परिचय गर्न",
      "कार्यस्थलका सरल निर्देशन (-(으)세요, -지 마세요) बुझ्न",
    ],
    vocabulary: byIds(DEMO_VOCABULARY, [
      "demo-v01", "demo-v02", "demo-v03", "demo-v04", "demo-v07", "demo-v08",
      "demo-v10", "demo-v11", "demo-v13", "demo-v14",
    ]),
    grammar: byIds(DEMO_GRAMMAR, ["demo-g1", "demo-g3", "demo-g4"]),
    dialogues: byIds(DEMO_DIALOGUES, ["demo-d1"]),
    expressions: DEMO_EXPRESSIONS,
    info: DEMO_INFO,
    source: null,
  },
];

const locked = (
  id: string,
  number: number,
  part: LessonView["part"],
  titleKo: string,
  titleNe: string,
) => ({ id, number, part, titleKo, titleNe, status: "not_started" as const, progressPercent: 0, available: false });

export const DEMO_LEARNING_PATH: readonly LearningPartView[] = [
  {
    key: "basics",
    lessons: [locked("demo-hangul", 1, "basics", "한글과 인사", "हङ्गुल र अभिवादन"), DEMO_LESSONS[0]],
  },
  {
    key: "daily",
    lessons: [
      locked("demo-shop", 3, "daily", "가게에서", "पसलमा किनमेल"),
      locked("demo-time", 4, "daily", "시간과 하루", "समय र दिनचर्या"),
      locked("demo-transport", 5, "daily", "버스와 지하철", "बस र मेट्रो यात्रा"),
    ],
  },
  { key: "workplace", lessons: [] },
];
