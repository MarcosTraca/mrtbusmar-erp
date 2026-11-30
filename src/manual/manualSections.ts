// MANUAL DO SISTEMA — conteúdo por seção, baseado nos módulos reais do ERP MRT Busmar.
// Cada seção pertence a um DEPARTAMENTO e aponta os module_keys da matriz de
// permissões já existente (SYSTEM_MODULES / department_permissions) que a liberam.
export type ManualDepartment =
  | 'GERAL'
  | 'COMERCIAL'
  | 'PRODUÇÃO'
  | 'FINANCEIRO'
  | 'ADMINISTRATIVO'
  | 'SISTEMA'

export interface ManualSection {
  id: string
  title: string
  department: ManualDepartment
  /** Módulos da matriz de permissões que liberam esta seção (basta um). */
  moduleKeys: string[]
  /** O que é */
  intro: string
  /** Para que serve */
  purpose: string
  /** Passo a passo */
  steps: string[]
  /** Dicas */
  tips: string[]
}

export const MANUAL_DEPARTMENT_LABELS: Record<ManualDepartment, string> = {
  GERAL: 'Uso Geral',
  COMERCIAL: 'Comercial',
  PRODUÇÃO: 'Produção',
  FINANCEIRO: 'Financeiro',
  ADMINISTRATIVO: 'Administrativo',
  SISTEMA: 'Configurações do Sistema',
}

