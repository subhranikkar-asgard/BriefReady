import type { Language, Item } from "./contract";
const labels: Record<string, [string, string]> = {
  "Project brief": ["প্রকল্পের বিবরণ", "परियोजना विवरण"],
  "Agreed work": ["সম্মত কাজ", "स्वीकृत कार्य"],
  "Client to provide": ["ক্লায়েন্ট দেবেন", "क्लाइंट से अपेक्षित"],
  Constraints: ["শর্তাবলি", "शर्तें"],
  Exclusions: ["আওতার বাইরে", "दायरे से बाहर"],
  "Open questions": ["অমীমাংসিত প্রশ্ন", "अनुत्तरित प्रश्न"],
  "Final approval": ["চূড়ান্ত অনুমোদন", "अंतिम मंज़ूरी"],
  "Executive summary": ["সারাংশ", "सारांश"],
  "Project overview": ["প্রকল্প পরিচিতি", "परियोजना परिचय"],
  "Project scope": ["কাজের পরিধি", "कार्य का दायरा"],
  "Project deliverables": ["প্রদেয় কাজ", "देय कार्य"],
  "Business objectives": ["ব্যবসায়িক লক্ষ্য", "व्यावसायिक लक्ष्य"],
  "Target audience": ["লক্ষ্য ব্যবহারকারী", "लक्षित उपयोगकर्ता"],
  Dependencies: ["নির্ভরতা", "निर्भरताएँ"],
  Assumptions: ["অনুমান", "धारणाएँ"],
  "Risk assessment": ["ঝুঁকি মূল্যায়ন", "जोखिम मूल्यांकन"],
  "Acceptance criteria": ["গ্রহণের শর্ত", "स्वीकृति मानदंड"],
  "Success metrics": ["সাফল্যের মাপকাঠি", "सफलता के मापदंड"],
  "Out-of-scope items": ["পরিধির বাইরে", "दायरे से बाहर"],
  "Outstanding questions": ["অমীমাংসিত প্রশ্ন", "अनुत्तरित प्रश्न"],
  "Pending decisions": ["সিদ্ধান্ত বাকি", "लंबित निर्णय"],
  "Client approval and sign-off": [
    "ক্লায়েন্টের অনুমোদন ও স্বাক্ষর",
    "क्लाइंट की मंज़ूरी और हस्ताक्षर",
  ],
  "Functional requirements": ["কার্যকরী চাহিদা", "कार्यात्मक आवश्यकताएँ"],
  "Technical requirements": ["প্রযুক্তিগত চাহিদা", "तकनीकी आवश्यकताएँ"],
  "Non-functional requirements": ["গুণগত চাহিদা", "गुणवत्ता आवश्यकताएँ"],
  Deliverable: ["কাজ", "कार्य"],
  "All deliverables": ["সব কাজ", "सभी कार्य"],
  Proposed: ["প্রস্তাবিত", "प्रस्तावित"],
  Agreed: ["সম্মত", "सहमत"],
  "To validate": ["যাচাই করুন", "सत्यापित करें"],
  Unconfirmed: ["অনিশ্চিত", "अपुष्ट"],
  Confirmed: ["নিশ্চিত", "पुष्ट"],
  Deferred: ["স্থগিত", "स्थगित"],
  "Check scope and exclusions": [
    "কাজের পরিধি ও বর্জন যাচাই করুন",
    "दायरे और अपवादों की जाँच करें",
  ],
  "Confirm delivery and payment terms": [
    "সরবরাহ ও অর্থপ্রদানের শর্ত নিশ্চিত করুন",
    "डिलीवरी और भुगतान की शर्तें तय करें",
  ],
  "Agree on tests and resolve outstanding questions": [
    "পরীক্ষা ও বাকি প্রশ্নের নিষ্পত্তি করুন",
    "परीक्षण तय करें और शेष प्रश्न सुलझाएँ",
  ],
  "Record written approval separately": [
    "লিখিত অনুমোদন আলাদাভাবে রাখুন",
    "लिखित मंज़ूरी अलग से दर्ज करें",
  ],
  "The client will supply a representative example for acceptance testing.": [
    "গ্রহণের পরীক্ষার জন্য ক্লায়েন্ট একটি নমুনা দেবেন।",
    "स्वीकृति परीक्षण के लिए क्लाइंट एक उदाहरण देंगे।",
  ],
  "Delivery depends on a client-supplied input.": [
    "ক্লায়েন্টের উপকরণ প্রয়োজন।",
    "डिलीवरी के लिए क्लाइंट की सामग्री चाहिए।",
  ],
  "What proportion of test cases must pass for acceptance?": [
    "কত শতাংশ পরীক্ষায় সফল হতে হবে?",
    "कितने प्रतिशत परीक्षण सफल होने चाहिए?",
  ],
  "What numeric threshold, test load and measurement window apply?": [
    "কোন সীমা, চাপ ও সময়ে পরীক্ষা হবে?",
    "परीक्षण की सीमा, भार और समय क्या हैं?",
  ],
  "Who gives final approval?": ["চূড়ান্ত অনুমোদন কে দেবেন?", "अंतिम मंज़ूरी कौन देगा?"],
  "Can you share a style reference?": [
    "নকশার একটি উদাহরণ দেবেন?",
    "क्या आप डिज़ाइन का उदाहरण दे सकते हैं?",
  ],
  "Payment handling needs validation. Confirm provider and refund rules.": [
    "পেমেন্ট পরিষেবা ও টাকা ফেরতের নিয়ম নিশ্চিত করুন।",
    "भुगतान सेवा और वापसी की शर्तें तय करें।",
  ],
  "Should we accept online payments at checkout or exclude online payments?": [
    "অনলাইন পেমেন্ট নেবেন কি?",
    "क्या ऑनलाइन भुगतान स्वीकार करना है?",
  ],
  "Client brief": ["ক্লায়েন্টের বিবরণ", "क्लाइंट विवरण"],
  Contents: ["সূচিপত্র", "विषय सूची"],
};
export function local(value: string, lang?: Language) {
  if (!lang || lang === "en") return value;
  return labels[value]?.[lang === "bn" ? 0 : 1] ?? value;
}
export function localQuestion(item: Item, lang?: Language) {
  const q = item.question;
  if (!q || !lang || lang === "en") return q;
  const bn = lang === "bn";
  if (item.requirement === "Budget" && item.kind === "missing")
    return bn ? "প্রকল্পের বাজেট কত?" : "परियोजना का बजट कितना है?";
  if (
    item.requirement === "Launch or delivery" &&
    item.kind !== "conflict" &&
    !/\d/.test(q)
  )
    return bn ? "প্রকাশের নির্দিষ্ট তারিখ কী?" : "लॉन्च की तारीख क्या है?";
  if (item.requirement === "Additional requirements" && item.kind === "missing")
    return bn ? "অতিরিক্ত কোনো চাহিদা আছে কি?" : "क्या कोई अतिरिक्त आवश्यकता है?";
  return local(q, lang);
}
export const indic = /[\u0900-\u09ff]/;
export const nativeNegative =
  /(?:নেই|নয়|নয়|না(?:[।\s.,!]|$)|বাদ দিন|নেবেন না|नहीं|नही|मत |बिना)/;
export const nativeBudget = /বাজেট|बजट/;
export const nativeTiming = /লঞ্চ|প্রকাশের তারিখ|ডেলিভারি|लॉन्च|लांच|डिलीवरी/;
export const nativePayment =
  /অনলাইন.{0,20}(?:পেমেন্ট|অর্থ|টাকা)|ऑनलाइन.{0,20}(?:भुगतान|पेमेंट)|online payment/i;
export function generated(value: string, lang?: Language) {
  if (!lang || lang === "en") return value;
  const bn = lang === "bn";
  return value
    .split("\n")
    .map((line) =>
      line
        .split(/( · | — |^• |^\[ \] )/)
        .map((part) => {
          if (/^Deliverable \d+$/.test(part))
            return part.replace("Deliverable", local("Deliverable", lang));
          const test = part.match(
            /^Demonstrate “(.+)” end to end and record the observed result against the agreed scope\.$/,
          );
          if (test)
            return bn
              ? "সম্মত শর্ত অনুযায়ী পরীক্ষা করে ফল লিখুন — " + test[1]
              : "सहमत शर्तों के अनुसार जाँचकर परिणाम लिखें — " + test[1];
          return local(part, lang);
        })
        .join(""),
    )
    .join("\n");
}
