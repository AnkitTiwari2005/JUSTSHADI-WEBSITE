/**
 * Falādesh (फलादेश): a plain-language reading of a birth chart, built from the chart's own positions.
 * Traditional interpretation only. It deliberately makes no medical, accident or lifespan statements.
 */
import { RASHIS } from "./tables.ts";
import type { FullPersonKundliReport } from "./advanced.ts";
import type { PlanetKey, PlanetPosition } from "./ephemeris.ts";

export interface Bilingual {
  en: string;
  hi: string;
}
export interface FaladeshBlock {
  title: Bilingual;
  text: Bilingual;
  /** Planet the block is mainly about, for colouring in print. */
  planet?: PlanetKey;
}
export interface Faladesh {
  /** Says which chart the house-based statements were read from. */
  basis: Bilingual;
  nature: FaladeshBlock[];
  grahaPhal: FaladeshBlock[];
  lifeAreas: FaladeshBlock[];
  wellbeing: FaladeshBlock[];
  dasha: FaladeshBlock[];
  remedies: { planet: PlanetKey; title: Bilingual; day: Bilingual; mantra: string; daan: Bilingual }[];
}

const b = (en: string, hi: string): Bilingual => ({ en, hi });

const LORDS: PlanetKey[] = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];

export const PLANET_NAMES: Record<PlanetKey, Bilingual> = {
  Sun: b("Sun", "सूर्य"),
  Moon: b("Moon", "चंद्रमा"),
  Mars: b("Mars", "मंगल"),
  Mercury: b("Mercury", "बुध"),
  Jupiter: b("Jupiter", "गुरु"),
  Venus: b("Venus", "शुक्र"),
  Saturn: b("Saturn", "शनि"),
  Rahu: b("Rahu", "राहु"),
  Ketu: b("Ketu", "केतु"),
};

export const HOUSE_THEMES: Bilingual[] = [
  b("self and personality", "स्वयं व व्यक्तित्व"),
  b("family, wealth and speech", "कुटुंब, धन व वाणी"),
  b("courage and siblings", "पराक्रम व भाई-बहन"),
  b("mother, home and comfort", "माता, घर व सुख"),
  b("learning, intellect and children", "विद्या, बुद्धि व संतान"),
  b("service, competition and daily routine", "सेवा, प्रतिस्पर्धा व दिनचर्या"),
  b("marriage and partnership", "विवाह व साझेदारी"),
  b("change, research and shared assets", "परिवर्तन, शोध व साझा धन"),
  b("fortune, faith and elders", "भाग्य, धर्म व गुरुजन"),
  b("career and reputation", "कर्म व प्रतिष्ठा"),
  b("income, gains and friends", "आय, लाभ व मित्र"),
  b("expenses, travel abroad and spirituality", "व्यय, विदेश व अध्यात्म"),
];

const LAGNA: Bilingual[] = [
  b("A Mesha (Aries) ascendant gives energy, directness and the courage to begin things. You like to lead and dislike delay. Your best results come when enthusiasm is joined with a little patience.", "मेष लग्न ऊर्जा, स्पष्टवादिता और नया काम शुरू करने का साहस देता है। आप नेतृत्व पसंद करते हैं और देरी अच्छी नहीं लगती। उत्साह के साथ थोड़ा धैर्य जुड़े तो श्रेष्ठ फल मिलते हैं।"),
  b("A Vrishabha (Taurus) ascendant gives calm strength, loyalty and a love of beauty and comfort. You build slowly and keep what you build. Flexibility in new situations adds to your success.", "वृषभ लग्न शांत दृढ़ता, निष्ठा तथा सुंदरता व सुख-सुविधा से प्रेम देता है। आप धीरे-धीरे निर्माण करते हैं और उसे टिकाते हैं। नई परिस्थितियों में लचीलापन सफलता बढ़ाता है।"),
  b("A Mithuna (Gemini) ascendant gives a quick mind, friendly speech and curiosity. You learn fast and connect people easily. Finishing one task before starting the next brings great gains.", "मिथुन लग्न तीव्र बुद्धि, मधुर वाणी और जिज्ञासा देता है। आप जल्दी सीखते हैं और लोगों को सहज जोड़ते हैं। एक कार्य पूरा करके दूसरा आरंभ करना बड़ा लाभ देता है।"),
  b("A Karka (Cancer) ascendant gives a caring heart, strong memory and deep attachment to family. People feel safe with you. Guarding your own peace helps you care for others well.", "कर्क लग्न स्नेही हृदय, अच्छी स्मरण शक्ति और परिवार से गहरा लगाव देता है। लोग आपके साथ सुरक्षित अनुभव करते हैं। अपने मन की शांति की रक्षा करने से आप दूसरों का बेहतर ध्यान रख पाते हैं।"),
  b("A Simha (Leo) ascendant gives dignity, generosity and natural authority. You like to do things well and be trusted with responsibility. Listening with an open mind wins you lasting respect.", "सिंह लग्न गरिमा, उदारता और स्वाभाविक नेतृत्व देता है। आप काम को श्रेष्ठ ढंग से करना और ज़िम्मेदारी पाना पसंद करते हैं। खुले मन से सुनना आपको स्थायी सम्मान दिलाता है।"),
  b("A Kanya (Virgo) ascendant gives careful judgment, neatness and a helpful nature. You notice what others miss. Being as kind to yourself as you are to others keeps you content.", "कन्या लग्न सूक्ष्म विवेक, सुव्यवस्था और सहायक स्वभाव देता है। जो दूसरों से छूट जाता है, आप देख लेते हैं। दूसरों जैसी ही दया स्वयं पर भी रखें तो मन प्रसन्न रहता है।"),
  b("A Tula (Libra) ascendant gives fairness, charm and a wish for harmony. You are good at partnership and diplomacy. Deciding in good time, without trying to please everyone, serves you well.", "तुला लग्न न्यायप्रियता, आकर्षण और सामंजस्य की चाह देता है। साझेदारी और कूटनीति में आप कुशल हैं। सबको प्रसन्न करने की चिंता छोड़ समय पर निर्णय लेना हितकर है।"),
  b("A Vrishchika (Scorpio) ascendant gives intensity, loyalty and a searching mind. You do not give up easily. Forgiveness and open conversation turn your strength into peace.", "वृश्चिक लग्न गहनता, निष्ठा और खोजी बुद्धि देता है। आप आसानी से हार नहीं मानते। क्षमा और खुली बातचीत आपकी शक्ति को शांति में बदलती है।"),
  b("A Dhanu (Sagittarius) ascendant gives optimism, honesty and respect for learning and dharma. You grow through travel, teaching and good counsel. Careful planning makes your hopes real.", "धनु लग्न आशावाद, सत्यनिष्ठा तथा विद्या व धर्म के प्रति आदर देता है। यात्रा, शिक्षण और सत्संग से आपकी उन्नति होती है। सुविचारित योजना आपकी आशाओं को साकार करती है।"),
  b("A Makara (Capricorn) ascendant gives discipline, patience and a practical outlook. Your success grows steadily with age. Making time for joy and family keeps life balanced.", "मकर लग्न अनुशासन, धैर्य और व्यावहारिक दृष्टि देता है। आयु के साथ आपकी सफलता निरंतर बढ़ती है। आनंद और परिवार के लिए समय निकालना जीवन को संतुलित रखता है।"),
  b("A Kumbha (Aquarius) ascendant gives original thinking, fairness and concern for society. You value friendship and freedom. Showing warmth openly strengthens your closest bonds.", "कुम्भ लग्न मौलिक सोच, निष्पक्षता और समाज के प्रति चिंता देता है। आप मित्रता और स्वतंत्रता को महत्व देते हैं। स्नेह को खुलकर व्यक्त करने से निकट संबंध मज़बूत होते हैं।"),
  b("A Meena (Pisces) ascendant gives compassion, imagination and faith. You feel others' feelings deeply. Clear boundaries and a regular routine help your gifts to flourish.", "मीन लग्न करुणा, कल्पनाशीलता और आस्था देता है। आप दूसरों की भावनाएँ गहराई से समझते हैं। स्पष्ट सीमाएँ और नियमित दिनचर्या आपके गुणों को निखारती हैं।"),
];