export const MANUAL_SECTIONS: ManualSection[] = [
  {
    id: 'painel',
    title: 'Painel Geral',
    department: 'GERAL',
    moduleKeys: ['painel'],
    intro:
      'A primeira tela após o login. Reúne indicadores, resumos do dia e atalhos para os módulos que você tem permissão de usar.',
    purpose:
      'Dar a visão geral do movimento da empresa (propostas, OS, financeiro e produção) sem abrir cada módulo.',
    steps: [
      'Faça login com seu usuário e senha. A sessão pode ser restaurada automaticamente.',
      'No Painel, use os cartões de atalho para entrar direto no módulo desejado.',
      'Os números exibidos respeitam suas permissões: quem não vê financeiro não vê valores.',
      'Use o menu lateral (ou o menu do topo, conforme o layout escolhido) para navegar.',
    ],
    tips: [
      'Se uma tela ficar em "VERIFICANDO PERMISSÃO DE ACESSO...", aguarde: em até 8 segundos a rota libera sozinha.',
      'O menu lateral pode ser recolhido (botão de seta) e reordenado arrastando os itens.',
    ],
  },
  {
    id: 'propostas',
    title: 'Propostas de Serviço (PS)',
    department: 'COMERCIAL',
    moduleKeys: ['propostas'],
    intro:
      'Orçamentos comerciais da empresa. A PS registra o que será cortado/dobrado, quantidades, valores e condições para o cliente aprovar.',
    purpose:
      'Emitir, acompanhar e negociar orçamentos; a PS aprovada origina a Ordem de Serviço (OS).',
    steps: [
      'Abra "Propostas de Serviço" no menu lateral.',
      'Clique em nova proposta e preencha o cliente (o campo VENDEDOR/RESPONSÁVEL é preenchido automaticamente com o vendedor logado na criação).',
      'Adicione os itens do orçamento: descrição, serviço/beneficiamento, medidas e quantidade.',
      'Defina condição de pagamento (ligada à forma de pagamento cadastrada) e observações.',
      'Salve, imprima ou envie a PS por WhatsApp/e-mail (ver seção Envios).',
      'Acompanhe o status comercial (funil) na listagem e na tela Status Comercial.',
    ],
    tips: [
      'Na edição, o vendedor gravado é preservado — o auto-preenchimento só ocorre em criação.',
      'As tags de serviço da PS vêm do cadastro de Tipos de Serviço; se aparecer em branco, peça ao admin para cadastrar.',
      'O número da PS aparece como crachá ao lado do título da página.',
    ],
  },
  {
    id: 'ordens-servico',
    title: 'Ordens de Serviço (OS)',
    department: 'COMERCIAL',
    moduleKeys: ['ordens_servico', 'os_historico_retirada'],
    intro:
      'Documento que autoriza e controla a execução do serviço em chapa: programação, alocação por serviço, retiradas de peças e histórico.',
    purpose:
      'Transformar a proposta aprovada em ordem de produção e acompanhar a execução até a entrega/retirada.',
    steps: [
      'Abra "Ordens de Serviço" no menu e clique em nova OS.',
      'Selecione o cliente e os itens (a descrição do item é gravada no campo nome/descrição).',
      'Itens são obrigatórios: a OS não salva sem pelo menos um item válido.',
      'Acompanhe o status dos itens: EM PRODUÇÃO, FINALIZADO e RETIRADO (retirada parcial por item).',
      'Use o bloco de COMENTÁRIOS INTERNOS (na OS) para anotações que o cliente não vê.',
      'Os campos NF CLIENTE Nº e NOTA FISCAL Nº são o mesmo dado — preencha em um deles.',
      'Imprima a OS com ou sem valores (a impressão sem valores oculta células e cabeçalhos de valor).',
    ],
    tips: [
      'O Nº da OS aparece em um balão azul claro no topo da listagem.',
      'Ao editar a OS os itens podem regenerar o id — o controle de pendência usa o tipo de serviço da alocação, não o id.',
      'Retiradas parciais ficam no card de HISTÓRICO DE RETIRADA e dependem de permissão (incluir/editar/imprimir).',
    ],
  },
  {
    id: 'clientes',
    title: 'Clientes',
    department: 'COMERCIAL',
    moduleKeys: ['clientes'],
    intro:
      'Cadastro central de clientes: dados fiscais, contatos, endereços e histórico comercial.',
    purpose:
      'Manter a base de clientes usada por propostas, OS, financeiro e envios; garantir dados corretos de contato e cobrança.',
    steps: [
      'Abra "Clientes" no menu e use a busca para localizar um cliente existente.',
      'Para novo cadastro, clique em Novo Cliente e preencha razão social, CNPJ/CPF, contatos e endereço.',
      'Vincule o contato público da empresa (WhatsApp) usado nos links de atendimento.',
      'Salve e use a ficha do cliente como origem para propostas e OS.',
    ],
    tips: [
      'Quem não tem permissão de Clientes não vê o menu — o acesso é por departamento/colaborador.',
      'Antes de criar, busque: clientes duplicados atrapalham financeiro e pós-venda.',
    ],
  },
  {
    id: 'crm',
    title: 'CRM — Leads, Atividades e Pós-Venda',
    department: 'COMERCIAL',
    moduleKeys: ['crm_leads', 'crm_atividades', 'crm_pos_venda'],
    intro:
      'Funil comercial do sistema: prospecção de leads, registro de atividades/contatos e acompanhamento de satisfação após a entrega.',
    purpose:
      'Organizar a prospecção e o relacionamento para não perder oportunidades e medir a satisfação do cliente.',
    steps: [
      'Abra o módulo CRM no menu (reúne Leads, Atividades e Pós-Venda).',
      'Em Leads, cadastre o prospecto e acompanhe o funil pelos status comerciais.',
      'Em Atividades, registre ligações, visitas e compromissos vinculados ao lead/cliente.',
      'Em Pós-Venda, acompanhe avaliações e satisfação após a entrega das OS.',
    ],
    tips: [
      'O funil segue os estágios cadastrados em Status Comercial (Configurações).',
      'A Agenda corporativa complementa o CRM com compromissos com data e hora.',
    ],
  },
  {
    id: 'producao-distribuicao',
    title: 'Produção — Distribuição',
    department: 'PRODUÇÃO',
    moduleKeys: ['producao_distribuicao'],
    intro:
      'Tela onde a matriz define para onde cada serviço da OS vai: unidade própria (matriz/filial) ou terceirizado.',
    purpose:
      'Distribuir centralizadamente as pendências de produção por destino e acompanhar a execução de cada alocação.',
    steps: [
      'Abra "Produção — Distribuição" no menu.',
      'Veja as OS com itens pendentes de alocação (a identidade da pendência é o TIPO DE SERVIÇO da alocação).',
      'Para cada serviço, defina o destino: matriz, filial ou terceirizado.',
      'Salve a distribuição e acompanhe os status de execução das unidades.',
    ],
    tips: [
      'A dedupe de alocações por (item, tag) evita duplicidade ao editar a OS.',
      'Linhas antigas sem tags só contam como pendência se o item não tiver alocação com tags.',
    ],
  },
  {
    id: 'producao-transferencia',
    title: 'Produção — Transferência de Materiais',
    department: 'PRODUÇÃO',
    moduleKeys: ['transferencia_materiais'],
    intro:
      'Solicitações, envios e recebimento de materiais entre matriz e filial, com comprovante de transferência impresso.',
    purpose: 'Controlar o que sai de uma unidade e chega na outra, com responsável e conferência.',
    steps: [
      'Abra "Transferência de Materiais" no menu.',
      'Crie a solicitação informando material, quantidade e unidade de destino.',
      'Registre o envio com o responsável e imprima a vista de transferência se necessário.',
      'A unidade de destino registra o recebimento, encerrando o ciclo.',
    ],
    tips: ['Produção tem esta tela visível por padrão; unidades (matriz/filial) é restrito.'],
  },
  {
    id: 'estoque',
    title: 'Estoque — Chapas, Produtos e Movimentações',
    department: 'PRODUÇÃO',
    moduleKeys: ['itens', 'chapas_estoque', 'movimentacoes'],
    intro:
      'Conjunto de telas de material: catálogo de produtos/serviços, controle de chapas inteiras e retalhos e as movimentações de entrada/saída.',
    purpose: 'Saber o que existe em estoque, o que foi consumido por OS e o que precisa comprar.',
    steps: [
      'Em "Produtos e Serviços", cadastre matérias-primas, serviços e produtos do catálogo.',
      'Em "Estoque de Chapas", acompanhe chapas inteiras, retalhos e o consumo gerado pelas OS.',
      'Em "Movimentações", registre entradas, saídas e o envio de material à produção.',
    ],
    tips: [
      'Etiquetas térmicas das peças são emitidas pelo módulo Etiquetas.',
      'Consumos de chapas por OS alimentam o custo — mantenha o cadastro de itens atualizado.',
    ],
  },
  {
    id: 'ponto',
    title: 'Ponto da Produção (PIN)',
    department: 'PRODUÇÃO',
    moduleKeys: ['ponto_quiosque'],
    intro:
      'Terminal de marcação de ponto por PIN para o chão de fábrica. O registro de login/logout do sistema também marca ponto quando aplicável.',
    purpose: 'Registrar entrada, saída e pausas dos colaboradores de produção sem digitar senha.',
    steps: [
      'Abra o Ponto da Produção no menu (ou o quiosque na fábrica).',
      'Digite seu PIN e confirme a marcação (entrada/saída).',
      'O watcher de almoço avisa 5 minutos antes e bloqueia por 1h em caso de esquecimento.',
    ],
    tips: [
      'O login e a restauração de sessão disparam registro de ponto; o logout grava a saída.',
      'Há debounce de 10 minutos no login para evitar marcação duplicada; uma saída por slot/dia.',
      'PINs são gerenciados em Credenciais de Colaboradores (admin).',
    ],
  },
  {
    id: 'financeiro',
    title: 'Financeiro — Contas & Caixa',
    department: 'FINANCEIRO',
    moduleKeys: ['financeiro'],
    intro:
      'Módulo financeiro completo: contas a pagar, a receber, extrato e fluxo de caixa, com baixas/quitações e documentos fiscais (NF/XML/Boleto).',
    purpose: 'Controlar o dinheiro da empresa: cobranças, pagamentos, vencimentos e conciliação.',
    steps: [
      'Abra "Financeiro" no menu e use os chips de mês para navegar entre períodos.',
      'Cadastre lançamentos a pagar e a receber vinculados a clientes/fornecedores.',
      'Use a quitação para dar baixa (parcial ou total) em um lançamento.',
      'Emita NF/XML/Boleto pelo balão fiscal da linha (disponível sempre que aplicável).',
      'Acompanhe o extrato e o fluxo de caixa do período.',
    ],
    tips: [
      'Quem não tem can_view_values não vê valores; impressões com/sem valor são permissões separadas.',
      'Taxas/juros aplicados persistem nas entradas financeiras automaticamente.',
    ],
  },
  {
    id: 'colaboradores',
    title: 'Gestão de Colaboradores & RH',
    department: 'FINANCEIRO',
    moduleKeys: ['colaboradores'],
    intro:
      'Cadastro da equipe com abas por tema: Dados, Comissão, Holerite, Documentos, Horários e Ponto.',
    purpose:
      'Centralizar a vida funcional do colaborador: salário, comissões, holerite, documentos e controle de jornada.',
    steps: [
      'Abra "Gestão de Colaboradores & RH" no menu.',
      'Na aba Dados, mantenha cargo, departamento e vínculo de conta do usuário (user_account ou e-mail).',
      'Use as abas Comissão e Holerite para repasses e folha; Documentos guarda anexos do colaborador.',
      'Horários e Ponto mostram a jornada e as marcações do colaborador.',
    ],
    tips: [
      'O vínculo usuário↔colaborador é por user_account = user.id OU e-mail igual; sem match em branco.',
      'Cargo canônico é GERÊNCIA (não existem cargos "Gerência" alternativos na matriz).',
    ],
  },
  {
    id: 'credito',
    title: 'Financeiro — Análise de Crédito e Saúde Financeira',
    department: 'FINANCEIRO',
    moduleKeys: ['analise_credito', 'saude_financeira'],
    intro:
      'Análise de Crédito gerencia solicitações e liberações de crédito/faturamento; Saúde Financeira mostra lucro, margens e evolução mês a mês.',
    purpose: 'Decidir com segurança quem pode faturar e acompanhar a saúde econômica da empresa.',
    steps: [
      'Em Análise de Crédito, analise as solicitações e registre a liberação ou negativa.',
      'Em Saúde Financeira, acompanhe os indicadores de lucro, margens e evolução mensal.',
      'A Saúde Financeira tem um chat de consultas sobre os indicadores.',
    ],
    tips: ['Liberações de crédito ficam com histórico para auditoria.'],
  },
  {
    id: 'compras',
    title: 'Compras, Fornecedores e Patrimônio',
    department: 'ADMINISTRATIVO',
    moduleKeys: ['compras', 'fornecedores', 'patrimonio', 'manutencao'],
    intro:
      'Bloco administrativo de apoio à operação: solicitações e ordens de compra, cadastro de fornecedores, controle de patrimônio (carros, máquinas, imóveis) e manutenção de ativos.',
    purpose:
      'Garantir que a compra de material siga aprovação, que fornecedores estejam cadastrados e que os ativos da empresa sejam controlados.',
    steps: [
      'Em Compras, abra solicitações, aprove e acompanhe o recebimento (matriz e filial).',
      'Em Fornecedores, mantenha o cadastro de parceiros usado pelas compras.',
      'Em Patrimônio, registre bens da empresa e sua localização.',
      'Em Manutenção, abra solicitações de manutenção de ativos (matriz e filial).',
    ],
    tips: [
      'Solicitação de manutenção gera notificação para GERÊNCIA/ADMIN.',
      'Relatórios de Compras, Manutenção e Patrimônio ficam no módulo Relatórios.',
    ],
  },
  {
    id: 'envios',
    title: 'Envios, Etiquetas e Transportadoras',
    department: 'ADMINISTRATIVO',
    moduleKeys: ['envios', 'etiquetas', 'transportadoras'],
    intro:
      'Ferramentas de expedição e comunicação: central de envios (propostas/OS/localização por WhatsApp e e-mail), editor de etiquetas térmicas e cadastro de transportadoras.',
    purpose:
      'Enviar documentos ao cliente, imprimir etiquetas das peças e organizar a logística de entrega.',
    steps: [
      'Em Envios, escolha o documento (PS, OS, localização) e o destinatário (WhatsApp ou e-mail).',
      'Em Etiquetas, configure o modelo, use a rotação 90° no rasterizador quando precisar e imprima na térmica.',
      'Em Transportadoras, cadastre as transportadoras usadas nas entregas.',
    ],
    tips: [
      'Mensagens de WhatsApp passam por sanitizer para não quebrar a formatação.',
      'O link público de visualização da proposta/OS pode ser enviado pelo próprio módulo.',
    ],
  },
  {
    id: 'agenda-webdesk',
    title: 'Agenda Corporativa e Webchat MRT',
    department: 'GERAL',
    moduleKeys: ['agenda', 'webdesk'],
    intro:
      'Agenda de compromissos, reuniões e videoconferências da empresa, e o Webchat MRT — chamados internos entre equipes com transferência de atendimento.',
    purpose: 'Organizar o calendário coletivo e dar suporte interno rápido entre departamentos.',
    steps: [
      'Na Agenda, crie eventos com formulário próprio (data, hora, participantes, link de reunião).',
      'No Webchat, abra um chamado, converse por texto ou áudio e transfira entre linhas/equipes.',
    ],
    tips: [
      'Chamados pendentes aparecem como badge no menu.',
      'Notificações internas avisam sobre chamados e aprovações.',
    ],
  },
  {
    id: 'configuracoes',
    title: 'Configurações do Sistema',
    department: 'SISTEMA',
    moduleKeys: [
      'departamentos',
      'grupos',
      'minha_empresa',
      'dizeres',
      'formas_pagamento',
      'condicao_faturamento',
      'bancos',
      'linhas_whatsapp',
      'credenciais_colaboradores',
      'departamentos',
      'tipos_producao',
      'status_comercial',
    ],
    intro:
      'Pastas de configuração (Sistema, Comercial, Senhas e Financeiro > Configurações): dados da empresa, departamentos, grupos, formas/condições de pagamento, bancos, linhas de WhatsApp, tipos de serviço, status comerciais, notas padrão e credenciais.',
    purpose:
      'Manter a base cadastral que todos os módulos consomem — empresa, departamentos, permissões e textos padrão.',
    steps: [
      'Minha Empresa: dados cadastrais, CNPJ, logotipo e identidade usados em documentos e impressos.',
      'Departamentos: organograma e setores — base do controle de acesso por departamento.',
      'Grupos: agrupamentos de colaboradores para permissões em bloco.',
      'Formas de Pagamento e Condição de Faturamento: prazos e regras de liberação financeira (a condição referencia a forma por ID).',
      'Bancos: contas bancárias e chaves PIX (Comercial pode visualizar/enviar, sem editar).',
      'Tipos de Serviço e Status Comercial: alimentam as tags de PS/OS e o funil.',
      'Notas do Sistema (Dizeres): textos padrão de e-mail, WhatsApp e propostas.',
      'Credenciais de Colaboradores: acesso, PIN do ponto e senhas.',
    ],
    tips: [
      'As pastas de configuração são visíveis apenas para ADMINISTRADOR.',
      'Tipos de serviço vazios fazem as tags de PS/OS caírem para um padrão — mantenha o cadastro.',
    ],
  },
  {
    id: 'permissoes',
    title: 'Permissões de Acesso (Matriz)',
    department: 'SISTEMA',
    moduleKeys: ['permissoes', 'zerar_dados'],
    intro:
      'Matriz de acesso por cargo (PRODUÇÃO, FINANCEIRO, ADMINISTRATIVO, COMERCIAL) e por departamento, com regras detalhadas: visualizar, adicionar, editar, excluir, imprimir, enviar, valores e "apenas do usuário". Área exclusiva do administrador.',
    purpose:
      'Definir o que cada departamento e colaborador vê e pode fazer — o mesmo modelo que controla este manual.',
    steps: [
      'Abra "Permissões" na pasta Senhas (admin).',
      'Selecione o cargo e marque, módulo a módulo, o que ele pode ver e fazer.',
      'Use as regras por departamento (department_permissions) e grupos para afinar a visibilidade.',
      'Zeragem de Dados fica na mesma pasta e é usada com extremo cuidado pelo admin.',
    ],
    tips: [
      'Administrador tem bypass total e vê todos os módulos e todo o manual.',
      'O guard de rota libera a tela em até 8s se a consulta de permissão não responder — mas negação firme continua bloqueando.',
    ],
  },
]
