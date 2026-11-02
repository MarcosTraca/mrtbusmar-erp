/**
 * Utilitário compartilhado de exportação e importação para CSV e XLSX (compatível com Excel)
 * Usado nos Relatórios, Listagens e telas de Cadastro do ERP MRT Busmar.
 * Regra: TUDO em CAIXA ALTA; tema azul #2070A0; sem valores em R$ para PRODUÇÃO.
 */

export interface ExportColumn<T = any> {
  header: string
  key?: keyof T | string
  formatter?: (item: T) => string | number | null | undefined
}

export interface ImportColumnDefinition {
  key: string
  label: string
  required?: boolean
  description?: string
  example?: string
  validate?: (value: string) => string | null // Retorna mensagem de erro se inválido
}

export interface ParsedImportRow {
  rowNumber: number
  data: Record<string, string>
  errors: string[]
  isValid: boolean
}

export interface ParseResult {
  headers: string[]
  rows: ParsedImportRow[]
  validCount: number
  invalidCount: number
  totalCount: number
}

function escapeCsvField(val: unknown): string {
  if (val === null || val === undefined) return ''
  const str = String(val).trim().toUpperCase()
  if (
    str.includes(';') ||
    str.includes(',') ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r')
  ) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Exporta dados para arquivo CSV delimitado por ponto e vírgula com BOM UTF-8
 */
export function exportToCSV<T>(filename: string, columns: ExportColumn<T>[], data: T[]) {
  const headers = columns.map((c) => escapeCsvField(c.header.toUpperCase())).join(';')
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
  a.download = filename.toUpperCase().endsWith('.CSV') ? filename : `${filename}.CSV`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Exporta dados para arquivo compatível com Excel (formato XML Spreadsheet 2003 nativo do Excel / LibreOffice)
 */
export function exportToXLSX<T>(filename: string, columns: ExportColumn<T>[], data: T[]) {
  const headersXml = columns
    .map(
      (c) =>
        `<Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">${escapeXml(c.header.toUpperCase())}</Data></Cell>`,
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
          const strVal = String(val).trim().toUpperCase()
          const num = typeof val === 'number' ? val : Number(strVal.replace(',', '.'))
          if (
            typeof val === 'number' ||
            (!isNaN(num) &&
              strVal !== '' &&
              !strVal.startsWith('0') &&
              !strVal.includes('/') &&
              !strVal.includes('-') &&
              !strVal.includes('.'))
          ) {
            return `<Cell><Data ss:Type="Number">${val}</Data></Cell>`
          }
          return `<Cell><Data ss:Type="String">${escapeXml(strVal)}</Data></Cell>`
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
 <Worksheet ss:Name="DADOS">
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
  const cleanName = filename.replace(/\.(xlsx|xls)$/i, '')
  a.download = `${cleanName}.XLS`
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

/**
 * Gera e faz download de um arquivo MODELO CSV com cabeçalhos em CAIXA ALTA e linhas de exemplo
 */
export function downloadCSVTemplate(
  filename: string,
  columns: ImportColumnDefinition[],
  exampleRows: Record<string, string>[] = [],
) {
  const headers = columns.map((c) => escapeCsvField(c.label.toUpperCase())).join(';')
  const rows: string[] = []

  if (exampleRows.length > 0) {
    exampleRows.forEach((row) => {
      const line = columns
        .map((col) => {
          const val = row[col.key] ?? col.example ?? ''
          return escapeCsvField(val)
        })
        .join(';')
      rows.push(line)
    })
  } else {
    // Linha de exemplo padrão baseada nos exemplos das colunas
    const exampleLine = columns.map((c) => escapeCsvField(c.example || '')).join(';')
    rows.push(exampleLine)
  }

  const csvContent = '\uFEFF' + [headers, ...rows].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.toUpperCase().endsWith('.CSV') ? filename : `${filename}.CSV`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Divide uma linha CSV respeitando aspas duplas e detectando delimitador (; ou ,)
 */
function parseCsvLine(line: string, delimiter: ';' | ',' = ';'): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++ // pula a segunda aspa
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  result.push(current.trim())
  return result
}

/**
 * Lê e analisa arquivo CSV ou XML-Spreadsheet / XLS com suporte a acentuação e validação
 */
export async function parseImportFile(
  file: File,
  columnDefs: ImportColumnDefinition[],
): Promise<ParseResult> {
  const text = await readFileAsText(file)

  // Detecta se é XML Spreadsheet (formato Excel XML)
  if (text.includes('<?xml') && text.includes('urn:schemas-microsoft-com:office:spreadsheet')) {
    return parseXmlSpreadsheet(text, columnDefs)
  }

  return parseCsvText(text, columnDefs)
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      resolve((e.target?.result as string) || '')
    }
    reader.onerror = (err) => reject(err)
    reader.readAsText(file, 'UTF-8')
  })
}

function normalizeHeader(h: string): string {
  return h
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/[^A-Z0-9]/g, '')
}