const MOON: Bilingual[] = [
  b("With the Moon in Mesha, feelings rise quickly and pass quickly; you like action and honest talk.", "चंद्रमा मेष में होने से भावनाएँ शीघ्र उठती और शांत होती हैं; आपको कर्म और सीधी बात पसंद है।"),
  b("With the Moon in Vrishabha, the mind is steady and affectionate; you value security, good food and music.", "चंद्रमा वृषभ में होने से मन स्थिर और स्नेहिल रहता है; सुरक्षा, अच्छा भोजन और संगीत प्रिय होते हैं।"),
  b("With the Moon in Mithuna, the mind is lively and curious; conversation and variety refresh you.", "चंद्रमा मिथुन में होने से मन चंचल और जिज्ञासु रहता है; बातचीत और विविधता आपको तरोताज़ा करती है।"),
  b("With the Moon in Karka, the heart is tender and protective; home and family are your anchor.", "चंद्रमा कर्क में होने से हृदय कोमल और रक्षक रहता है; घर-परिवार आपका आधार है।"),
  b("With the Moon in Simha, the heart is proud, warm and loyal; appreciation brings out your best.", "चंद्रमा सिंह में होने से मन स्वाभिमानी, उदार और निष्ठावान रहता है; सराहना आपका श्रेष्ठ रूप सामने लाती है।"),
  b("With the Moon in Kanya, the mind is thoughtful and orderly; being useful gives you satisfaction.", "चंद्रमा कन्या में होने से मन विचारशील और व्यवस्थित रहता है; उपयोगी होना आपको संतोष देता है।"),
  b("With the Moon in Tula, you seek balance and pleasant company; harsh words upset you.", "चंद्रमा तुला में होने से आप संतुलन और सुखद संगति चाहते हैं; कटु वचन आपको व्यथित करते हैं।"),
  b("With the Moon in Vrishchika, feelings run deep and private; trust, once given, is complete.", "चंद्रमा वृश्चिक में होने से भावनाएँ गहरी और निजी रहती हैं; एक बार विश्वास हो जाए तो पूरा होता है।"),
  b("With the Moon in Dhanu, the mind is hopeful and principled; you need meaning and freedom.", "चंद्रमा धनु में होने से मन आशावान और सिद्धांतप्रिय रहता है; आपको सार्थकता और स्वतंत्रता चाहिए।"),
  b("With the Moon in Makara, the mind is serious and responsible; you show love through actions.", "चंद्रमा मकर में होने से मन गंभीर और ज़िम्मेदार रहता है; आप प्रेम को कर्म से जताते हैं।"),
  b("With the Moon in Kumbha, the mind is independent and humane; friends and ideas matter much to you.", "चंद्रमा कुम्भ में होने से मन स्वतंत्र और मानवीय रहता है; मित्र और विचार आपके लिए महत्वपूर्ण हैं।"),
  b("With the Moon in Meena, the heart is gentle and imaginative; music, prayer and quiet restore you.", "चंद्रमा मीन में होने से हृदय सौम्य और कल्पनाशील रहता है; संगीत, प्रार्थना और एकांत आपको शांति देते हैं।"),
];

