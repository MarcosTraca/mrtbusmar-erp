import type { LabelConfig, LabelElement } from './labelTemplates'

export const MRT_OS_LABEL_TEMPLATE_NAME = 'Etiqueta Ordem de Serviço (MRT)'

// Dimensões exatas da etiqueta padrão da OS da MRT Busmar (210 x 100 mm - estilo paisagem horizontal)
export const MRT_OS_LABEL_CONFIG: LabelConfig = {
  width_mm: 210,
  height_mm: 100,
  marginTop_mm: 3,
  marginBottom_mm: 3,
  marginLeft_mm: 4,
  marginRight_mm: 4,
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
 * Cria a lista completa de elementos da Etiqueta de Ordem de Serviço (MRT)
 * Layout 210x100mm horizontal fiel à imagem fornecida.
 */
export function buildMrtOsLabelElements(customLogoUrl?: string): LabelElement[] {
  const logoData = customLogoUrl || MRT_LOGO_SVG_DATA_URL

  return [
    // 1. LOGO MRT BUSMAR (canto superior esquerdo)
    {
      id: 'os_el_logo',
      type: 'image',
      x_mm: 4,
      y_mm: 4,
      width_mm: 42,
      height_mm: 19,
      content: 'Logo MRT Busmar',
      imageData: logoData,
    },

    // 2. TÍTULO RAZÃO SOCIAL MRT BUSMAR (ao lado do logo)
    {
      id: 'os_el_razao',
      type: 'text',
      x_mm: 48,
      y_mm: 4,
      width_mm: 156,
      height_mm: 7,
      content: 'MRT BUSMAR IND; COM. E SERVIÇOS Ltda.',
      fontSize: 13,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },

    // 3. ENDEREÇO DA EMPRESA (abaixo da razão social)
    {
      id: 'os_el_endereco_empresa',
      type: 'text',
      x_mm: 48,
      y_mm: 11,
      width_mm: 156,
      height_mm: 6,
      content: 'Rua: Maba nº. 381 - Parada de Lucas - 21241-071 - Rio de Janeiro / RJ.',
      fontSize: 8.5,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      textAlign: 'left',
    },

    // 4. CAIXA DESTACADA COM NÚMERO DA ORDEM DE SERVIÇO
    {
      id: 'os_el_numero_box',
      type: 'text',
      x_mm: 48,
      y_mm: 17,
      width_mm: 156,
      height_mm: 14,
      content: 'Ord. Serviço nº: {os_numero}',
      fontSize: 18,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
      borderWidth_px: 2,
      borderColor: '#000000',
    },

    // 5. CAMPOS DA LINHA DE METADADOS 1 (Y ~ 33mm)
    {
      id: 'os_el_data',
      type: 'text',
      x_mm: 4,
      y_mm: 25,
      width_mm: 42,
      height_mm: 5.5,
      content: 'Data: {data}',
      fontSize: 9,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },
    {
      id: 'os_el_ped_compra',
      type: 'text',
      x_mm: 4,
      y_mm: 31,
      width_mm: 50,
      height_mm: 5.5,
      content: 'Ped. Compra: {oc}',
      fontSize: 8.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },
    {
      id: 'os_el_solicitante',
      type: 'text',
      x_mm: 55,
      y_mm: 31,
      width_mm: 68,
      height_mm: 5.5,
      content: 'Solicitante: {solicitante}',
      fontSize: 8.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },
    {
      id: 'os_el_oc_topo',
      type: 'text',
      x_mm: 125,
      y_mm: 31,
      width_mm: 30,
      height_mm: 5.5,
      content: 'OC.: {oc}',
      fontSize: 8.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },
    {
      id: 'os_el_vendedor',
      type: 'text',
      x_mm: 156,
      y_mm: 31,
      width_mm: 48,
      height_mm: 5.5,
      content: 'Vendedor: {vendedor}',
      fontSize: 8.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },

    // 6. LINHA CLIENTE (Y ~ 37mm)
    {
      id: 'os_el_cliente',
      type: 'text',
      x_mm: 4,
      y_mm: 37,
      width_mm: 150,
      height_mm: 6.5,
      content: 'Cliente: {cliente}',
      fontSize: 10,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },
    {
      id: 'os_el_proposta',
      type: 'text',
      x_mm: 156,
      y_mm: 42,
      width_mm: 48,
      height_mm: 5.5,
      content: 'Proposta.: {proposta}',
      fontSize: 8.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },

    // 7. DESCRIÇÃO DA PEÇA (Y ~ 44mm)
    {
      id: 'os_el_descr_peca',
      type: 'text',
      x_mm: 4,
      y_mm: 44,
      width_mm: 150,
      height_mm: 10,
      content: 'Descr. da Peça: {descricao_peca}',
      fontSize: 9.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },

    // 8. ENDEREÇO DA OBRA & ELEV (Y ~ 55mm)
    {
      id: 'os_el_end_obra',
      type: 'text',
      x_mm: 4,
      y_mm: 55,
      width_mm: 150,
      height_mm: 8,
      content: 'End. Obra: {endereco_obra}',
      fontSize: 9,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },
    {
      id: 'os_el_elev',
      type: 'text',
      x_mm: 156,
      y_mm: 55,
      width_mm: 48,
      height_mm: 6,
      content: 'Elev: {elev}',
      fontSize: 9,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },

    // 9. CÓDIGO E QUANTIDADE DE PEÇAS (Y ~ 64mm)
    {
      id: 'os_el_codigo',
      type: 'text',
      x_mm: 42,
      y_mm: 64,
      width_mm: 60,
      height_mm: 5.5,
      content: 'Código: {codigo}',
      fontSize: 9,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },
    {
      id: 'os_el_qt_pecas',
      type: 'text',
      x_mm: 108,
      y_mm: 64,
      width_mm: 62,
      height_mm: 5.5,
      content: 'Qt. de Peças: {qt_pecas}',
      fontSize: 9.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },

    // 10. QR CODE WHATSAPP (CANTO INFERIOR ESQUERDO)
    {
      id: 'os_el_qr_whats',
      type: 'qrcode',
      x_mm: 4,
      y_mm: 68,
      width_mm: 27,
      height_mm: 27,
      content: 'https://wa.me/5521979930116',
    },
    {
      id: 'os_el_txt_whats_titulo',
      type: 'text',
      x_mm: 33,
      y_mm: 71,
      width_mm: 60,
      height_mm: 6,
      content: 'Fale conosco.',
      fontSize: 11,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },
    {
      id: 'os_el_txt_whats_numero',
      type: 'text',
      x_mm: 33,
      y_mm: 78,
      width_mm: 68,
      height_mm: 5,
      content: 'WhatsApp: (21) 97993-0116',
      fontSize: 8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'left',
    },

    // 11. QR CODE SITE (CANTO INFERIOR DIREITO)
    {
      id: 'os_el_qr_site',
      type: 'qrcode',
      x_mm: 178,
      y_mm: 68,
      width_mm: 27,
      height_mm: 27,
      content: 'https://www.mrtbusmar.com.br',
    },
    {
      id: 'os_el_txt_site_titulo',
      type: 'text',
      x_mm: 108,
      y_mm: 71,
      width_mm: 68,
      height_mm: 6,
      content: 'Visite nosso site.',
      fontSize: 11,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'center',
    },
    {
      id: 'os_el_txt_site_url',
      type: 'text',
      x_mm: 108,
      y_mm: 78,
      width_mm: 68,
      height_mm: 5,
      content: 'www.mrtbusmar.com.br',
      fontSize: 8.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'center',
    },

    // 12. RODAPÉ CENTRALIZADO (E-MAIL)
    {
      id: 'os_el_email_rodape',
      type: 'text',
      x_mm: 40,
      y_mm: 88,
      width_mm: 130,
      height_mm: 5.5,
      content: 'e-mail: vendas@mrtbusmar.com.br',
      fontSize: 9,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      textAlign: 'center',
    },
  ]
}
