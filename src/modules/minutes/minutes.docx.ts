import "server-only";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { formatDateDdMmYyyy } from "@/modules/minutes/minutes.matcher";
import type { MeetingMinutesDTO } from "@/modules/minutes/minutes.types";

function splitParagraphLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export async function generateMeetingMinutesDocxBuffer(
  minutes: MeetingMinutesDTO
): Promise<Buffer> {
  const dateDisplay = formatDateDdMmYyyy(minutes.meetingDate);
  const studentDisplay =
    minutes.students.length > 0
      ? minutes.students
          .map((s) => (s.studentCode.trim() ? `${s.fullName} - ${s.studentCode}` : s.fullName))
          .join(", ")
      : "N/A";

  const guidanceLines = splitParagraphLines(minutes.guidanceContent);
  const conclusionLines = splitParagraphLines(minutes.conclusion);

  const firstGuidanceLine = guidanceLines[0] ?? "";
  const extraGuidanceLines = guidanceLines.slice(1);
  const firstConclusionLine = conclusionLines[0] ?? "";
  const extraConclusionLines = conclusionLines.slice(1);

  const noBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: "FFFFFF",
  };

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Times New Roman",
            size: 24, // 12pt
          },
        },
      },
    },
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: minutes.title,
                bold: true,
                size: 28, // 14pt
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({ text: "Time: ", bold: true }),
              new TextRun(
                `${minutes.startTime} – ${minutes.endTime}, ${minutes.durationText}, on ${dateDisplay}`
              ),
            ],
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({ text: "Location: ", bold: true }),
              new TextRun(minutes.location),
            ],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [new TextRun({ text: "Participants:", bold: true })],
          }),
          new Paragraph({
            spacing: { after: 60 },
            indent: { left: 360 },
            children: [
              new TextRun({ text: "Supervising Lecturer: ", bold: true }),
              new TextRun(minutes.supervisingLecturer || "N/A"),
            ],
          }),
          new Paragraph({
            spacing: { after: 60 },
            indent: { left: 360 },
            children: [
              new TextRun({ text: "➢ Student: ", bold: true }),
              new TextRun(studentDisplay),
            ],
          }),
          new Paragraph({
            spacing: { after: 120 },
            indent: { left: 720 },
            children: [
              new TextRun({ text: "■ Class: ", bold: true }),
              new TextRun(minutes.classCode || "N/A"),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: "Proposed Graduation Project Title:", bold: true })],
          }),
          new Paragraph({
            spacing: { after: 140 },
            children: [new TextRun(minutes.proposedTitle || "N/A")],
          }),
          new Paragraph({
            spacing: { after: 80 },
            children: [new TextRun({ text: "Guidance Content:", bold: true })],
          }),
          new Paragraph({
            spacing: { after: 80 },
            indent: { left: 360 },
            children: [
              new TextRun({ text: "➢ The supervising lecturer discussed: ", bold: true }),
              new TextRun(firstGuidanceLine),
            ],
          }),
          ...extraGuidanceLines.map(
            (line) =>
              new Paragraph({
                spacing: { after: 80 },
                indent: { left: 360 },
                children: [new TextRun(line)],
              })
          ),
          new Paragraph({
            spacing: { before: 80, after: 80 },
            indent: { left: 360 },
            children: [
              new TextRun({ text: "➢ Conclusion of the supervising lecturer: ", bold: true }),
              new TextRun(firstConclusionLine || "N/A"),
            ],
          }),
          ...extraConclusionLines.map(
            (line) =>
              new Paragraph({
                spacing: { after: 80 },
                indent: { left: 360 },
                children: [new TextRun(line)],
              })
          ),
          new Paragraph({
            spacing: { before: 120, after: 240 },
            children: [
              new TextRun(
                `The minutes were recorded at ${minutes.durationText} on the same day and the content has been agreed upon by all parties.`
              ),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: noBorder,
              bottom: noBorder,
              left: noBorder,
              right: noBorder,
              insideHorizontal: noBorder,
              insideVertical: noBorder,
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [new TextRun({ text: "Supervising Lecturer", bold: true })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 720 },
                        children: [new TextRun({ text: "(Signature & Full Name)", italics: true })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: minutes.lecturerSigner || minutes.supervisingLecturer || "",
                            bold: true,
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [new TextRun({ text: "Student", bold: true })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 720 },
                        children: [new TextRun({ text: "(Signature & Full Name)", italics: true })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: minutes.studentSigner || "",
                            bold: true,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
