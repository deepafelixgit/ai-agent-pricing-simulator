import { jsPDF } from "jspdf";

export function exportDecisionMemoPdf(options: {
  memoText: string;
  scenarioNames: string[];
  savedToName?: string;
}): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "letter",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 52;
  const contentWidth = pageWidth - marginX * 2;
  const footerY = pageHeight - 34;

  // Header band
  doc.setFillColor(18, 29, 49); // Vector Build deep navy
  doc.rect(0, 0, pageWidth, 68, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("VECTOR BUILD — PRICING DECISION MEMO", marginX, 32);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(210, 218, 232);
  const dateStr = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const subtitle = `Prepared for President & Chief of Staff  |  ${dateStr}`;
  doc.text(subtitle, marginX, 50);

  // Scenarios metadata bar
  let y = 88;
  doc.setTextColor(80, 90, 108);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("SCENARIOS COMPARED:", marginX, y);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(30, 38, 54);
  const scenLine = doc.splitTextToSize(options.scenarioNames.join("  •  "), contentWidth - 118);
  doc.text(scenLine, marginX + 118, y);
  y += scenLine.length * 12 + 10;

  doc.setDrawColor(220, 218, 210);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 18;

  const drawFooter = () => {
    doc.setDrawColor(220, 218, 210);
    doc.line(marginX, footerY - 12, pageWidth - marginX, footerY - 12);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(115, 122, 134);
    doc.text(
      "Illustrative model with fictional data. Not any company's actual financials.",
      marginX,
      footerY,
    );
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > footerY - 22) {
      drawFooter();
      doc.addPage();
      y = 52;
    }
  };

  const lines = options.memoText.split("\n");
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      y += 6;
      continue;
    }

    // Markdown heading (## or ###)
    if (/^#{1,3}\s+/.test(line)) {
      const heading = line.replace(/^#{1,3}\s+/, "").replace(/\*\*/g, "");
      ensureSpace(24);
      y += 4;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(18, 29, 49);
      doc.text(heading, marginX, y);
      y += 15;
      continue;
    }

    // Bullet item
    const isBullet = /^[-*•]\s+/.test(line);
    const cleanText = (isBullet ? line.replace(/^[-*•]\s+/, "") : line).replace(/\*\*/g, "");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(35, 42, 56);

    const indent = isBullet ? 12 : 0;
    const wrapped = doc.splitTextToSize(cleanText, contentWidth - indent);
    ensureSpace(wrapped.length * 13 + 4);

    if (isBullet) {
      doc.text("•", marginX + 2, y);
    }
    doc.text(wrapped, marginX + indent, y);
    y += wrapped.length * 13 + 3;
  }

  drawFooter();

  const slug = (options.savedToName || "vector-build")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(`decision-memo-${slug || "pricing"}.pdf`);
}
