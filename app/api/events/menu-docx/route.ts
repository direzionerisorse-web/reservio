import { NextRequest, NextResponse } from "next/server";
import { Document, Packer, Paragraph, HeadingLevel, TextRun } from "docx";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const {
      event_title,
      menu_sections = [],
      notes,
      restaurant_name,
    } = body;

    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({
              text: restaurant_name || "Menu Evento",
              heading: HeadingLevel.HEADING_1,
            }),

            new Paragraph({
              text: event_title || "",
            }),

            new Paragraph({
              text: "",
            }),

            ...menu_sections.flatMap((section: any) => [
              new Paragraph({
                text: section.title,
                heading: HeadingLevel.HEADING_2,
              }),

              ...section.items.map(
                (item: string) =>
                  new Paragraph({
                    children: [new TextRun(item)],
                  }),
              ),

              new Paragraph({ text: "" }),
            ]),

            new Paragraph({
              text: "Note",
              heading: HeadingLevel.HEADING_2,
            }),

            new Paragraph({
              text: notes || "",
            }),
          ],
        },
      ],
    });

  const buffer = await Packer.toBuffer(doc);
const bytes = new Uint8Array(buffer);

return new NextResponse(bytes, {
  headers: {
    "Content-Type":
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "Content-Disposition": 'attachment; filename="menu-evento.docx"',
  },
});
  } catch (err) {
    console.error("DOCX generation error", err);
    return NextResponse.json(
      { error: "DOCX generation failed" },
      { status: 500 },
    );
  }
}