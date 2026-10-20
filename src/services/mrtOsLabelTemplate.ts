import type { LabelConfig, LabelElement } from './labelTemplates'

export const MRT_OS_LABEL_TEMPLATE_NAME = 'Etiqueta Ordem de Serviço (MRT)'

// Dimensões exatas da etiqueta padrão da OS da MRT Busmar: 100 x 50 mm (compacta para impressoras térmicas tipo Elgin L42 Pro Full)
export const MRT_OS_LABEL_CONFIG: LabelConfig = {
  width_mm: 100,
  height_mm: 50,
  marginTop_mm: 0,
  marginBottom_mm: 0,
  marginLeft_mm: 0,
  marginRight_mm: 0,
  rotation: 0,
  copies: 1,
}

// Logo SVG embutido de alta fidelidade MRT Busmar
export const MRT_LOGO_SVG_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100" width="240" height="100">
  <rect width="240" height="100" rx="4" fill="#0b0b0b"/>
  <polygon points="20,18 42,18 56,48 42,48" fill="#F59E0B"/>
  <text x="18" y="68" font-family="'Arial Black', 'Montserrat', Impact, sans-serif" font-weight="900" font-size="52" fill="#FFFFFF" letter-spacing="-1">MRT</text>
  <rect x="18" y="76" width="204" height="2" fill="#F59E0B"/>
  <text x="20" y="93" font-family="'Arial Black', Arial, sans-serif" font-weight="900" font-size="16" fill="#FFFFFF" letter-spacing="9">BUSMAR</text>
</svg>`)

/**
 * Cria a lista de elementos da Etiqueta de Ordem de Serviço (MRT) 100x50 mm.
 *
 * Itens incluídos conforme especificação:
 * - Cabeçalho: logo + razão social
 * - QR Code
 * - Caixa destacada: "Ord. Serviço nº: {os_numero}"
 * - Data: data de emissão/geração da OS {data}
 * - Cliente: {cliente}
 * - Vendedor: {vendedor}
 * - Proposta: {proposta}
 * - OC/PC: {oc} (caso tenha, se não vir em branco)
 * - Código: {codigo} (caso tenha, se não vir em branco)
 * - Qt. Peças: {qt_pecas}
 * - Descrição da Peça: {descricao_peca}
 * - 3 campos editáveis opcionais com borda cinza (Campo 1, Campo 2, Campo 3)
 *
 * * Observação: dois campos extras opcionais livres ({campo_extra_1} e {campo_extra_2})
 * ficam disponíveis na paleta / lista de variáveis para o usuário inserir quando quiser,
 * mas NÃO aparecem na etiqueta de primeiro momento.
 */
export function buildMrtOsLabelElements(customLogoUrl?: string): LabelElement[] {
  const logoData = customLogoUrl || MRT_LOGO_SVG_DATA_URL

  return [
    // 1. LOGO MRT BUSMAR (canto superior esquerdo)
    {
      id: 'os_el_logo',
      type: 'image',
      x_mm: 2,
      y_mm: 1.5,
      width_mm: 20,
      height_mm: 7,
      content: 'Logo MRT Busmar',
      imageData: logoData,
    },

    // 2. TÍTULO RAZÃO SOCIAL MRT BUSMAR (ao lado do logo)
    {
      id: 'os_el_razao',
      type: 'text',
      x_mm: 23,
      y_mm: 1.5,
      width_mm: 53,
      height_mm: 7,
      content: 'MRT BUSMAR IND. COM. E SERVIÇOS LTDA.',
      fontSize: 6.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 3. QR CODE (canto superior direito)
    {
      id: 'os_el_qrcode',
      type: 'qrcode',
      x_mm: 78,
      y_mm: 1.5,
      width_mm: 19,
      height_mm: 19,
      content: 'https://mrtbusmar.com.br',
    },

    // 4. CAIXA DESTACADA COM NÚMERO DA ORDEM DE SERVIÇO & DATA DE EMISSÃO
    {
      id: 'os_el_numero_box',
      type: 'text',
      x_mm: 2,
      y_mm: 9,
      width_mm: 74,
      height_mm: 6.5,
      content: 'Ord. Serviço nº: {os_numero}   Data: {data}',
      fontSize: 8.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
      borderWidth_px: 1.2,
      borderColor: '#000000',
    },

    // 5. CLIENTE
    {
      id: 'os_el_cliente',
      type: 'text',
      x_mm: 2,
      y_mm: 16,
      width_mm: 74,
      height_mm: 4,
      content: 'Cliente: {cliente}',
      fontSize: 6.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 6. LINHA: VENDEDOR | PROPOSTA | OC/PC
    {
      id: 'os_el_vendedor_proposta_oc',
      type: 'text',
      x_mm: 2,
      y_mm: 20.5,
      width_mm: 95,
      height_mm: 4,
      content: 'Vendedor: {vendedor}  |  Proposta: {proposta}  |  OC/PC: {oc}',
      fontSize: 6,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 7. LINHA: CÓDIGO DA PEÇA | QUANTIDADE DE PEÇAS
    {
      id: 'os_el_codigo_qt',
      type: 'text',
      x_mm: 2,
      y_mm: 24.5,
      width_mm: 95,
      height_mm: 4,
      content: 'Código: {codigo}  |  Qt. de Peças: {qt_pecas}',
      fontSize: 6,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 8. DESCRIÇÃO DA PEÇA (trazida do sistema conforme itens da OS)
    {
      id: 'os_el_descricao_peca',
      type: 'text',
      x_mm: 2,
      y_mm: 28.5,
      width_mm: 95,
      height_mm: 4.5,
      content: 'Descrição: {descricao_peca}',
      fontSize: 6,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 9. CAMPO 1 (EDITÁVEL OPCIONAL COM BORDA CINZA)
    {
      id: 'os_el_campo_1',
      type: 'text',
      x_mm: 2,
      y_mm: 33.5,
      width_mm: 95,
      height_mm: 4.5,
      content: 'Campo 1: {campo_1}',
      fontSize: 6,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
      borderWidth_px: 1,
      borderColor: '#CCCCCC',
    },

    // 10. CAMPO 2 (EDITÁVEL OPCIONAL COM BORDA CINZA)
    {
      id: 'os_el_campo_2',
      type: 'text',
      x_mm: 2,
      y_mm: 38.5,
      width_mm: 95,
      height_mm: 4.5,
      content: 'Campo 2: {campo_2}',
      fontSize: 6,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
      borderWidth_px: 1,
      borderColor: '#CCCCCC',
    },

    // 11. CAMPO 3 (EDITÁVEL OPCIONAL COM BORDA CINZA)
    {
      id: 'os_el_campo_3',
      type: 'text',
      x_mm: 2,
      y_mm: 43.5,
      width_mm: 95,
      height_mm: 4.5,
      content: 'Campo 3: {campo_3}',
      fontSize: 6,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
      borderWidth_px: 1,
      borderColor: '#CCCCCC',
    },
  ]
}
