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
    <aside className="tour" aria-label="Guided tour" lang={mr ? "mr" : "en"}>
      <div aria-live="polite">
        <small>
          {mr ? "मार्गदर्शित फेरफटका" : "GUIDED TOUR"} · {index + 1} /{" "}
          {route.length}
        </small>
        <h3>{mr ? step.mr : step.heading}</h3>
        <p>{mr ? step.hint : step.detail}</p>
      </div>
      <div className="actions">
        {index > 0 && (
          <button aria-label="Previous step" onClick={() => move(index - 1)}>
            <ArrowLeft size={16} />
          </button>
        )}
        <button onClick={() => move(last ? -1 : index + 1)}>
          {last ? (mr ? "कालरेषा" : "See timeline") : mr ? "पुढे" : "Next"}
          <ArrowRight size={16} />
        </button>
        <button className="link" onClick={() => move(last ? 0 : -1)}>
          {last ? (
            <>
              <RotateCcw size={15} />
              {mr ? "पुन्हा" : "Restart"}
            </>
          ) : mr ? (
            "बंद करा"
          ) : (
            "Exit tour"
          )}
        </button>
      </div>
    </aside>
  );
}
