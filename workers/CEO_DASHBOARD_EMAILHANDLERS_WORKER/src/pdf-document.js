const encoder = new TextEncoder();
function winAnsi(value) {
  return String(value||"").replace(/[^\x20-\x7E\xA0-\xFF]/g,"?");
}
function escapePdf(value) {
  return winAnsi(value).replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");
}
function wrap(value,width=88) {
  const words=String(value||"").split(/\s+/);
  const lines=[];let line="";
  for(const word of words) {
    if((line+" "+word).trim().length>width && line) { lines.push(line);line=word; }
    else line=(line+" "+word).trim();
  }
  if(line) lines.push(line);
  return lines;
}
export function createUnsignedPdf({title,referenceNumber,issuedAt,body,verifyUrl}) {
  const lines=[title,"Reference: "+referenceNumber,"Issued: "+issuedAt,"","DOCUMENT STATUS: UNSIGNED","This document is verifiable by reference. It does not contain an electronic signature.","",...String(body||"").split(/\r?\n/).flatMap(line=>wrap(line)), "", "Verification: "+verifyUrl,"", "Operava Global Solutions","www.operavaglobal.com","© Operava Global. All Rights Reserved."].slice(0,65);
  let commands="BT\n/F1 16 Tf\n50 790 Td\n("+escapePdf(lines[0])+") Tj\n/F1 9 Tf\n0 -28 Td\n";
  for(let i=1;i<lines.length;i++) commands+="("+escapePdf(lines[i])+") Tj\n0 -14 Td\n";
  commands+="ET";
  const stream=encoder.encode(commands);
  const objects=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Length "+stream.byteLength+" >>\nstream\n"+commands+"\nendstream"
  ];
  let output="%PDF-1.4\n%OPERAVA\n";
  const offsets=[0];
  for(let i=0;i<objects.length;i++){offsets.push(encoder.encode(output).byteLength);output+=(i+1)+" 0 obj\n"+objects[i]+"\nendobj\n";}
  const xref=encoder.encode(output).byteLength;
  output+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n";
  for(let i=1;i<offsets.length;i++) output+=String(offsets[i]).padStart(10,"0")+" 00000 n \n";
  output+="trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF";
  return encoder.encode(output);
}
