import { useEffect, useState } from "react";
import { tr, useLanguage, type Locale } from "./language";
const languages = { en: "English", hi: "हिन्दी", mr: "मराठी" };
type TextPair = { title: string; body: string };
export type LocalNotice = TextPair & {
  original_language?: Locale | null;
  translations?: Partial<Record<Locale, TextPair>>;
};
export function LanguageFields() {
  const locale = useLanguage();
  const [chosen, choose] = useState<Locale>();
  const source = chosen ?? locale;
  return (
    <>
      <label>
        {tr("Writing in")}
        <select
          name="source"
          value={source}
          onChange={(e) => choose(e.target.value as Locale)}
        >
          {Object.entries(languages).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <details>
        <summary>{tr("Add translations (optional)")}</summary>
        {Object.entries(languages)
          .filter(([code]) => code !== source)
          .map(([code, name]) => (
            <fieldset key={code}>
              <legend>{name}</legend>
              <input
                name={code + "Title"}
                lang={code}
                aria-label={name + " " + tr("Subject")}
                placeholder={tr("Subject")}
                maxLength={120}
              />
              <textarea
                name={code + "Body"}
                lang={code}
                aria-label={name + " " + tr("Announcement")}
                placeholder={tr("Announcement")}
                maxLength={1000}
              />
            </fieldset>
          ))}
      </details>
    </>
  );
}
export function versions(data: FormData) {
  const translations: Record<string, TextPair> = {};
  for (const key of Object.keys(languages)) {
    const title = String(data.get(key + "Title") ?? "").trim(),
      body = String(data.get(key + "Body") ?? "").trim();
    if (!title && !body) continue;
    if (!title || !body) return null;
    translations[key] = { title, body };
  }
  return { original_language: data.get("source"), translations };
}
type Pair = { sourceLanguage: Locale; targetLanguage: Locale };
type Translator = {
  availability: (pair: Pair) => Promise<string>;
  create: (
    pair: Pair,
  ) => Promise<{
    translate: (text: string) => Promise<string>;
    destroy: () => void;
  }>;
};
export function NoticeText({ notice }: { notice: LocalNotice }) {
  const target = useLanguage();
  return <Translated key={target} notice={notice} target={target} />;
}
function Translated({
  notice,
  target,
}: {
  notice: LocalNotice;
  target: Locale;
}) {
  const [original, toggle] = useState(false);
  const [machine, set] = useState<TextPair>();
  const [state, status] = useState("checking");
  const source =
    notice.original_language ||
    (/[ऀ-ॿ]/.test(notice.body + notice.title)
      ? /[ळऱ]|आहे|आणि|मध्ये|च्या|साठी/.test(notice.body + notice.title)
        ? "mr"
        : "hi"
      : "en");
  const author = notice.translations?.[target];
  const api = (window as Window & { Translator?: Translator }).Translator;
  async function translate() {
    status("loading");
    try {
      const model = await api!.create({
        sourceLanguage: source,
        targetLanguage: target,
      });
      try {
        const title = await model.translate(notice.title);
        const body = await model.translate(notice.body);
        set({ title, body });
        status("done");
      } finally {
        model.destroy();
      }
    } catch {
      status("missing");
    }
  }
  useEffect(() => {
    if (source === target || author) return;
    if (!api) {
      status("missing");
      return;
    }
    let alive = true;
    void api
      .availability({ sourceLanguage: source, targetLanguage: target })
      .then((value) => {
        if (!alive) return;
        if (value === "available") void translate();
        else status(value === "unavailable" ? "missing" : "download");
      })
      .catch(() => {
        if (alive) status("missing");
      });
    return () => {
      alive = false;
    };
  }, [source, target, author, api]);
  const version = author || machine;
  const shown = original || !version ? notice : version;
  return (
    <>
      <div lang={shown === notice ? source : target}>
        <strong>{shown.title}</strong>
        <p className="whitespace-pre-wrap">{shown.body}</p>
      </div>
      {source !== target && (
        <div className="noticeLanguage">
          {version ? (
            <>
              <span>
                {tr(author ? "Author translation" : "On-device translation")}
              </span>
              <button className="link" onClick={() => toggle(!original)}>
                {tr(original ? "Show translation" : "Show original")}
              </button>
            </>
          ) : state === "download" ? (
            <button className="link" onClick={translate}>
              {tr("Download language pack and translate")}
            </button>
          ) : (
            <span>
              {tr(
                state === "missing"
                  ? "Translation unavailable · Original"
                  : "Translating…",
              )}{" "}
              · {languages[source]}
            </span>
          )}
        </div>
      )}
    </>
  );
}
