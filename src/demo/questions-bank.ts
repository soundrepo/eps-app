/**
 * DEMO QUESTION BANK (part 2) — original practice items written for this app: everyday and
 * workplace situations in simple Korean, not taken from any textbook or past exam. Together with
 * questions.ts they fill one complete demo mock exam (20 reading + 20 listening).
 *
 * Listening items use a generated placeholder tone instead of speech (no recordings are bundled);
 * they exercise the player, play limits and timing. Their transcript is shown only in review.
 */
import type { QuestionFamily } from "@/domain/model/enums";
import type { DemoQuestion } from "./questions";

interface Item {
  key: string;
  family: QuestionFamily;
  stemKo: string;
  stemNe: string;
  passageKo?: string;
  transcriptKo?: string;
  correct: string;
  distractors: readonly [string, string, string];
  explanationNe: string;
  skillNoteNe: string;
  difficulty?: 1 | 2 | 3;
}

/** Place the correct answer at a rotating position so the answer key has no pattern. */
function build(section: "reading" | "listening", items: readonly Item[], offset: number): DemoQuestion[] {
  return items.map((it, i) => {
    const position = ((i + offset) % 4) as 0 | 1 | 2 | 3;
    const options = [...it.distractors];
    options.splice(position, 0, it.correct);
    return {
      id: `demo-${section === "reading" ? "q" : "l"}${it.key}`,
      lessonId: null,
      section,
      family: it.family,
      stemKo: it.stemKo,
      passageKo: it.passageKo ?? null,
      transcriptKo: it.transcriptKo ?? null,
      stemNe: it.stemNe,
      options: options as unknown as readonly [string, string, string, string],
      correctOption: (position + 1) as 1 | 2 | 3 | 4,
      explanationNe: it.explanationNe,
      skillNoteNe: it.skillNoteNe,
      difficulty: it.difficulty ?? 2,
      audio: section === "listening",
    };
  });
}

const RELATED = "다음 내용과 관계있는 곳을 고르십시오.";
const RELATED_NE = "दिइएको वाक्यसँग सम्बन्धित ठाउँ छान्नुहोस्।";
const BLANK = "다음 빈칸에 들어갈 가장 알맞은 것을 고르십시오.";
const BLANK_NE = "खाली ठाउँमा सबैभन्दा मिल्ने उत्तर छान्नुहोस्।";
const SAME = "다음 글의 내용과 같은 것을 고르십시오.";
const SAME_NE = "दिइएको लेखसँग मिल्ने वाक्य छान्नुहोस्।";

