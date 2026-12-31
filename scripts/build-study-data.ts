import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { topics, questions } from '../study-src/data/index.ts';
import { officialQuestions } from '../study-src/data/english/official.ts';
import { toeicRCBank } from '../study-src/data/english/toeicRC.ts';
import { articlesKo } from '../study-src/data/articlesKo.ts';
import { articlesEn } from '../study-src/data/articlesEn.ts';
import { SUBJECTS } from '../study-src/tokens.ts';
import type { SubjectId, Topic, Question } from '../study-src/types.ts';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public', 'study');
const SUBJECTS_DIR = path.join(OUT_DIR, 'subjects');
const BRIDGE_PATH = path.join(ROOT, 'scripts', 'pipeline', '.bridge-index.json');

interface BridgeCandidate {
  id: string;
  subject: SubjectId;
  section: string;
  group: string;
  title: string;
  subtitle?: string;
  summary: string;
  tags: string[];
  level: number;
}

async function main() {
  await fs.mkdir(SUBJECTS_DIR, { recursive: true });

  const topicsBySubject = new Map<SubjectId, Topic[]>();
  const questionsBySubject = new Map<SubjectId, Question[]>();
  const seenTopicKeys = new Set<string>();
  const seenQuestionKeys = new Set<string>();

  for (const s of SUBJECTS) {
    topicsBySubject.set(s.id, []);
    questionsBySubject.set(s.id, []);
  }

  for (const t of topics) {
    const composite = `${t.subject}:${t.id}`;
    if (seenTopicKeys.has(composite)) {
      throw new Error(`Duplicate topic ID detected: ${composite}`);
    }
    seenTopicKeys.add(composite);
    topicsBySubject.get(t.subject)?.push(t);
  }

  const readingQuestions = toeicRCBank.flatMap(set => set.questions.map(q => ({ ...q, passages:set.passages })));
  const allQuestions = [...questions, ...readingQuestions, ...officialQuestions];
  for (const q of allQuestions) {
    const composite = `${q.subject}:${q.id}`;
    if (seenQuestionKeys.has(composite)) {
      throw new Error(`Duplicate question ID detected: ${composite}`);
    }
    seenQuestionKeys.add(composite);
    questionsBySubject.get(q.subject)?.push(q);
  }

  const subjectManifests = [];
  const bridgeCandidates: BridgeCandidate[] = [];

  for (const s of SUBJECTS) {
    const subTopics = topicsBySubject.get(s.id) ?? [];
    const subQuestions = questionsBySubject.get(s.id) ?? [];

    if (s.id === 'korean' || s.id === 'english') {
      const articles = s.id === 'korean' ? articlesKo : articlesEn;
      await fs.writeFile(path.join(SUBJECTS_DIR, s.id + '.reading.json'), JSON.stringify(articles));
    }
    const topicsJson = JSON.stringify(subTopics);
    const questionsJson = JSON.stringify(subQuestions);
    const topicsHash = crypto.createHash('sha256').update(topicsJson).digest('hex').slice(0, 8);
    const questionsHash = crypto.createHash('sha256').update(questionsJson).digest('hex').slice(0, 8);

    const topicsFile = `${s.id}.topics.json`;
    const questionsFile = `${s.id}.questions.json`;

    await fs.writeFile(path.join(SUBJECTS_DIR, topicsFile), topicsJson, 'utf8');
    await fs.writeFile(path.join(SUBJECTS_DIR, questionsFile), questionsJson, 'utf8');

    const sectionCounts: Record<string, { topics: number; questions: number }> = {};
    for (const sec of s.sections) {
      sectionCounts[sec] = {
        topics: subTopics.filter((t) => t.section === sec).length,
        questions: subQuestions.filter((q) => q.section === sec).length,
      };
    }

    subjectManifests.push({
      id: s.id,
      name: s.name,
      english: s.english,
      description: s.description,
      headline: s.headline,
      sections: s.sections,
      accent: s.color,
      soft: s.soft,
      border: s.border,
      topicCount: subTopics.length,
      questionCount: subQuestions.length,
      sectionCounts,
      topicsFile: `study/subjects/${topicsFile}?v=${topicsHash}`,
      questionsFile: `study/subjects/${questionsFile}?v=${questionsHash}`,
    });

    // Build compact bridge candidates (prioritize conceptual/person/movement/timeline cards)
    for (const t of subTopics) {
      if (t.kind === 'word' && t.subject === 'english' && t.level > 2) continue;
      bridgeCandidates.push({
        id: t.id,
        subject: t.subject,
        section: t.section,
        group: t.group,
        title: t.title,
        subtitle: t.subtitle,
        summary: t.summary.slice(0, 140),
        tags: (t.tags ?? []).slice(0, 6),
        level: t.level,
      });
    }
  }

  const manifest = {
    version: 2,
    generatedAt: new Date().toISOString(),
    totalTopics: topics.length,
    totalQuestions: allQuestions.length,
    subjects: subjectManifests,
  };

  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  await fs.writeFile(BRIDGE_PATH, JSON.stringify(bridgeCandidates), 'utf8');

  console.log(
    `[build-study-data] Built ${SUBJECTS.length} subjects: ${topics.length} topics, ${allQuestions.length} questions, ${bridgeCandidates.length} bridge candidates.`
  );
}

main().catch((err) => {
  console.error('[build-study-data] FAILED:', err);
  process.exit(1);
});
