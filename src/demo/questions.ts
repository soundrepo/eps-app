/**
 * DEMO QUESTIONS — original practice items written for this app (not from any textbook or past
 * exam). They exercise the question tables, validation and the public/secret split until real
 * questions are authored and reviewed in the Content Studio. Seeded with origin = "demo".
 * Further reading items and the listening items live in questions-bank.ts.
 */
import type { QuestionFamily, Section } from "@/domain/model/enums";
import { DEMO_LISTENING, DEMO_READING_EXTRA } from "./questions-bank";

export interface DemoQuestion {
  id: string;
  lessonId: string | null;
  section: Section;
  family: QuestionFamily;
  stemKo: string;
  passageKo: string | null;
  stemNe: string;
  options: readonly [string, string, string, string];
  correctOption: 1 | 2 | 3 | 4;
  explanationNe: string;
  skillNoteNe: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** Listening transcript (shown only after submission). */
  transcriptKo?: string | null;
  /** Listening items get a generated placeholder tone (not speech). */
  audio?: boolean;
}

const FILL_BLANK = "다음 빈칸에 들어갈 가장 알맞은 것을 고르십시오.";
const SAME_CONTENT = "다음 글의 내용과 같은 것을 고르십시오.";

const DEMO_READING_BASE: readonly DemoQuestion[] = [
  {
    id: "demo-q01",
    lessonId: "demo-first-day",
    section: "reading",
    family: "vocab_grammar",
    stemKo: FILL_BLANK,
    passageKo: "저는 공장(      ) 일해요.",
    stemNe: "खाली ठाउँमा सबैभन्दा मिल्ने उत्तर छान्नुहोस्।",
    options: ["에서", "을", "는", "와"],
    correctOption: 1,
    explanationNe: "काम गर्ने ठाउँ देखाउन ‘에서’ प्रयोग हुन्छ: 공장에서 일해요 = म कारखानामा काम गर्छु।",
    skillNoteNe: "ठाउँ देखाउने विभक्ति (에서)",
    difficulty: 1,
  },
  {
    id: "demo-q02",
    lessonId: "demo-first-day",
    section: "reading",
    family: "vocab_grammar",
    stemKo: FILL_BLANK,
    passageKo: "작업장에서는 안전모를 꼭 (      ).",
    stemNe: "खाली ठाउँमा सबैभन्दा मिल्ने उत्तर छान्नुहोस्।",
    options: ["쓰세요", "입으세요", "신으세요", "끼세요"],
    correctOption: 1,
    explanationNe:
      "टोपी वा हेलमेट लगाउँदा ‘쓰다’ प्रयोग हुन्छ। ‘입다’ लुगा, ‘신다’ जुत्ता र ‘끼다’ पन्जा वा औँठी लगाउँदा प्रयोग हुन्छ।",
    skillNoteNe: "लगाउने क्रियाहरू (쓰다/입다/신다/끼다)",
    difficulty: 2,
  },
  {
    id: "demo-q03",
    lessonId: "demo-first-day",
    section: "reading",
    family: "vocab_grammar",
    stemKo: FILL_BLANK,
    passageKo: "여기는 위험해요. 기계를 (      ).",
    stemNe: "खाली ठाउँमा सबैभन्दा मिल्ने उत्तर छान्नुहोस्।",
    options: ["만지지 마세요", "만지세요", "만져요", "만질까요"],
    correctOption: 1,
    explanationNe: "‘खतरनाक छ’ भनेपछि निषेध चाहिन्छ। ‘-지 마세요’ ले ‘नगर्नुहोस्’ भन्ने अर्थ दिन्छ: मेसिन नछुनुहोस्।",
    skillNoteNe: "निषेध (-지 마세요)",
    difficulty: 2,
  },
  {
    id: "demo-q04",
    lessonId: null,
    section: "reading",
    family: "vocab_grammar",
    stemKo: "다음 단어와 의미가 비슷한 것을 고르십시오.",
    passageKo: "감사합니다",
    stemNe: "दिइएको शब्दसँग मिल्दो अर्थ भएको उत्तर छान्नुहोस्।",
    options: ["고맙습니다", "미안합니다", "괜찮습니다", "안녕하세요"],
    correctOption: 1,
    explanationNe: "‘감사합니다’ र ‘고맙습니다’ दुवैको अर्थ ‘धन्यवाद’ हो। ‘미안합니다’ माफी माग्दा भनिन्छ।",
    skillNoteNe: "समानार्थी शब्द",
    difficulty: 1,
  },
  {
    id: "demo-q05",
    lessonId: null,
    section: "reading",
    family: "practical_info",
    stemKo: "다음 안내문의 내용과 같은 것을 고르십시오.",
    passageKo: "[안내] 점심시간: 12:00~13:00\n식사는 휴게실에서 하세요.\n작업장 안에서는 음식을 먹지 마세요.",
    stemNe: "तलको सूचनासँग मिल्ने कुरा छान्नुहोस्।",
    options: ["점심시간은 한 시간입니다.", "작업장에서 밥을 먹어도 됩니다.", "점심시간은 열한 시에 시작합니다.", "휴게실에서는 식사할 수 없습니다."],
    correctOption: 1,
    explanationNe:
      "सूचनामा खाजा समय १२ बजेदेखि १ बजेसम्म छ, अर्थात् एक घण्टा। काम गर्ने ठाउँमा खान मनाही छ र खाना विश्राम कोठामा खानुपर्छ।",
    skillNoteNe: "सूचना पढेर समय र नियम बुझ्ने",
    difficulty: 2,
  },
  {
    id: "demo-q06",
    lessonId: null,
    section: "reading",
    family: "practical_info",
    stemKo: "1번 라인은 언제 쉽니까?",
    passageKo: "[알림] 내일 기계 점검이 있습니다.\n오전 9시부터 11시까지 1번 라인은 쉽니다.",
    stemNe: "लाइन नम्बर १ कहिले बन्द (बिदा) हुन्छ?",
    options: ["오늘 오전", "내일 오전", "내일 오후", "모레 오전"],
    correctOption: 2,
    explanationNe: "सूचनाअनुसार मेसिन जाँच ‘भोलि’ (내일) बिहान ९ देखि ११ बजेसम्म हुन्छ, त्यसैले भोलि बिहान लाइन बन्द हुन्छ।",
    skillNoteNe: "मिति र समयका शब्द (오늘/내일/모레, 오전/오후)",
    difficulty: 2,
  },
  {
    id: "demo-q07",
    lessonId: "demo-first-day",
    section: "reading",
    family: "comprehension",
    stemKo: SAME_CONTENT,
    passageKo: "저는 비나입니다. 네팔에서 왔습니다. 지금 한국의 공장에서 일합니다. 주말에는 한국어를 배웁니다.",
    stemNe: "तलको लेखसँग मिल्ने कुरा छान्नुहोस्।",
    options: ["비나 씨는 한국 사람입니다.", "비나 씨는 주말에 일합니다.", "비나 씨는 공장에서 일합니다.", "비나 씨는 한국어를 가르칩니다."],
    correctOption: 3,
    explanationNe:
      "लेखमा बिना नेपालबाट आएको र कोरियाको कारखानामा काम गर्ने भनिएको छ। सप्ताहान्तमा उहाँ कोरियाली भाषा सिक्नुहुन्छ, पढाउनुहुन्न।",
    skillNoteNe: "छोटो लेख बुझ्ने",
    difficulty: 1,
  },
  {
    id: "demo-q08",
    lessonId: null,
    section: "reading",
    family: "comprehension",
    stemKo: "라지 씨는 무엇을 샀습니까?",
    passageKo: "라지 씨는 퇴근 후에 편의점에 갔습니다. 물 두 병과 김밥 하나를 샀습니다. 모두 오천 원이었습니다.",
    stemNe: "राजले के किन्नुभयो?",
    options: ["물 한 병", "김밥 두 개", "물 두 병과 김밥 하나", "우유와 빵"],
    correctOption: 3,
    explanationNe: "लेखमा ‘물 두 병과 김밥 하나’ — दुई बोतल पानी र एउटा किम्बाप — किनेको भनिएको छ।",
    skillNoteNe: "सङ्ख्या र गन्ने शब्द (병, 개)",
    difficulty: 2,
  },
];

export const DEMO_QUESTIONS: readonly DemoQuestion[] = [...DEMO_READING_BASE, ...DEMO_READING_EXTRA, ...DEMO_LISTENING];