const READING: Item[] = [
  { key: "09", family: "picture_description", stemKo: RELATED, stemNe: RELATED_NE, passageKo: "사람들이 줄을 서서 버스를 기다립니다.", correct: "정류장", distractors: ["병원", "도서관", "식당"], explanationNe: "बस पर्खिने ठाउँ ‘정류장’ (बस बिसौनी) हो।", skillNoteNe: "ठाउँका शब्द", difficulty: 1 },
  { key: "10", family: "picture_description", stemKo: RELATED, stemNe: RELATED_NE, passageKo: "의사가 아픈 사람을 진찰합니다.", correct: "병원", distractors: ["은행", "시장", "공항"], explanationNe: "डाक्टरले बिरामी जाँच्ने ठाउँ ‘병원’ (अस्पताल) हो।", skillNoteNe: "ठाउँका शब्द", difficulty: 1 },
  { key: "11", family: "picture_description", stemKo: RELATED, stemNe: RELATED_NE, passageKo: "손님이 돈을 내고 과일을 삽니다.", correct: "가게", distractors: ["학교", "회사", "우체국"], explanationNe: "पैसा तिरेर फलफूल किन्ने ठाउँ ‘가게’ (पसल) हो।", skillNoteNe: "ठाउँका शब्द", difficulty: 1 },
  { key: "12", family: "picture_description", stemKo: RELATED, stemNe: RELATED_NE, passageKo: "비행기를 타기 전에 여권을 보여 줍니다.", correct: "공항", distractors: ["기차역", "약국", "공원"], explanationNe: "विमान चढ्नुअघि राहदानी देखाइने ठाउँ ‘공항’ (विमानस्थल) हो।", skillNoteNe: "ठाउँका शब्द", difficulty: 1 },
  { key: "13", family: "vocab_grammar", stemKo: BLANK, stemNe: BLANK_NE, passageKo: "어제 친구를 (      ) 영화를 봤어요.", correct: "만나서", distractors: ["만나면", "만나지만", "만날까요"], explanationNe: "‘-아서/어서’ ले पहिले भएको काम र त्यसपछिको काम जोड्छ: साथीलाई भेटेर फिल्म हेरेँ।", skillNoteNe: "क्रमिक काम (-아서/어서)" },
  { key: "14", family: "vocab_grammar", stemKo: BLANK, stemNe: BLANK_NE, passageKo: "날씨가 추우니까 옷을 따뜻하게 (      ).", correct: "입으세요", distractors: ["입었어요", "입고 있어요", "입은 적이 있어요"], explanationNe: "‘-(으)니까’ (किनभने) पछि सल्लाह वा अनुरोध आउँछ: चिसो भएकाले न्यानो लुगा लगाउनुहोस्।", skillNoteNe: "कारण र अनुरोध (-(으)니까, -(으)세요)" },
  { key: "15", family: "practical_info", stemKo: SAME, stemNe: SAME_NE, passageKo: "[안내] 이번 주 토요일에는 공장 식당이 문을 닫습니다. 점심은 각자 준비하십시오.", correct: "토요일에 식당이 쉽니다.", distractors: ["토요일에 회식이 있습니다.", "식당이 새로 생깁니다.", "점심이 무료입니다."], explanationNe: "सूचनाअनुसार यस शनिबार कारखानाको भोजनालय बन्द हुन्छ, त्यसैले दिउँसोको खाना आफैँ तयार गर्नुपर्छ।", skillNoteNe: "सूचना बुझ्ने" },
  { key: "16", family: "practical_info", stemKo: SAME, stemNe: SAME_NE, passageKo: "[안전 수칙] 작업장에서는 반드시 안전모와 장갑을 착용하십시오.", correct: "작업장에서 안전모를 써야 합니다.", distractors: ["장갑은 필요하지 않습니다.", "작업장에서 음식을 먹어도 됩니다.", "안전모는 집에 두어야 합니다."], explanationNe: "सुरक्षा नियमले काम गर्ने ठाउँमा हेलमेट र पन्जा अनिवार्य लगाउन भन्छ।", skillNoteNe: "सुरक्षा नियम" },
  { key: "17", family: "comprehension", stemKo: SAME, stemNe: SAME_NE, passageKo: "저는 네팔에서 왔습니다. 한국에 온 지 일 년이 되었습니다. 주말에는 한국어를 공부합니다.", correct: "저는 한국에서 일 년 살았습니다.", distractors: ["저는 주말에 일을 합니다.", "저는 한국어를 공부하지 않습니다.", "저는 어제 한국에 왔습니다."], explanationNe: "‘한국에 온 지 일 년이 되었습니다’ = कोरिया आएको एक वर्ष भयो।", skillNoteNe: "समय बताउने (-(으)ㄴ 지)" },
  { key: "18", family: "comprehension", stemKo: SAME, stemNe: SAME_NE, passageKo: "오늘은 비가 많이 와서 회사에 지하철을 타고 갔습니다. 평소에는 자전거를 탑니다.", correct: "오늘 지하철을 탔습니다.", distractors: ["오늘 자전거를 탔습니다.", "오늘은 날씨가 좋았습니다.", "평소에 버스를 탑니다."], explanationNe: "आज धेरै पानी परेकाले मेट्रो चढेर गयो; सामान्यतया साइकल चढ्छ।", skillNoteNe: "कारण (-아서/어서) र बानी" },
  { key: "19", family: "comprehension", stemKo: "다음은 무엇에 대한 이야기입니까?", stemNe: "यो केको बारेमा हो?", passageKo: "민수 씨는 매일 아침 여섯 시에 일어납니다. 운동을 한 후에 아침을 먹습니다.", correct: "아침 생활", distractors: ["주말 계획", "고향 음식", "회사 위치"], explanationNe: "हरेक बिहान उठ्ने, व्यायाम गर्ने र खाना खाने कुरा — बिहानको दिनचर्या।", skillNoteNe: "मुख्य विषय पत्ता लगाउने" },
  { key: "20", family: "comprehension", stemKo: "다음 글의 중심 내용으로 알맞은 것을 고르십시오.", stemNe: "लेखको मुख्य कुरा छान्नुहोस्।", passageKo: "이 약은 하루에 세 번, 식사 후 30분에 드십시오.", correct: "약 먹는 방법", distractors: ["식당 위치", "병원 시간", "운동 방법"], explanationNe: "औषधि दिनको तीन पटक, खाना खाएको ३० मिनेटपछि खाने तरिका बताइएको छ।", skillNoteNe: "निर्देशन बुझ्ने" },
];

