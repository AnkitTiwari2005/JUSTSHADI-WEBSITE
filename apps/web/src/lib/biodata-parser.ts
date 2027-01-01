import {
  COMMUNITY_CANONICAL_MAP,
  LEGAL_MIN_AGE,
  normalizeIndianMobile,
  parseIsoDate,
} from "@justshadi/shared";
import { findCityByName } from "@justshadi/kundli";
import {
  DAY_PERIOD_WORDS_RE,
  HINDI_KEY_ALIASES,
  asciiDigits,
  dayPeriod,
  hasDevanagari,
  hindiCommunity,
  latinCareerWords,
  latinHeightUnits,
  latinMonths,
  latinPlaces,
  romanSpellings,
} from "./biodata-hindi.ts";
import { GST_STATES } from "./gst-states.ts";

export type GenderValue = "bride" | "groom";
export type MaritalStatusValue =
  | "never_married"
  | "divorced"
  | "awaiting_divorce"
  | "widow_widower"
  | "annulled";
export type ManglikStatusValue = "non_manglik" | "manglik" | "anshik_manglik" | "dont_know";
export type DietValue = "pure_veg" | "no_onion_garlic" | "jain" | "eggetarian" | "non_veg";

export interface ExtractedContactNumber {
  mobile: string;
  label: string;
}

export interface ParsedBiodata {
  firstName: string;
  lastName: string;
  gender: GenderValue;
  dob: string;
  mobile: string;
  additionalMobiles: ExtractedContactNumber[];
  email: string;
  religion: string;
  communitySlug: string;
  subCaste: string;
  maritalStatus: MaritalStatusValue;
  ownGotra: string;
  maternalGotra: string;
  grandmotherGotra: string;
  heightCm: string;
  weightKg: string;
  complexion: string;
  bloodGroup: string;
  motherTongue: string;
  citySlug: string;
  stateSlug: string;
  metroCluster: string;
  countryCode: string;
  nriResidencyStatus: string;
  nativeCity: string;
  ownHouse: boolean | null;
  educationTier: string;
  education: string;
  college: string;
  professionSector: string;
  occupation: string;
  employerName: string;
  incomeBracketPersonal: string;
  diet: DietValue | "";
  birthTime: string;
  birthTimeUnknown: boolean;
  birthPlace: string;
  birthLat: number | null;
  birthLng: number | null;
  birthTz: number | null;
  rashi: string;
  nakshatra: string;
  charan: number | null;
  manglikStatus: ManglikStatusValue;
  familyType: string;
  fatherOccupation: string;
  motherOccupation: string;
  siblingsSummary: string;
  hobbies: string[];
  bioShort: string;
  unmappedLines: string[];
  confidence: {
    parsedFieldCount: number;
    overall: number;
    gender: "explicit" | "inferred";
    dobEstimated: boolean;
    /** True when the number could be someone else's, or there was more than one to choose from. */
    mobileNeedsCheck: boolean;
    /** The biodata itself said these; otherwise the value is a placeholder for the desk to confirm. */
    religionStated: boolean;
    motherTongueStated: boolean;
    maritalStated: boolean;
    /** The living city was taken from the birth place because nothing else was given. */
    cityInferred: boolean;
    warnings: string[];
  };
}

export interface ParseBiodataOptions {
  filenameHint?: string;
  referenceDate?: Date;
}

type SectionKind =
  | "personal"
  | "education_career"
  | "astro"
  | "family"
  | "hobbies"
  | "contact_address"
  | "expectations";

type EntityContext = "candidate" | "father" | "mother" | "sibling" | "uncle";

type FieldKey =
  | "fullName"
  | "firstName"
  | "lastName"
  | "gender"
  | "lookingFor"
  | "dob"
  | "age"
  | "birthDateTime"
  | "heightAndManglik"
  | "communityAndGotra"
  | "rashiAndNakshatra"
  | "birthTime"
  | "birthPlace"
  | "birthTimeAndPlace"
  | "rashi"
  | "nakshatra"
  | "manglik"
  | "height"
  | "weight"
  | "complexion"
  | "bloodGroup"
  | "religion"
  | "community"
  | "subCaste"
  | "ownGotra"
  | "maternalGotra"
  | "grandmotherGotra"
  | "maritalStatus"
  | "motherTongue"
  | "education"
  | "college"
  | "occupation"
  | "employer"
  | "income"
  | "diet"
  | "hobbies"
  | "fatherName"
  | "fatherOccupation"
  | "motherName"
  | "motherOccupation"
  | "siblings"
  | "brother"
  | "sister"
  | "uncle"
  | "relative"
  | "familyType"
  | "city"
  | "state"
  | "nativePlace"
  | "address"
  | "ownHouse"
  | "mobile"
  | "fatherMobile"
  | "motherMobile"
  | "email"
  | "about"
  | "expectations"
  | "spokenLanguages"
  | "skills"
  | "ignore";

const KNOWN_AGARWAL_GOTRAS = new Set([
  "garg", "goyal", "goel", "singhal", "singal", "singla", "mittal", "bansal",
  "mangal", "mangla", "kansal", "jindal", "airan", "aeron", "tayal", "bindal",
  "goyan", "kuchhal", "kucchal", "kuchal", "tingal", "dharan", "nagal", "mudgal",
  "madhukul",
]);

const KNOWN_JAIN_GOTRAS = new Set([
  "oswal", "shrimali", "porwal", "parwar", "bagherwal", "humad", "patni", "sethi",
  "golapurva", "golarare", "saitwal", "gangwal", "kasliwal", "ajmera", "badjatya",
  "papdiwal", "sogani", "godha", "kala", "chhabra", "barjatya", "tongia", "rara",
  "choraria", "nahata", "baid", "luniya", "munot", "surana", "bothra", "sankhla",
  "sanghvi", "doshi", "jhaveri", "vora", "kumbhat", "golecha",
]);

const KNOWN_BRAHMIN_GOTRAS = new Set([
  "bhardwaj", "vashistha", "vashishtha", "vishwamitra", "jamadagni", "agastya",
  "kaushik", "vatsa", "gargya", "shandilya", "sandilya", "parashar", "upamanyu",
  "harita", "kaundinya", "srivatsa", "maudgalya", "bhrigu", "markandeya", "angiras",
  "katyayana", "sankritya", "shaunaka", "kanva",
]);

const KNOWN_RAJPUT_CLANS = new Set([
  "sisodia", "rathore", "chauhan", "tomar", "tanwar", "parmar", "solanki", "bhati",
  "kachwaha", "shekhawat", "bundela", "chandel", "baghel", "pundir", "gehlot",
  "jadon", "hada", "jhala", "jadeja", "sengar", "sikarwar",
]);

const FEMALE_FIRST_NAMES = new Set([
  "aarti", "akanksha", "ananya", "anchal", "anjali", "annu", "anshika", "anu",
  "anushka", "aparna", "archana", "arti", "arushi", "ashi", "ashna", "ayushi",
  "bhavna", "bhumi", "chahat", "charu", "chetna", "deepali", "deepika", "devika",
  "diksha", "dishi", "divya", "ekta", "garima", "gauri", "geeta", "gunjan",
  "harleen", "harpreet", "hema", "himani", "isha", "ishika", "ishita", "jahnvi",
  "jaspreet", "jyoti", "kajal", "kanika", "kavita", "khushi", "kirti", "komal",
  "kriti", "kritika", "kuhu", "latika", "mahak", "mahek", "mahima", "manisha",
  "manya", "meenal", "meera", "megha", "minakshi", "monika", "muskan", "nandini",
  "navya", "neha", "nidhi", "nikita", "nisha", "nishu", "nitya", "palak", "pallavi",
  "parul", "payal", "pooja", "pragya", "pranjal", "pratibha", "preeti", "prerna",
  "priya", "priyanka", "radhika", "rakhi", "rashmi", "rekha", "richa", "riddhi",
  "ritika", "ritu", "riya", "roshni", "ruchi", "ruchika", "sadhna", "sakshi",
  "saloni", "samiksha", "sanjana", "sapna", "sarika", "shagun", "shailja",
  "shalini", "sheetal", "shikha", "shilpa", "shivi", "shivangi", "shivani",
  "shradha", "shraddha", "shreya", "shruti", "shubhangi", "simran", "smriti",
  "sneha", "sonal", "sonali", "sonia", "stuti", "sukriti", "sumedha", "sunita",
  "supriya", "surbhi", "swati", "tanisha", "tanu", "tanvi", "tanya", "trisha",
  "twinkle", "urvashi", "vaishali", "vandana", "vanshika", "varsha", "vasundhara",
  "vibha", "vidhi", "yamini", "yukti",
]);

const MALE_FIRST_NAMES = new Set([
  "aarav", "aayush", "abhay", "abhinav", "abhishek", "aditya", "akash", "akhil",
  "akshay", "alok", "aman", "amar", "amit", "amitesh", "amrit", "anand", "aniket",
  "ankit", "ankur", "ankush", "anshul", "anuj", "anurag", "arjun", "arnav",
  "arpit", "arun", "arvind", "aryan", "ashish", "ashutosh", "ashwani", "atharv",
  "atul", "aviral", "ayush", "bharat", "bhaskar", "bhavesh", "bhupesh", "chaitanya",
  "chandan", "chetan", "chirag", "daksh", "deepak", "deepanshu", "dev", "devansh",
  "devendra", "dhairya", "dhiraj", "dhruv", "dinesh", "divyanshu", "gaurav",
  "girish", "gopal", "govind", "harish", "harsh", "harshit", "hemant", "himanshu",
  "hitesh", "ishaan", "jatin", "jay", "jayant", "jitendra", "kabeer", "kabir",
  "kapil", "karan", "kartik", "kartikeya", "keshav", "krishna", "kshitij", "kuldeep",
  "kunal", "laksh", "lakshay", "lakshya", "lalit", "lokesh", "madhav", "mahesh",
  "manan", "manav", "manish", "manoj", "mayank", "mayur", "mehul", "mohit", "mridul",
  "mudit", "mukesh", "mukund", "nakul", "naman", "naresh", "naveen", "neeraj",
  "nihar", "nikhil", "nikunj", "nilesh", "nishant", "nitin", "nitish", "pankaj",
  "parth", "piyush", "pradeep", "pramod", "pranav", "prashant", "prateek", "pratik",
  "praveen", "prem", "puneet", "raghav", "rahul", "raj", "rajat", "rajeev", "rajesh",
  "rakesh", "raman", "ramesh", "ranjan", "ravindra", "rishabh", "ritesh", "rohan",
  "rohit", "rupesh", "sachin", "sagar", "sahil", "samarth", "sameer", "sandeep",
  "sanjay", "sankalp", "sarthak", "satyam", "saurabh", "shivam", "shobhit",
  "shubham", "siddharth", "somil", "sourabh", "subham", "sudeep", "sudhir", "suhail",
  "sumit", "suneet", "sunil", "sunny", "suraj", "suresh", "sushant", "swastik",
  "tanmay", "tarun", "tushar", "uday", "ujjwal", "umang", "utkarsh", "vaibhav",
  "varun", "vasu", "vedant", "vibhor", "vijay", "vikas", "vikram", "vikrant",
  "vinay", "vineet", "vipin", "vipul", "vishal", "vishnu", "vivek", "yash", "yogesh",
]);

const MONTHS: Record<string, string> = {
  jan: "01", january: "01",
  feb: "02", february: "02",
  mar: "03", march: "03",
  apr: "04", april: "04",
  may: "05",
  jun: "06", june: "06",
  jul: "07", july: "07",
  aug: "08", august: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10",
  nov: "11", november: "11",
  dec: "12", december: "12",
};

const NON_NAME_HEADER_RE =
  /^(?:[|\s*॥।]*)(वैवाहिक|बायो\s?डाटा|बायोडाटा|परिचय|व्यक्तिगत|पारिवारिक|श्री\s+गणेश|ॐ|marriage|matrimonial|registration|.*\bform\b|bio[\s-]?data|curriculum[\s-]?vitae|resume|profile|shri\s+ganesh|shree\s+ganesh|om\b|ganeshay|shubh\s+vivah|personal\s+details|personal\s+information|basic\s+details|family\s+details|contact\s+details|education|profession|horoscope|kundli|page\s+\d+|justshadi|jeevansathi|shaadi\.com|bharatmatrimony)/i;