const NAKSHATRA: Bilingual[] = [
  b("quick to act, helpful and fond of fresh beginnings", "फुर्तीले, सहायक और नए आरंभ के प्रेमी"),
  b("determined, creative and able to carry responsibility", "दृढ़निश्चयी, सृजनशील और दायित्व निभाने वाले"),
  b("sharp, truthful and protective of what is right", "तेजस्वी, सत्यवादी और धर्म के रक्षक"),
  b("graceful, steady and drawn to growth and beauty", "सुशील, स्थिर तथा उन्नति व सौंदर्य के प्रेमी"),
  b("curious, gentle and always searching for something better", "जिज्ञासु, कोमल और सदा बेहतर की खोज में रहने वाले"),
  b("intelligent, persistent and able to rise after difficulty", "बुद्धिमान, परिश्रमी और कठिनाई से उबरने वाले"),
  b("optimistic, forgiving and able to start again with grace", "आशावादी, क्षमाशील और पुनः आरंभ करने में सक्षम"),
  b("nurturing, dutiful and respected for good advice", "पालनकर्ता, कर्तव्यनिष्ठ और सलाह के लिए सम्मानित"),
  b("observant, clever and protective of loved ones", "सूक्ष्मदर्शी, चतुर और अपनों के रक्षक"),
  b("dignified, respectful of ancestors and naturally leading", "गरिमामय, पूर्वजों का आदर करने वाले और नेतृत्वशील"),
  b("warm, artistic and fond of celebration", "मिलनसार, कलाप्रिय और उत्सव प्रेमी"),
  b("generous, reliable and a true friend", "उदार, भरोसेमंद और सच्चे मित्र"),
  b("skilful with the hands, witty and resourceful", "हस्तकुशल, विनोदी और सूझबूझ वाले"),
  b("bright, stylish and gifted at design and building", "तेजस्वी, सुरुचिपूर्ण और रचना में निपुण"),
  b("independent, tactful and good at trade", "स्वतंत्र, व्यवहारकुशल और व्यापार में दक्ष"),
  b("goal-minded, spirited and willing to work for success", "लक्ष्य के प्रति समर्पित, उत्साही और परिश्रमी"),
  b("devoted, cooperative and successful far from home too", "समर्पित, सहयोगी और घर से दूर भी सफल"),
  b("experienced beyond your years and protective", "आयु से अधिक अनुभवी और संरक्षक स्वभाव के"),
  b("a seeker of roots and truth, frank and resolute", "सत्य की जड़ तक जाने वाले, स्पष्ट और संकल्पी"),
  b("confident, persuasive and fond of refinement", "आत्मविश्वासी, प्रभावशाली वाणी वाले और सुसंस्कृत"),
  b("principled, hardworking and honoured over time", "सिद्धांतवादी, कर्मठ और समय के साथ सम्मानित"),
  b("a good listener, learned and courteous", "अच्छे श्रोता, विद्वान और विनम्र"),
  b("energetic, musical and drawn to prosperity", "ऊर्जावान, संगीत प्रेमी और समृद्धि की ओर अग्रसर"),
  b("independent, thoughtful and interested in healing and research", "स्वतंत्र, चिंतनशील तथा चिकित्सा व शोध में रुचि वाले"),
  b("idealistic, intense and devoted to a cause", "आदर्शवादी, गहन और लक्ष्य के प्रति निष्ठावान"),
  b("patient, wise and charitable", "धैर्यवान, ज्ञानी और दानशील"),
  b("kind, protective of others and comfortable with the whole world", "दयालु, परोपकारी और सबके साथ सहज"),
];