function parseCsvText(content: string, columnDefs: ImportColumnDefinition[]): ParseResult {
  // Remove BOM se presente
  const clean = content.replace(/^\uFEFF/, '')
  const rawLines = clean.split(/\r\n|\n|\r/).filter((l) => l.trim().length > 0)

  if (rawLines.length === 0) {
    return { headers: [], rows: [], validCount: 0, invalidCount: 0, totalCount: 0 }
  }

  // Detecta delimitador na primeira linha
  const firstLine = rawLines[0]
  const semicolonCount = (firstLine.match(/;/g) || []).length
  const commaCount = (firstLine.match(/,/g) || []).length
  const delimiter: ';' | ',' = semicolonCount >= commaCount ? ';' : ','

  const headers = parseCsvLine(firstLine, delimiter).map((h) => h.trim().toUpperCase())

  // Mapeia colunas encontradas para as definições esperadas
  const keyMap: Record<number, ImportColumnDefinition> = {}
  headers.forEach((h, colIdx) => {
    const norm = normalizeHeader(h)
    const match = columnDefs.find(
      (def) =>
        normalizeHeader(def.label) === norm ||
        normalizeHeader(def.key) === norm ||
        norm.includes(normalizeHeader(def.key)) ||
        normalizeHeader(def.label).includes(norm),
    )
    if (match) {
      keyMap[colIdx] = match
    }
  })

  const rows: ParsedImportRow[] = []

  for (let i = 1; i < rawLines.length; i++) {
    const rawLine = rawLines[i]
    if (!rawLine.trim()) continue

    const values = parseCsvLine(rawLine, delimiter)
    const rowData: Record<string, string> = {}
    const rowErrors: string[] = []

    // Preenche com base no mapeamento
    values.forEach((val, colIdx) => {
      const def = keyMap[colIdx]
      if (def) {
        rowData[def.key] = val.trim().toUpperCase()
      }
    })

    // Valida campos obrigatórios e regras específicas
    columnDefs.forEach((def) => {
      const val = rowData[def.key] || ''
      if (def.required && (!val || val.trim().length === 0)) {
        rowErrors.push(`CAMPO OBRIGATÓRIO "${def.label.toUpperCase()}" ESTÁ VAZIO`)
      } else if (val && def.validate) {
        const customErr = def.validate(val)
        if (customErr) {
          rowErrors.push(customErr.toUpperCase())
        }
      }
    })

    rows.push({
      rowNumber: i + 1,
      data: rowData,
      errors: rowErrors,
      isValid: rowErrors.length === 0,
    })
  }

  const validCount = rows.filter((r) => r.isValid).length
  const invalidCount = rows.length - validCount

  return {
    headers,
    rows,
    validCount,
    invalidCount,
    totalCount: rows.length,
  }
}

function parseXmlSpreadsheet(xml: string, columnDefs: ImportColumnDefinition[]): ParseResult {
  const parser = new DOMParser()
  const doc = parser.parseFromString(xml, 'application/xml')
  const rowElements = Array.from(doc.getElementsByTagName('Row'))

  if (rowElements.length === 0) {
    return { headers: [], rows: [], validCount: 0, invalidCount: 0, totalCount: 0 }
  }

  const headerCells = Array.from(rowElements[0].getElementsByTagName('Cell'))
  const headers = headerCells.map((c) => (c.textContent || '').trim().toUpperCase())

  const keyMap: Record<number, ImportColumnDefinition> = {}
  headers.forEach((h, colIdx) => {
    const norm = normalizeHeader(h)
    const match = columnDefs.find(
      (def) =>
        normalizeHeader(def.label) === norm ||
        normalizeHeader(def.key) === norm ||
        norm.includes(normalizeHeader(def.key)),
    )
    if (match) {
      keyMap[colIdx] = match
    }
  })

  const rows: ParsedImportRow[] = []

  for (let i = 1; i < rowElements.length; i++) {
    const rowEl = rowElements[i]
    const cells = Array.from(rowEl.getElementsByTagName('Cell'))
    const rowData: Record<string, string> = {}
    const rowErrors: string[] = []

    cells.forEach((cell, colIdx) => {
      const def = keyMap[colIdx]
      if (def) {
        rowData[def.key] = (cell.textContent || '').trim().toUpperCase()
      }
    })

    columnDefs.forEach((def) => {
      const val = rowData[def.key] || ''
      if (def.required && (!val || val.trim().length === 0)) {
        rowErrors.push(`CAMPO OBRIGATÓRIO "${def.label.toUpperCase()}" ESTÁ VAZIO`)
      } else if (val && def.validate) {
        const customErr = def.validate(val)
        if (customErr) {
          rowErrors.push(customErr.toUpperCase())
        }
      }
    })

    rows.push({
      rowNumber: i + 1,
      data: rowData,
      errors: rowErrors,
      isValid: rowErrors.length === 0,
    })
  }

  const validCount = rows.filter((r) => r.isValid).length
  const invalidCount = rows.length - validCount

  return {
    headers,
    rows,
    validCount,
    invalidCount,
    totalCount: rows.length,
  }
}
