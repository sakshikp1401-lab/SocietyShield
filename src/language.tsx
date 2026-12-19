import { messages } from "./messages";
import { marathiLabels } from "./marathi";
import { useSyncExternalStore } from "react";
export type Locale = "en" | "mr" | "hi";
const names = { en: "English", mr: "मराठी", hi: "हिन्दी" };
const key = "societyshield-language";
let current: Locale = "en";
try {
  const value = localStorage.getItem(key);
  if (value === "hi" || value === "mr") current = value;
} catch {
  /* offline storage may be disabled */
}
document.documentElement.lang = current;
const listeners = new Set<() => void>();
function watch(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const useLanguage = () => useSyncExternalStore(watch, () => current);
export function Language() {
  const locale = useLanguage();
  return (
    <div className="languages" role="group" aria-label={tr("Language")}>
      {(Object.keys(names) as Locale[]).map((k) => (
        <button
          key={k}
          type="button"
          lang={k}
          aria-pressed={locale === k}
          onClick={() => {
            current = k;
            document.documentElement.lang = k;
            try {
              localStorage.setItem(key, k);
            } catch {
              /* keep language for this tab */
            }
            listeners.forEach((fn) => fn());
          }}
        >
          {names[k]}
        </button>
      ))}
    </div>
  );
}
export function workspaceUrl() {
  return new URL(import.meta.env.BASE_URL, location.origin).href;
}
export function tr(value: string, marathi?: string) {
  if (current === "en") return value;
  const local = Object.hasOwn(messages, value) ? messages[value] : undefined;
  if (current === "hi")
    return local?.[0] ?? (Object.hasOwn(hi, value) ? hi[value] : value);
  return (
    marathi ??
    local?.[1] ??
    (Object.hasOwn(marathiLabels, value) ? marathiLabels[value] : value)
  );
}
export const hindi = () => current === "hi";
const hi: Record<string, string> = {
  "Member access": "सदस्य लॉगिन",
  "Email address": "ईमेल पता",
  "Send sign-in link": "लॉगिन लिंक भेजें",
  "Sign out": "लॉग आउट",
  "Exit preview": "पूर्वावलोकन बंद करें",
  "Open preview": "पूर्वावलोकन खोलें",
  "Explore a sample society": "उदाहरण सोसायटी देखें",
  "Follow every decision.": "हर निर्णय की जानकारी पाएँ।",
  "See the evidence.": "प्रमाण देखें।",
  "REDEVELOPMENT WORKSPACE": "पुनर्विकास कार्यक्षेत्र",
  "SOCIETY WORKSPACE": "सोसायटी कार्यक्षेत्र",
  "New society": "नई सोसायटी",
  "Join or create a society": "सोसायटी से जुड़ें या नई सोसायटी बनाएँ",
  "Create workspace": "सोसायटी बनाएँ",
  "Society name": "सोसायटी का नाम",
  "Buildings and flats": "इमारतें और फ्लैट",
  "Add building": "इमारत जोड़ें",
  "Add flat": "फ्लैट जोड़ें",
  "Flat number": "फ्लैट नंबर",
  "Building or wing": "इमारत या विंग",
  "Add member": "सदस्य जोड़ें",
  "Full name": "पूरा नाम",
  "Member email": "सदस्य का ईमेल",
  Role: "भूमिका",
  Member: "सदस्य",
  Committee: "समिति",
  "Flat (optional)": "फ्लैट (वैकल्पिक)",
  "No flat assigned": "कोई फ्लैट नहीं चुना",
  "Accept invitation": "निमंत्रण स्वीकार करें",
  "Copy invitation": "निमंत्रण कॉपी करें",
  "Open email draft": "ईमेल का मसौदा खोलें",
  "Cancel invitation": "निमंत्रण रद्द करें",
  "Active members": "सक्रिय सदस्य",
  Expired: "अवधि समाप्त",
  Timeline: "समयरेखा",
  "Document vault": "दस्तावेज़",
  "Activity log": "गतिविधि विवरण",
  "Compare offers": "प्रस्तावों की तुलना",
  Questions: "प्रश्न",
  "Meeting & consent": "बैठक और सहमति",
  "Promise vs Progress": "वादा और प्रगति",
  Notices: "सूचनाएँ",
  Share: "साझा करें",
  Delayed: "देरी",
  Overdue: "समय सीमा बीती",
  Completed: "पूर्ण",
  "In progress": "कार्य जारी",
  "Not scheduled": "तिथि तय नहीं",
  Planned: "नियोजित",
  "REDEVELOPMENT · DEVELOPER ROUTE": "पुनर्विकास · डेवलपर के माध्यम से",
  "Developer offers": "डेवलपर के प्रस्ताव",
  "Open questions": "अनुत्तरित प्रश्न",
  "Consent files": "सहमति पत्र",
  "Items to review": "समीक्षा के लिए",
  "Delayed or overdue stages": "विलंबित चरण",
  "Stages without evidence": "बिना प्रमाण के चरण",
  "Missing bank guarantees": "बैंक गारंटी का विवरण नहीं है",
  "Unanswered questions in your view": "अनुत्तरित प्रश्न",
  "Past due without verification": "समय सीमा के बाद भी सत्यापन बाकी",
  "No flags in available records": "उपलब्ध रिकॉर्ड में कोई चेतावनी नहीं",
  "Order p.": "आदेश पृ.",
  Expected: "अपेक्षित",
  "Search document titles": "दस्तावेज़ खोजें",
  "All categories": "सभी श्रेणियाँ",
  "Version history": "संस्करण इतिहास",
  "Add document": "दस्तावेज़ जोड़ें",
  "Upload new version": "नया संस्करण अपलोड करें",
  "Document published": "दस्तावेज़ प्रकाशित",
  "All members": "सभी सदस्य",
  "Committee and admin": "समिति और प्रशासक",
  "No matching documents.": "कोई दस्तावेज़ नहीं मिला।",
  "No updates yet.": "अभी कोई जानकारी नहीं।",
  "Developer proposals": "डेवलपर के प्रस्ताव",
  "Offer terms": "प्रस्ताव की शर्तें",
  "Not specified": "उल्लेख नहीं है",
  "Source version": "मूल संस्करण",
  "Additional carpet area (sq ft)": "अतिरिक्त कार्पेट क्षेत्र (वर्ग फुट)",
  "Monthly transit rent (₹)": "मासिक वैकल्पिक किराया (₹)",
  "Corpus per member (₹)": "प्रति सदस्य निधि (₹)",
  "Shifting allowance (₹)": "स्थानांतरण भत्ता (₹)",
  "Construction (months)": "निर्माण (महीने)",
  "Bank guarantee": "बैंक गारंटी",
  "Member questions": "सदस्यों के प्रश्न",
  "Ask the committee": "समिति से पूछें",
  "Submit question": "प्रश्न भेजें",
  "Awaiting response": "उत्तर की प्रतीक्षा",
  "Shared with members": "सदस्यों से साझा किया गया",
  Assigned: "सौंपा गया",
  "Private response": "निजी उत्तर",
  "Preliminary redevelopment decision": "पुनर्विकास का प्रारंभिक निर्णय",
  "Physical presence": "प्रत्यक्ष उपस्थिति",
  Quorum: "गणपूर्ति",
  Approvals: "स्वीकृतियाँ",
  "Written consent documents": "लिखित सहमति पत्र",
  "Count reached": "आवश्यक संख्या पूरी",
  Shortfall: "संख्या कम है",
  Incomplete: "अधूरा",
  Meeting: "बैठक",
  "No meetings recorded.": "कोई बैठक दर्ज नहीं है।",
  Promise: "वादा",
  Contract: "अनुबंध",
  Reported: "दर्ज प्रगति",
  Verified: "सत्यापन का प्रमाण",
  Notice: "सूचना",
  Target: "लक्ष्य",
  "Recorded progress": "दर्ज प्रगति",
  "No updates recorded": "कोई प्रगति दर्ज नहीं है",
  "No entries yet": "कोई प्रविष्टि नहीं है",
  "Read-only status": "केवल पढ़ने के लिए स्थिति",
  "Copy summary": "सारांश कॉपी करें",
  Copied: "कॉपी किया गया",
  "Publish notice": "सूचना प्रकाशित करें",
  "Record commitment or progress": "वादा या प्रगति दर्ज करें",
  "Record type": "रिकॉर्ड का प्रकार",
  "Related commitment": "संबंधित वादा",
  "Select commitment": "वादा चुनें",
  Title: "शीर्षक",
  Details: "विवरण",
  "Target date": "लक्ष्य तिथि",
  "Select version": "संस्करण चुनें",
  Publish: "प्रकाशित करें",
  Cancel: "रद्द करें",
  Update: "अपडेट करें",
  Status: "स्थिति",
  "Expected date": "अपेक्षित तिथि",
  "Actual completion": "वास्तविक पूर्णता तिथि",
  "Supporting version": "सहायक दस्तावेज़",
  "No attachment": "कोई दस्तावेज़ नहीं",
  Category: "श्रेणी",
  Access: "पहुँच",
  "Update summary": "अपडेट का सारांश",
  "Admin and committee only": "केवल प्रशासक और समिति",
  "All society members": "सोसायटी के सभी सदस्य",
  "Wing setup": "विंग बनाएँ",
  "Number of wings": "विंग की संख्या",
  "Wing names": "विंग के नाम",
  "Other names": "अन्य नाम",
  "Same layout for every wing": "सभी विंग में एक जैसी मंज़िलें और फ्लैट",
  Floors: "मंज़िलें",
  "Flats per floor": "हर मंज़िल पर फ्लैट",
  "First floor number": "पहली मंज़िल का नंबर",
  "Preview flats": "फ्लैट का पूर्वावलोकन",
  "Edit layout": "बदलाव करें",
  "Create flats": "फ्लैट बनाएँ",
  Assign: "आवंटित करें",
  "Choose member": "सदस्य चुनें",
  Wing: "विंग",
  Flat: "फ्लैट",
  Invite: "आमंत्रित करें",
  "Flat directory": "फ्लैट सूची",
  "No flats yet": "अभी फ्लैट नहीं हैं",
  "Start tour": "परिचय शुरू करें",
  "GUIDED TOUR": "परिचय",
  Next: "आगे",
  Restart: "फिर से शुरू करें",
  "Exit tour": "बंद करें",
  "See timeline": "समयरेखा देखें",
  "Reset example": "उदाहरण रीसेट करें",
  "Physical attendance": "प्रत्यक्ष उपस्थिति",
  "WHAT IF · SIMULATION ONLY": "काल्पनिक उदाहरण",
  "Sign in": "लॉगिन करें",
  "Member code": "सदस्य कोड",
  Attendance: "उपस्थिति",
  Decision: "निर्णय",
  "Written consent": "लिखित सहमति",
  "Save entry": "दर्ज करें",
  "Meeting date": "बैठक की तिथि",
  "Record a preliminary meeting": "प्रारंभिक बैठक दर्ज करें",
  "Create meeting register": "बैठक रजिस्टर बनाएँ",
  "Record attendance": "उपस्थिति दर्ज करें",
  "Assign or respond": "सौंपें या उत्तर दें",
  Reviewer: "समीक्षक",
  Response: "उत्तर",
  "Save assignment or response": "सहेजें",
  "Publish a proposal": "प्रस्ताव प्रकाशित करें",
  "Developer name": "डेवलपर का नाम",
  "Publish for members": "सदस्यों के लिए प्रकाशित करें",
  "Choose a version": "संस्करण चुनें",
  "Choose a reviewer": "समीक्षक चुनें",
  "Copy link": "लिंक कॉपी करें",
  Revoke: "रद्द करें",
  "Sending…": "भेज रहे हैं…",
  "Open the sign-in link in your email on this device.":
    "इसी डिवाइस पर ईमेल में मिला लॉगिन लिंक खोलें।",
};
export const hiStages = [
  "प्रारंभिक आम सभा",
  "वास्तुकार या परियोजना सलाहकार",
  "परियोजना रिपोर्ट और सदस्यों की राय",
  "निविदा तैयार करना और आमंत्रण",
  "निविदाओं की घोषणा और समीक्षा",
  "डेवलपर चयन बैठक",
  "विकास अनुबंध",
  "पूर्णता और कब्ज़ा",
];