/** planet × house (1..12): what the placement traditionally indicates. */
const IN_HOUSE: Record<PlanetKey, [string, string][]> = {
  Sun: [
    ["a confident, self-respecting nature and a visible presence", "आत्मविश्वास, स्वाभिमान और प्रभावशाली व्यक्तित्व"],
    ["earnings through your own authority; speak gently within the family", "अपने प्रभाव से धनार्जन; परिवार में वाणी मधुर रखें"],
    ["courage, initiative and success through personal effort", "साहस, पहल और पुरुषार्थ से सफलता"],
    ["pride in home and roots; give your mother and household time", "घर व कुल पर गर्व; माता और परिवार को समय दें"],
    ["a bright, decisive intellect and a gift for guiding the young", "तेज़, निर्णायक बुद्धि और मार्गदर्शन की क्षमता"],
    ["strength to win competitions and serve with distinction", "प्रतिस्पर्धा में विजय और सेवा में यश"],
    ["a proud, capable partner; mutual respect keeps the bond warm", "स्वाभिमानी, योग्य जीवनसाथी; परस्पर सम्मान से संबंध मधुर"],
    ["interest in deep subjects; handle shared money openly", "गूढ़ विषयों में रुचि; साझा धन में पारदर्शिता रखें"],
    ["faith, good counsel from elders and fortune through righteous work", "आस्था, बड़ों का आशीर्वाद और सत्कर्म से भाग्योदय"],
    ["strong career, leadership and public honour", "सशक्त करियर, नेतृत्व और सार्वजनिक सम्मान"],
    ["steady gains and influential friends", "निरंतर लाभ और प्रभावशाली मित्र"],
    ["success away from the birthplace; keep an eye on spending", "जन्मस्थान से दूर सफलता; व्यय पर ध्यान रखें"],
  ],
  Moon: [
    ["a gentle, likeable personality with changing moods", "सौम्य, लोकप्रिय व्यक्तित्व और भावुक मन"],
    ["sweet speech, family affection and fluctuating but real savings", "मधुर वाणी, पारिवारिक स्नेह और घटता-बढ़ता धन संचय"],
    ["a courageous imagination and warmth toward siblings", "कल्पनाशील साहस और भाई-बहनों से स्नेह"],
    ["deep love of home and mother, and comfort in property", "घर व माता से गहरा प्रेम और गृह-सुख"],
    ["a quick, creative mind and affection for children", "तीव्र रचनात्मक बुद्धि और संतान से स्नेह"],
    ["a helpful nature; protect your peace of mind with routine", "सेवाभावी स्वभाव; नियमित दिनचर्या से मन शांत रखें"],
    ["an attractive, caring partner and a love of companionship", "आकर्षक, स्नेही जीवनसाथी और साथ की चाह"],
    ["a sensitive, intuitive mind that benefits from calm practices", "संवेदनशील, अंतर्ज्ञानी मन; ध्यान-योग लाभकारी"],
    ["devotion, pilgrimage and the blessing of elders", "भक्ति, तीर्थयात्रा और गुरुजनों का आशीर्वाद"],
    ["work that serves the public and changes that lift you higher", "जनसेवा से जुड़ा कार्य और उन्नति देने वाले परिवर्तन"],
    ["many well-wishers and gains through people", "अनेक हितैषी और लोगों के माध्यम से लाभ"],
    ["a taste for travel, solitude and charity", "यात्रा, एकांत और दान में रुचि"],
  ],
  Mars: [
    ["energy, courage and a competitive spirit", "ऊर्जा, साहस और प्रतिस्पर्धी स्वभाव"],
    ["drive to earn; choose words with care", "धन कमाने की लगन; वाणी में संयम रखें"],
    ["great bravery, initiative and victory through effort", "अदम्य साहस, पहल और परिश्रम से विजय"],
    ["ambition for land and home; keep domestic talk calm", "भूमि-भवन की आकांक्षा; घर में शांति से बात करें"],
    ["sharp technical intelligence and bold decisions", "तीक्ष्ण तकनीकी बुद्धि और साहसिक निर्णय"],
    ["power to overcome rivals and obstacles", "शत्रु और बाधाओं पर विजय की शक्ति"],
    ["an energetic partner; patience turns passion into harmony", "ऊर्जावान जीवनसाथी; धैर्य से प्रेम में सामंजस्य"],
    ["resilience and a talent for investigation; avoid haste", "सहनशक्ति और खोज-प्रवृत्ति; जल्दबाज़ी से बचें"],
    ["a fighter for principles; respect elders' advice", "सिद्धांतों के लिए संघर्ष; बड़ों की सलाह मानें"],
    ["excellent drive in career, administration or technical fields", "करियर, प्रशासन या तकनीकी क्षेत्र में उत्तम पराक्रम"],
    ["strong income and goals achieved by action", "अच्छी आय और कर्म से लक्ष्य-प्राप्ति"],
    ["spend energy wisely; success in distant places", "ऊर्जा का सदुपयोग करें; दूर स्थानों में सफलता"],
  ],
  Mercury: [
    ["a witty, youthful and intelligent personality", "हाज़िरजवाब, युवा और बुद्धिमान व्यक्तित्व"],
    ["clever speech and skill in handling money", "चतुर वाणी और धन-प्रबंधन में कुशलता"],
    ["talent for writing, business and communication", "लेखन, व्यापार और संवाद की प्रतिभा"],
    ["a learned home atmosphere and gains in property through good sense", "विद्यामय घर और समझदारी से संपत्ति लाभ"],
    ["excellent learning ability and analytical skill", "उत्तम ग्रहण शक्ति और विश्लेषण क्षमता"],
    ["skill in solving problems and winning discussions", "समस्याएँ सुलझाने और तर्क में जीतने की कुशलता"],
    ["an intelligent, communicative partner", "बुद्धिमान, संवादप्रिय जीवनसाथी"],
    ["a research mind and an interest in hidden knowledge", "शोध-बुद्धि और गुप्त विद्याओं में रुचि"],
    ["love of study, law or philosophy; fortune through learning", "अध्ययन, विधि या दर्शन में रुचि; विद्या से भाग्य"],
    ["success in commerce, technology, teaching or writing", "वाणिज्य, तकनीक, शिक्षण या लेखन में सफलता"],
    ["several sources of income and clever friends", "आय के अनेक स्रोत और बुद्धिमान मित्र"],
    ["a thoughtful private life; check papers before signing", "चिंतनशील निजी जीवन; हस्ताक्षर से पहले कागज़ पढ़ें"],
  ],
  Jupiter: [
    ["wisdom, goodwill and a respected character", "ज्ञान, सद्भाव और सम्मानित चरित्र"],
    ["family prosperity and truthful, weighty speech", "कुटुंब में समृद्धि और सत्य व प्रभावी वाणी"],
    ["courage guided by wisdom and support to siblings", "विवेकपूर्ण साहस और भाई-बहनों को सहयोग"],
    ["a happy home, a caring mother and comforts", "सुखी घर, स्नेही माता और सुख-सुविधाएँ"],
    ["fine intelligence, good judgment and joy from children", "उत्तम बुद्धि, विवेक और संतान से आनंद"],
    ["service with integrity; keep a balanced diet and routine", "ईमानदार सेवा; संतुलित आहार व दिनचर्या रखें"],
    ["a wise, supportive partner and a blessed marriage", "समझदार, सहयोगी जीवनसाथी और शुभ विवाह"],
    ["protection in times of change and interest in spiritual study", "परिवर्तन के समय रक्षा और आध्यात्मिक अध्ययन में रुचि"],
    ["excellent fortune, dharma and the blessing of teachers", "उत्तम भाग्य, धर्म और गुरु-कृपा"],
    ["honourable career as an adviser, teacher or leader", "सलाहकार, शिक्षक या नेता के रूप में सम्मानित कर्म"],
    ["abundant gains and noble friends", "प्रचुर लाभ और सज्जन मित्र"],
    ["generosity, pilgrimage and success abroad", "दानशीलता, तीर्थयात्रा और विदेश में सफलता"],
  ],
  Venus: [
    ["charm, good taste and a pleasing appearance", "आकर्षण, सुरुचि और मनोहर व्यक्तित्व"],
    ["sweet speech, comfort and wealth in the family", "मीठी वाणी, पारिवारिक सुख और धन"],
    ["artistic talent and affectionate ties with siblings", "कला-प्रतिभा और भाई-बहनों से मधुर संबंध"],
    ["a beautiful home, vehicles and domestic happiness", "सुंदर घर, वाहन और गृह-सुख"],
    ["creativity, romance with dignity and gifted children", "सृजनात्मकता, मर्यादित प्रेम और गुणी संतान"],
    ["grace in service; moderate luxuries and sweets", "सेवा में शालीनता; विलास और मीठे में संयम रखें"],
    ["a loving, attractive partner and marital comfort", "प्रेमी, आकर्षक जीवनसाथी और वैवाहिक सुख"],
    ["gains through partnership and a private, deep affection", "साझेदारी से लाभ और गहरा निजी स्नेह"],
    ["fortune through art, devotion and marriage", "कला, भक्ति और विवाह से भाग्योदय"],
    ["success in creative, hospitality, design or finance work", "रचनात्मक, आतिथ्य, डिज़ाइन या वित्त क्षेत्र में सफलता"],
    ["gains, pleasant friends and fulfilled wishes", "लाभ, प्रिय मित्र और मनोकामना पूर्ति"],
    ["enjoyment of comforts and travel; keep a budget", "सुख-सुविधा व यात्रा का आनंद; बजट बनाकर चलें"],
  ],
  Saturn: [
    ["a serious, patient nature that matures beautifully", "गंभीर, धैर्यवान स्वभाव जो आयु के साथ निखरता है"],
    ["careful saving; wealth grows slowly and lasts", "सोच-समझकर बचत; धन धीरे बढ़ता और टिकता है"],
    ["perseverance that defeats every hurdle", "हर बाधा को पार करने वाला अध्यवसाय"],
    ["duty toward home; property comes with patient effort", "घर के प्रति कर्तव्य; धैर्य से संपत्ति प्राप्ति"],
    ["deep, methodical study; give children your time", "गहन, क्रमबद्ध अध्ययन; संतान को समय दें"],
    ["excellent stamina in service and over competitors", "सेवा में उत्तम सहनशक्ति और प्रतिद्वंद्वियों पर विजय"],
    ["a mature, dependable partner; marriage strengthens with time", "परिपक्व, भरोसेमंद जीवनसाथी; समय के साथ विवाह सुदृढ़"],
    ["steadiness through change and careful handling of shared assets", "परिवर्तन में स्थिरता और साझा संपत्ति में सावधानी"],
    ["fortune that rises through discipline and honest work", "अनुशासन और ईमानदार श्रम से भाग्योदय"],
    ["a solid career built step by step, with lasting authority", "क्रमशः निर्मित सुदृढ़ करियर और स्थायी अधिकार"],
    ["reliable long-term income", "दीर्घकालिक और विश्वसनीय आय"],
    ["quiet work, foreign links and a taste for simplicity", "एकांत कार्य, विदेश संबंध और सादगी प्रिय"],
  ],
  Rahu: [
    ["an unusual, ambitious personality that draws attention", "असाधारण, महत्वाकांक्षी और ध्यान खींचने वाला व्यक्तित्व"],
    ["strong wish to earn; keep speech and accounts clear", "धन की तीव्र इच्छा; वाणी और हिसाब साफ़ रखें"],
    ["bold enterprise and success in media or technology", "साहसिक उद्यम; मीडिया या तकनीक में सफलता"],
    ["a wish for a grand home; nurture peace within it", "भव्य घर की चाह; घर में शांति बनाए रखें"],
    ["original ideas; choose speculation with great care", "मौलिक विचार; सट्टे-जोखिम में बहुत सावधानी"],
    ["clever victory over rivals and difficulties", "चतुराई से विरोधियों और कठिनाइयों पर विजय"],
    ["a partner from a different background; build trust openly", "भिन्न पृष्ठभूमि का जीवनसाथी; खुलेपन से विश्वास बनाएँ"],
    ["sudden turns that teach; avoid shortcuts", "अचानक मोड़ जो सिखाते हैं; छोटे रास्तों से बचें"],
    ["new paths in belief and travel to far places", "विचारों में नए मार्ग और दूर की यात्राएँ"],
    ["rapid rise in career, especially in new fields", "करियर में तेज़ उन्नति, विशेषकर नए क्षेत्रों में"],
    ["large gains and a wide circle", "बड़े लाभ और विस्तृत परिचय क्षेत्र"],
    ["foreign connections; protect sleep and savings", "विदेश से संबंध; नींद और बचत का ध्यान रखें"],
  ],
  Ketu: [
    ["a reflective, independent nature with keen intuition", "चिंतनशील, स्वतंत्र और अंतर्ज्ञानी स्वभाव"],
    ["simple needs; speak clearly to avoid misunderstanding", "सादी आवश्यकताएँ; गलतफ़हमी से बचने को स्पष्ट बोलें"],
    ["quiet courage and skilful hands", "शांत साहस और हाथों की कुशलता"],
    ["a feeling of seeking roots; give the home your presence", "जड़ों की तलाश; घर को समय दें"],
    ["insight in occult, mathematics or spiritual study", "गणित, गूढ़ या आध्यात्मिक विद्या में अंतर्दृष्टि"],
    ["strength over obstacles without much noise", "बिना शोर के बाधाओं पर विजय"],
    ["a spiritual or reserved partner; keep talking to each other", "आध्यात्मिक या संकोची जीवनसाथी; संवाद बनाए रखें"],
    ["interest in research, healing and liberation", "शोध, उपचार और मोक्ष विषयों में रुचि"],
    ["a personal path of faith beyond rituals", "कर्मकांड से परे निजी आस्था का मार्ग"],
    ["work of depth and skill, with little wish for show", "गहराई व कौशल वाला कार्य, दिखावे से दूर"],
    ["gains through specialised knowledge", "विशेष ज्ञान से लाभ"],
    ["spiritual progress, meditation and peaceful sleep", "आध्यात्मिक उन्नति, ध्यान और शांत निद्रा"],
  ],
};