const KEY_ALIASES: Array<[string, FieldKey]> = [
  // Multi-word aliases first (matched longest-first)
  ["date & time of birth", "birthDateTime"],
  ["height / manglik", "heightAndManglik"],
  ["community & gotra", "communityAndGotra"],
  ["rashi / nakshatra", "rashiAndNakshatra"],
  ["birth", "birthDateTime"],
  ["date and time of birth", "birthDateTime"],
  ["birth date & time", "birthDateTime"],
  ["time & place of birth", "birthTimeAndPlace"],
  ["time and place of birth", "birthTimeAndPlace"],
  ["time / place of birth", "birthTimeAndPlace"],
  ["birth time & place", "birthTimeAndPlace"],
  ["birth time and place", "birthTimeAndPlace"],
  ["mobile father number", "fatherMobile"],
  ["father mobile number", "fatherMobile"],
  ["father's mobile", "fatherMobile"],
  ["fathers mobile", "fatherMobile"],
  ["father contact", "fatherMobile"],
  ["father phone", "fatherMobile"],
  ["mother mobile number", "motherMobile"],
  ["mother's mobile", "motherMobile"],
  ["mother contact", "motherMobile"],
  ["educational qualification", "education"],
  ["academic qualification", "education"],
  ["highest qualification", "education"],
  ["highest education", "education"],
  ["qualification details", "education"],
  ["college / university", "college"],
  ["university / college", "college"],
  ["institute / college", "college"],
  ["working status / occupation", "occupation"],
  ["occupation / profession", "occupation"],
  ["job profile / designation", "occupation"],
  ["present occupation", "occupation"],
  ["organization / company", "employer"],
  ["company / organization", "employer"],
  ["company name", "employer"],
  ["working with", "employer"],
  ["employer / business", "employer"],
  ["annual income", "income"],
  ["yearly income", "income"],
  ["monthly income", "income"],
  ["package / income", "income"],
  ["personal income", "income"],
  ["father's occupation", "fatherOccupation"],
  ["fathers occupation", "fatherOccupation"],
  ["father occupation", "fatherOccupation"],
  ["father profession", "fatherOccupation"],
  ["father's name", "fatherName"],
  ["fathers name", "fatherName"],
  ["father name", "fatherName"],
  ["mother's occupation", "motherOccupation"],
  ["mothers occupation", "motherOccupation"],
  ["mother occupation", "motherOccupation"],
  ["mother profession", "motherOccupation"],
  ["mother's name", "motherName"],
  ["mothers name", "motherName"],
  ["mother name", "motherName"],
  ["candidate name", "fullName"],
  ["full name", "fullName"],
  ["bride name", "fullName"],
  ["groom name", "fullName"],
  ["first name", "firstName"],
  ["last name", "lastName"],
  ["looking for", "lookingFor"],
  ["date of birth", "dob"],
  ["birth date", "dob"],
  ["time of birth", "birthTime"],
  ["birth time", "birthTime"],
  ["place of birth", "birthPlace"],
  ["birth place", "birthPlace"],
  ["birth city", "birthPlace"],
  ["janam tithi", "dob"],
  ["janam samay", "birthTime"],
  ["janam sthan", "birthPlace"],
  ["marital status", "maritalStatus"],
  ["martial status", "maritalStatus"],
  ["marrital status", "maritalStatus"],
  ["m. status", "maritalStatus"],
  ["m status", "maritalStatus"],
  ["maternal gotra", "maternalGotra"],
  ["mama gotra", "maternalGotra"],
  ["mama's gotra", "maternalGotra"],
  ["nanihal gotra", "maternalGotra"],
  ["nana gotra", "maternalGotra"],
  ["mother gotra", "maternalGotra"],
  ["dadi gotra", "grandmotherGotra"],
  ["grandmother gotra", "grandmotherGotra"],
  ["self gotra", "ownGotra"],
  ["own gotra", "ownGotra"],
  ["father gotra", "ownGotra"],
  ["gotra / gorta", "ownGotra"],
  ["sub caste", "subCaste"],
  ["sub-caste", "subCaste"],
  ["subcaste", "subCaste"],
  ["mother tongue", "motherTongue"],
  ["manglik status", "manglik"],
  ["manglik / dosh", "manglik"],
  ["moon sign / rashi", "rashi"],
  ["moon sign", "rashi"],
  ["rashi / moon sign", "rashi"],
  ["blood group", "bloodGroup"],
  ["skin tone", "complexion"],
  ["eating habits", "diet"],
  ["eating habit", "diet"],
  ["food habits", "diet"],
  ["food habit", "diet"],
  ["food preference", "diet"],
  ["dietary habits", "diet"],
  ["dietary preference", "diet"],
  ["elder brother", "brother"],
  ["younger brother", "brother"],
  ["brother(s)", "brother"],
  ["brothers", "brother"],
  ["elder sister", "sister"],
  ["younger sister", "sister"],
  ["sister(s)", "sister"],
  ["sisters", "sister"],
  ["paternal uncle", "uncle"],
  ["maternal uncle", "uncle"],
  ["grand father", "relative"],
  ["grandfather", "relative"],
  ["grand mother", "relative"],
  ["grandmother", "relative"],
  ["brother-in-law", "relative"],
  ["brother in law", "relative"],
  ["sister-in-law", "relative"],
  ["sister in law", "relative"],
  ["nanaji & nani", "relative"],
  ["nana & nani", "relative"],
  ["nanaji", "relative"],
  ["nana", "relative"],
  ["nani", "relative"],
  ["bua's", "relative"],
  ["buas", "relative"],
  ["bua", "relative"],
  ["mama's", "relative"],
  ["mamas", "relative"],
  ["mama", "relative"],
  ["chacha", "relative"],
  ["tau", "relative"],
  ["uncle", "uncle"],
  ["uncles", "uncle"],
  ["aunt", "relative"],
  ["contact us", "mobile"],
  ["family type", "familyType"],
  ["native place", "nativePlace"],
  ["ancestral place", "nativePlace"],
  ["village address", "nativePlace"],
  ["permanent address", "address"],
  ["residential address", "address"],
  ["current address", "address"],
  ["present address", "address"],
  ["current city", "city"],
  ["current location", "city"],
  ["lives in", "city"],
  ["residing in", "city"],
  ["residence", "city"],
  ["contact number", "mobile"],
  ["contact no", "mobile"],
  ["phone number", "mobile"],
  ["phone no", "mobile"],
  ["mobile number", "mobile"],
  ["mobile no", "mobile"],
  ["whatsapp no", "mobile"],
  ["whatsapp number", "mobile"],
  ["email id", "email"],
  ["e-mail", "email"],
  ["partner expectations", "expectations"],
  ["partner preference", "expectations"],
  ["about myself", "about"],
  ["about me", "about"],
  ["about my career", "about"],
  ["employed in", "occupation"],
  ["nature of business", "occupation"],
  ["organisation", "employer"],
  ["master's degree", "education"],
  ["masters degree", "education"],
  ["bachelor's degree", "education"],
  ["bachelors degree", "education"],
  ["res. address", "address"],
  ["res address", "address"],
  ["perm. address", "address"],
  ["perm address", "address"],
  ["family location", "city"],
  ["known languages", "spokenLanguages"],
  ["languages known", "spokenLanguages"],
  ["languages", "spokenLanguages"],
  ["language", "spokenLanguages"],
  ["nationality", "ignore"],
  ["category", "ignore"],
  ["gan", "ignore"],
  ["gana", "ignore"],
  ["nadi", "ignore"],
  ["yoni", "ignore"],
  ["varna", "ignore"],
  ["vashya", "ignore"],
  ["charan", "ignore"],
  ["skills", "skills"],
  // Short English / Hinglish / Typo aliases
  ["name", "fullName"],
  ["gender", "gender"],
  ["sex", "gender"],
  ["dob", "dob"],
  ["d.o.b", "dob"],
  ["born", "dob"],
  ["age", "age"],
  ["pob", "birthPlace"],
  ["tob", "birthTime"],
  ["rashi", "rashi"],
  ["raashi", "rashi"],
  ["nakshatra", "nakshatra"],
  ["nakshtra", "nakshatra"],
  ["manglik", "manglik"],
  ["mangalik", "manglik"],
  ["height", "height"],
  ["hight", "height"],
  ["weight", "weight"],
  ["wt", "weight"],
  ["complexion", "complexion"],
  ["complex", "complexion"],
  ["colour", "complexion"],
  ["color", "complexion"],
  ["religion", "religion"],
  ["caste", "community"],
  ["cast", "community"],
  ["community", "community"],
  ["samaj", "community"],
  ["gotra", "ownGotra"],
  ["gothra", "ownGotra"],
  ["gorta", "ownGotra"],
  ["gotr", "ownGotra"],
  ["gotram", "ownGotra"],
  ["qualification", "education"],
  ["qulification", "education"],
  ["education", "education"],
  ["edu", "education"],
  ["study", "education"],
  ["college", "college"],
  ["university", "college"],
  ["occupation", "occupation"],
  ["occup", "occupation"],
  ["profession", "occupation"],
  ["designation", "occupation"],
  ["career", "occupation"],
  ["work", "occupation"],
  ["job", "occupation"],
  ["business", "occupation"],
  ["company", "employer"],
  ["employer", "employer"],
  ["organization", "employer"],
  ["income", "income"],
  ["ctc", "income"],
  ["salary", "income"],
  ["package", "income"],
  ["diet", "diet"],
  ["hobbies", "hobbies"],
  ["hobby", "hobbies"],
  ["interests", "hobbies"],
  ["father", "fatherName"],
  ["mother", "motherName"],
  ["siblings", "siblings"],
  ["sibling", "siblings"],
  ["brother", "brother"],
  ["sister", "sister"],
  ["property", "ownHouse"],
  ["house", "ownHouse"],
  ["city", "city"],
  ["location", "city"],
  ["state", "state"],
  ["origin", "nativePlace"],
  ["hometown", "nativePlace"],
  ["address", "address"],
  ["candidate mobile", "mobile"],
  ["candidate contact", "mobile"],
  ["candidate phone", "mobile"],
  ["self mobile", "mobile"],
  ["mobile", "mobile"],
  ["mob", "mobile"],
  ["phone", "mobile"],
  ["ph", "mobile"],
  ["contact", "mobile"],
  ["whatsapp", "mobile"],
  ["email", "email"],
  ["status", "maritalStatus"],
  ["about", "about"],
  // Hindi Devanagari aliases
  ["नाम", "fullName"],
  ["पूरा नाम", "fullName"],
  ["जन्म तिथि", "dob"],
  ["जन्मतिथि", "dob"],
  ["उम्र", "age"],
  ["आयु", "age"],
  ["जन्म समय", "birthTime"],
  ["समय", "birthTime"],
  ["जन्म स्थान", "birthPlace"],
  ["कद", "height"],
  ["ऊंचाई", "height"],
  ["ऊँचाई", "height"],
  ["लंबाई", "height"],
  ["वजन", "weight"],
  ["रंग", "complexion"],
  ["धर्म", "religion"],
  ["जाति", "community"],
  ["समाज", "community"],
  ["गोत्र", "ownGotra"],
  ["मामा गोत्र", "maternalGotra"],
  ["मातृ गोत्र", "maternalGotra"],
  ["मांगलिक", "manglik"],
  ["मंगलीक", "manglik"],
  ["राशि", "rashi"],
  ["नक्षत्र", "nakshatra"],
  ["शिक्षा", "education"],
  ["योग्यता", "education"],
  ["व्यवसाय", "occupation"],
  ["नौकरी", "occupation"],
  ["कार्य", "occupation"],
  ["आय", "income"],
  ["वार्षिक आय", "income"],
  ["खानपान", "diet"],
  ["भोजन", "diet"],
  ["पिता का नाम", "fatherName"],
  ["पिता", "fatherName"],
  ["माता का नाम", "motherName"],
  ["माता", "motherName"],
  ["भाई", "brother"],
  ["बहन", "sister"],
  ["पता", "address"],
  ["निवास स्थान", "address"],
  ["मोबाइल", "mobile"],
  ["संपर्क", "mobile"],
  ["संपर्क सूत्र", "mobile"],
];

const ALL_KEY_ALIASES: Array<[string, FieldKey]> = [
  ...KEY_ALIASES,
  ...Object.entries(HINDI_KEY_ALIASES).flatMap(([key, labels]) =>
    labels.map((label): [string, FieldKey] => [label.normalize("NFC"), key as FieldKey])
  ),
];
const SORTED_KEY_ALIASES = [...ALL_KEY_ALIASES].sort((a, b) => b[0].length - a[0].length);
const KEY_LOOKUP = new Map<string, FieldKey>(ALL_KEY_ALIASES);

function cleanSpace(s: string | undefined | null): string {
  return (s ?? "").replace(/\u0000/g, "").replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim();
}

