import { strToU8, zipSync } from 'fflate'

const xml = (value) => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[<>&"']/g,
  char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char])
const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relationship = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageRelationship = 'http://schemas.openxmlformats.org/package/2006/relationships'
const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
const cell = (value, heading) => {
  if (value instanceof Date && Number.isFinite(+value)) return '<c s="1"><v>' + (+value / 86400000 + 25569) + '</v></c>'
  if (typeof value === 'number' && Number.isFinite(value)) return '<c><v>' + value + '</v></c>'
  return '<c t="inlineStr"' + (heading ? ' s="2"' : '') + '><is><t xml:space="preserve">' + xml(value) + '</t></is></c>'
}
function sheet(columns, rows) {
  const widths = columns.map((label, index) => {
    const width = rows.slice(0, 150).reduce((max, row) => Math.max(max, row[index] instanceof Date ? 19 : String(row[index] ?? '').length), label.length)
    return '<col min="' + (index + 1) + '" max="' + (index + 1) + '" width="' + Math.min(45, Math.max(12, width + 3)) + '" customWidth="1"/>'
  }).join('')
  return '<worksheet xmlns="' + spreadsheet + '"><cols>' + widths + '</cols><sheetData>' +
    [columns, ...rows].map((row, index) => '<row r="' + (index + 1) + '">' + row.map(value => cell(value, index === 0)).join('') + '</row>').join('') +
    '</sheetData></worksheet>'
}
export function workbook(columns, rows, summary) {
  const files = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + type + '.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + type + '.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + type + '.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="' + type + '.worksheet+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="' + packageRelationship + '"><Relationship Id="rId1" Type="' + relationship + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="' + spreadsheet + '" xmlns:r="' + relationship + '"><sheets><sheet name="Records" sheetId="1" r:id="rId1"/><sheet name="Summary" sheetId="2" r:id="rId2"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="' + packageRelationship + '"><Relationship Id="rId1" Type="' + relationship + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + relationship + '/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="' + relationship + '/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': '<styleSheet xmlns="' + spreadsheet + '"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml': sheet(columns, rows),
    'xl/worksheets/sheet2.xml': sheet(['Field', 'Value'], summary),
  }
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, content]) => [path, strToU8(content)])))
}
