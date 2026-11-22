import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { LectureExamAttempt, LectureRecording, LectureTranscriptSegment } from "@/lib/learning";

// Server-only. Mirrors researchExport.tsx's @react-pdf/renderer conventions
// (same font family/heading scale) so every PDF this app produces looks
// like the same family of documents — generated fresh on every request from
// whatever is currently persisted, same "no storage bucket, no stale-export
// question" reasoning as the Research feature's own exports.

export type LecturePdfInput = {
  lecture: LectureRecording;
  segments: LectureTranscriptSegment[];
  examAttempts: LectureExamAttempt[]; // completed only
};

function todayLabel(): string {
  return new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function formatDuration(totalSeconds: number): string {
  const mm = Math.floor(totalSeconds / 60);
  const ss = Math.floor(totalSeconds % 60);
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  page: { padding: 56, fontFamily: "Times-Roman", fontSize: 11, lineHeight: 1.5 },
  titlePage: { padding: 56, fontFamily: "Times-Roman", alignItems: "center", justifyContent: "center", height: "100%" },
  title: { fontFamily: "Times-Bold", fontSize: 20, textAlign: "center", marginBottom: 24 },
  meta: { fontSize: 12, textAlign: "center", marginBottom: 6, color: "#444444" },
  h1: { fontFamily: "Times-Bold", fontSize: 16, marginTop: 16, marginBottom: 8 },
  paragraph: { marginBottom: 8 },
  listItem: { marginBottom: 4, marginLeft: 16 },
  transcriptLine: { marginBottom: 8 },
  timestamp: { fontFamily: "Times-Bold" },
});

// Notes use a plain custom convention (LectureNotesButton.tsx: "## " =
// heading, "- " = bullet), not real Markdown — parsed the same way here so
// the PDF matches what the student already sees on the page.
function notesBlocks(notes: string) {
  return notes.split("\n").map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("## ")) {
      return <Text key={i} style={styles.h1}>{trimmed.slice(3)}</Text>;
    }
    if (trimmed.startsWith("- ")) {
      return <Text key={i} style={styles.listItem}>•  {trimmed.slice(2)}</Text>;
    }
    return <Text key={i} style={styles.paragraph}>{trimmed}</Text>;
  });
}

function paragraphBlocks(text: string, style = styles.paragraph) {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => <Text key={i} style={style}>{p}</Text>);
}

export async function renderLecturePdf({ lecture, segments, examAttempts }: LecturePdfInput): Promise<Buffer> {
  const doc = (
    <Document>
      <Page size="A4" style={styles.titlePage}>
        <Text style={styles.title}>{lecture.file_name}</Text>
        {lecture.lecturer_name && <Text style={styles.meta}>{lecture.lecturer_name}</Text>}
        {lecture.language && <Text style={styles.meta}>{lecture.language}</Text>}
        {lecture.duration_seconds != null && <Text style={styles.meta}>{formatDuration(lecture.duration_seconds)}</Text>}
        <Text style={styles.meta}>{todayLabel()}</Text>
      </Page>

      <Page size="A4" style={styles.page}>
        {lecture.summary && (
          <View>
            <Text style={styles.h1}>Summary</Text>
            {paragraphBlocks(lecture.summary)}
          </View>
        )}

        {lecture.notes && (
          <View>
            <Text style={styles.h1}>Notes</Text>
            {notesBlocks(lecture.notes)}
          </View>
        )}

        <Text style={styles.h1}>Transcript</Text>
        {segments.length > 0
          ? segments.map((s) => (
              <Text key={s.id} style={styles.transcriptLine}>
                <Text style={styles.timestamp}>[{formatDuration(s.start_seconds)}]{s.speaker ? ` (${s.speaker})` : ""} </Text>
                {s.text}
              </Text>
            ))
          : paragraphBlocks(lecture.transcript ?? "")}

        {examAttempts.length > 0 && (
          <View>
            <Text style={styles.h1}>Mock Exam History</Text>
            {examAttempts.map((a) => {
              const pct = a.max_score ? Math.round(((a.score ?? 0) / a.max_score) * 100) : 0;
              return (
                <Text key={a.id} style={styles.listItem}>
                  {a.finished_at && new Date(a.finished_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                  {" — "}
                  {a.score?.toFixed(1)} / {a.max_score} ({pct}%)
                </Text>
              );
            })}
          </View>
        )}
      </Page>
    </Document>
  );

  return renderToBuffer(doc);
}