function smartNameCase(name: string): string {
  return cleanSpace(name)
    .split(/\s+/)
    .map((w) => {
      if (/^(dr|mr|ms|mrs|shri|smt|ca|er|adv)\.?$/i.test(w)) {
        return w.replace(/\.$/, "").replace(/^./, (c) => c.toUpperCase()) + (w.endsWith(".") ? "." : "");
      }
      const letters = w.replace(/[^a-zA-Z]/g, "");
      if (letters && (letters === letters.toUpperCase() || letters === letters.toLowerCase())) {
        return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      }
      return w;
    })
    .join(" ");
}

function splitCandidateName(rawName: string): {
  firstName: string;
  lastName: string;
  salutationCue: GenderValue | null;
} {
  let cleaned = cleanSpace(rawName)
    .replace(/\([^)]*\)/g, " ")
    .replace(/^(?:name|cand\.?\s*name)(?:\s*[:\-–—_]\s*|\s+)/i, "")
    .trim();

  let salutationCue: GenderValue | null = null;
  if (/^(miss|ms\.?|mrs\.?|km\.?|kumari|smt\.?|sau\.?|ayushmati|कुमारी|सुश्री|श्रीमती|आयुष्मती|सौ\.?\s?कां\.?|कु\.)\s+/iu.test(cleaned)) salutationCue = "bride";
  else if (/^(mr\.?|shri|shree|master|chi\.|श्री|चि\.|चिरंजीव)\s+/iu.test(cleaned)) salutationCue = "groom";

  cleaned = cleaned
    .replace(/^(miss|ms\.?|mrs\.?|km\.?|kumari|smt\.?|sau\.?|ayushmati|mr\.?|shri|shree|late|chi\.|कुमारी|सुश्री|श्रीमती|श्री|आयुष्मती|सौ\.?\s?कां\.?|कु\.|चि\.|चिरंजीव|स्व\.)\s+/giu, "")
    .trim();
  // Remove relational suffixes e.g. "S/o Mr. ..." or "D/o ..."
  const relIdx = cleaned.search(/\b(s\/o|d\/o|son of|daughter of)\b/i);
  if (relIdx > 0) cleaned = cleaned.slice(0, relIdx).trim();

  cleaned = smartNameCase(cleaned);
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "", salutationCue };
  if (parts.length === 1) return { firstName: parts[0]!.slice(0, 60), lastName: "", salutationCue };
  if (/^(dr\.?|ca|er\.?|adv\.?)$/i.test(parts[0]!) && parts.length >= 3) {
    return {
      firstName: `${parts[0]} ${parts[1]}`.slice(0, 60),
      lastName: parts.slice(2).join(" ").slice(0, 60),
      salutationCue,
    };
  }
  return {
    firstName: parts.slice(0, -1).join(" ").slice(0, 60),
    lastName: parts[parts.length - 1]!.slice(0, 60),
    salutationCue,
  };
}

function normalizeRawLines(rawText: string): string[] {
  return asciiDigits(rawText.normalize("NFC"))
    .replace(/\uFEFF/g, "")
    .replace(/[\u200B-\u200D]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => {
      let l = line.replace(/\u00A0/g, " ").trimStart();
      // Strip WhatsApp export timestamp & sender prefix e.g. "[12/11/26, 4:10 PM] Ankit: "
      l = l.replace(
        /^\[?\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4},\s*\d{1,2}:\d{2}(?:\s*[APap][Mm])?\]?\s*(?:-\s*)?(?:[^:\n]{1,35}:\s+)?/,
        ""
      );
      // Strip decorative OCR icon-glyph prefixes like "[2] ", "(©) ", "© ", "® " before labels
      l = l.replace(/^(?:\[\d{1,2}\]|\([©®@]\)|[©®○◆◇])\s+(?=[A-Za-z\u0900-\u097F])/g, "");
      // Strip non-asterisk decorative bullets/emojis first
      l = l.replace(/^[\s•▪▫◦‣⁃❖✦✧◆◇◈➤➔➜★☆✽✳✴❤❥●\-–—\p{Extended_Pictographic}\uFE0F]+(?=\s*[*A-Za-z0-9\u0900-\u097F])/u, "");
      // Unwrap WhatsApp *bold* labels like "*Name* : Rohan", "*Birth:* ...", or "*Marriage Biodata · ...*"
      l = l.replace(/^\*([^*]{1,40})\*\s*(?=[:\-–—_])/g, "$1");
      l = l.replace(/^\*([^*]{1,40})([:\-_])\*\s*/g, "$1$2 ");
      l = l.replace(/^\*?Marriage\s+Biodata\s*[·|:-]\s*([^*]+?)\*?\s*$/i, "Name: $1");
      // Strip any remaining leading bullet asterisk
      l = l.replace(/^\*+\s+(?=[A-Za-z0-9\u0900-\u097F])/, "");
      return l.replace(/\s+$/, "");
    })
    .filter((l) => l.trim().length > 0);
}

function canonicalKeyLookup(rawKey: string): FieldKey | null {
  const cleaned = cleanSpace(rawKey)
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/^[*_]+|[*_]+$/g, "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/[.:]+$/, "")
    .trim();
  if (!cleaned) return null;
  const direct = KEY_LOOKUP.get(cleaned);
  if (direct) return direct;
  // Also preserve dot forms like "res. address" when dotted, or dotless forms like "m status"
  const noDots = cleaned.replace(/\./g, "").replace(/\s+/g, " ").trim();
  const dotless = KEY_LOOKUP.get(noDots);
  if (dotless) return dotless;
  // Bilingual forms label a row in both languages: "जन्म समय / Time of Birth".
  const halves = cleaned.split(/\s*\/\s*/);
  if (halves.length === 2 && hasDevanagari(halves[0]!) !== hasDevanagari(halves[1]!)) {
    return canonicalKeyLookup(halves[0]!) ?? canonicalKeyLookup(halves[1]!);
  }
  return null;
}