export const DASHA_MEANING: Record<PlanetKey, Bilingual> = {
  Sun: b("A period that favours recognition, responsibility and dealings with government or seniors. Lead with humility and look after your father and elders.", "सम्मान, दायित्व तथा सरकार या वरिष्ठों से जुड़े कार्यों के लिए अनुकूल समय। विनम्रता से नेतृत्व करें और पिता व बड़ों का ध्यान रखें।"),
  Moon: b("A period of emotion, family and public contact. Travel and changes of home are possible. Rest well and keep the mind calm.", "भावना, परिवार और जनसंपर्क का समय। यात्रा या निवास परिवर्तन संभव। पर्याप्त विश्राम करें और मन शांत रखें।"),
  Mars: b("A period of energy, enterprise and property matters. Excellent for effort and competition; avoid anger and haste.", "ऊर्जा, उद्यम और भूमि-भवन का समय। परिश्रम और प्रतिस्पर्धा के लिए उत्तम; क्रोध व जल्दबाज़ी से बचें।"),
  Mercury: b("A period for learning, business, writing and new skills. Good for study and trade; keep agreements in writing.", "विद्या, व्यापार, लेखन और नए कौशल का समय। अध्ययन व कारोबार के लिए शुभ; समझौते लिखित रखें।"),
  Jupiter: b("A generous period of growth, guidance, marriage and children. Good for study, auspicious ceremonies and long-term plans.", "उन्नति, मार्गदर्शन, विवाह और संतान का शुभ समय। अध्ययन, मांगलिक कार्य और दीर्घकालिक योजनाओं के लिए अनुकूल।"),
  Venus: b("A period of comfort, relationships, art and prosperity. Favourable for marriage and purchases; enjoy with moderation.", "सुख, संबंध, कला और समृद्धि का समय। विवाह व ख़रीदारी के लिए अनुकूल; भोग में संयम रखें।"),
  Saturn: b("A period that rewards patience, hard work and honesty. Progress is gradual but lasting. Serve elders and keep a regular routine.", "धैर्य, परिश्रम और ईमानदारी का फल देने वाला समय। प्रगति धीमी पर टिकाऊ होती है। बड़ों की सेवा करें और नियमित रहें।"),
  Rahu: b("A period of ambition, new directions and foreign or technical opportunities. Check facts carefully and avoid shortcuts.", "महत्वाकांक्षा, नई दिशाओं और विदेशी या तकनीकी अवसरों का समय। तथ्य जाँचें और छोटे रास्तों से बचें।"),
  Ketu: b("A period for reflection, research and spiritual growth. Finish old matters, keep things simple and decide without haste.", "चिंतन, शोध और आध्यात्मिक विकास का समय। पुराने कार्य निपटाएँ, सादगी रखें और सोच-समझकर निर्णय लें।"),
};