const HEAR = "잘 듣고 들은 것을 고르십시오.";
const HEAR_NE = "राम्ररी सुनेर सुनेको कुरा छान्नुहोस्।";
const ANSWER = "잘 듣고 이어지는 말로 알맞은 것을 고르십시오.";
const ANSWER_NE = "सुनेर त्यसपछि आउने मिल्दो जवाफ छान्नुहोस्।";
const CONV = "대화를 잘 듣고 내용과 같은 것을 고르십시오.";
const CONV_NE = "संवाद सुनेर त्यससँग मिल्ने वाक्य छान्नुहोस्।";
const STORY = "다음을 잘 듣고 물음에 답하십시오.";
const STORY_NE = "सुनेर प्रश्नको उत्तर दिनुहोस्।";

const LISTENING: Item[] = [
  { key: "01", family: "sound_number", stemKo: HEAR, stemNe: HEAR_NE, transcriptKo: "사과", correct: "사과", distractors: ["사고", "시계", "사장"], explanationNe: "सुनिएको शब्द ‘사과’ (स्याउ) हो। ‘사고’ (दुर्घटना) सँग नझुक्किनुहोस्।", skillNoteNe: "मिल्दाजुल्दा उच्चारण", difficulty: 1 },
  { key: "02", family: "sound_number", stemKo: HEAR, stemNe: HEAR_NE, transcriptKo: "삼십 분", correct: "삼십 분", distractors: ["삼 분", "사십 분", "십삼 분"], explanationNe: "‘삼십 분’ = तीस मिनेट।", skillNoteNe: "सङ्ख्या सुन्ने", difficulty: 1 },
  { key: "03", family: "sound_number", stemKo: HEAR, stemNe: HEAR_NE, transcriptKo: "전화번호는 공일공 이삼사오 육칠팔구입니다.", correct: "010-2345-6789", distractors: ["010-2354-6789", "010-2345-6798", "010-3245-6789"], explanationNe: "फोन नम्बर अङ्क-अङ्क गरी सुनिन्छ: 공일공 = 010, 이삼사오 = 2345, 육칠팔구 = 6789।", skillNoteNe: "फोन नम्बर", difficulty: 2 },
  { key: "04", family: "sound_number", stemKo: HEAR, stemNe: HEAR_NE, transcriptKo: "오천 원입니다.", correct: "오천 원", distractors: ["오백 원", "오만 원", "오십 원"], explanationNe: "‘오천 원’ = पाँच हजार वन।", skillNoteNe: "पैसा", difficulty: 1 },
  { key: "05", family: "visual_prompt", stemKo: ANSWER, stemNe: ANSWER_NE, transcriptKo: "이름이 뭐예요?", correct: "저는 민수예요.", distractors: ["네, 맞아요.", "회사에 가요.", "괜찮아요."], explanationNe: "नाम सोधेकाले आफ्नो नाम बताउने जवाफ मिल्छ।", skillNoteNe: "प्रश्न र जवाफ", difficulty: 1 },
  { key: "06", family: "visual_prompt", stemKo: ANSWER, stemNe: ANSWER_NE, transcriptKo: "어디에 가요?", correct: "시장에 가요.", distractors: ["사과예요.", "두 시예요.", "네, 좋아요."], explanationNe: "‘कहाँ जाँदै?’ भन्ने प्रश्नमा ठाउँ बताउने जवाफ मिल्छ।", skillNoteNe: "प्रश्नवाचक शब्द (어디)", difficulty: 1 },
  { key: "07", family: "visual_prompt", stemKo: ANSWER, stemNe: ANSWER_NE, transcriptKo: "몇 시에 일이 끝나요?", correct: "여섯 시에 끝나요.", distractors: ["공장에서 일해요.", "일이 많아요.", "버스를 타요."], explanationNe: "‘कति बजे काम सकिन्छ?’ — समय बताउने जवाफ।", skillNoteNe: "समय (몇 시)" },
  { key: "08", family: "visual_prompt", stemKo: ANSWER, stemNe: ANSWER_NE, transcriptKo: "이 옷 얼마예요?", correct: "삼만 원이에요.", distractors: ["빨간색이에요.", "조금 작아요.", "어제 샀어요."], explanationNe: "मूल्य सोधेकाले रकम बताउने जवाफ मिल्छ।", skillNoteNe: "मूल्य सोध्ने (얼마)" },
  { key: "09", family: "visual_prompt", stemKo: ANSWER, stemNe: ANSWER_NE, transcriptKo: "주말에 뭐 했어요?", correct: "친구하고 등산했어요.", distractors: ["다음 주에 해요.", "월요일이에요.", "아니요, 없어요."], explanationNe: "विगतको कुरा (했어요) सोधेकाले भूतकालको जवाफ मिल्छ।", skillNoteNe: "भूतकाल (-았/었어요)" },
  { key: "10", family: "visual_prompt", stemKo: ANSWER, stemNe: ANSWER_NE, transcriptKo: "같이 점심 먹을까요?", correct: "네, 좋아요.", distractors: ["점심이에요.", "먹었어요?", "식당이 커요."], explanationNe: "‘-(으)ㄹ까요?’ ले प्रस्ताव गर्छ; स्वीकार गर्ने जवाफ ‘네, 좋아요’।", skillNoteNe: "प्रस्ताव (-(으)ㄹ까요)" },
  { key: "11", family: "conversation", stemKo: CONV, stemNe: CONV_NE, transcriptKo: "남자: 내일 회의가 몇 시예요?\n여자: 오전 열 시예요. 늦지 마세요.", correct: "회의는 오전 열 시입니다.", distractors: ["회의는 오늘입니다.", "남자는 회의에 가지 않습니다.", "회의는 오후에 있습니다."], explanationNe: "बैठक भोलि बिहान दस बजे छ।", skillNoteNe: "समय र दिन" },
  { key: "12", family: "conversation", stemKo: CONV, stemNe: CONV_NE, transcriptKo: "여자: 머리가 아파서 오늘 일찍 가도 될까요?\n남자: 네, 병원에 꼭 가 보세요.", correct: "여자는 머리가 아픕니다.", distractors: ["남자는 병원에 갑니다.", "여자는 늦게 퇴근합니다.", "남자는 머리가 아픕니다."], explanationNe: "महिलाको टाउको दुखेकाले छिटो जान अनुमति माग्छिन्।", skillNoteNe: "अनुमति (-아도/어도 될까요)" },
  { key: "13", family: "conversation", stemKo: "대화를 잘 듣고 여자가 원하는 것을 고르십시오.", stemNe: "संवाद सुनेर महिलाले के चाहन्छिन् छान्नुहोस्।", transcriptKo: "남자: 이 상자를 어디에 둘까요?\n여자: 창고 앞에 놓아 주세요.", correct: "상자를 창고 앞에 두기", distractors: ["상자를 열기", "창고를 청소하기", "상자를 사기"], explanationNe: "महिलाले बाकस गोदामअगाडि राखिदिन अनुरोध गर्छिन्।", skillNoteNe: "अनुरोध (-아/어 주세요)" },
  { key: "14", family: "conversation", stemKo: CONV, stemNe: CONV_NE, transcriptKo: "여자: 주말에 같이 영화 볼래요?\n남자: 미안해요. 이번 주말에는 고향 친구를 만나요.", correct: "남자는 주말에 친구를 만납니다.", distractors: ["두 사람은 영화를 봅니다.", "여자는 고향에 갑니다.", "남자는 영화를 좋아하지 않습니다."], explanationNe: "पुरुषले यस सप्ताहन्त गाउँको साथी भेट्ने भएकाले फिल्म हेर्न सक्दैनन्।", skillNoteNe: "अस्वीकार गर्ने" },
  { key: "15", family: "conversation", stemKo: "대화를 잘 듣고 남자가 이어서 할 일을 고르십시오.", stemNe: "संवाद सुनेर पुरुषले अब के गर्छन् छान्नुहोस्।", transcriptKo: "남자: 기계 소리가 이상해요.\n여자: 그럼 기계를 끄고 반장님께 말하세요.", correct: "기계를 끄고 반장님께 말합니다.", distractors: ["기계를 계속 사용합니다.", "집에 갑니다.", "새 기계를 삽니다."], explanationNe: "मेसिनको आवाज अनौठो भएकाले मेसिन बन्द गरेर टोली प्रमुखलाई भन्न भनियो।", skillNoteNe: "कार्यस्थलको सुरक्षा" },
  { key: "16", family: "conversation", stemKo: CONV, stemNe: CONV_NE, transcriptKo: "여자: 은행이 몇 시에 문을 닫아요?\n남자: 오후 네 시에 닫아요. 서두르세요.", correct: "은행은 오후 네 시에 닫습니다.", distractors: ["은행은 오늘 쉽니다.", "남자는 은행원입니다.", "여자는 은행에 가지 않습니다."], explanationNe: "बैङ्क दिउँसो चार बजे बन्द हुन्छ।", skillNoteNe: "समय" },
  { key: "17", family: "short_story", stemKo: `${STORY} 무엇에 대한 안내입니까?`, stemNe: `${STORY_NE} यो केको सूचना हो?`, transcriptKo: "안내 말씀드립니다. 오늘 오후 두 시부터 세 시까지 정전이 있습니다. 컴퓨터를 미리 꺼 주십시오.", correct: "정전 안내", distractors: ["회식 안내", "휴가 안내", "교육 안내"], explanationNe: "‘정전’ = बिजुली जाने; दुईदेखि तीन बजेसम्म बत्ती जाने सूचना।", skillNoteNe: "सूचना सुन्ने" },
  { key: "18", family: "short_story", stemKo: `${STORY} 들은 내용과 같은 것을 고르십시오.`, stemNe: `${STORY_NE} सुनेको कुरासँग मिल्ने वाक्य छान्नुहोस्।`, transcriptKo: "저는 매주 일요일에 한국어 교실에 갑니다. 선생님이 친절하셔서 공부가 재미있습니다.", correct: "일요일에 한국어를 배웁니다.", distractors: ["선생님이 무섭습니다.", "평일에 한국어 교실에 갑니다.", "공부가 재미없습니다."], explanationNe: "हरेक आइतबार कोरियाली कक्षामा जान्छ र पढाइ रमाइलो लाग्छ।", skillNoteNe: "विवरण सुन्ने" },
  { key: "19", family: "short_story", stemKo: `${STORY} 들은 내용과 같은 것을 고르십시오.`, stemNe: `${STORY_NE} सुनेको कुरासँग मिल्ने वाक्य छान्नुहोस्।`, transcriptKo: "기숙사 규칙을 알려 드리겠습니다. 밤 열한 시 이후에는 조용히 해 주십시오. 담배는 밖에서만 피울 수 있습니다.", correct: "밤 열한 시 이후에는 조용히 해야 합니다.", distractors: ["방에서 담배를 피울 수 있습니다.", "기숙사에서 요리를 할 수 없습니다.", "밤에 음악을 크게 들을 수 있습니다."], explanationNe: "राति एघार बजेपछि शान्त रहनुपर्छ; चुरोट बाहिर मात्र।", skillNoteNe: "नियम सुन्ने" },
  { key: "20", family: "short_story", stemKo: `${STORY} 들은 내용과 같은 것을 고르십시오.`, stemNe: `${STORY_NE} सुनेको कुरासँग मिल्ने वाक्य छान्नुहोस्।`, transcriptKo: "다음 주 월요일은 공휴일이라서 공장이 쉽니다. 화요일에는 평소처럼 여덟 시까지 출근하십시오.", correct: "화요일에는 여덟 시까지 출근합니다.", distractors: ["월요일에 일합니다.", "화요일은 공휴일입니다.", "공장이 일주일 동안 쉽니다."], explanationNe: "सोमबार सार्वजनिक बिदा; मङ्गलबार सधैँझैँ आठ बजेसम्म काममा आउनुपर्छ।", skillNoteNe: "बिदा र समय" },
];

export const DEMO_READING_EXTRA = build("reading", READING, 1);
export const DEMO_LISTENING = build("listening", LISTENING, 2);