function detectSectionHeading(line: string): SectionKind | null {
  const norm = cleanSpace(line).toLowerCase().replace(/^[*#=\-|]+|[*#=\-|]+$/g, "").trim();
  if (norm.length > 48) return null;
  if (/^(personal\s+(details|information|info|profile)|basic\s+details|candidate\s+details|व्यक्तिगत\s+(विवरण|जानकारी))/.test(norm)) {
    return "personal";
  }
  if (/^(education\s*(&|and)?\s*(career|profession|occupation)|career\s*(&|and)?\s*education|educational\s+details|professional\s+details|career\s+details|शिक्षा\s+(एवं|और|व)\s+व्यवसाय|शैक्षणिक\s+विवरण)/.test(norm)) {
    return "education_career";
  }
  if (/^(hobbies\s*(&|and)\s*interests?|interests?\s*(&|and)\s*hobbies|रुचि)/.test(norm)) {
    return "hobbies";
  }
  if (/^(horoscope|kundli|astro|astrological|birth\s+details|कुंडली)/.test(norm)) {
    return "astro";
  }
  if (/^(family\s+(details|background|information|info|profile)|parivar|पारिवारिक\s+(विवरण|जानकारी|परिचय))/.test(norm)) {
    return "family";
  }
  if (/^(contact\s+(details|information|info)|address\s+details|residential\s+details|संपर्क)/.test(norm)) {
    return "contact_address";
  }
  if (/^(partner\s+(expectations|preference|preferences)|about\s+(myself|candidate)|expectations)/.test(norm)) {
    return "expectations";
  }
  return null;
}

interface KeyValueHit {
  key: FieldKey;
  rawKey: string;
  value: string;
}

const UNAMBIGUOUS_SINGLE_SPACE_KEYS = new Set([
  "name", "gotra", "gothra", "gorta", "gotr", "gotram", "caste", "religion",
  "height", "weight", "complexion", "complex", "income", "salary", "mobile",
  "email", "manglik", "rashi", "nakshatra", "father", "mother", "city", "state",
]);

function matchKeyValueLine(line: string): KeyValueHit | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // 1a. Strong explicit delimiter split first so hyphenated keys like "Brother-in-law: Name" stay intact.
  const strongDelimMatch = trimmed.match(/^([^\t:=|]{1,42}?)\s*(?::-|\t|:=|[:—–=|]|->)(.*)$/);
  if (strongDelimMatch) {
    const candKey = canonicalKeyLookup(strongDelimMatch[1]!);
    if (candKey) {
      return { key: candKey, rawKey: cleanSpace(strongDelimMatch[1]), value: cleanSpace(strongDelimMatch[2]) };
    }
  }

  // 1b. Hyphen / underscore delimiter split (e.g. "Weight_80", "Cast - Agarwal")
  const softDelimMatch = trimmed.match(/^([^\t:=|]{1,42}?)\s*(?:_+|\s+-\s*|-\s+)(.*)$/);
  if (softDelimMatch) {
    const candKey = canonicalKeyLookup(softDelimMatch[1]!);
    if (candKey) {
      return { key: candKey, rawKey: cleanSpace(softDelimMatch[1]), value: cleanSpace(softDelimMatch[2]) };
    }
  }

  // 2. Standalone section/heading key on its own line (e.g. "Educational Qualification" or "Profession")
  const standalone = canonicalKeyLookup(trimmed);
  if (standalone) {
    return { key: standalone, rawKey: trimmed, value: "" };
  }

  // 3. Space-aligned column tables (2+ spaces or `\t`, e.g. "Date of Birth   28th February 1993", "Height    5.8 Feet")
  const colMatch = trimmed.match(/^([A-Za-z\u0900-\u097F][A-Za-z0-9\u0900-\u097F.'&\s\/-]{1,36}?)(?:\t|\s{2,})(.+)$/);
  if (colMatch) {
    const candKey = canonicalKeyLookup(colMatch[1]!);
    if (candKey) {
      return { key: candKey, rawKey: cleanSpace(colMatch[1]), value: cleanSpace(colMatch[2]) };
    }
  }

  // 4. Single-space prefix against known multi-word or unambiguous keys (e.g. "Name Arpit Jain", "Gotra Singhal")
  const lower = trimmed.toLowerCase();
  for (const [alias, fk] of SORTED_KEY_ALIASES) {
    if (!alias.includes(" ") && alias.length < 6 && !UNAMBIGUOUS_SINGLE_SPACE_KEYS.has(alias)) continue;
    if (lower.startsWith(alias)) {
      const rest = trimmed.slice(alias.length);
      if (/^(?:\s+|[:\-–—_]+)(.+)$/.test(rest)) {
        const cleanedVal = cleanSpace(rest.replace(/^[:\-–—_\s]+/, ""));
        if (alias === "name" && /^(?:of|is|and|to|for)\b/i.test(cleanedVal)) continue;
        return { key: fk, rawKey: trimmed.slice(0, alias.length), value: cleanedVal };
      }
    }
  }

  return null;
}

export function parseDobFlexible(raw: string): string {
  const s = cleanSpace(latinMonths(asciiDigits(raw)))
    .replace(/\([^)]*\)/g, " ")
    // Strip ordinals & OCR-garbled superscript suffixes (e.g. `18th`, `18"`, `18°`, `18’`, `18*`, `18™`, `18ᵗʰ`)
    .replace(/\b(\d{1,2})\s*(?:st|nd|rd|th|t[hln]|ᵗʰ|ˢᵗ|ⁿᵈ|ʳᵈ|["'“”’`°*™^]+)/gi, "$1")
    .trim();
  if (!s) return "";

  const iso = s.match(/\b((?:19|20)\d{2})[\/\-.\s](\d{1,2})[\/\-.\s](\d{1,2})\b/);
  if (iso) {
    const cand = `${iso[1]}-${iso[2]!.padStart(2, "0")}-${iso[3]!.padStart(2, "0")}`;
    if (parseIsoDate(cand)) return cand;
  }

  // Named month patterns: "28 February 1993", "14 -june-1998", "May 14, 1996"
  const dmyNamed = s.match(/\b(\d{1,2})\s*[-\s.,/]+\s*([A-Za-z]+)\s*[-\s.,/]+\s*((?:19|20)?\d{2})\b/);
  if (dmyNamed) {
    const m = MONTHS[dmyNamed[2]!.toLowerCase()];
    if (m) {
      let yr = dmyNamed[3]!;
      if (yr.length === 2) yr = Number(yr) > 35 ? `19${yr}` : `20${yr}`;
      const cand = `${yr}-${m}-${dmyNamed[1]!.padStart(2, "0")}`;
      if (parseIsoDate(cand)) return cand;
    }
  }

  const mdyNamed = s.match(/\b([A-Za-z]+)\s*[-\s.,/]+\s*(\d{1,2})\s*[,\s\-/]+\s*((?:19|20)\d{2})\b/);
  if (mdyNamed) {
    const m = MONTHS[mdyNamed[1]!.toLowerCase()];
    if (m) {
      const cand = `${mdyNamed[3]}-${m}-${mdyNamed[2]!.padStart(2, "0")}`;
      if (parseIsoDate(cand)) return cand;
    }
  }

  // Numeric DMY / MDY: "15/06/1998", "14-05-96"
  const num = s.match(/\b(\d{1,2})[\/\-.\s](\d{1,2})[\/\-.\s]((?:19|20)?\d{2})\b/);
  if (num) {
    let d = Number(num[1]);
    let m = Number(num[2]);
    let yr = num[3]!;
    if (yr.length === 2) yr = Number(yr) > 35 ? `19${yr}` : `20${yr}`;
    if (m > 12 && d <= 12) [d, m] = [m, d];
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const cand = `${yr}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      if (parseIsoDate(cand)) return cand;
    }
  }

  return "";
}

export function parseHeightToCm(raw: string, options: { unitsRequired?: boolean } = {}): number | null {
  const s = cleanSpace(latinHeightUnits(asciiDigits(raw)));
  if (!s) return null;

  const cmMatch = s.match(/\b(\d{3})\s*(?:cm|cms|centimeter|centimeters)\b/i);
  if (cmMatch) {
    const n = Number(cmMatch[1]);
    if (n >= 120 && n <= 225) return n;
  }

  const meterMatch = s.match(/\b1\.(\d{2})\s*m(?:eters?)?\b/i);
  if (meterMatch) {
    const n = 100 + Number(meterMatch[1]);
    if (n >= 120 && n <= 225) return n;
  }

  const ftInExplicit = s.match(/([4-7])\s*(?:ft\.?|feet|'|’|′)\s*(\d{1,2})?\s*(?:in\.?|inch|inches|"|”|″)?/i);
  if (ftInExplicit) {
    const ft = Number(ftInExplicit[1]);
    const inch = Number(ftInExplicit[2] ?? 0);
    if (inch <= 11) {
      const cm = Math.round((ft * 12 + inch) * 2.54);
      if (cm >= 120 && cm <= 225) return cm;
    }
  }

  // Scanning a whole page, a bare "6.5" is more likely an income than a height.
  if (options.unitsRequired) return null;

  // Indian shorthand comma/dot format: "5,4" or "5.8 Feet" or "5.8"
  const compactFt = s.match(/\b([4-7])\s*[.,]\s*(\d{1,2})\b(?:\s*(?:feet|ft))?/i);
  if (compactFt) {
    const ft = Number(compactFt[1]);
    const inch = Number(compactFt[2]);
    if (inch <= 11) {
      const cm = Math.round((ft * 12 + inch) * 2.54);
      if (cm >= 120 && cm <= 225) return cm;
    }
  }

  return null;
}

export function parseWeightToKg(raw: string): number | null {
  const m = cleanSpace(raw).match(/(\d{2,3})/);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 35 && n <= 165 ? n : null;
}

export function parseBirthTimeAndPlace(
  raw: string,
  fallbackCitySlug = ""
): {
  birthTime: string;
  birthTimeUnknown: boolean;
  birthPlace: string;
  birthLat: number | null;
  birthLng: number | null;
  birthTz: number | null;
} {
  const cleaned = cleanSpace(latinMonths(asciiDigits(raw)));
  let birthTime = "";
  let birthTimeUnknown = true;

  // Dates go first: the "14.03" of a dotted date must not be read as a time.
  const withoutDates = cleaned
    .replace(/\b(?:19|20)\d{2}[\/\-.\s]\d{1,2}[\/\-.\s]\d{1,2}\b/g, " ")
    .replace(/\b\d{1,2}[\/\-.\s]\d{1,2}[\/\-.\s](?:19|20)?\d{2}\b/g, " ");
  const period = dayPeriod(withoutDates);
  const tm =
    withoutDates.match(/(\d{1,2})\s*[:.]\s*(\d{2})\s*(am|pm|a\.m\.|p\.m\.)?/i) ??
    withoutDates.match(/(\d{1,2})\s*(?:बजकर\s*(\d{1,2})\s*मिनट|()(?=\s*बजे))()/) ??
    withoutDates.match(/\b(\d{1,2})()\s*(am|pm|a\.m\.|p\.m\.)(?![a-z])/i);
  if (tm) {
    let hh = Number(tm[1]);
    const mm = Number(tm[2] || 0);
    let ap = (tm[3] ?? "").replace(/\./g, "").toUpperCase();
    if (!ap && period) ap = period === "night" ? (hh === 12 || hh < 5 ? "AM" : "PM") : period.toUpperCase();
    if (ap === "PM" && hh < 12) hh += 12;
    if (ap === "AM" && hh === 12) hh = 0;
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      birthTime = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
      birthTimeUnknown = false;
    }
  }

  // The place stays as the family wrote it (Hindi or English).
  const rawPlace = cleanSpace(
    withoutDates
      .replace(/\d{1,2}\s*[:.]\s*\d{2}\s*(?:am|pm|a\.m\.|p\.m\.)?/gi, " ")
      .replace(/\b\d{1,2}\s*(?:am|pm)\b/gi, " ")
      .replace(DAY_PERIOD_WORDS_RE, " ")
      .replace(/[*]+/g, "")
  );
  const placeSegments = rawPlace
    .split(/[·|]/)
    .map((s) => cleanSpace(s.replace(/^[,;:\-–—\s\d]+|[,;:\-–—\s]+$/g, "")))
    .filter(Boolean);
  // A few Latin letters in front of a Hindi place are the remains of a smudged label.
  const placeCandidate = cleanSpace(placeSegments.join(", ")).replace(/^[A-Za-z]{1,4}\s+(?=[\u0900-\u097F])/, "");

  // Coordinates only for a city named exactly: a near miss would cast the kundli for the wrong place.
  let birthLat: number | null = null;
  let birthLng: number | null = null;
  let birthTz: number | null = null;
  const hit = latinPlaces(placeCandidate || fallbackCitySlug.replace(/-/g, " "))
    .split(",")
    .map((part) => findCityByName(part.replace(/[-_]/g, " ")))
    .find(Boolean);
  if (hit) {
    birthLat = hit.lat;
    birthLng = hit.lng;
    birthTz = hit.tzOffsetHours;
  }

  return {
    birthTime,
    birthTimeUnknown,
    birthPlace: placeCandidate.slice(0, 120),
    birthLat,
    birthLng,
    birthTz,
  };
}

function mapReligion(raw: string): string {
  const l = cleanSpace(raw).toLowerCase();
  if (!l) return "";
  if (
    l.includes("jain") ||
    l.includes("shwetambar") ||
    l.includes("svetambar") ||
    l.includes("digambar") ||
    l.includes("terapanth") ||
    l.includes("sthanakvasi") ||
    l.includes("murtipujak") ||
    l.includes("deravasi") ||
    l.includes("oswal") ||
    l.includes("shrimali") ||
    l.includes("जैन") ||
    l.includes("णमो") ||
    l.includes("जिनेन्द्र")
  )
    return "jain";
  if (l.includes("sikh") || l.includes("सिख") || l.includes("सिक्ख") || l.includes("ੴ")) return "sikh";
  if (l.includes("christian") || l.includes("ईसाई")) return "christian";
  if (l.includes("muslim") || l.includes("islam") || l.includes("मुस्लिम")) return "muslim";
  if (l.includes("buddh") || l.includes("बौद्ध")) return "buddhist";
  if (l.includes("hindu") || l.includes("सनातन") || l.includes("हिंदू") || l.includes("हिन्दू")) return "hindu";
  return "";
}

/** A gotra with brackets or bars in it is OCR noise. Leaving it blank gets it checked; keeping it hides the problem. */
const readableGotra = (value: string) => (/[\[\]{}|<>=~\\]/.test(value) ? "" : value);

function mapCommunityAndGotra(
  casteRaw: string,
  gotraRaw: string,
  religion: string,
  lastName: string
): { communitySlug: string; subCaste: string; ownGotra: string } {
  let ownGotra = cleanSpace(readableGotra(gotraRaw))
    .replace(/\b(?:gotra|gothra|gorta|self)\b[:\s]*/gi, "")
    .replace(/\([^)]*\)/g, "")
    .trim();
  const subCaste = cleanSpace(casteRaw).slice(0, 60);
  const c = `${casteRaw} ${subCaste}`.toLowerCase();

  let slug = "";
  for (const [k, canonical] of Object.entries(COMMUNITY_CANONICAL_MAP)) {
    // Whole words only: "Jatav" is not Jat and a "Sikhwal" Brahmin is not Sikh.
    if (new RegExp(`(?<![a-z])${k}s?(?![a-z])`).test(c)) {
      slug = canonical;
      break;
    }
  }

  if (!slug) slug = hindiCommunity(c);

  if (!slug) {
    if (/\b(agarwal|aggarwal|agrawal|bania[-\s]*agarwal)\b/i.test(c)) slug = "agarwal";
    else if (/\b(jain|digambar|shwetambar|svetambar|terapanth|terapanthi|bispanthi|taranpanthi|sthanakvasi|murtipujak|deravasi|oswal|shrimali|porwal|parwar|bagherwal|humad|saitwal)\b/i.test(c) || religion === "jain") slug = "jain";
    else if (/\b(gupta)\b/i.test(c)) slug = "gupta";
    else if (/\b(agrahari|maheshwari|khandelwal|varshney|barnwal|kesarwani|rastogi|jaiswal|modh|mahawar|vaishya|vaishy|vaish|baniya|bania)\b/i.test(c)) slug = "baniya";
    else if (/\b(brahmin|brahman|gaur|saraswat|kanyakubj|saryuparin|sanadhya|tyagi|bhumihar|maithil|kashmiri\s*pandit|pushkarna|nagar|audichya|deshastha|chitpavan|konkanastha|iyer|iyengar|namboodiri|mohyal|gsb|bhardwaj|sharma|pandit)\b/i.test(c)) slug = "brahmin";
    else if (/\b(jat\s*sikh|ramgarhia|sikh)\b/i.test(c)) slug = "sikh";
    else if (/\b(khatri|arora|ahluwalia|bhatia|saini|kamboj)\b/i.test(c)) slug = "khatri";
    else if (/\b(punjabi|panjabi)\b/i.test(c)) slug = "punjabi";
    else if (/\b(rajput|kshatriya|thakur|sisodia|rathore|chauhan|tomar|tanwar|parmar|solanki|bhati|kachwaha|shekhawat|bundela|chandel|baghel|pundir|gehlot|jadon|dogra)\b/i.test(c)) slug = "rajput";
    else if (/\b(kayastha|saxena|srivastava|mathur|bhatnagar|nigam|kulshrestha|asthana|johri)\b/i.test(c)) slug = "kayastha";
    else if (/\b(maratha|deshmukh|bhosale)\b/i.test(c)) slug = "maratha";
    else if (/\b(jat|jaat)\b/i.test(c)) slug = "jat";
    else if (/\b(yadav)\b/i.test(c)) slug = "yadav";
    else if (/\b(gujjar|gurjar)\b/i.test(c)) slug = "gujjar";
    else if (/\b(sindhi)\b/i.test(c)) slug = "sindhi";
    else if (/\b(marwari)\b/i.test(c)) slug = "marwari";
    else if (/\b(patel|lohana|gujarati)\b/i.test(c)) slug = "gujarati";
    else if (/\b(caste no bar)\b/i.test(c)) slug = "caste-no-bar";
  }

  // Fallback inference from surname / gotra only when no caste was written at all
  const lnLow = lastName.toLowerCase().trim();
  const gotraLow = ownGotra.toLowerCase().trim();
  if (!slug && !casteRaw.trim()) {
    if (gotraLow && KNOWN_AGARWAL_GOTRAS.has(gotraLow)) slug = "agarwal";
    else if (lnLow && KNOWN_AGARWAL_GOTRAS.has(lnLow)) slug = "agarwal";
    else if (gotraLow && KNOWN_JAIN_GOTRAS.has(gotraLow)) slug = "jain";
    else if (lnLow && KNOWN_JAIN_GOTRAS.has(lnLow)) slug = "jain";
    else if (lnLow === "agarwal" || lnLow === "aggarwal" || lnLow === "agrawal") slug = "agarwal";
    else if (lnLow === "jain") slug = "jain";
    else if (lnLow === "gupta") slug = "gupta";
    else if (/^(sharma|mishra|tiwari|pandey|dubey|shastri|trivedi|joshi|upadhyay|chaturvedi|dixit|dwivedi|pathak|shukla|bhatt|iyer|iyengar|kulkarni)$/.test(lnLow)) slug = "brahmin";
    else if (gotraLow && KNOWN_BRAHMIN_GOTRAS.has(gotraLow)) slug = "brahmin";
    else if (/^(kapoor|khanna|malhotra|chopra|arora|sethi|mehra|bhatia|tandon|grover|ahuja|chawla|gulati|kochhar|narang|oberoi|sabharwal|sachdeva|bhalla|bhasin|talwar|wadhwa|saluja)$/.test(lnLow)) slug = "khatri";
    else if (KNOWN_RAJPUT_CLANS.has(lnLow) || KNOWN_RAJPUT_CLANS.has(gotraLow)) slug = "rajput";
    else if (religion === "sikh") slug = "sikh";
  }

  if (!ownGotra && lnLow && KNOWN_AGARWAL_GOTRAS.has(lnLow) && slug === "agarwal") {
    ownGotra = smartNameCase(lnLow);
  }

  return {
    // Unknown stays blank: the desk chooses, the parser never makes up a community.
    communitySlug: slug.slice(0, 48),
    subCaste,
    ownGotra: ownGotra ? smartNameCase(ownGotra).slice(0, 60) : "",
  };
}

function mapMaritalStatus(raw: string): MaritalStatusValue {
  const s = cleanSpace(raw).toLowerCase();
  if (/अविवाहित/.test(s)) return "never_married";
  if (/awaiting\s*divorce|divorce\s*in\s*process|mutual\s*divorce\s*pending/.test(s)) return "awaiting_divorce";
  if (/divorc|separated|talaq|तलाक/.test(s)) return "divorced";
  if (/widow|विधवा|विधुर/.test(s)) return "widow_widower";
  if (/annul/.test(s)) return "annulled";
  return "never_married";
}

function mapDiet(raw: string): DietValue | "" {
  const d = cleanSpace(raw).toLowerCase();
  if (!d) return "";
  if (d.includes("jain") || d.includes("जैन")) return "jain";
  if (d.includes("no onion") || d.includes("no-onion") || d.includes("without onion") || d.includes("swaminarayan")) return "no_onion_garlic";
  if (d.includes("egg")) return "eggetarian";
  if (d.includes("non-veg") || d.includes("non veg") || d.includes("nonveg") || d.includes("मांसाहारी")) return "non_veg";
  if (d.includes("veg") || d.includes("शाकाहारी") || d.includes("निरामिष")) return "pure_veg";
  return "";
}

function mapManglik(raw: string): ManglikStatusValue {
  const m = cleanSpace(raw).toLowerCase();
  if (!m) return "dont_know";
  if (m.includes("partial") || m.includes("anshik") || m.includes("आंशिक")) return "anshik_manglik";
  if (m === "no" || m.includes("non") || m.includes("not manglik") || m.includes("नहीं")) return "non_manglik";
  if (m === "yes" || m.includes("manglik") || m.includes("मांगलिक") || m.includes("हाँ") || m.includes("हां")) return "manglik";
  return "dont_know";
}

function mapEducationTier(eduRaw: string): string {
  const e = eduRaw.toLowerCase();
  if (!e.trim()) return "";
  if (/\b(phd|ph\.d|doctorate)\b/.test(e)) return "doctorate";
  if (/\b(mbbs|md|ms\b|bds|mds|dm\b|mch)\b/.test(e)) return "md_ms";
  if (/\b(chartered\s*accountant|company\s*secretary|\bca\b|\bcs\b|\bcma\b|\bicwa\b|\bcfa\b)\b/.test(e)) return "ca_cs_cma";
  if (/\b(iit|iim|nit|bits|aiims|isi|xlri)\b/.test(e)) return "iit_iim";
  if (/\b(mba|pgdm|m\.?tech|m\.?e\.|m\.?sc|mca|m\.?com|ma|m\.a\.?|ll\.?m|master|post\s*grad|pg[-\s]*d)(?=$|[\s,;)(/.])/i.test(e)) return "masters";
  if (/\b(b\.?tech|b\.?e\.?|bca|bba|b\.?com|ba\b|b\.a\.|b\.?sc|ll\.?b|graduate|bachelor)\b/.test(e)) return "bachelors";
  if (/\b(diploma|polytechnic)\b/.test(e)) return "diploma";
  return "other";
}

function mapProfessionSector(occRaw: string, eduRaw: string): string {
  const s = `${occRaw} ${eduRaw}`.toLowerCase();
  if (!s.trim()) return "";
  if (/\b(doctor|mbbs|md|surgeon|dentist|bds|physician|medical|hospital|clinic|cardiolog|orthop|gynaec|pediat)\b/.test(s)) return "doctors";
  if (/\b(advocate|lawyer|legal|attorney|solicitor|high court|supreme court|district court|ll\.?m|ll\.?b|judge)\b/.test(s)) return "lawyers";
  if (/\b(chartered\s*accountant|ca\b|cpa|cfa|audit|tax|finance|investment\s*bank|banker|wealth|equity|actuary)\b/.test(s)) return "ca-finance";
  if (/\b(software|sde|developer|programmer|data\s*scien|cloud|devops|cyber|product\s*manager|vlsi|embedded|full\s*stack|backend|frontend|it\s*engineer|tech\s*lead)\b/.test(s)) return "it-software";
  if (/\b(ias|ips|ifs|irs|civil\s*service|upsc)\b/.test(s)) return "civil-services";
  if (/\b(army|navy|air\s*force|defence|major|captain|colonel)\b/.test(s)) return "defence";
  if (/\b(govt|government|psu|ministry|railways|rbi|sbi|bank\s*po|ssc)\b/.test(s)) return "government";
  if (/\b(teacher|professor|lecturer|faculty|school\s*teacher|educator|principal)\b/.test(s)) return "teachers";
  if (/\b(pilot|aviation|commercial\s*pilot|airline)\b/.test(s)) return "pilots";
  if (/\b(business|entrepreneur|director|founder|partner|proprietor|trader|export|import|manufacturing|textile|jewel|family\s*business|industrialist|dealer|self[\s-]employed)\b/.test(s)) return "business";
  if (/\b(mba|consulting|consultant|management|strategy|marketing|hr|sales|operations|general\s*manager|senior\s*manager|vice\s*president|\bgm\b)\b/.test(s)) return "mba";
  if (/\b(engineer|architect|mechanical|civil|electrical)\b/.test(s)) return "engineers";
  return "other";
}

function mapLocation(cityText: string, addressText: string, nativeRaw: string, stateText: string, fallbackPlace = "") {
  const rawLoc = latinPlaces(cityText);
  const addressRaw = latinPlaces(addressText);
  const stateRaw = latinPlaces(stateText);
  const combined = `${rawLoc} , ${addressRaw} , ${stateRaw} , ${latinPlaces(nativeRaw)} , ${fallbackPlace}`.trim();
  const low = combined.toLowerCase();

  let countryCode = "IN";
  let nriResidencyStatus = "";
  if (/\b(usa|united states|california|texas|new york|new jersey|chicago|seattle|san francisco|san jose|dallas|boston)\b/i.test(low)) {
    countryCode = "US";
    nriResidencyStatus = "NRI (USA)";
  } else if (/\b(uk|united kingdom|england|london|manchester|birmingham)\b/i.test(low)) {
    countryCode = "GB";
    nriResidencyStatus = "NRI (UK)";
  } else if (/\b(canada|toronto|vancouver|ontario|brampton|mississauga)\b/i.test(low)) {
    countryCode = "CA";
    nriResidencyStatus = "NRI (Canada)";
  } else if (/\b(australia|sydney|melbourne|brisbane|perth)\b/i.test(low)) {
    countryCode = "AU";
    nriResidencyStatus = "NRI (Australia)";
  } else if (/\b(uae|dubai|abu dhabi|sharjah)\b/i.test(low)) {
    countryCode = "AE";
    nriResidencyStatus = "NRI (UAE)";
  } else if (/\bsingapore\b/i.test(low)) {
    countryCode = "SG";
    nriResidencyStatus = "NRI (Singapore)";
  } else if (/\b(germany|berlin|munich|frankfurt)\b/i.test(low)) {
    countryCode = "DE";
    nriResidencyStatus = "NRI (Germany)";
  }

  let citySlug = "";
  if (/\brohini\b/i.test(low)) citySlug = "rohini";
  else if (/\b(tri\s*nagar|pitampura|model\s*town|shalimar\s*bagh|ashok\s*vihar|north\s*delhi)\b/i.test(low)) citySlug = "north-delhi";
  else if (/\b(dwarka|janakpuri|paschim\s*vihar|vikaspuri|rajouri|west\s*delhi)\b/i.test(low)) citySlug = "west-delhi";
  else if (/\b(vasant\s*kunj|saket|greater\s*kailash|hauz\s*khas|south\s*delhi)\b/i.test(low)) citySlug = "south-delhi";
  else if (/\b(ballabh?garh|faridabad)\b/i.test(low)) citySlug = "faridabad";
  else if (/\b(gurgaon|gurugram)\b/i.test(low)) citySlug = "gurugram";
  else if (/\bgreater\s*noida\b/i.test(low)) citySlug = "greater-noida";
  else if (/\bnoida\b/i.test(low)) citySlug = "noida";
  else if (/\bghaziabad\b/i.test(low)) citySlug = "ghaziabad";
  else if (/\bnew\s*delhi\b/i.test(low)) citySlug = "new-delhi";
  else if (/\bdelhi\b/i.test(low)) citySlug = "new-delhi";
  else if (/\bchandigarh\b/i.test(low)) citySlug = "chandigarh";
  else if (/\bmohali\b/i.test(low)) citySlug = "mohali";
  else if (/\bpanchkula\b/i.test(low)) citySlug = "panchkula";
  else if (/\b(bengaluru|bangalore)\b/i.test(low)) citySlug = "bengaluru";
  else if (/\b(mumbai|bombay)\b/i.test(low)) citySlug = "mumbai";
  else if (/\b(kolkata|calcutta)\b/i.test(low)) citySlug = "kolkata";
  else if (/\bjaipur\b/i.test(low)) citySlug = "jaipur";
  else if (/\bpune\b/i.test(low)) citySlug = "pune";
  else if (/\bhyderabad\b/i.test(low)) citySlug = "hyderabad";
  else if (/\bchennai\b/i.test(low)) citySlug = "chennai";
  else if (/\blucknow\b/i.test(low)) citySlug = "lucknow";
  else if (/\bahmedabad\b/i.test(low)) citySlug = "ahmedabad";
  else if (/\bgohana\b/i.test(low)) citySlug = "gohana";
  else if (/\b(sonipat|sonepat)\b/i.test(low)) citySlug = "sonipat";
  else if (/\bbahadurgarh\b/i.test(low)) citySlug = "bahadurgarh";
  else if (/\brohtak\b/i.test(low)) citySlug = "rohtak";
  else if (/\bhisar\b/i.test(low)) citySlug = "hisar";
  else if (/\bkarnal\b/i.test(low)) citySlug = "karnal";
  else if (/\bpanipat\b/i.test(low)) citySlug = "panipat";
  else if (/\b(bhiwani|sirsa|rewari|ambala|kurukshetra)\b/i.test(low)) {
    citySlug = low.match(/\b(bhiwani|sirsa|rewari|ambala|kurukshetra)\b/i)![1]!.toLowerCase();
  } else if (/\b(jhalawar|kota|udaipur|jodhpur|bikaner|ajmer|alwar|bharatpur|bhilwara)\b/i.test(low)) {
    citySlug = low.match(/\b(jhalawar|kota|udaipur|jodhpur|bikaner|ajmer|alwar|bharatpur|bhilwara)\b/i)![1]!.toLowerCase();
  } else if (/\b(moradabad|bareilly|meerut|agra|kanpur|varanasi|mathura|aligarh)\b/i.test(low)) {
    citySlug = low.match(/\b(moradabad|bareilly|meerut|agra|kanpur|varanasi|mathura|aligarh)\b/i)![1]!.toLowerCase();
  } else if (rawLoc) {
    citySlug = rawLoc
      .split(",")[0]!
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80);
  } else {
    // A city outside the list above, named in the address: "12, Vijay Nagar, Indore".
    const city = addressRaw
      .split(",")
      .reverse()
      .map((part) => findCityByName(part.replace(/[-\s]*\b\d{6}\b/g, "")))
      .find(Boolean);
    if (city) citySlug = city.id;
  }

  let stateSlug = "";
  for (const st of GST_STATES) {
    if (low.includes(st.name.toLowerCase())) {
      stateSlug = st.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      break;
    }
  }
  if (!stateSlug) {
    if (["rohini", "north-delhi", "west-delhi", "south-delhi", "east-delhi", "new-delhi", "delhi"].includes(citySlug)) {
      stateSlug = "delhi";
    } else if (
      ["faridabad", "gurugram", "gohana", "sonipat", "bahadurgarh", "rohtak", "hisar", "karnal", "panipat", "panchkula", "bhiwani", "sirsa", "rewari", "ambala", "kurukshetra"].includes(citySlug)
    ) {
      stateSlug = "haryana";
    } else if (
      ["noida", "greater-noida", "ghaziabad", "lucknow", "agra", "kanpur", "meerut", "varanasi", "moradabad", "bareilly", "mathura", "aligarh"].includes(citySlug)
    ) {
      stateSlug = "uttar-pradesh";
    } else if (citySlug === "chandigarh") {
      stateSlug = "chandigarh";
    } else if (citySlug === "mohali" || citySlug === "ludhiana" || citySlug === "amritsar" || citySlug === "jalandhar") {
      stateSlug = "punjab";
    } else if (
      ["jaipur", "jhalawar", "udaipur", "jodhpur", "kota", "bikaner", "ajmer", "alwar", "bharatpur", "bhilwara"].includes(citySlug)
    ) {
      stateSlug = "rajasthan";
    } else if (citySlug === "mumbai" || citySlug === "pune" || citySlug === "nagpur" || citySlug === "nashik") {
      stateSlug = "maharashtra";
    }
  }

  const metroCluster =
    ["delhi", "new-delhi", "rohini", "north-delhi", "west-delhi", "south-delhi", "east-delhi", "gurugram", "noida", "greater-noida", "ghaziabad", "faridabad"].includes(citySlug)
      ? "delhi-ncr"
      : citySlug === "mumbai"
        ? "mumbai"
        : citySlug === "bengaluru"
          ? "bengaluru"
          : citySlug === "jaipur"
            ? "jaipur"
            : "";

  return {
    citySlug,
    stateSlug,
    metroCluster,
    countryCode,
    nriResidencyStatus,
    nativeCity: cleanSpace(nativeRaw).slice(0, 80),
  };
}

const CANDIDATE_PHONE_RE = /\b(candidate|self|own|boy'?s?|girl'?s?|groom'?s?|bride'?s?)\b[^0-9]{0,20}\b(mobile|mob|phone|contact|whatsapp|number|no)\b/i;
const RELATIVE_LABEL_RE = /^(father|mother|brother|sister|uncle|mr\b|mr\.|mrs|shri|smt)/i;

/**
 * Which number is the candidate's own? Biodatas often list a parent first, and the account (with its activation link)
 * must not quietly go to whoever happens to be on top. Anything less than a clear answer is flagged for the desk.
 */
export function pickCandidateMobile(phones: ExtractedContactNumber[]): { mobile: string; needsCheck: boolean; fromRelative: boolean } {
  const own = phones.find((p) => p.label === "Candidate");
  if (own) return { mobile: own.mobile, needsCheck: false, fromRelative: false };
  const unattributed = phones.find((p) => !RELATIVE_LABEL_RE.test(p.label));
  const chosen = unattributed ?? phones[0];
  return { mobile: chosen?.mobile ?? "", needsCheck: phones.length > 1 || (!unattributed && phones.length > 0), fromRelative: !unattributed && phones.length > 0 };
}

function collectPhonesFromText(lines: string[]): ExtractedContactNumber[] {
  const seen = new Set<string>();
  const out: ExtractedContactNumber[] = [];
  let prevContext = "Contact";

  for (const line of lines) {
    const trimmed = cleanSpace(line);
    if (!trimmed) continue;

    let labelHint = prevContext;
    if (/father|pita|shri\s+[a-z]+|पिता/i.test(trimmed)) labelHint = "Father / Family";
    else if (/mother|mata|smt|माता/i.test(trimmed)) labelHint = "Mother";
    else if (/brother|भाई/i.test(trimmed)) labelHint = "Brother";
    else if (/sister|बहन/i.test(trimmed)) labelHint = "Sister";
    else if (/uncle|चाचा|मामा|ताऊ|फूफा/i.test(trimmed)) labelHint = "Uncle";
    else if (CANDIDATE_PHONE_RE.test(trimmed)) labelHint = "Candidate";
    else if (/whatsapp/i.test(trimmed)) labelHint = "WhatsApp";
    else if (/^(contact|mobile|phone|ph|mob|tel)\b/i.test(trimmed)) labelHint = "Contact";

    const namedParen = trimmed.match(/((?:Mr\.?|Mrs\.?|Shri|Smt\.?)\s+[A-Za-z.\s]{2,32}?)\s*\(\s*[+0\d\s\-]{8,16}\s*\)/i);
    if (namedParen?.[1]) labelHint = cleanSpace(namedParen[1]);

    // Match +91 / 0 / plain 10-digit numbers with optional spaces or hyphens
    const matches = trimmed.matchAll(/(?:\+?91[\s\-]?|0)?([6-9]\d{4}[\s\-]?\d{5}|[6-9]\d{2}[\s\-]?\d{3}[\s\-]?\d{4}|[6-9]\d{9})/g);
    let foundOnLine = false;
    for (const m of matches) {
      const normalized = normalizeIndianMobile(m[1]!.replace(/[\s\-]/g, ""));
      if (/^[6-9]\d{9}$/.test(normalized) && !seen.has(normalized)) {
        seen.add(normalized);
        out.push({ mobile: normalized, label: labelHint });
        foundOnLine = true;
      }
    }

    if (foundOnLine || /^(contact|mobile|phone)/i.test(trimmed)) {
      prevContext = labelHint;
    } else if (!/^\d{6,}/.test(trimmed)) {
      prevContext = "Contact";
    }
  }

  return out;
}

function inferNameFromFilename(filenameHint?: string): string {
  if (!filenameHint) return "";
  const base = filenameHint
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b(biodata|bio\s*data|profile|cv|resume|final|updated|new|pdf|docx|justshadi)\b/gi, " ")
    // Camera, scanner and messaging-app file names ("IMG-20250101-WA0003") are not anyone's name.
    .replace(/(?<![a-z])(img|image|photo|pic|scan|scanned|screenshot|screen\s*shot|whatsapp|camscanner|wa|dsc|pxl|doc|document|file|copy|page|form|marriage|matrimonial|at|am|pm)(?![a-z])/gi, " ")
    .replace(/\b(ballabhgarh|faridabad|tri\s*nagar|delhi|new\s*delhi|rohini|noida|gurgaon|gurugram|chandigarh|jaipur|mumbai)\b/gi, " ")
    .replace(/\d+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = base.split(" ").filter((w) => /^[A-Za-z.]{2,}$/.test(w));
  return words.slice(0, 3).join(" ");
}

/**
 * Parses Indian marriage biodata text across arbitrary delimiters, section blocks,
 * tabular columns, Hindi/Hinglish keys, typos, and family context transitions.
 */
export function parseBiodataText(rawText: string, opts: ParseBiodataOptions = {}): ParsedBiodata {
  const lines = normalizeRawLines(rawText);
  const warnings: string[] = [];

  let section: SectionKind = "personal";
  let entityCtx: EntityContext = "candidate";
  let activeMultiKey: FieldKey | null = null;

  let rawName = "";
  let nameIsGuess = false;
  let explicitFirstName = "";
  let explicitLastName = "";
  let explicitGender: GenderValue | null = null;
  let dob = "";
  let ageVal: number | null = null;
  let birthRaw = "";
  let birthTimeStr = "";
  let birthPlaceStr = "";
  let rashi = "";
  let nakshatra = "";
  let charan: number | null = null;
  let manglikRaw = "";
  let heightRaw = "";
  let weightRaw = "";
  let complexion = "";
  let bloodGroup = "";
  let religionRaw = "";
  let casteRaw = "";
  let subCasteRaw = "";
  let ownGotraRaw = "";
  let maternalGotraRaw = "";
  let grandmotherGotraRaw = "";
  let maritalRaw = "";
  let motherTongue = "";
  const educationParts: string[] = [];
  let college = "";
  const occupationParts: string[] = [];
  let employerName = "";
  let incomeBracketPersonal = "";
  let dietRaw = "";
  let hobbiesRaw = "";
  let fatherName = "";
  let fatherOcc = "";
  let motherName = "";
  let motherOcc = "";
  const siblingParts: string[] = [];
  let familyType = "";
  let cityRaw = "";
  let stateRaw = "";
  const nativeParts: string[] = [];
  const addressParts: string[] = [];
  let ownHouse: boolean | null = null;
  const aboutParts: string[] = [];
  const unmappedLines: string[] = [];
  let lastUnmappedIdx = -99;
  let lastOpenParenKey: "father" | "mother" | "uncle" | null = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i]!;
    const trimmed = cleanSpace(rawLine);
    if (!trimmed) continue;

    const segments = rawLine.includes("|")
      ? rawLine.split(/\s*\|\s*/).map((s) => s.trim()).filter(Boolean)
      : rawLine.includes("\t")
        ? [rawLine]
        : [rawLine];
    // Clean trailing promo columns separated by tab (e.g. "Rashi\t: Mesh\tLink to Jeevansathi Profile")
    const cleanedRawLine = rawLine.replace(/\t+(?:Link to\s+[^\t]+|https?:\/\/\S+|Made with.*)?$/i, "");
    const effectiveLine = rawLine.includes("|") ? rawLine : cleanedRawLine;
    const splitSegments =
      segments.length >= 2 && segments.every((seg) => matchKeyValueLine(seg) !== null)
        ? segments
        : [effectiveLine];

    for (const seg of splitSegments) {
      const segTrimmed = cleanSpace(seg);
      if (!segTrimmed) continue;

      // 1. Standalone section heading check
      const sec = detectSectionHeading(segTrimmed);
      if (sec) {
        section = sec;
        entityCtx = "candidate";
        activeMultiKey = sec === "hobbies" ? "hobbies" : null;
        lastOpenParenKey = null;
        continue;
      }

      // 2. Match explicit or space-column key/value line
      const hit = matchKeyValueLine(seg);
    if (hit) {
      // Stray OCR punctuation left between the label and its value ("=~ Homemaker", ":. नहीं").
      hit.value = hit.value.replace(/^[~:;=|.·_\-–—\s]+(?=\S)/, "");
      activeMultiKey = hit.value ? null : hit.key;
      lastOpenParenKey = null;
      const val = hit.value;

      // If a centered table label ("Uncle") appears right after a numbered line ("1. Sh. ..."), move it out of siblings.
      if (hit.key === "uncle" && siblingParts.length > 0 && /^\d+[.)]\s*(?:sh\.?|shri|mr\.?|smt\.?|mrs\.?)/i.test(siblingParts[siblingParts.length - 1]!)) {
        const moved = siblingParts.pop()!;
        aboutParts.push(`Uncle: ${moved}`);
      }

      // Recover wrapped first line above vertically-centered PDF table labels (e.g. Occupation / Father / Address)
      const prevUnmapped = lastUnmappedIdx === i - 1 && unmappedLines.length > 0 ? unmappedLines[unmappedLines.length - 1]! : null;
      let fatherNamePreFilled = false;
      if (prevUnmapped) {
        if (hit.key === "occupation" && entityCtx === "candidate" && !val && /^working\s+(?:with|at|in|for)\b/i.test(prevUnmapped)) {
          const emp = cleanSpace(prevUnmapped.replace(/^working\s+(?:with|at|in|for)\s+/i, ""));
          if (!employerName) employerName = emp.slice(0, 120);
          else occupationParts.push(prevUnmapped);
          unmappedLines.pop();
        } else if (hit.key === "fatherName" && !fatherName && /^(?:mr\.?|sh\.?|shri|er\.?|dr\.?|ca|adv\.?|late)\s+/i.test(prevUnmapped)) {
          const parts = prevUnmapped.split(/,\s*/);
          fatherName = cleanSpace(parts[0]);
          if (parts.length > 1) fatherOcc = cleanSpace(parts.slice(1).join(", "));
          fatherNamePreFilled = true;
          unmappedLines.pop();
        } else if (hit.key === "address" && !val && (/\b[1-9]\d{5}\b/.test(prevUnmapped) || /\b(nagar|road|marg|colony|sector|vihar|extension|ext\.?|block|house|flat|plot)\b/i.test(prevUnmapped))) {
          addressParts.push(prevUnmapped);
          unmappedLines.pop();
        }
      }

      switch (hit.key) {
        case "fullName":
          if ((!rawName || nameIsGuess) && val) {
            rawName = val;
            nameIsGuess = false;
          }
          break;
        case "firstName":
          if (val) explicitFirstName = smartNameCase(val);
          break;
        case "lastName":
          if (val) explicitLastName = smartNameCase(val);
          break;
        case "gender":
          if (/\b(female|bride|girl|woman|f)\b|महिला|स्त्री|वधू|लड़की|कन्या/i.test(val)) explicitGender = "bride";
          else if (/\b(male|groom|boy|man|m)\b|पुरुष|लड़का|^वर(?![\u0900-\u097F])/i.test(val)) explicitGender = "groom";
          break;
        case "lookingFor":
          if (/\b(bride|girl)\b|वधू|कन्या|लड़की/i.test(val)) explicitGender = "groom";
          else if (/\b(groom|boy)\b|लड़का|(?<![\u0900-\u097F])वर(?![\u0900-\u097F])/i.test(val)) explicitGender = "bride";
          break;
        case "dob":
          if (val) {
            const parsed = parseDobFlexible(val);
            if (parsed) dob = parsed;
            const ageInVal = val.match(/\(?\b(1[89]|[2-6]\d)\s*(?:yrs|years|yr)\b/i);
            if (ageInVal && ageVal === null) ageVal = Number(ageInVal[1]);
            // Also extract parenthetical birth time & place e.g. "April 18th, 1998 (8:25am; Gangapur City, Rajasthan)"
            const parenMatch = val.match(/\(([^)]+)\)/);
            if (parenMatch?.[1] && (/\d{1,2}[:.]\d{2}\s*(?:am|pm)?/i.test(parenMatch[1]) || /[,;]/.test(parenMatch[1]))) {
              birthRaw = `${birthRaw} ${parenMatch[1]}`.trim();
            }
          }
          break;
        case "age": {
          const m = val.match(/\b(1[89]|[2-6]\d)\b/);
          if (m) ageVal = Number(m[1]);
          break;
        }
        case "birthDateTime": {
          const parsed = parseDobFlexible(val);
          if (parsed && !dob) dob = parsed;
          birthRaw = `${birthRaw} ${val}`.trim();
          break;
        }
        case "heightAndManglik": {
          const [hPart, mPart] = val.split(/\s*[·|]\s*/);
          if (hPart && !heightRaw) heightRaw = hPart;
          if (mPart && !manglikRaw) manglikRaw = mPart;
          break;
        }
        case "communityAndGotra": {
          const parts = val.split(/\s*[·|]\s*/);
          if (parts[0] && !casteRaw) casteRaw = parts[0];
          if (parts[1]) {
            const gParts = parts[1].split(/\s*\/\s*/);
            if (gParts[0] && !ownGotraRaw) ownGotraRaw = gParts[0];
            if (gParts[1] && !maternalGotraRaw) maternalGotraRaw = gParts[1];
          }
          break;
        }
        case "rashiAndNakshatra": {
          const [rPart, nPart] = val.split(/\s*[\/·|]\s*/);
          if (rPart && !rashi) rashi = cleanSpace(rPart).slice(0, 40);
          if (nPart && !nakshatra) nakshatra = cleanSpace(nPart).slice(0, 40);
          break;
        }
        case "birthTimeAndPlace":
          birthRaw = `${birthRaw} ${val}`.trim();
          break;
        case "birthTime":
          birthTimeStr = `${birthTimeStr} ${val}`.trim();
          break;
        case "birthPlace":
          birthPlaceStr = `${birthPlaceStr} ${val}`.trim();
          break;
        case "rashi":
          rashi = cleanSpace(val.replace(/\([^)]*\)/g, "")).slice(0, 40);
          break;
        case "nakshatra": {
          const padaM = val.match(/(?:pada|charan)\s*[:-]?\s*(\d)/i);
          if (padaM) {
            const ch = Number(padaM[1]);
            if (ch >= 1 && ch <= 4) charan = ch;
          }
          nakshatra = cleanSpace(val.replace(/[-–—]?\s*(?:pada|charan)\s*[:-]?\s*\d.*/i, "").replace(/\([^)]*\)/g, "")).slice(0, 40);
          break;
        }
        case "manglik":
          manglikRaw = val;
          break;
        case "height":
          heightRaw = val;
          break;
        case "weight":
          weightRaw = val;
          break;
        case "complexion":
          complexion = cleanSpace(val).slice(0, 40);
          break;
        case "bloodGroup":
          bloodGroup = cleanSpace(val).toUpperCase().replace(/\s+/g, "").slice(0, 8);
          break;
        case "religion":
          religionRaw = val;
          break;
        case "community":
          casteRaw = val;
          break;
        case "subCaste":
          subCasteRaw = val;
          break;
        case "ownGotra":
          ownGotraRaw = val;
          break;
        case "maternalGotra":
          maternalGotraRaw = val;
          break;
        case "grandmotherGotra":
          grandmotherGotraRaw = val;
          break;
        case "maritalStatus":
          maritalRaw = val;
          break;
        case "motherTongue":
          motherTongue = cleanSpace(val).toLowerCase().slice(0, 32);
          break;
        case "education":
          activeMultiKey = "education";
          if (val) educationParts.push(val);
          break;
        case "college":
          if (val) college = val.slice(0, 120);
          break;
        case "occupation":
          // Scoped by family entity context so Father/Mother/Sibling "Occupation :-" never overwrites candidate!
          if (entityCtx === "father") {
            if (val) fatherOcc = val;
          } else if (entityCtx === "mother") {
            if (val) motherOcc = val;
          } else if (entityCtx === "sibling") {
            if (val) siblingParts.push(`(${val})`);
          } else if (entityCtx === "uncle") {
            if (val) aboutParts.push(`Family relative: ${val}`);
          } else {
            activeMultiKey = "occupation";
            if (val) {
              const incSplit = val.match(/^(.+?)\s*[·|]\s*(₹?\s*\d[\d.,\-\s]*(?:lpa|lakhs?|cr|k\/m).*)$/i);
              if (incSplit) {
                occupationParts.push(cleanSpace(incSplit[1]));
                if (!incomeBracketPersonal) incomeBracketPersonal = cleanSpace(incSplit[2]).slice(0, 60);
              } else {
                occupationParts.push(val);
              }
            }
          }
          break;
        case "employer":
          if (val) employerName = val.slice(0, 120);
          break;
        case "income":
          if (val) {
            const normalizedInc = cleanSpace(val).replace(/^(?:[n£¥¢□■?]|\uFFFD|rs\.?|inr)\s*(?=\d)/i, "₹");
            incomeBracketPersonal = normalizedInc.slice(0, 60);
          }
          break;
        case "diet":
          dietRaw = val;
          break;
        case "hobbies":
          if (val) hobbiesRaw = val;
          break;
        case "fatherName":
          entityCtx = "father";
          if (val) {
            if (fatherNamePreFilled) {
              // Extra line beside a vertically-centered Father label belongs to additional details/notes, not overwriting fatherName.
              aboutParts.push(`Father info: ${val}`);
            } else if (val.includes("(") || (/\b(business|service|advocate|doctor|engineer|govt|teacher|retired|farmer|agriculturist)\b/i.test(val) && !fatherOcc)) {
              const parts = val.split(/[,(\-–]/);
              fatherName = cleanSpace(parts[0]);
              if (parts.length > 1) fatherOcc = cleanSpace(parts.slice(1).join(" ").replace(/\)/g, ""));
            } else {
              fatherName = val;
            }
            const opens = (val.match(/\(/g) ?? []).length;
            const closes = (val.match(/\)/g) ?? []).length;
            if (opens > closes) lastOpenParenKey = "father";
          }
          break;
        case "fatherOccupation":
          entityCtx = "father";
          if (val) fatherOcc = val;
          break;
        case "motherName":
          entityCtx = "mother";
          if (val) {
            if (/\b(house\s*wife|homemaker|teacher|doctor|business|service|govt)\b/i.test(val) && !motherOcc) {
              const parts = val.split(/[,(\-–]/);
              motherName = cleanSpace(parts[0]);
              if (parts.length > 1) motherOcc = cleanSpace(parts.slice(1).join(" ").replace(/\)/g, ""));
            } else {
              motherName = val;
            }
          }
          break;
        case "motherOccupation":
          entityCtx = "mother";
          if (val) motherOcc = val;
          break;
        case "siblings":
          entityCtx = "sibling";
          activeMultiKey = "siblings";
          if (val) siblingParts.push(val);
          break;
        case "brother":
        case "sister":
          entityCtx = "sibling";
          if (val) siblingParts.push(`${smartNameCase(hit.rawKey)}: ${val}`);
          break;
        case "uncle":
          entityCtx = "uncle";
          if (val) {
            aboutParts.push(`${smartNameCase(hit.rawKey)}: ${val}`);
            lastOpenParenKey = "uncle";
          }
          break;
        case "relative":
          entityCtx = "uncle";
          activeMultiKey = null;
          lastOpenParenKey = null;
          break;
        case "familyType":
          if (/joint/i.test(val)) familyType = "joint";
          else if (/nuclear/i.test(val)) familyType = "nuclear";
          else if (/extended/i.test(val)) familyType = "extended";
          break;
        case "city":
          if (val) {
            if (/\b(own\s*house|self[\s-]*owned|independent\s*(?:house|floor)|rented|rental)\b/i.test(val)) {
              ownHouse = /\brent(?:ed|al)?\b/i.test(val) ? false : true;
            } else {
              cityRaw = val;
            }
          }
          break;
        case "state":
          if (val) stateRaw = val;
          break;
        case "nativePlace":
          entityCtx = "candidate";
          activeMultiKey = "nativePlace";
          if (val) nativeParts.push(val);
          break;
        case "address":
          entityCtx = "candidate";
          activeMultiKey = "address";
          if (val) addressParts.push(val);
          break;
        case "ownHouse":
          if (/own|self/i.test(val)) ownHouse = true;
          else if (/rent/i.test(val)) ownHouse = false;
          break;
        case "about":
        case "expectations":
          activeMultiKey = hit.key;
          if (val) aboutParts.push(val);
          break;
        case "mobile":
        case "fatherMobile":
        case "motherMobile":
          activeMultiKey = hit.key;
          break;
        case "spokenLanguages":
          if (!motherTongue && val) {
            const firstLang = val.split(/[,/\s]+/).find(Boolean)?.toLowerCase() ?? "";
            if (
              /^(hindi|english|punjabi|haryanvi|marwari|rajasthani|gujarati|marathi|bengali|tamil|telugu|kannada|malayalam|urdu|sindhi|kashmiri|dogri|bhojpuri|maithili|odia|assamese|nepali|konkani|sanskrit|french|german|spanish)$/.test(
                firstLang
              )
            ) {
              motherTongue = firstLang.slice(0, 32);
            }
          }
          break;
        case "skills":
          if (val) aboutParts.push(`Skills: ${val}`);
          break;
        case "ignore":
        case "email":
          break;
      }
      continue;
    }

      // 3. Unkeyed lines: header candidate name, compact summary line, or multi-line continuation
      if (i < 6 && !rawName && !NON_NAME_HEADER_RE.test(segTrimmed)) {
        const words = segTrimmed.replace(/\s*\([^)]*\)\s*/g, "").trim().split(/\s+/);
        if (
          words.length >= 2 &&
          words.length <= 4 &&
          words.every((w) => /^[A-Za-z.\u0900-\u097F]+$/.test(w)) &&
          !/\d/.test(segTrimmed) &&
          section === "personal"
        ) {
          rawName = segTrimmed;
          nameIsGuess = true;
          continue;
        }
      }

      // Compact summary line (e.g. Jeevansathi/JustShadi top card: "28 yrs, 5' 7", ...")
      if (/^\d{2}\s*yrs?\b/i.test(segTrimmed)) {
        const ageM = segTrimmed.match(/(\d{2})\s*yrs?\b/i);
        if (ageM && ageVal === null) ageVal = Number(ageM[1]);
        if (!heightRaw) {
          const hM = segTrimmed.match(/[4-7]\s*'\s*\d{1,2}\s*"?/);
          if (hM) heightRaw = hM[0];
        }
        continue;
      }

      // Continuation of unclosed parenthetical in Father/Mother/Uncle lines (e.g. "(Book Publishing\nBusiness)")
      if (lastOpenParenKey === "father" && (segTrimmed.includes(")") || segTrimmed.length <= 48)) {
        const piece = cleanSpace(segTrimmed.replace(/\)+$/g, ""));
        if (piece) fatherOcc = cleanSpace(`${fatherOcc} ${piece}`);
        if (segTrimmed.includes(")")) lastOpenParenKey = null;
        continue;
      }
      if (lastOpenParenKey === "uncle" && /^\([^)]+\)$/.test(segTrimmed)) {
        const prevIdx = aboutParts.length - 1;
        if (prevIdx >= 0) aboutParts[prevIdx] = `${aboutParts[prevIdx]} ${segTrimmed}`;
        lastOpenParenKey = null;
        continue;
      }

      // Natural-language family origin line (e.g. "Our family belongs to Narnaul (Haryana)")
      const originMatch = segTrimmed.match(/\b(?:our\s+family\s+)?belongs?\s+to\s+([A-Za-z\s(),.'-]{3,60})/i);
      if (originMatch?.[1]) {
        nativeParts.push(cleanSpace(originMatch[1].replace(/[.,]+$/, "")));
        continue;
      }

      // Standalone email already captured by global regex — don't clutter unmapped notes
      if (/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(segTrimmed)) {
        continue;
      }

      // Phone continuation lines (e.g. "7062444745" after "Contact No :- 8562862823,")
      if (
        (activeMultiKey === "mobile" || activeMultiKey === "fatherMobile" || activeMultiKey === "motherMobile" || activeMultiKey === "address") &&
        /^[+0\d\s\-(),]{8,}$/.test(segTrimmed)
      ) {
        continue;
      }

      if (activeMultiKey === "hobbies") {
        hobbiesRaw = hobbiesRaw ? `${hobbiesRaw}, ${segTrimmed}` : segTrimmed.split(";")[0]!;
        continue;
      }
      if (activeMultiKey === "education") {
        educationParts.push(segTrimmed);
        continue;
      }
      if (activeMultiKey === "occupation") {
        occupationParts.push(segTrimmed);
        continue;
      }
      if (activeMultiKey === "address") {
        if (!/^(?:contact|mobile|phone|email)\b/i.test(segTrimmed)) addressParts.push(segTrimmed);
        continue;
      }
      if (activeMultiKey === "nativePlace") {
        nativeParts.push(segTrimmed);
        continue;
      }
      if (activeMultiKey === "siblings") {
        siblingParts.push(segTrimmed);
        continue;
      }
      if (activeMultiKey === "about" || activeMultiKey === "expectations") {
        aboutParts.push(segTrimmed);
        continue;
      }

      if (segTrimmed.length >= 4 && !NON_NAME_HEADER_RE.test(segTrimmed)) {
        unmappedLines.push(segTrimmed);
        lastUnmappedIdx = i;
      }
    }
  }

  // Name & filename fallback
  if (!rawName && !explicitFirstName && opts.filenameHint) {
    rawName = inferNameFromFilename(opts.filenameHint);
    if (rawName) warnings.push("Candidate name inferred from filename; please verify.");
  }

  const split = splitCandidateName(rawName);
  const firstName = explicitFirstName || split.firstName;
  const lastName = explicitLastName || split.lastName;

  // Gender determination (explicit -> relational/salutation -> pronouns -> first-name lookup)
  let gender: GenderValue = "bride";
  let genderConfidence: "explicit" | "inferred" = "inferred";
  if (explicitGender) {
    gender = explicitGender;
    genderConfidence = "explicit";
  } else if (/\b(d\/o|daughter of)\b|पुत्री|सुपुत्री|वधू का (नाम|बायो)/i.test(rawText)) {
    gender = "bride";
    genderConfidence = "explicit";
  } else if (/\b(s\/o|son of)\b|(?<![\u0900-\u097F])(सु)?पुत्र(?![\u0900-\u097F])|वर का (नाम|बायो)/i.test(rawText)) {
    gender = "groom";
    genderConfidence = "explicit";
  } else if (split.salutationCue) {
    gender = split.salutationCue;
  } else if (/\bkaur\b/i.test(`${firstName} ${lastName}`)) {
    gender = "bride";
  } else if (/\bsingh$/i.test(lastName) && mapReligion(`${religionRaw} ${casteRaw}`) === "sikh") {
    // Harpreet, Jaspreet and many Sikh names are used by both; "Singh" or "Kaur" settles it.
    gender = "groom";
  } else if (/\b(he is|his hobbies|himself|looking for bride)\b/i.test(rawText)) {
    gender = "groom";
  } else if (/\b(she is|her hobbies|herself|looking for groom)\b/i.test(rawText)) {
    gender = "bride";
  } else {
    const firstWord = firstName
      .replace(/^(dr\.?|ca|er\.?|adv\.?)\s+/i, "")
      .split(/\s+/)[0]
      ?.toLowerCase();
    const spellings = !firstWord ? [] : hasDevanagari(firstWord) ? romanSpellings(firstWord) : [firstWord];
    if (spellings.some((n) => MALE_FIRST_NAMES.has(n))) gender = "groom";
    else if (spellings.some((n) => FEMALE_FIRST_NAMES.has(n))) gender = "bride";
  }

  if (genderConfidence === "inferred") {
    warnings.push("Gender inferred from name/context; please confirm Bride vs Groom.");
  }

  // DOB / age fallback
  let dobEstimated = false;
  if (!dob && ageVal !== null && ageVal >= LEGAL_MIN_AGE.BRIDE && ageVal <= 70) {
    const refYr = (opts.referenceDate ?? new Date()).getUTCFullYear();
    dob = `${refYr - ageVal}-01-01`;
    dobEstimated = true;
    warnings.push(`DOB estimated from age (${ageVal}); verify exact birth date for Kundli accuracy.`);
  }

  // Phones & Email
  const phones = collectPhonesFromText(lines);
  const picked = pickCandidateMobile(phones);
  const mobile = picked.mobile;
  if (picked.fromRelative) warnings.push("Only a family member's number was found; confirm whose mobile this account should use.");
  else if (picked.needsCheck) warnings.push("Several phone numbers found; confirm which one is the candidate's.");
  const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const email = emailMatch ? emailMatch[0].toLowerCase() : "";

  // Physical
  const heightNum = parseHeightToCm(heightRaw) ?? parseHeightToCm(rawText.slice(0, 1200), { unitsRequired: true });
  const weightNum = parseWeightToKg(weightRaw);

  // Education & Career (sized cleanly to Postgres profiles varchar caps: 140 / 120)
  const education = cleanSpace(educationParts.join("; ")).slice(0, 140);
  if (!college && education) {
    const colFrom = education.match(/\bfrom\s+([A-Z][A-Za-z0-9.,&\s'-]{2,60}?(?:University|College|Institute|IIT|IIM|NIT|AIIMS|BITS|School)(?:,\s*[A-Za-z]+)?)(?=[;.\n]|$)/i);
    if (colFrom?.[1]) college = cleanSpace(colFrom[1]).slice(0, 120);
  }
  const occupation = cleanSpace(occupationParts.join("; ")).slice(0, 120);
  const educationTier = mapEducationTier(latinCareerWords(education));
  const professionSector = mapProfessionSector(latinCareerWords(occupation), latinCareerWords(education));

  // Religion / Community / Gotra
  // A caste such as "Jat Sikh" or "Digambar Jain" states the religion even when there is no Religion row.
  const statedReligion =
    mapReligion(religionRaw) || (/sikh|सिख/i.test(casteRaw) ? "sikh" : /jain|जैन/i.test(casteRaw) ? "jain" : "");
  const religion = statedReligion || (/jain/i.test(lastName) ? "jain" : "hindu");
  let effectiveSubCaste = subCasteRaw;
  if (religion === "jain" && !effectiveSubCaste) {
    const sectM = rawText.match(/\b(Digambar|Shwetambar|Svetambar|Terapanth|Sthanakvasi|Murtipujak|Deravasi)\b/i);
    if (sectM?.[1]) effectiveSubCaste = smartNameCase(sectM[1]);
  }
  const { communitySlug, subCaste, ownGotra } = mapCommunityAndGotra(
    `${casteRaw} ${effectiveSubCaste}`.trim(),
    ownGotraRaw,
    religion,
    lastName
  );
  const maternalGotra = cleanSpace(readableGotra(maternalGotraRaw).replace(/\b(?:gotra|mama)\b/gi, "")).slice(0, 60);
  const grandmotherGotra = cleanSpace(readableGotra(grandmotherGotraRaw).replace(/\b(?:gotra|dadi)\b/gi, "")).slice(0, 60);

  // Geography
  let loc = mapLocation(
    cityRaw,
    addressParts.join(", "),
    nativeParts.join(", "),
    stateRaw
  );

  // Astrology
  const birthCombined = cleanSpace(`${birthTimeStr} ${birthPlaceStr} ${birthRaw}`);
  const birth = parseBirthTimeAndPlace(birthCombined, loc.citySlug);

  // If no explicit living city/address/native/state was provided, fall back to parsed birth place.
  let cityInferred = false;
  if (!cityRaw && addressParts.length === 0 && nativeParts.length === 0 && !stateRaw && birth.birthPlace) {
    const place = latinPlaces(birth.birthPlace);
    loc = mapLocation("", "", "", "", place);
    if (!loc.citySlug) loc = mapLocation("", place, "", "");
    cityInferred = Boolean(loc.citySlug);
  }

  // Family synthesis (aligned to Postgres profiles varchar caps: 100 / 100 / 180)
  const fatherOccupation = cleanSpace(
    fatherOcc && fatherName
      ? `${fatherOcc} (${fatherName})`
      : fatherOcc || fatherName
  ).slice(0, 100);
  const motherOccupation = cleanSpace(
    motherOcc && motherName
      ? `${motherOcc} (${motherName})`
      : motherOcc || motherName
  ).slice(0, 100);
  const siblingsSummary = cleanSpace(siblingParts.join(", ").replace(/,\s*\(/g, " (")).slice(0, 180);

  // Lifestyle & Bio
  const diet = mapDiet(dietRaw);
  const hobbies = hobbiesRaw
    .split(/[,/&]+|\band\b/i)
    .map((h) => cleanSpace(h.replace(/[.;]+$/, "")))
    .filter((h) => h.length >= 2 && h.length <= 40)
    .slice(0, 8);

  const extraNotes: string[] = [...aboutParts];
  if (addressParts.length > 0) {
    const cleanAddr = cleanSpace(addressParts.join(", ")).replace(/,\s*,+/g, ",");
    extraNotes.push(`Address: ${cleanAddr}`);
  }
  const bioShort = cleanSpace(extraNotes.join(" · ")).slice(0, 480);

  // Confidence summary
  const populatedKeys = [
    firstName, dob, mobile, communitySlug, ownGotra, heightNum, education, occupation,
    loc.citySlug, fatherOccupation, motherOccupation, birth.birthTime, incomeBracketPersonal,
  ].filter(Boolean).length;
  const overall = Math.min(100, Math.round((populatedKeys / 11) * 100));

  return {
    firstName,
    lastName,
    gender,
    dob,
    mobile,
    additionalMobiles: phones,
    email,
    religion,
    communitySlug,
    subCaste,
    maritalStatus: mapMaritalStatus(maritalRaw),
    ownGotra,
    maternalGotra,
    grandmotherGotra,
    heightCm: heightNum ? String(heightNum) : "",
    weightKg: weightNum ? String(weightNum) : "",
    complexion,
    bloodGroup,
    motherTongue: motherTongue || "hindi",
    citySlug: loc.citySlug,
    stateSlug: loc.stateSlug,
    metroCluster: loc.metroCluster,
    countryCode: loc.countryCode,
    nriResidencyStatus: loc.nriResidencyStatus,
    nativeCity: loc.nativeCity,
    ownHouse,
    educationTier,
    education,
    college,
    professionSector,
    occupation,
    employerName,
    incomeBracketPersonal,
    diet,
    birthTime: birth.birthTime,
    birthTimeUnknown: birth.birthTimeUnknown,
    birthPlace: birth.birthPlace,
    birthLat: birth.birthLat,
    birthLng: birth.birthLng,
    birthTz: birth.birthTz,
    rashi,
    nakshatra,
    charan,
    manglikStatus: mapManglik(manglikRaw),
    familyType,
    fatherOccupation,
    motherOccupation,
    siblingsSummary,
    hobbies,
    bioShort,
    unmappedLines: unmappedLines.slice(0, 20),
    confidence: {
      parsedFieldCount: populatedKeys,
      overall,
      gender: genderConfidence,
      dobEstimated,
      mobileNeedsCheck: picked.needsCheck,
      religionStated: Boolean(statedReligion) || religion === "jain",
      motherTongueStated: Boolean(motherTongue),
      maritalStated: Boolean(maritalRaw),
      cityInferred,
      warnings,
    },
  };
}