export const PLANET_REMEDY: Record<PlanetKey, { day: Bilingual; mantra: string; daan: Bilingual }> = {
  Sun: { day: b("Sunday", "रविवार"), mantra: "ॐ घृणि सूर्याय नमः", daan: b("wheat or jaggery", "गेहूँ या गुड़") },
  Moon: { day: b("Monday", "सोमवार"), mantra: "ॐ सों सोमाय नमः", daan: b("rice or milk", "चावल या दूध") },
  Mars: { day: b("Tuesday", "मंगलवार"), mantra: "ॐ अं अंगारकाय नमः", daan: b("red lentils", "लाल मसूर") },
  Mercury: { day: b("Wednesday", "बुधवार"), mantra: "ॐ बुं बुधाय नमः", daan: b("green moong", "हरी मूँग") },
  Jupiter: { day: b("Thursday", "गुरुवार"), mantra: "ॐ बृं बृहस्पतये नमः", daan: b("chana dal or turmeric", "चना दाल या हल्दी") },
  Venus: { day: b("Friday", "शुक्रवार"), mantra: "ॐ शुं शुक्राय नमः", daan: b("white sweets or curd", "सफ़ेद मिठाई या दही") },
  Saturn: { day: b("Saturday", "शनिवार"), mantra: "ॐ शं शनैश्चराय नमः", daan: b("black sesame or oil", "काले तिल या तेल") },
  Rahu: { day: b("Saturday", "शनिवार"), mantra: "ॐ रां राहवे नमः", daan: b("blue or grey cloth", "नीला या स्लेटी वस्त्र") },
  Ketu: { day: b("Tuesday", "मंगलवार"), mantra: "ॐ कें केतवे नमः", daan: b("a blanket to someone in need", "ज़रूरतमंद को कंबल") },
};

/** What an Antardasha of each planet tends to bring forward, short enough for a table cell. */
export const ANTARDASHA_FOCUS: Record<PlanetKey, Bilingual> = {
  Sun: b("Recognition, seniors, father", "सम्मान, वरिष्ठ, पिता"),
  Moon: b("Home, travel, peace of mind", "घर, यात्रा, मन की शांति"),
  Mars: b("Effort, property, courage", "परिश्रम, संपत्ति, साहस"),
  Mercury: b("Study, business, writing", "अध्ययन, व्यापार, लेखन"),
  Jupiter: b("Growth, marriage, children", "उन्नति, विवाह, संतान"),
  Venus: b("Comfort, relationships, purchases", "सुख, संबंध, ख़रीदारी"),
  Saturn: b("Patience, duty, steady work", "धैर्य, कर्तव्य, परिश्रम"),
  Rahu: b("Ambition, change, new places", "महत्वाकांक्षा, परिवर्तन, नए स्थान"),
  Ketu: b("Reflection, prayer, closure", "चिंतन, साधना, पुराने कार्य"),
};

/** Whom to pray to and one simple habit for each planet, from common family practice. */
export const PLANET_PRACTICE: Record<PlanetKey, { deity: Bilingual; practice: Bilingual }> = {
  Sun: { deity: b("Surya Dev", "सूर्य देव"), practice: b("Offer water to the rising Sun; respect your father.", "उगते सूर्य को जल दें; पिता का आदर करें।") },
  Moon: { deity: b("Lord Shiva", "भगवान शिव"), practice: b("Offer water on the Shivling; care for your mother.", "शिवलिंग पर जल चढ़ाएँ; माता की सेवा करें।") },
  Mars: { deity: b("Hanuman Ji", "हनुमान जी"), practice: b("Recite the Hanuman Chalisa; keep anger in check.", "हनुमान चालीसा पढ़ें; क्रोध पर संयम रखें।") },
  Mercury: { deity: b("Ganesha, Vishnu", "गणेश जी, विष्णु जी"), practice: b("Feed green fodder to a cow; speak truthfully.", "गाय को हरा चारा खिलाएँ; सत्य बोलें।") },
  Jupiter: { deity: b("Lord Vishnu", "भगवान विष्णु"), practice: b("Honour teachers and elders; apply a yellow tilak.", "गुरु व बड़ों का सम्मान करें; पीला तिलक लगाएँ।") },
  Venus: { deity: b("Maa Lakshmi", "माँ लक्ष्मी"), practice: b("Offer white flowers; keep the home clean and fragrant.", "श्वेत पुष्प अर्पित करें; घर स्वच्छ व सुगंधित रखें।") },
  Saturn: { deity: b("Shani Dev, Hanuman Ji", "शनि देव, हनुमान जी"), practice: b("Light a mustard-oil lamp; help workers and the needy.", "सरसों के तेल का दीपक जलाएँ; श्रमिकों व ज़रूरतमंदों की मदद करें।") },
  Rahu: { deity: b("Maa Durga", "माँ दुर्गा"), practice: b("Feed birds; avoid intoxicants and shortcuts.", "पक्षियों को दाना दें; नशे व छोटे रास्तों से बचें।") },
  Ketu: { deity: b("Lord Ganesha", "भगवान गणेश"), practice: b("Feed a stray dog; give a little time to quiet prayer.", "कुत्ते को रोटी खिलाएँ; कुछ समय शांत साधना करें।") },
};

const ELEMENT_CARE: Bilingual[] = [
  b("Fire signs do well with cooling food, enough water and a daily outlet for energy such as walking or yoga.", "अग्नि तत्व वाली राशियों के लिए शीतल आहार, पर्याप्त जल और प्रतिदिन टहलना या योग लाभकारी है।"),
  b("Earth signs do well with regular meals, light exercise and time outdoors to keep body and mind supple.", "पृथ्वी तत्व वाली राशियों के लिए नियमित भोजन, हल्का व्यायाम और खुली हवा में समय लाभकारी है।"),
  b("Air signs do well with fixed sleep hours, slow breathing and breaks from screens and worry.", "वायु तत्व वाली राशियों के लिए निश्चित निद्रा, प्राणायाम और चिंता व स्क्रीन से विश्राम लाभकारी है।"),
  b("Water signs do well with warm, fresh food, emotional rest and a little quiet every day.", "जल तत्व वाली राशियों के लिए ताज़ा गर्म भोजन, मानसिक विश्राम और प्रतिदिन कुछ शांत समय लाभकारी है।"),
];

