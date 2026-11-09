import "server-only";
import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";

// Produces a real, editable .docx — not a picture of a CV — because that's
// the whole point: a generated image can't be copy-pasted into a job
// application or read by an ATS. The AI (see src/lib/ai.ts's cv-summary /
// cv-bullets tasks) only ever polishes wording the customer already typed;
// it never invents a job title, employer, date or achievement — this
// function just lays out exactly what's in CvInput.

export type CvExperience = {
  title: string;
  company: string;
  dates: string;
  bullets: string[];
};

export type CvEducation = {
  qualification: string;
  institution: string;
  year: string;
};

export type CvInput = {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  targetRole: string;
  summary: string;
  experience: CvExperience[];
  education: CvEducation[];
  skills: string[];
};

function heading(text: string): Paragraph {
  return new Paragraph({ text, heading: HeadingLevel.HEADING_1, spacing: { before: 280, after: 120 } });
}

function bullet(text: string): Paragraph {
  return new Paragraph({ text, bullet: { level: 0 }, spacing: { after: 60 } });
}

export async function generateCvDocx(input: CvInput): Promise<Buffer> {
  const contactLine = [input.email, input.phone, input.location].filter(Boolean).join("  ·  ");

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: input.fullName, bold: true, size: 48 })],
    }),
  ];

  if (input.targetRole) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: input.targetRole, size: 26, color: "444444" })],
        spacing: { after: 80 },
      }),
    );
  }
  if (contactLine) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: contactLine, size: 20, color: "666666" })],
        spacing: { after: 200 },
      }),
    );
  }

  if (input.summary) {
    children.push(heading("Professional Summary"), new Paragraph({ text: input.summary, spacing: { after: 100 } }));
  }

  if (input.experience.length > 0) {
    children.push(heading("Experience"));
    for (const exp of input.experience) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${exp.title} — ${exp.company}`, bold: true }),
            new TextRun({ text: exp.dates ? `   (${exp.dates})` : "", italics: true, color: "666666" }),
          ],
          spacing: { before: 120 },
        }),
      );
      for (const b of exp.bullets.filter((x) => x.trim())) children.push(bullet(b));
    }
  }

  if (input.education.length > 0) {
    children.push(heading("Education"));
    for (const edu of input.education) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${edu.qualification} — ${edu.institution}`, bold: true }),
            new TextRun({ text: edu.year ? `   (${edu.year})` : "", italics: true, color: "666666" }),
          ],
          spacing: { before: 80 },
        }),
      );
    }
  }

  if (input.skills.length > 0) {
    children.push(heading("Skills"), new Paragraph({ text: input.skills.join("  ·  ") }));
  }

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}
