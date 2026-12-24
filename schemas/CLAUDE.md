# schemas/

## Propósito

XSD oficiais, **uma pasta por documento**. `cte/`: 45 XSD do CT-e 4.00 (modelo 57, Simplificado, OS, serviços e eventos), copiados de `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\`. A pasta é obrigatória: CT-e e NF-e repetem nomes de arquivo (`xmldsig-core-schema_v1.01.xsd`), e cada validação carrega só a pasta do documento (`validarXSD(xml, 'cte/cteOS_v4.00.xsd')`). `nfe/`: NF-e 4.00 (nota, serviços, eventos 1.00 de cancelamento, carta de correção e manifestação, distribuição 1.01), 51 XSD copiados de `<acbr>\Exemplos\ACBrDFe\Schemas\NFe\`; ponto de entrada `nfe/nfe_v4.00.xsd`. `bpe/`: BP-e 1.00, os 30 XSD de `<acbr>\Exemplos\ACBrDFe\Schemas\BPe\`; o BP-e TM entra por `bpe/bpeTM_v1.00.xsd` (tipo `TBPeTM` em `bpeTiposBasico_v1.00.xsd`) e o documento final por `bpe/procBPeTM_v1.00.xsd`. `nfse/`: NFS-e Padrão Nacional, os 10 XSD 1.01 da pasta `Producao\` de `<acbr>\Exemplos\ACBrDFe\Schemas\NFSe\PadraoNacional\1.01\`; `nfse/homologacao/` traz os 10 XSD 1.02 (NT 009) da pasta `1.02\Homologacao\`. Valide com a pasta do `tpAmb`: `nfse/DPS_v1.01.xsd` ou `nfse/homologacao/DPS_v1.02.xsd`. O `schema_v101-ISSNet.xsd` do ACBr não foi copiado: é de outro provedor. `mdfe/`: MDF-e 3.00, 47 XSD de `<acbr>\Exemplos\ACBrDFe\Schemas\MDFe\` (os `*_v3.00`, mais `distDFeInt`, `retDistDFeInt`, `tiposDistDFe` 1.00 e `xmldsig-core-schema_v1.01`; os outros `_v1.00` não entram); ponto de entrada `mdfe/mdfe_v3.00.xsd`, modais `mdfeModal*_v3.00.xsd`. Usados por `src/comum/xsd.ts` para validar localmente antes do envio e nos testes. **Read-only**: vêm da SEFAZ.

## Conteúdo principal

| Arquivo | Valida |
|---|---|
| `cteOS_v4.00.xsd` | `<CTeOS>` — ponto de entrada; inclui `cteTiposBasico_v4.00.xsd` |
| `cte_v4.00.xsd` | `<CTe>` (modelo 57) — ponto de entrada; o tipo `TCTe` fica em `cteTiposBasico_v4.00.xsd` (linha ~2803) |
| `procCTe_v4.00.xsd`, `retCTe_v4.00.xsd` | `cteProc` e o retorno da autorização do 57 |
| `cteSimp_v4.00.xsd`, `procCTeSimp_v4.00.xsd`, `retCTeSimp_v4.00.xsd` | `<CTeSimp>` (Simplificado do 57, tipo `TCTeSimp` em `cteTiposBasico_v4.00.xsd` linha ~1346), `cteSimpProc` e o retorno da autorização |
| `cteModalRodoviario_v4.00.xsd`, `cteModalAereo_v4.00.xsd`, `cteModalAquaviario_v4.00.xsd`, `cteModalFerroviario_v4.00.xsd`, `cteModalDutoviario_v4.00.xsd`, `cteMultiModal_v4.00.xsd` | Os seis modais do 57 (`rodo`, `aereo`, `aquav`, `ferrov`, `duto`, `multimodal`), validados à parte porque `infModal` é `any` no XSD principal |
| `cteTiposBasico_v4.00.xsd` | Tipos do CT-e. O do OS é `TCTeOS` (a partir da linha ~5128) |
| `cteModalRodoviarioOS_v4.00.xsd` | `<rodoOS>`, validado à parte porque `infModal` é `any` no XSD principal |
| `DFeTiposBasicos_v1.00.xsd` | Tipos da reforma tributária (`TTribCTe`, `TCIBS`, `TCompraGovReduzido`, `TPagamentoRTC`…) |
| `tiposGeralCTe_v4.00.xsd`, `xmldsig-core-schema_v1.01.xsd` | Tipos comuns e assinatura |
| `procCTeOS_v4.00.xsd` | `cteOSProc` |
| `consStatServ*`, `retConsStatServ*` | Status do serviço |
| `consSitCTe*`, `retConsSitCTe*` | Consulta |
| `eventoCTe*`, `evCancCTe_v4.00.xsd`, `retEventoCTe*`, `procEventoCTe*` | Evento (envelope, retorno e `procEventoCTe` de todos) e o conteúdo do cancelamento |
| `retCTeOS_v4.00.xsd` | Retorno da autorização |
| `evCCeCTe_v4.00.xsd` | Conteúdo da carta de correção (`detEvento` do 110110) |
| `evEPECCTe_v4.00.xsd` | Conteúdo do EPEC do 57 (110113) |
| `evCECTe_v4.00.xsd`, `evCancCECTe_v4.00.xsd`, `evIECTe_v4.00.xsd`, `evCancIECTe_v4.00.xsd` | Conteúdo dos eventos de entrega do 57: comprovante (110180), insucesso (110190) e os cancelamentos (110181, 110191) |
| `evRegMultimodal_v4.00.xsd`, `evGTV_v4.00.xsd`, `evVincPgto_v4.00.xsd`, `evCancVincPgto_v4.00.xsd` | Conteúdo dos eventos do emitente do 57: multimodal (110160), GTV (110170), vinculação de pagamento (110300) e o cancelamento dela (110301) |
| `evPrestDesacordo_v4.00.xsd`, `evCancPrestDesacordo_v4.00.xsd`, `evApropriaCredPres_v4.00.xsd`, `evEstornoApropCredPres_v4.00.xsd` | Conteúdo dos eventos do tomador do 57: prestação em desacordo (610110) e o cancelamento (610111), crédito presumido (211110) e o estorno (211111) |

BP-e (`bpe/`), os usados pelo BP-e TM:

| Arquivo | Valida |
|---|---|
| `bpeTM_v1.00.xsd` | `<BPeTM>`; o tipo `TBPeTM` fica em `bpeTiposBasico_v1.00.xsd` |
| `procBPeTM_v1.00.xsd` | `bpeTMProc` |
| `consStatServBPe_v1.00.xsd`, `consSitBPe_v1.00.xsd` | Status e consulta |
| `eventoBPe_v1.00.xsd`, `evCancBPe_v1.00.xsd`, `procEventoBPe_v1.00.xsd` | Evento de cancelamento. `detEvento` é `any`: o `evCancBPe` é validado à parte |

MDF-e (`mdfe/`), os usados pela biblioteca:

| Arquivo | Valida |
|---|---|
| `mdfe_v3.00.xsd` | `<MDFe>` — ponto de entrada; o tipo `TMDFe` fica em `mdfeTiposBasico_v3.00.xsd` |
| `mdfeModalRodoviario_v3.00.xsd`, `mdfeModalAereo_v3.00.xsd`, `mdfeModalAquaviario_v3.00.xsd`, `mdfeModalFerroviario_v3.00.xsd` | Os 4 modais, validados à parte porque `infModal` é `any` no XSD principal |
| `procMDFe_v3.00.xsd`, `retMDFe_v3.00.xsd` | `mdfeProc` e o retorno da autorização |
| `consStatServMDFe*`, `consSitMDFe*`, `consMDFeNaoEnc*` e os `ret*` | Status, consulta e não encerrados |
| `eventoMDFe*`, `retEventoMDFe*`, `procEventoMDFe*` | Envelope, retorno e `procEventoMDFe` de todos os eventos |
| `evCancMDFe`, `evEncMDFe`, `evIncCondutorMDFe`, `evInclusaoDFeMDFe`, `evPagtoOperMDFe`, `evConfirmaServMDFe`, `evAlteracaoPagtoServMDFe` (`_v3.00.xsd`) | O `detEvento` dos 7 eventos |
| `distDFeInt_v1.00.xsd`, `retDistDFeInt_v1.00.xsd`, `tiposDistDFe_v1.00.xsd` | Distribuição DF-e (só `distNSU` e `consNSU`) |

## Pontos de atenção

- **Nomes em minúsculas como no disco** (`cteOS_v4.00.xsd`). No Linux a diferença de maiúsculas importa para os `include`.
- **O XSD exige `Signature`** em `CTeOS` e `eventoCTe`. XML não assinado sempre reprova.
- **`detEvento` é `any`**: o conteúdo do `evCancCTe` é validado à parte com `evCancCTe_v4.00.xsd` (ver `test/evento.test.ts`).
- **Pode estar desatualizado** em relação à nota técnica vigente: a SEFAZ valida com o XSD dela. A cópia segue a revisão do ACBr registrada em `.claude/skills/atualizar-acbr/HISTORICO.md`; `/atualizar-acbr` traz a nova.
- **Carregados todos de uma vez** por `validarXSD` (cache em memória). Arquivo novo aqui entra sem mudar código.

## Como modificar com segurança

- [ ] Nunca editar à mão. Atualizar = copiar o pacote inteiro do portal da SEFAZ ou do ACBr, mantendo os nomes.
- [ ] Depois de atualizar: `npm test` (todos os testes de XSD) e uma emissão real em homologação, série 888.
- [ ] Mudou um tipo usado pelo gerador? Ajuste o modelo e o gerador (`src/cte/tipos.ts`/`grupos.ts` se for comum à família, `src/cte/os/model.ts`/`gerar.ts` se for só do OS, `src/cte/model.ts` e `cabecalho.ts`/`carga.ts`/`modais.ts` no 57, `src/cte/simp/` no Simplificado) e registre no `PROGRESSO.md` do documento.
- [ ] Os XSD da distribuição e do cadastro do CT-e não foram copiados (namespace da NF-e, sem `consChCTe`, arquivo incluído ausente): os testes conferem o texto. Ver `planos/cte/PROGRESSO.md` §Desvios.
