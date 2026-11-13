import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import {
  AlignmentType,
  Document as DocxDocument,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import { marked, type Token, type Tokens } from "marked";
import { formatBibliography } from "./citations";
import { ACADEMIC_LEVEL_LABELS, type AcademicLevel, type ResearchProject, type ResearchSource } from "./research";

// Server-only. Generates the PDF/DOCX fresh from the current draft + sources
// on every request — no storage bucket, no stale-export question. Both
// renderers walk the SAME marked.lexer() output (also used by the live
// Preview in MarkdownPreview.tsx) so the student never sees the preview,
// PDF, and DOCX disagree about what the draft contains. References are
// built by the same formatBibliography() Phase C already uses on the page —
// exports never invent a citation either.

export type ExportInput = {
  project: ResearchProject;
  authorName: string | null;
  institution: string | null;
  sources: ResearchSource[];
};

function todayLabel(): string {
  return new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function levelLabel(level: AcademicLevel | null): string | null {
  return level ? ACADEMIC_LEVEL_LABELS[level] : null;
}

// --- PDF -------------------------------------------------------------

const pdfStyles = StyleSheet.create({
  page: { padding: 56, fontFamily: "Times-Roman", fontSize: 11, lineHeight: 1.5 },
  titlePage: { padding: 56, fontFamily: "Times-Roman", alignItems: "center", justifyContent: "center", height: "100%" },
  title: { fontFamily: "Times-Bold", fontSize: 20, textAlign: "center", marginBottom: 24 },
  meta: { fontSize: 12, textAlign: "center", marginBottom: 6, color: "#444444" },
  h1: { fontFamily: "Times-Bold", fontSize: 16, marginTop: 16, marginBottom: 8 },
  h2: { fontFamily: "Times-Bold", fontSize: 14, marginTop: 14, marginBottom: 6 },
  h3: { fontFamily: "Times-Bold", fontSize: 12, marginTop: 12, marginBottom: 6 },
  paragraph: { marginBottom: 8 },
  listItem: { marginBottom: 4, marginLeft: 16 },
  bold: { fontFamily: "Times-Bold" },
  italic: { fontFamily: "Times-Italic" },
  refHeading: { fontFamily: "Times-Bold", fontSize: 16, marginBottom: 12 },
  refEntry: { marginBottom: 8 },
});

function pdfInline(tokens: Token[] | undefined, italic = false, bold = false): React.ReactNode[] {
  if (!tokens) return [];
  return tokens.map((t, i) => {
    switch (t.type) {
      case "strong":
        return <Text key={i} style={pdfStyles.bold}>{pdfInline((t as Tokens.Strong).tokens, italic, true)}</Text>;
      case "em":
        return <Text key={i} style={pdfStyles.italic}>{pdfInline((t as Tokens.Em).tokens, true, bold)}</Text>;
      case "text": {
        const tt = t as Tokens.Text;
        return tt.tokens && tt.tokens.length > 0 ? pdfInline(tt.tokens, italic, bold) : <Text key={i}>{tt.text}</Text>;
      }
      default:
        return "raw" in t && t.raw ? <Text key={i}>{t.raw}</Text> : null;
    }
  });
}

function pdfBlocks(tokens: Token[]): React.ReactNode[] {
  return tokens.map((t, i) => {
    switch (t.type) {
      case "heading": {
        const h = t as Tokens.Heading;
        const style = h.depth === 1 ? pdfStyles.h1 : h.depth === 2 ? pdfStyles.h2 : pdfStyles.h3;
        return <Text key={i} style={style}>{pdfInline(h.tokens)}</Text>;
      }
      case "paragraph":
        return <Text key={i} style={pdfStyles.paragraph}>{pdfInline((t as Tokens.Paragraph).tokens)}</Text>;
      case "list": {
        const l = t as Tokens.List;
        return (
          <View key={i}>
            {l.items.map((item, j) => (
              <Text key={j} style={pdfStyles.listItem}>
                {l.ordered ? `${(l.start || 1) + j}. ` : "•  "}
                {pdfInline(item.tokens)}
              </Text>
            ))}
          </View>
        );
      }
      default:
        return null;
    }
  });
}

export async function renderDraftToPdf({ project, authorName, institution, sources }: ExportInput): Promise<Buffer> {
  const tokens = marked.lexer(project.draft_content ?? "");
  const bibliography = project.referencing_style ? formatBibliography(sources, project.referencing_style) : [];

  const doc = (
    <Document>
      <Page size="A4" style={pdfStyles.titlePage}>
        <Text style={pdfStyles.title}>{project.title}</Text>
        {authorName && <Text style={pdfStyles.meta}>Prepared by: {authorName}</Text>}
        {institution && <Text style={pdfStyles.meta}>{institution}</Text>}
        {project.subject && <Text style={pdfStyles.meta}>{project.subject}</Text>}
        {levelLabel(project.academic_level) && <Text style={pdfStyles.meta}>{levelLabel(project.academic_level)}</Text>}
        <Text style={pdfStyles.meta}>{todayLabel()}</Text>
      </Page>
      <Page size="A4" style={pdfStyles.page}>
        {pdfBlocks(tokens)}
      </Page>
      {bibliography.length > 0 && (
        <Page size="A4" style={pdfStyles.page}>
          <Text style={pdfStyles.refHeading}>References</Text>
          {bibliography.map((entry, i) => (
            <Text key={i} style={pdfStyles.refEntry}>{entry}</Text>
          ))}
        </Page>
      )}
    </Document>
  );

  return renderToBuffer(doc);
}

// --- DOCX ------------------------------------------------------------

function docxInline(tokens: Token[] | undefined, italic = false, bold = false): TextRun[] {
  if (!tokens) return [];
  return tokens.flatMap((t): TextRun[] => {
    switch (t.type) {
      case "strong":
        return docxInline((t as Tokens.Strong).tokens, italic, true);
      case "em":
        return docxInline((t as Tokens.Em).tokens, true, bold);
      case "text": {
        const tt = t as Tokens.Text;
        return tt.tokens && tt.tokens.length > 0
          ? docxInline(tt.tokens, italic, bold)
          : [new TextRun({ text: tt.text, bold, italics: italic })];
      }
      default:
        return "raw" in t && t.raw ? [new TextRun({ text: t.raw, bold, italics: italic })] : [];
    }
  });
}

function docxBlocks(tokens: Token[]): Paragraph[] {
  return tokens.flatMap((t): Paragraph[] => {
    switch (t.type) {
      case "heading": {
        const h = t as Tokens.Heading;
        const level = h.depth === 1 ? HeadingLevel.HEADING_1 : h.depth === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
        return [new Paragraph({ children: docxInline(h.tokens), heading: level, spacing: { before: 240, after: 120 } })];
      }
      case "paragraph":
        return [new Paragraph({ children: docxInline((t as Tokens.Paragraph).tokens), spacing: { after: 160 } })];
      case "list": {
        const l = t as Tokens.List;
        return l.items.map(
          (item) => new Paragraph({ children: docxInline(item.tokens), bullet: { level: 0 }, spacing: { after: 80 } }),
        );
      }
      default:
        return [];
    }
  });
}

export async function renderDraftToDocx({ project, authorName, institution, sources }: ExportInput): Promise<Buffer> {
  const tokens = marked.lexer(project.draft_content ?? "");
  const bibliography = project.referencing_style ? formatBibliography(sources, project.referencing_style) : [];

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: project.title, bold: true, size: 40 })],
      spacing: { after: 160 },
    }),
  ];

  const metaLines = [
    authorName ? `Prepared by: ${authorName}` : null,
    institution,
    project.subject,
    levelLabel(project.academic_level),
    todayLabel(),
  ].filter((x): x is string => Boolean(x));
  for (const line of metaLines) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: line, color: "444444" })],
        spacing: { after: 60 },
      }),
    );
  }

  children.push(...docxBlocks(tokens));

  if (bibliography.length > 0) {
    children.push(
      new Paragraph({ text: "References", heading: HeadingLevel.HEADING_1, spacing: { before: 280, after: 120 } }),
    );
    for (const entry of bibliography) {
      children.push(new Paragraph({ text: entry, spacing: { after: 100 } }));
    }
  }

  const doc = new DocxDocument({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}
