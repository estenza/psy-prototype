export function wrapCanvasText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const nextLine = currentLine ? `${currentLine} ${word}` : word;

    if (context.measureText(nextLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = nextLine;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

export function createPdfDocumentPreviewUrl(fileName: string) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const previewSize = 640;

  if (!context) {
    return undefined;
  }

  canvas.width = previewSize;
  canvas.height = previewSize;

  context.fillStyle = "#F5F7FA";
  context.fillRect(0, 0, previewSize, previewSize);

  const pageX = 132;
  const pageY = 72;
  const pageWidth = 376;
  const pageHeight = 496;
  const radius = 26;

  context.fillStyle = "#FFFFFF";
  context.beginPath();
  context.roundRect(pageX, pageY, pageWidth, pageHeight, radius);
  context.fill();

  context.strokeStyle = "#E1E5EB";
  context.lineWidth = 3;
  context.stroke();

  context.fillStyle = "#F04438";
  context.beginPath();
  context.roundRect(pageX + 40, pageY + 42, 118, 56, 16);
  context.fill();

  context.fillStyle = "#FFFFFF";
  context.font = "700 34px Helvetica Neue, Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("PDF", pageX + 99, pageY + 70);

  context.strokeStyle = "#D7DDE5";
  context.lineWidth = 8;
  context.lineCap = "round";

  for (let index = 0; index < 7; index += 1) {
    const y = pageY + 150 + index * 42;
    const lineWidth = index % 3 === 2 ? 196 : 288;

    context.beginPath();
    context.moveTo(pageX + 44, y);
    context.lineTo(pageX + 44 + lineWidth, y);
    context.stroke();
  }

  context.fillStyle = "#6B7280";
  context.font = "500 26px Helvetica Neue, Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "top";

  const nameLines = wrapCanvasText(context, fileName, pageWidth - 80).slice(0, 2);
  nameLines.forEach((line, index) => {
    context.fillText(line, pageX + pageWidth / 2, pageY + pageHeight - 96 + index * 32);
  });

  return canvas.toDataURL("image/png");
}
