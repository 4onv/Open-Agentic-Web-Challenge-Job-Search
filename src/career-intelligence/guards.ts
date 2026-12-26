// Deterministic checks. They narrow what a model can get wrong; they do not prove truth.

export const fail = <R extends string>(reason: R, detail: string) => ({
  status: "unavailable" as const,
  reason,
  detail,
});

/** Removes contact details and links before any text leaves the host. */
export function redact(text: string) {
  return text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[link]")
    .replace(/(?<![\w.])\+?\d{0,2}[\s.-]?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?!\w)/g, "[phone]")
    .replace(/(?<![\w.])\+?(?:\d[\s.-]?){8,18}\d(?!\w)/g, "[number]");
}

export const normalize = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}%]+/gu, " ")
    .trim();

const numberWords =
  /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen|half|double[ds]?|twice|tripled?)\b/gi;

function numbers(text: string) {
  const plain = text.normalize("NFKC").replace(/(?<=\d),(?=\d{3})/g, "");
  return [
    ...(plain.match(/\d+(?:\.\d+)?%?/g) || []),
    ...(plain.match(numberWords) || []).map((w) => w.toLowerCase()),
    ...(plain.match(
      /[二三四五六七八九十百千万亿两]{2,}|[二三四五六七八九两](?=[个名人倍年月周天])/g,
    ) || []),
  ];
}

// Names and technologies: acronyms, CamelCase, "C++", and capitalized words inside a sentence.
function names(text: string) {
  const found: string[] = [];
  for (const sentence of text.normalize("NFKC").split(/(?<=[.!?。！？:;\n])\s*/)) {
    const words = sentence.match(/[A-Za-z][A-Za-z0-9+#./-]*/g) || [];
    words.forEach((raw, i) => {
      const word = raw.replace(/[./-]+$/, "");
      const technical = /[+#]|[a-z][A-Z]|[A-Z]{2}|[A-Za-z]\d|\.[a-z]/.test(word);
      // Only a word that opens the sentence is excused: its capital says nothing.
      const opens = i === 0 && !/\p{L}/u.test(sentence.slice(0, sentence.indexOf(raw)));
      const proper = !opens && /^[A-Z][a-z]/.test(word);
      if (technical || proper) found.push(word);
    });
  }
  return found;
}

/** Numbers and names in `claim` that no supporting text contains. */
export function unsupported(claim: string, support: string[]) {
  const source = support.join("\n").normalize("NFKC");
  const known = new Set(numbers(source));
  const words = new Set(
    (source.toLowerCase().match(/[a-z][a-z0-9+#./-]*/g) || []).map((w) => w.replace(/[./-]+$/, "")),
  );
  return [
    ...numbers(claim).filter((n) => !known.has(n)),
    ...names(claim).filter((n) => !words.has(n.toLowerCase())),
    ...(claim.match(/\[(?:email|link|phone|number)\]|https?:|www\.|@/gi) || []),
  ];
}

/** First-person singular. "My team" is a way of saying "we". */
export const firstPerson = (text: string) => {
  const own = text.replace(/\bmy team(mates?)?\b/gi, "our team");
  return /\b(I|I'm|I’m|I've|I’ve|my|me|myself)\b/.test(own) || /我(?!们)/.test(own);
};

export const collective = (text: string) =>
  /\b(we|our|us|team)\b/i.test(text) || /我们|团队/.test(text);

/** The applicant as subject. "My team built it" does not count. */
export const saysIDid = (text: string) => /\bI\b/.test(text) || /我(?!们|的)/.test(text);

export const negated = (text: string) =>
  /\b(not|never|no|without|nor)\b|n['’]t\b/i.test(text) || /[没未不无]/.test(text);

export const hedged = (text: string) =>
  /\b(maybe|perhaps|probably|possibly|i think|i guess|i believe|not sure|might|around|roughly|approximately|about \d)/i.test(
    text,
  ) || /可能|大概|大约|好像|也许|不确定|应该是/.test(text);

export const asksOwnContribution = (question: string) =>
  /\b(personally|your (own )?((individual|personal|specific) )?(contributions?|role|part|impact|responsibilities)|you (yourself|individually)|did you (do|build|contribute|own|implement|design|create))\b/i.test(
    question,
  ) || /你(个人|本人|自己)|个人贡献/.test(question);

/** A follow-up is shown to the user, so it must not solicit secrets or carry links. */
export const unsafeFollowUp = (text: string) =>
  /https?:|www\.|@|\b(password|passcode|api[ _-]?key|token|sin|ssn|social (security|insurance)|passport|bank|credit card|date of birth|salary history)\b|密码|身份证|护照|银行/i.test(
    text,
  );
