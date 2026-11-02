/**
 * Utilitário compartilhado de exportação para CSV e XLSX (compatível com Excel)
 * Usado nos Relatórios e na importação/exportação do sistema.
 */

export interface ExportColumn<T = any> {
  header: string
  key?: keyof T | string
  formatter?: (item: T) => string | number | null | undefined
}

function escapeCsvField(val: unknown): string {
  if (val === null || val === undefined) return ''
  const str = String(val).trim()
  if (str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportToCSV<T>(filename: string, columns: ExportColumn<T>[], data: T[]) {
  const headers = columns.map((c) => escapeCsvField(c.header)).join(';')
  const rows = data.map((item) =>
    columns
      .map((col) => {
        let val: any
        if (col.formatter) {
          val = col.formatter(item)
        } else if (col.key) {
          val = (item as any)[col.key]
        }
        return escapeCsvField(val)
      })
      .join(';'),
  )

  // BOM UTF-8 (\uFEFF) para garantir abertura correta com acentos no Excel
  const csvContent = '\uFEFF' + [headers, ...rows].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function exportToXLSX<T>(filename: string, columns: ExportColumn<T>[], data: T[]) {
  // Gera formato XML Spreadsheet 2003 (suportado nativamente pelo Microsoft Excel e LibreOffice Calc como .xls/.xlsx)
  const headersXml = columns
    .map(
      (c) =>
        `<Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">${escapeXml(c.header)}</Data></Cell>`,
    )
    .join('')

  const rowsXml = data
    .map((item) => {
      const cells = columns
        .map((col) => {
          let val: any
          if (col.formatter) {
            val = col.formatter(item)
          } else if (col.key) {
            val = (item as any)[col.key]
          }
          if (val === null || val === undefined) {
            return '<Cell><Data ss:Type="String"></Data></Cell>'
          }
          const num = typeof val === 'number' ? val : Number(String(val).replace(',', '.'))
          if (
            typeof val === 'number' ||
            (!isNaN(num) &&
              String(val).trim() !== '' &&
              !String(val).startsWith('0') &&
              !String(val).includes('/'))
          ) {
            return `<Cell><Data ss:Type="Number">${val}</Data></Cell>`
          }
          return `<Cell><Data ss:Type="String">${escapeXml(String(val))}</Data></Cell>`
        })
        .join('')
      return `<Row>${cells}</Row>`
    })
    .join('')

  const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Bottom"/>
   <Borders/>
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#000000"/>
   <Interior/>
   <NumberFormat/>
   <Protection/>
  </Style>
  <Style ss:ID="HeaderStyle">
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#FFFFFF" ss:Bold="1"/>
   <Interior ss:Color="#2070A0" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Relatorio">
  <Table>
   <Row>${headersXml}</Row>
   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`

  const blob = new Blob([xmlContent], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download =
    filename.endsWith('.xls') || filename.endsWith('.xlsx') ? filename : `${filename}.xls`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}