const MONTHS_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्तूबर", "नवंबर", "दिसंबर"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthYear = (iso: string): Bilingual => {
  const [y, m] = iso.split("-").map(Number);
  return b(`${MONTHS_EN[(m ?? 1) - 1]} ${y}`, `${MONTHS_HI[(m ?? 1) - 1]} ${y}`);
};

const HOUSE_NTH_HI = ["पहला", "दूसरा", "तीसरा", "चौथा", "पाँचवाँ", "छठा", "सातवाँ", "आठवाँ", "नौवाँ", "दसवाँ", "ग्यारहवाँ", "बारहवाँ"];
const HOUSE_IN_HI = ["पहले", "दूसरे", "तीसरे", "चौथे", "पाँचवें", "छठे", "सातवें", "आठवें", "नौवें", "दसवें", "ग्यारहवें", "बारहवें"];

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const rashi = (i: number): Bilingual => b(RASHIS[i]!.en.split(" ")[0]!, RASHIS[i]!.hi);

function strength(p: PlanetPosition): Bilingual {
  if (["Exalted", "Moolatrikona", "Own sign"].includes(p.dignityEn))
    return b("It is strong here and can give its good results generously.", "यह यहाँ बलवान है और अपने शुभ फल भरपूर दे सकता है।");
  if (p.dignityEn === "Friendly") return b("It is in a friendly sign, which supports these results.", "यह मित्र राशि में है, जो इन फलों को सहारा देती है।");
  if (p.dignityEn === "Debilitated" || p.dignityEn === "Enemy sign")
    return b("It asks for steady effort here; results improve with patience and discipline.", "यहाँ इसे निरंतर प्रयास चाहिए; धैर्य और अनुशासन से फल बेहतर होते हैं।");
  return b("It gives balanced results, shaped by your own choices.", "यह संतुलित फल देता है, जो आपके अपने निर्णयों से आकार लेते हैं।");
}

