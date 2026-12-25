// Minimal original test PDFs. Text and image-only pages exercise different parser paths.
export function pdf(readable = true, scan) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>",
  ];
  for (const n of [1, 2]) {
    const data = scan
      ? "q 300 0 0 100 0 50 cm BI /W 900 /H 300 /CS /DeviceGray /BPC 8 /F /ASCIIHexDecode ID\n" +
        scan +
        ">\nEI Q"
      : readable
        ? "BT /F1 14 Tf 10 90 Td (Evidence on page " + n + ".) Tj ET"
        : "10 10 100 100 re f";
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents " +
        (n * 2 + 2) +
        " 0 R /Resources << /Font << /F1 7 0 R >> >> >>",
      "<< /Length " + data.length + " >>\nstream\n" + data + "\nendstream",
    );
  }
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  let raw = "%PDF-1.4\n",
    offset = "0000000000 65535 f \n";
  objects.forEach((o, j) => {
    offset += String(raw.length).padStart(10, "0") + " 00000 n \n";
    raw += j + 1 + " 0 obj\n" + o + "\nendobj\n";
  });
  const start = raw.length;
  return Buffer.from(
    raw +
      "xref\n0 8\n" +
      offset +
      "trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n",
  );
}
