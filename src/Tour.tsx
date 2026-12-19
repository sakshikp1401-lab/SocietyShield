import {
  tr,
  hindi,
  hiStages,
  Language,
  useLanguage,
  workspaceUrl,
} from "./language";
import { ArrowRight, ArrowLeft, RotateCcw } from "lucide-react";
export const route = [
  {
    tab: 3,
    heading: "Which offer leaves a question open?",
    detail:
      "Cedar lists ₹0 for shifting but leaves its bank guarantee unspecified. Check the last row, then open the source version.",
    mr: "कोणत्या प्रस्तावात माहिती अपूर्ण आहे?",
    hint: "सीडरने स्थलांतर खर्च ₹० दाखवला आहे. बँक हमी नमूद केलेली नाही. मूळ प्रस्ताव तपासा.",
  },
  {
    tab: 4,
    heading: "Follow the unanswered question",
    detail:
      "A member asked about the missing guarantee. The question stays open until a reviewer records an answer.",
    mr: "अनुत्तरित प्रश्न पहा",
    hint: "बँक हमीबाबत सभासदाने विचारलेल्या प्रश्नाचे उत्तर अजून बाकी आहे.",
  },
  {
    tab: 1,
    heading: "What changed in the minutes?",
    detail:
      "Expand Version history (2). The second version adds a clarification request. The delayed timeline entry still cites the first version.",
    mr: "इतिवृत्तात काय बदलले?",
    hint: "आवृत्ती इतिहास (२) उघडा. दुसऱ्या आवृत्तीत स्पष्टीकरणाची मागणी जोडली आहे.",
  },
  {
    tab: 6,
    heading: "Was the guarantee delivered?",
    detail:
      "The record shows a follow-up. There is still no independently verified response on file.",
    mr: "बँक हमी प्राप्त झाली का?",
    hint: "पाठपुरावा नोंदवला आहे. स्वतंत्र पडताळणीचा पुरावा अजून उपलब्ध नाही.",
  },
  {
    tab: 5,
    heading: "53 approvals, 47 letters",
    detail:
      "Six written consents are outstanding. Try changing physical attendance below to see why the three meeting checks are separate.",
    mr: "५३ मान्यता, ४७ संमतीपत्रे",
    hint: "सहा संमतीपत्रे बाकी आहेत. खाली प्रत्यक्ष उपस्थिती बदलून तीन निकष तपासा.",
  },
];
export default function Tour({
  index,
  mr,
  move,
}: {
  index: number;
  mr: boolean;
  move: (n: number) => void;
}) {
  const step = route[index];
  const last = index === route.length - 1;
  return (
    <aside
      className="tour"
      aria-label={tr("Guided tour")}
      lang={mr ? "mr" : hindi() ? "hi" : "en"}
    >
      <div aria-live="polite">
        <small>
          {mr ? "मार्गदर्शित फेरफटका" : tr("GUIDED TOUR")} · {index + 1} /{" "}
          {route.length}
        </small>
        <h3>
          {mr
            ? step.mr
            : hindi()
              ? [
                  "किस प्रस्ताव में जानकारी अधूरी है?",
                  "अनुत्तरित प्रश्न देखें",
                  "कार्यवृत्त में क्या बदला?",
                  "क्या बैंक गारंटी मिली?",
                  "53 स्वीकृतियाँ, 47 सहमति पत्र",
                ][index]
              : step.heading}
        </h3>
        <p>
          {mr
            ? step.hint
            : hindi()
              ? [
                  "सीडर ने स्थानांतरण भत्ता ₹0 बताया है लेकिन बैंक गारंटी का उल्लेख नहीं है। मूल प्रस्ताव देखें।",
                  "सदस्य ने बैंक गारंटी के बारे में पूछा है। उत्तर अभी बाकी है।",
                  "दोनों संस्करण खोलें। दूसरे संस्करण में स्पष्टीकरण की माँग दर्ज है।",
                  "अनुरोध का रिकॉर्ड है लेकिन स्वतंत्र सत्यापन अभी बाकी है।",
                  "छह सहमति पत्र बाकी हैं। नीचे प्रत्यक्ष उपस्थिति बदलकर देखें।",
                ][index]
              : step.detail}
        </p>
      </div>
      <div className="actions">
        {index > 0 && (
          <button
            aria-label={tr("Previous step")}
            onClick={() => move(index - 1)}
          >
            <ArrowLeft size={16} />
          </button>
        )}
        <button onClick={() => move(last ? -1 : index + 1)}>
          {last ? (mr ? "कालरेषा" : tr("See timeline")) : mr ? "पुढे" : tr("Next")}
          <ArrowRight size={16} />
        </button>
        <button className="link" onClick={() => move(last ? 0 : -1)}>
          {last ? (
            <>
              <RotateCcw size={15} />
              {mr ? "पुन्हा" : tr("Restart")}
            </>
          ) : mr ? (
            "बंद करा"
          ) : (
            tr("Exit tour")
          )}
        </button>
      </div>
    </aside>
  );
}