export function buildFaladesh(report: FullPersonKundliReport): Faladesh {
  const fromMoon = report.timeUnknown;
  const first = fromMoon ? report.avakahada.rashiIndex : report.lagnaSignIndex;
  const houseOf = (p: PlanetPosition) => ((p.signIndex - first + 12) % 12) + 1;
  const planet = (k: PlanetKey) => report.planets.find((p) => p.key === k)!;
  const signOfHouse = (h: number) => (first + h - 1) % 12;
  const inHouse = (h: number) => report.planets.filter((p) => houseOf(p) === h);
  const phrase = (k: PlanetKey, h: number): Bilingual => b(IN_HOUSE[k][h - 1]![0], IN_HOUSE[k][h - 1]![1]);
  const list = (ps: PlanetPosition[]) =>
    b(ps.map((p) => PLANET_NAMES[p.key].en).join(" and "), ps.map((p) => PLANET_NAMES[p.key].hi).join(" व "));

  /** "The lord of your 10th house sits in the 11th house": the backbone of a house reading. */
  const lordReading = (h: number): Bilingual => {
    const lordKey = LORDS[signOfHouse(h)]!;
    const lord = planet(lordKey);
    const at = houseOf(lord);
    const s = strength(lord);
    const n = PLANET_NAMES[lordKey];
    const sign = rashi(signOfHouse(h));
    return b(
      `Your ${ordinal(h)} house is ${sign.en}, and its lord ${n.en} sits in the ${ordinal(at)} house of ${HOUSE_THEMES[at - 1]!.en}. This links ${HOUSE_THEMES[h - 1]!.en} with ${HOUSE_THEMES[at - 1]!.en}. ${s.en}`,
      `आपका ${HOUSE_NTH_HI[h - 1]} भाव ${sign.hi} राशि का है और उसका स्वामी ${n.hi} ${HOUSE_IN_HI[at - 1]} भाव (${HOUSE_THEMES[at - 1]!.hi}) में स्थित है। इससे ${HOUSE_THEMES[h - 1]!.hi} का संबंध ${HOUSE_THEMES[at - 1]!.hi} से जुड़ता है। ${s.hi}`,
    );
  };
  const occupants = (h: number): Bilingual => {
    const ps = inHouse(h);
    if (!ps.length) return b("", "");
    const names = list(ps);
    return b(
      ` With ${names.en} in this house, expect ${ps.map((p) => phrase(p.key, h).en).join("; also ")}.`,
      ` इस भाव में ${names.hi} होने से ${ps.map((p) => phrase(p.key, h).hi).join("; साथ ही ")} के संकेत हैं।`,
    );
  };
  const houseBlock = (title: Bilingual, h: number, extra?: Bilingual): FaladeshBlock => {
    const l = lordReading(h);
    const o = occupants(h);
    return { title, text: b(`${l.en}${o.en}${extra ? ` ${extra.en}` : ""}`, `${l.hi}${o.hi}${extra ? ` ${extra.hi}` : ""}`) };
  };

  const moonSign = report.avakahada.rashiIndex;
  const nak = report.avakahada.nakshatraIndex;
  const lagnaLordKey = LORDS[first]!;
  const lagnaLord = planet(lagnaLordKey);

  const nature: FaladeshBlock[] = [
    {
      title: fromMoon ? b("Your nature (from the Moon sign)", "आपका स्वभाव (चंद्र राशि से)") : b("Your nature (Lagna)", "आपका स्वभाव (लग्न)"),
      text: LAGNA[first]!,
    },
    { title: b("Your mind (Moon sign)", "आपका मन (चंद्र राशि)"), text: MOON[moonSign]!, planet: "Moon" },
    {
      title: b("Your birth star (Nakshatra)", "आपका जन्म नक्षत्र"),
      text: (() => {
        const sList = report.avakahada.syllables;
        const single = sList[Math.max(0, Math.min(sList.length - 1, (report.avakahada.pada || 1) - 1))] ?? sList[0] ?? "";
        return b(
          `Born in ${report.avakahada.nakshatraEn} Nakshatra, pada ${report.avakahada.pada}, you are by tradition ${NAKSHATRA[nak]!.en}. Its lord is ${report.avakahada.nakshatraLord}, and your auspicious name sound is "${single}".`,
          `${report.avakahada.nakshatraHi} नक्षत्र के ${report.avakahada.pada} चरण में जन्म होने से परंपरा के अनुसार आप ${NAKSHATRA[nak]!.hi} होते हैं। इस चरण के अनुसार आपका शुभ नामाक्षर "${single}" है।`,
        );
      })(),
    },
    {
      title: b("The ruler of your chart", "आपकी कुंडली का स्वामी"),
      planet: lagnaLordKey,
      text: (() => {
        const at = houseOf(lagnaLord);
        const p = phrase(lagnaLordKey, at);
        const s = strength(lagnaLord);
        return b(
          `${PLANET_NAMES[lagnaLordKey].en} rules your chart and is placed in the ${ordinal(at)} house, so much of your life turns on ${HOUSE_THEMES[at - 1]!.en}. It points to ${p.en}. ${s.en}`,
          `${PLANET_NAMES[lagnaLordKey].hi} आपकी कुंडली के स्वामी हैं और ${HOUSE_IN_HI[at - 1]} भाव में हैं, इसलिए जीवन में ${HOUSE_THEMES[at - 1]!.hi} का विशेष महत्व रहता है। यह ${p.hi} का संकेत देता है। ${s.hi}`,
        );
      })(),
    },
  ];

  const grahaPhal: FaladeshBlock[] = report.planets.map((p) => {
    const h = houseOf(p);
    const t = phrase(p.key, h);
    const s = strength(p);
    const sign = rashi(p.signIndex);
    return {
      planet: p.key,
      title: b(`${PLANET_NAMES[p.key].en} in the ${ordinal(h)} house (${sign.en})`, `${PLANET_NAMES[p.key].hi} ${HOUSE_IN_HI[h - 1]} भाव में (${sign.hi})`),
      text: b(`Indicates ${t.en}. ${s.en}`, `${t.hi} के संकेत। ${s.hi}`),
    };
  });

  const venus = planet("Venus");
  const d9 = report.vargas.find((v) => v.code === "D9");
  const marriageExtra = b(
    `Venus, the significator of marriage, is in ${rashi(venus.signIndex).en}${d9 ? ` and the Navamsa (D9) ascendant is ${rashi(d9.lagnaSignIndex).en}` : ""}. ${report.manglik.summaryEn}`,
    `विवाह के कारक शुक्र ${rashi(venus.signIndex).hi} राशि में हैं${d9 ? ` और नवांश लग्न ${rashi(d9.lagnaSignIndex).hi} है` : ""}। ${report.manglik.summaryHi}`,
  );

  const lifeAreas: FaladeshBlock[] = [
    houseBlock(b("Education and intellect", "विद्या और बुद्धि"), 5),
    houseBlock(b("Career and profession", "करियर और आजीविका"), 10),
    houseBlock(b("Wealth and savings", "धन और बचत"), 2),
    houseBlock(b("Income and gains", "आय और लाभ"), 11),
    houseBlock(b("Home, mother and property", "घर, माता और संपत्ति"), 4),
    houseBlock(b("Marriage and life partner", "विवाह और जीवनसाथी"), 7, marriageExtra),
  ];

  const wellbeing: FaladeshBlock[] = [
    {
      title: b("Health and daily care", "स्वास्थ्य और दिनचर्या"),
      text: b(
        `${ELEMENT_CARE[first % 4]!.en} This is general lifestyle guidance, not medical advice; please consult a doctor for any health concern.`,
        `${ELEMENT_CARE[first % 4]!.hi} यह सामान्य जीवन-शैली सुझाव है, चिकित्सा सलाह नहीं; किसी भी स्वास्थ्य समस्या के लिए डॉक्टर से परामर्श लें।`,
      ),
    },
    houseBlock(b("Fortune and dharma", "भाग्य और धर्म"), 9),
    houseBlock(b("Courage and family ties", "साहस और भाई-बहन"), 3),
  ];

  const md = report.vimshottari.periods;
  const current = Math.max(0, md.findIndex((m) => m.isCurrent));
  const dasha: FaladeshBlock[] = [];
  const now = md[current];
  if (now) {
    const key = now.lord as PlanetKey;
    const ad = now.antardashas.find((a) => a.isCurrent);
    const until = monthYear(now.endDate);
    dasha.push({
      planet: key,
      title: b(`Running now: ${PLANET_NAMES[key].en} Mahadasha, until ${until.en}`, `वर्तमान: ${PLANET_NAMES[key].hi} महादशा, ${until.hi} तक`),
      text: DASHA_MEANING[key],
    });
    if (ad) {
      const adKey = ad.lord as PlanetKey;
      const adEnd = monthYear(ad.endDate);
      dasha.push({
        planet: adKey,
        title: b(`Sub-period: ${PLANET_NAMES[adKey].en}, until ${adEnd.en}`, `अंतर्दशा: ${PLANET_NAMES[adKey].hi}, ${adEnd.hi} तक`),
        text: DASHA_MEANING[adKey],
      });
    }
    const next = md[current + 1];
    if (next) {
      const nextKey = next.lord as PlanetKey;
      const from = monthYear(next.startDate);
      dasha.push({
        planet: nextKey,
        title: b(`Coming next: ${PLANET_NAMES[nextKey].en} Mahadasha, from ${from.en}`, `आगे: ${PLANET_NAMES[nextKey].hi} महादशा, ${from.hi} से`),
        text: DASHA_MEANING[nextKey],
      });
    }
  }

  const remedyPlanets = [...new Set<PlanetKey>([lagnaLordKey, ...(now ? [now.lord as PlanetKey] : []), "Jupiter"])];
  const remedies = remedyPlanets.map((k) => ({
    planet: k,
    title: b(`For ${PLANET_NAMES[k].en}`, `${PLANET_NAMES[k].hi} के लिए`),
    ...PLANET_REMEDY[k],
  }));

  return {
    basis: fromMoon
      ? b(
          "Birth time is not known, so houses are counted from the Moon sign (Chandra Lagna).",
          "जन्म समय ज्ञात नहीं है, इसलिए भाव चंद्र राशि (चंद्र लग्न) से गिने गए हैं।",
        )
      : b("Houses are counted from the birth ascendant (Lagna).", "भाव जन्म लग्न से गिने गए हैं।"),
    nature,
    grahaPhal,
    lifeAreas,
    wellbeing,
    dasha,
    remedies,
  };
}
