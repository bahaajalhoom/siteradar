export const draftLimits = { title: 200, description: 500, topic: 120, body: 30000 } as const;
export type SeoDraft = { [K in keyof typeof draftLimits]: string };

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const wordSegments = new Intl.Segmenter(undefined, { granularity: 'word' });
const sentenceSegments = new Intl.Segmenter(undefined, { granularity: 'sentence' });
const segmentCount = (value: string) => [...graphemes.segment(value.trim())].length;
const words = (text: string) => [...wordSegments.segment(text)].filter(item => item.isWordLike).map(item => item.segment);
const fold = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\u0640\u064B-\u065F\u0670]/g, '');
type Heading = { level: number; text: string; line: number; skipsLevel: boolean };
type LengthState = 'missing' | 'short' | 'within' | 'long';

function includesTopic(haystack: string, tokens: string[]) {
  const found = words(fold(haystack));
  return found.some((_, index) => tokens.every((token, offset) => found[index + offset] === token));
}

function metadataLength(value: string, min: number, max: number) {
  const count = segmentCount(value);
  const state: LengthState = !count ? 'missing' : count < min ? 'short' : count > max ? 'long' : 'within';
  return { count, state, min, max };
}

function proseOf(line: string) {
  return line.replace(/!?(?:\[([^\]\n]*)\])\([^()\n]*\)/g, '$1').replace(/<https?:\/\/[^>]*>/g, '').trim();
}

/** Review a text or Markdown draft; never score ranking, search demand, or publishing readiness. */
export function reviewContentDraft({ title, description, topic, body }: SeoDraft) {
  const headings: Heading[] = [];
  const paragraphs: string[] = [];
  let buffer: string[] = [];
  let fence: { character: string; size: number } | null = null;
  const flush = () => {
    if (buffer.length) paragraphs.push(buffer.join(' '));
    buffer = [];
  };
  const lines = body.slice(0, draftLimits.body).replace(/\r\n?/g, '\n').split('\n');
  function addHeading(level: number, text: string, line: number) {
    const previous = headings.at(-1)?.level ?? 0;
    headings.push({ level, text, line, skipsLevel: level > previous + 1 });
  }
  for (const [index, value] of lines.entries()) {
    const delimiter = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(value);
    if (fence) {
      if (delimiter && delimiter[1][0] === fence.character && delimiter[1].length >= fence.size && !delimiter[2].trim()) fence = null;
      continue;
    }
    if (delimiter) {
      flush();
      fence = { character: delimiter[1][0], size: delimiter[1].length };
      continue;
    }
    const atx = /^ {0,3}(#{1,6})[ \t]+(.+)$/.exec(value);
    if (atx) {
      flush();
      const text = proseOf(atx[2].replace(/[ \t]+#+[ \t]*$/, ''));
      if (words(text).length) addHeading(atx[1].length, text, index + 1);
      continue;
    }
    const setext = /^ {0,3}(=+|-+)[ \t]*$/.exec(value);
    if (setext && buffer.length === 1) {
      if (words(buffer[0]).length) addHeading(setext[1][0] === '=' ? 1 : 2, buffer[0], index);
      buffer = [];
      continue;
    }
    if (!value.trim() || /^ {0,3}(?:[-*_][ \t]*){3,}$/.test(value)) {
      flush();
      continue;
    }
    const text = proseOf(value.replace(/^ {0,3}(?:>|[-*+]|\d+[.)])[ \t]+/, ''));
    if (text) buffer.push(text);
  }
  flush();

  const structureText = headings.map(item => item.text);
  const bodyWords = paragraphs.reduce((total, paragraph) => total + words(paragraph).length, 0);
  const sentences = paragraphs.flatMap((paragraph, index) =>
    [...sentenceSegments.segment(paragraph)].map(item => ({ paragraph: index + 1, text: item.segment.trim(), words: words(item.segment).length }))
  ).filter(item => item.words > 0);
  const longSentences = sentences.filter(item => item.words > 24);
  const topicTokens = words(fold(topic.slice(0, draftLimits.topic)));
  const titleValue = title.slice(0, draftLimits.title);
  const descriptionValue = description.slice(0, draftLimits.description);
  return {
    title: metadataLength(titleValue, 30, 60),
    description: metadataLength(descriptionValue, 70, 160),
    bodyWords, headings, h1Count: headings.filter(item => item.level === 1).length,
    sentenceCount: sentences.length, longSentenceCount: longSentences.length, longSentences: longSentences.slice(0, 3),
    topic: topicTokens.length ? {
      title: includesTopic(titleValue, topicTokens),
      headings: structureText.some(heading => includesTopic(heading, topicTokens)),
      body: paragraphs.some(paragraph => includesTopic(paragraph, topicTokens)),
    } : null,
  };
}
