# CT-e (modelo 57) no acbrjs: visão geral

Leia este arquivo no começo de **toda** sessão, junto com o da parte da vez.

Comando de cada sessão:

```
Leia planos/cte/00-visao-geral.md e planos/cte/NN-<nome>.md e execute a parte NN.
```

## Contexto

O `acbrjs` emite CT-e OS (modelo 67), NF-e, BP-e TM e NFS-e. Este plano porta o **CT-e de cargas: modelo 57, layout 4.00, raiz `<CTe>`**, do ACBrCTe em `<acbr>\Fontes\ACBrDFe\ACBrCTe`.

A biblioteca é uma transcrição do ACBr. O pedido do usuário é **tudo o que o ACBr faz com o modelo 57**, não um recorte por uso de cliente. O que ficar fora é só o que o layout 4.00 ou o ACBr não têm.

Antes do modelo 57, o CT-e OS sai da raiz `acbrjs` e ganha subcaminho próprio, como a NF-e, o BP-e e a NFS-e. Hoje `acbrjs` e `acbrjs/cte` exportam o OS, e os nomes (`autorizar`, `gerarDACTE`, `verificar`…) colidiriam com os do 57.

As regras do `CLAUDE.md` da raiz valem aqui: ordem das tags, `tag()`/`grupo()`, `ErroDFe`, sintaxe apagável, homologação e série 888, nenhum dado real no repositório.

Cada parte cabe em uma sessão e termina com `npm test` e `npm run typecheck` verdes. Ao terminar, registre em `planos/cte/PROGRESSO.md` (criado na parte 01).

## Escopo

| Entra | Fica fora (e por quê) |
|---|---|
| CT-e normal (`tpCTe` 0), complementar (1) e substituto (3) | Anulação (`tpCTe` 2): saiu do layout 4.00; o ACBr só a gera até 3.00 |
| Os 6 modais: rodoviário, aéreo, aquaviário, ferroviário, dutoviário e multimodal, cada um validado no próprio XSD | Inutilização: descontinuada no 4.00 (`ACBrCTeWebServices.pas:2714`) |
| CT-e Simplificado (`<CTeSimp>`, `tpCTe` 5 e 6), também modelo 57 | Lote assíncrono (`enviCTe`, recibo): não existe no 4.00 |
| Contingência: offline (`tpEmis` 2), EPEC (4) e SVC-RS/SP (7, 8) | FS-DA (`tpEmis` 5): o XSD do 57 não aceita |
| Status, consulta, cancelamento, CC-e | `tpEmis` 3 (Regime Especial NFF), `infSolicNFF`, `infPAA`: o ACBr não gera |
| Os 14 eventos do ACBr no 4.00 (tabela em Eventos) | GTV-e (modelo 64): é outro documento |
| Distribuição DF-e por NSU e por chave; consulta de cadastro | Eventos do fisco (310610, 310611, 510630): o contribuinte não envia |
| DACTE retrato A4 (todos os modais, várias páginas), DACTE A5, PDF de evento | DACTE da inutilização (o serviço não existe mais) |
| Separar o CT-e OS em `acbrjs/cteos`; raiz só com o comum | |
| API HTTP do 57 em `/cte/*`: status, autorizar, consultar, cancelar, DACTE (`src/servidor.ts`) | Rotas HTTP de eventos, Simplificado, distribuição e cadastro |

Grupo fora do escopo não entra no modelo nem no gerador. Não crie campo "para depois".

## Abordagens consideradas

| Abordagem | Troca | Decisão |
|---|---|---|
| **1. Separar primeiro, construir o 57 em cima** | A parte 01 não entrega nada novo, mas extrai uma vez o que os dois modelos usam. O contrato do OS ("gera o mesmo XML do ACBr") e os 217 testes atuais provam que a separação não mudou comportamento | **Escolhida pelo usuário** |
| 2. Construir o 57 e separar no fim | O 57 sai antes, mas copia os grupos privados do `gerar.ts` do OS, e a separação final mexe nos dois modelos de uma vez | Descartada |
| 3. 57 isolado, sem compartilhar com o OS | Duplica gerador, eventos e serviços idênticos; dobra o trabalho de cada `/atualizar-acbr` | Descartada |

## Decisões técnicas

### Pastas e entradas (decidido com o usuário)

| Entrada | Pasta | Conteúdo |
|---|---|---|
| `acbrjs` | `src/index.ts` | **Só o comum** (`lerCertificado`, `assinar`, `validarXSD`, `ErroDFe`/`ErroCTe`, `lerTag`, `UF`…). Deixa de reexportar o CT-e |
| `acbrjs/cte` | `src/cte/index.ts` | **Modelo 57** + Simplificado + serviços da família CT-e |
| `acbrjs/cteos` | `src/cte/os/index.ts` | **CT-e OS**, com os mesmos nomes de hoje (`gerarCTeOS`, `autorizar`, `gerarDACTE`, `validarCTeOS`…) + serviços da família que valem para o 67 |

Migrar o OS é só trocar o import: `from 'acbrjs'` ou `from 'acbrjs/cte'` → `from 'acbrjs/cteos'`. Os tipos diferentes (`CTeOS` × `CTe`) fazem o `tsc` apontar cada import esquecido.

**`src/cte/` é a família CT-e**, não um documento só: os dois modelos têm o mesmo namespace, o mesmo `.ini`, a mesma pasta de XSD e os mesmos serviços de status, consulta e evento. Regras:

- `src/cte/os/` importa de `src/cte/` só os módulos da família (lista abaixo), nunca o que é do 57 (`model.ts`, `gerar.ts`, `autorizar.ts`…).
- `src/cte/` nunca importa de `src/cte/os/`.
- A regra 14 continua: nada de CT-e em `src/comum/`.

Módulos da família (em `src/cte/`, usados pelos dois):

| Arquivo | Vem de | Conteúdo |
|---|---|---|
| `tipos.ts` | `model.ts` do OS | Tipos comuns: `Endereco`, `Emit`, `Documento`, `Compl`/`ObsCampo`, `VPrest`/`Comp`, `ICMS` e variantes, `ICMSUFFim`, toda a família `IBSCBS`, `CompraGov`, `Pgto`, `Cobr`, `InfRespTec`, `DataISO` |
| `grupos.ts` | funções privadas do `gerar.ts` do OS | `doc`, `ie`, `endereco`, `digitos`/`alfanum`, `gerarICMS`, `gerarIBSCBS(i, sn, csts)`, `gerarTribSN`, emit, vPrest, autXML, infRespTec, `OB`/`V2`/`OB2`/`OB4` |
| `qrcode.ts` | igual | `chaveDoXML`, `urlQRCode`, `adicionarQRCode` |
| `status.ts`, `consultar.ts` | iguais | Seção `CTe_*` do `.ini` em vez de `CTeOS_*` (as `CTeOS_*` só redirecionam com `Usar=`) |
| `evento.ts` | `gerarEvento`/`enviarEvento`/`lerRetornoEvento` de `cancelar.ts` | Base de todos os eventos |
| `cancelar.ts`, `cce.ts` | iguais | Cancelamento e CC-e |
| `dacteBase.ts` | parte 13, a partir do `dacteLayout.ts` do OS | Bandas comuns aos dois DACTE (recibo, cabeçalho, valores, observações, uso exclusivo) |

### Nomes da API em `acbrjs/cte` (decisão do Claude)

Mesmo padrão da NF-e: cada subcaminho usa os nomes curtos. O Simplificado leva o sufixo `Simp`, como o BP-e TM leva `TM`.

| Função | O quê |
|---|---|
| `gerarCTe(cte): string`, `chaveDoXML`, `adicionarQRCode`, `validarCTe(xml)`, `verificar(cte)` | Geração, XSD (CT-e + modal), avisos |
| `autorizar(cte \| xmlAssinado, cfg)`, `gerarAssinado(cte, cert)` | `CTeRecepcaoSincV4`, `cteProc` |
| `gerarCTeSimp`, `validarCTeSimp`, `autorizarSimp` | Simplificado, `cteSimpProc` |
| `statusServico`, `consultar`, `cancelar`, `cartaCorrecao` | Família |
| `enviarEPEC(xmlCTe, cert)`, `gerarEPEC` | Evento 110113 a partir do CT-e com `tpEmis` 4 |
| Uma função por evento (parte 08 a 10 fixam os nomes) | Ex.: `comprovanteEntrega`, `cancelarComprovanteEntrega`, `prestacaoEmDesacordo` |
| `distribuicaoDFe(pedido, cert)`, `consultarCadastro(pedido, cert)` | Ambiente Nacional; cadastro por UF |
| `gerarDACTE(xml, { leiaute?: 'retrato' \| 'a5', … })`, `gerarPDFEvento(xmlEvento, opcoes)` | PDF em worker thread, como hoje |

### API HTTP (`src/servidor.ts`)

Decisão do usuário: o servidor ganha o modelo 57. Detalhe (decisão do Claude):

- As rotas atuais (`/status`, `/autorizar`, `/consultar`, `/cancelar`, `/dacte`) continuam como estão e são do OS. Na parte 01, o import passa a vir de `src/cte/os/index.ts`, e a trava de produção delas passa a ser `CTEOS_PRODUCAO`.
- O 57 ganha rotas próprias sob `/cte/`, mesmo onde a função da família serviria aos dois, para não misturar a trava de produção: `POST /cte/status`, `/cte/autorizar`, `/cte/consultar`, `/cte/cancelar` (parte 06, corpos iguais aos do OS) e `POST /cte/dacte` (parte 13, XML puro ou JSON; `leiaute=a5` entra na parte 15).
- As rotas `/cte/*` usam a trava `CTE_PRODUCAO`. `/cte/consultar` e `/cte/cancelar` recusam chave que não seja de modelo 57 (posições 21-22), e as do OS recusam a que não seja 67, com `ErroDFe('validacao')`.
- Eventos, Simplificado, distribuição e cadastro não ganham rota neste plano.

### Geração

| Assunto | Decisão |
|---|---|
| Raiz | `<CTe xmlns="http://www.portalfiscal.inf.br/cte">` **sem** `versao` (o OS leva). `infCte` com `versao="4.00"` e `Id="CTe<chave>"`, nessa ordem |
| Chave | `gerarChave` com modelo 57; sem `cCT`, sorteia. Nunca lida do objeto |
| `tpCTe` | 0 e 3 geram `infCTeNorm` (3 + `infCteSub`); 1 gera `infCteComp` (1 a 10). No Simplificado, 5 e 6 (6 + `infCteSub`) |
| Tomador | `toma3` sai sempre que `toma4.xNome` está vazio; `toma4` com IE ou `xNome` (`XmlWriter.pas:1064-1124`). O modelo terá um campo só (`toma`), e o gerador decide a tag |
| Homologação | O ACBr troca `xNome` de rem, exped, receb e dest por `CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL` com `tpAmb` 2 (`XmlWriter.pas:2752, 2798, 2848, 2891`; no Simplificado, o do tomador). Portar igual: o XML de referência do ACBr já sai assim |
| IBS/CBS | No 57, `gIBSCBS` só sai com CST **000 e 200**; no OS, 000, 200 e 222 (`ACBrDFe.RTC.XmlWriter.pas:413-430`). `gerarIBSCBS` recebe a lista de CST. `gTribSN` e `regrasNT2026005` iguais ao OS |
| `ICMSUFFim`, `vTotDFe`, `gCompraGov`, `tpPagAnt`, `gPagAntecipado`, `gMultaJuros`, `pgtoVinc` | Iguais ao OS. O 57 **não** tem `infTribFed` |
| Modais | `infModal versaoModal="4.00"` com o XML do modal dentro. O XSD principal tem `xs:any` ali: `validarCTe` valida o modal à parte, como o `validarCTeOS` faz com o `rodoOS` |
| Divergências ACBr × XSD | **O XSD vence**, porque a SEFAZ rejeita por schema. Cada uma vai para `PROGRESSO.md` §Desvios. Conhecidas: tabela abaixo |

Divergências já vistas (confira cada uma na parte que gera o grupo):

| Ponto | ACBr | XSD |
|---|---|---|
| `aereo/dPrevAereo`, `aereo/natCarga` | opcionais | obrigatórios |
| `ferrov/trafMut/vFrete` | opcional | obrigatório |
| `multimodal/seg/nApol`, `nAver` | opcionais | obrigatórios |
| `docAnt/emiDocAnt`: `IE` + `UF` | sempre gera `UF`, omite `IE` vazia | sequência opcional: os dois ou nenhum |
| `infDoc` (NF, NF-e, outros, DCe), `infUnidCarga`/`infUnidTransp` | gera todas as listas em sequência | *choice*: uma só |
| `emit` com CPF | só gera CNPJ | CNPJ ou CPF |
| `CEP` do endereço, `infCarga/vCarga` | obrigatórios | opcionais |
| `indGlobalizado` | só sai `1`, com alerta (NT 2026.004 o eliminou) | ainda aceita |
| `rodo/RNTRC = 'ISENTO'` no Simplificado | lê `infCTeNorm.rodo` (bug, `XmlWriter.pas:3318`) | — |
| `dhCont`/`xJust` | só com `tpEmis` 2 e 5 | com qualquer `tpEmis` ≠ 1; usar a regra de `contingencia()` já existente |

### Serviços

| Serviço | Seção / chave do `.ini` | `servico` (namespace) | `acao` | Corpo |
|---|---|---|---|---|
| Autorização | `CTe_<UF>` / `CTeRecepcaoSinc` 4.00 | `CTeRecepcaoSincV4` | `cteRecepcao` | `<CTe>` em gzip + base64; resposta `retCTe` |
| Autorização Simplificado | `CTe_<UF>` / `CTeRecepcaoSimp` 4.00 | `CTeRecepcaoSimpV4` | `cteRecepcaoSimp` | `<CTeSimp>` em gzip + base64; resposta `retCTeSimp` |
| Status, consulta, evento | como no OS, seção `CTe_*` | iguais | iguais | iguais |
| Evento EPEC | `CTe_<UF da chave>` / `RecepcaoEventoAN` 4.00 | `CTeRecepcaoEventoV4` | `cteRecepcaoEvento` | `eventoCTe` 110113 |
| Distribuição | `CTe_AN` / `CTeDistribuicaoDFe` 1.00 | `CTeDistribuicaoDFe` | `cteDistDFeInteresse` (`embrulhar`) | `distDFeInt` 1.00, `consChCTe` |
| Cadastro | `CTe_<UF>` / `CTeConsultaCadastro` 3.00 | `CadConsultaCadastro4` (namespace da **NF-e**) | `consultaCadastro` | `ConsCad`; `<nfeDadosMsg>` |

- Limite de 500 KB no base64, como no OS. Fallback do `.ini`: `CTeRecepcaoSinc_3.00` existe vazio em várias seções; o `urlServico` não pode cair nele.
- O `cStat` do resultado é o do `protCTe`; sem ele, o do lote (igual ao OS).
- `cteProc`/`cteSimpProc` por concatenação, sem reformatar (regra 2).
- **QR Code:** o mesmo do OS. `sign` com `tpEmis` 2 e 4 (`ACBrCTe.pas:366-371`; hoje o `qrcode.ts` só faz com 2).
- **Chave de contingência do DACTE:** no 57 sai do tomador de `toma3`/`toma4` (`ACBrCTe.pas:637-662`); no 67, do `toma`.
- **SVC:** autorização, consulta e eventos vão a `CTe_SVC-RS`/`CTe_SVC-SP` pelo `tpEmis` 7/8, como no OS.

### Eventos

Base: `gerarEvento`/`enviarEvento` de `src/cte/evento.ts`. Hoje o `CNPJ` do evento sai da chave (`cancelar.ts:44`); os eventos do tomador precisam receber o CNPJ/CPF de quem assina.

| tpEvento | Evento | XSD | Quem envia | Parte |
|---|---|---|---|---|
| 110110 | CC-e | `evCCeCTe` | emitente | 01 (já existe) |
| 110111 | Cancelamento | `evCancCTe` | emitente | 01 (já existe) |
| 110113 | EPEC | `evEPECCTe` | emitente | 07 |
| 110180 / 110181 | Comprovante de entrega / cancelamento | `evCECTe` / `evCancCECTe` | emitente | 08 |
| 110190 / 110191 | Insucesso na entrega / cancelamento | `evIECTe` / `evCancIECTe` | emitente | 08 |
| 110160 | Registro multimodal | `evRegMultimodal` | emitente (OTM) | 09 |
| 110170 | Informações da GTV | `evGTV` | emitente | 09 |
| 110300 / 110301 | Vinculação de pagamento / cancelamento | `evVincPgto` / `evCancVincPgto` | emitente | 09 |
| 610110 / 610111 | Prestação em desacordo / cancelamento | `evPrestDesacordo` / `evCancPrestDesacordo` | **tomador** | 10 |
| 211110 / 211111 | Apropriação de crédito presumido / estorno | `evApropriaCredPres` / `evEstornoApropCredPres` | **tomador/adquirente** (como o ACBr; MOC não conferido) | 10 |

Roteamento do ACBr (`ACBrCTeWebServices.pas:3097-3123`): os eventos da lista em `:3111-3117` (inclui os de entrega, multimodal, GTV, vinculação e desacordo) vão à UF da chave; o que não está nela (EPEC) vai a `RecepcaoEventoAN`; crédito presumido vai a `CTe_SVRS` (parâmetro `destino` de `enviarEvento`, parte 10). O XSD não distingue modelo: os eventos novos ficam só em `acbrjs/cte`; distribuição e cadastro também são reexportados em `acbrjs/cteos`.

## Partes

| # | Arquivo | Entrega | Depende de |
|---|---|---|---|
| 01 | `01-separacao-os.md` | OS em `src/cte/os/` e `acbrjs/cteos`; módulos da família extraídos; raiz só com o comum; testes do OS em `test/cteos/`; variáveis de ambiente sem compartilhamento (`CTEOS_*`, `NFE_PFX`, sem recuo para `CTE_PFX`); `servidor.ts`, `README`, `.env.example`, `CLAUDE.md` | — |
| 02 | `02-base.md` | XSD do 57 (`cte`, `procCTe`, `retCTe`, 6 modais), tipos do modelo 57, esqueleto da entrada `acbrjs/cte` | 01 |
| 03 | `03-gerador-cabecalho.md` | ide (`toma3`/`toma4`), compl (fluxo, Entrega), emit, rem/exped/receb/dest, vPrest, imp, `infCteComp`, autXML, infRespTec | 02 |
| 04 | `04-gerador-carga.md` | `infCTeNorm`: infCarga, infDoc, docAnt, modal rodoviário, veicNovos, cobr, infCteSub, infGlobalizado, infServVinc; **igualdade com `XMLCompleto_CTe_400.xml`** | 03 |
| 05 | `05-gerador-modais.md` | aéreo, aquaviário, ferroviário, dutoviário, multimodal; `validarCTe` com o XSD de cada modal; igualdade com os `XMLModal*` | 04 |
| 06 | `06-autorizar.md` | assinatura, QR Code, `autorizar`, `cteProc`, `verificar`, rotas `/cte/status`, `/cte/autorizar`, `/cte/consultar`, `/cte/cancelar` com `CTE_PRODUCAO`; status e emissão reais em homologação | 04 |
| 07 | `07-contingencia.md` | offline (2), SVC (7, 8), EPEC (4 + evento 110113), chave de contingência do 57 | 06 |
| 08 | `08-eventos-entrega.md` | comprovante e insucesso de entrega, com os cancelamentos | 02 |
| 09 | `09-eventos-emitente.md` | multimodal, GTV, vinculação de pagamento | 08 |
| 10 | `10-eventos-tomador.md` | prestação em desacordo, crédito presumido, com os cancelamentos/estornos | 08 |
| 11 | `11-simplificado.md` | `<CTeSimp>`: gerador, XSD, `autorizarSimp`, `cteSimpProc` | 05, 06 |
| 12 | `12-distribuicao-cadastro.md` | distribuição DF-e (NSU, chave) e consulta de cadastro | 01 |
| 13 | `13-dacte-retrato.md` | DACTE A4 do 57 com modal rodoviário (só fracionado: o XSD 4.00 não tem lotação), documentos originários em várias páginas, contingência e EPEC; `dacteBase.ts`; rota `POST /cte/dacte` | 01 |
| 14 | `14-dacte-modais.md` | DACTE dos outros modais, perigosos, veículos novos, complementar, substituto, Simplificado | 13 aprovada, 11 |
| 15 | `15-dacte-a5-evento.md` | DACTE A5 (também em `/cte/dacte`); PDF de evento (57 e 67) | 14 aprovada, 10 |
| 16 | `16-acabamento.md` | documentação, `CHANGELOG` (3.0.0 com `### Quebras`), skill `/atualizar-acbr`, build | todas |

Ordem padrão: 01 → 16 em sequência. As dependências permitem três frentes depois da 02: gerador e serviços (03 → 07, 11), eventos (08 → 10, 12) e DACTE (13 → 15), que lê o XML do ACBr e não precisa do gerador. Frentes em paralelo só em worktrees separados; os pontos de conflito são `src/cte/index.ts`, `src/cte/model.ts`, `schemas/cte/` e `PROGRESSO.md`.

### Critério de pronto

- **Toda parte:** `npm test` e `npm run typecheck` verdes, o contrato do OS verde, desvios em `PROGRESSO.md`.
- **Partes de PDF (13, 14, 15): aprovação do usuário no olho** (decisão do usuário, como no BP-e e na NFS-e). A parte grava os PDFs de exemplo em `saida/` (ignorada pelo git), diz quais são e **para**. Só fecha com o ok; a parte seguinte da frente do DACTE não começa antes.
- **Teste real que falha por motivo externo** (offline nunca autorizado em MG, EPEC em desativação, Simplificado recusado na UF…): a parte fecha com o envio simulado (`simularSefaz`) e registra a pendência em `PROGRESSO.md`, com o `cStat`/`xMotivo` recebido. **Só a rejeição de credenciamento faz parar e perguntar.** Decisão do usuário.
- **Eventos do tomador (parte 10):** pode emitir em homologação, série 888, um CT-e em que o titular do certificado também é o tomador, para registrar os eventos de verdade. Decisão do usuário. Uma emissão por execução, nunca em loop.

**Nada é publicado no npm antes da parte 16.** A separação quebra a API; a 3.0.0 sai com o 57 completo.

## Contratos de teste

| O quê | Contrato |
|---|---|
| CT-e completo | `XMLCompleto_CTe_400.xml` do ACBr, copiado para `test/cte/`, sem `infCTeSupl` e `Signature` (o `DigestValue` dele não é base64 válido): o XML gerado é igual por string |
| Modais | O `<infModal>` gerado é igual ao de cada `XMLModal*_CTe_400.xml`. O aéreo traz `nOCA` "01", que reprova no padrão `[0-9]{11}`: compare a igualdade com o valor do ACBr e valide no XSD com o valor trocado |
| ICMS | O `<imp>` gerado é igual ao de cada `XMLGrupoICMS*_CTe_400.xml` |
| Complementar | Os `infCteComp` iguais aos de `XMLCompleto_CTe_Comp_400.xml` |
| Simplificado | Não há XML no ACBr. Como no BP-e TM: referência escrita à mão a partir do demo (`Exemplos\ACBrDFe\ACBrCTe\Delphi\Frm_ACBrCTe.pas:846-1306`, `AlimentarCTeSimp`), conferida tag a tag com o writer e o XSD |
| OS | O contrato atual do OS continua verde em todas as partes |

Os XML do ACBr **não são saída testada do writer**: o ACBr só os usa nos testes do reader (`Testes\FPCUnit\ACBrCTe\ACBrCTeXmlReaderReadingTests_CTe_Ver400.pas`). Se o XML e o `XmlWriter.pas` divergirem, vale o `.pas`; registre em Desvios.

O objeto dos testes do 57 sai do XML de referência (como `referencia()` do OS) ou, onde ele não cobre, do demo `AlimentarCTe` em `Frm_ACBrCTe.pas`.

## Testes reais

- Só homologação (`tpAmb 2`), série **888**, emitente = titular do certificado (`titular` em `test/apoio.ts`), em MG.
- Nenhum loop, nenhuma CI. Chaves guardadas para consulta vão em `saida/reservadas.txt`.

Prefixos (decisão do usuário): **`CTE_` é do modelo 57; `CTEOS_` é do OS.** **Nenhuma variável é compartilhada** entre documentos (decisão do usuário). Cada documento lê só o próprio prefixo, inclusive o certificado; sem a variável, o teste real é pulado, sem recuo para a de outro documento.

| Documento | Variáveis | Mudança |
|---|---|---|
| CT-e 57 | `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_UF`, `CTE_IE`, `CTE_CMUN`, `CTE_XMUN`, `CTE_EMITIR`, `CTE_CANCELAR`, `CTE_CHAVE`, `CTE_NPROT`, `CTE_CONTINGENCIA`… | Passam a ser do 57. Cada parte acrescenta as suas (ex.: `CTE_EVENTOS_ENTREGA`) |
| CT-e OS | `CTEOS_PFX`, `CTEOS_PFX_SENHA`, `CTEOS_UF`, `CTEOS_IE`, `CTEOS_CMUN`, `CTEOS_XMUN`, `CTEOS_EMITIR`, `CTEOS_CANCELAR`, `CTEOS_CHAVE`, `CTEOS_NPROT`, `CTEOS_CONTINGENCIA` | Renomeadas na parte 01, a partir das `CTE_*` de hoje. `cteReal` deixa de recuar para `NFE_IE`/`NFE_CMUN`/`NFE_XMUN` |
| NF-e | `NFE_PFX`, `NFE_PFX_SENHA` (novas) + as `NFE_*` de hoje | Parte 01: os testes da NF-e deixam de ler `CTE_PFX` |
| BP-e TM | `BPETM_PFX`, `BPETM_PFX_SENHA` + `BPE_*` | Parte 01: tira o recuo para `CTE_PFX` |
| NFS-e | `NFSE_PFX`, `NFSE_PFX_SENHA` + `NFSE_*` | Nenhuma: já é assim |
| Servidor | `CTE_PRODUCAO` libera produção nas rotas do 57; `CTEOS_PRODUCAO` nas do OS | Parte 01 renomeia a do OS; parte 06 cria a do 57 |

A parte 01 faz as trocas nos testes (`test/cteos/`, `test/nfe/`, `test/bpe/`), em `.env.example`, `README.md`, `test/CLAUDE.md`, `CLAUDE.md`, `src/CLAUDE.md` e nos planos ainda em uso. Os comandos antigos em `PROGRESSO.md` e nos planos concluídos são histórico e ficam como estão. O `.env` do usuário não é versionado: no fim da parte 01, liste para ele cada variável a renomear ou criar.

## Referências no ACBr

Base: `<acbr>\Fontes\ACBrDFe\ACBrCTe\`. Linhas levantadas em 2026-12-16; se o ACBr mudar, procure pelo nome do método.

| O quê | Onde |
|---|---|
| Writer (raiz, ramo do 57 em `Gerar_InfCte`) | `Base\ACBrCTe.XmlWriter.pas:520-560` (`Gerar_InfCte` inteiro em `:447-560`), raiz `:4598-4660` |
| ide, toma3/toma4, compl, fluxo, Entrega | `:562-789`, `:1064-1124`, `:800-974`, `:1197-1337` |
| emit, rem/exped/receb/dest | `:976-1020`, `:2726-2906` |
| vPrest, imp, ICMS, ICMSUFFim | `:1388-1435`, `:1437-1654`, `:1656-1691` |
| infCTeNorm, infCarga, infDoc, docAnt | `:1729-1837`, `:3084-3135`, `:1933-2295`, `:2297-2448` |
| veicNovos, infGlobalizado/infServVinc, cobr, infCteSub, infCteComp | `:2511`, `:2545-2590`, `:4266-4332`, `:4334-4384`, `:2673-2700` |
| Modais | infModal `:3273`; rodo `:3311-3595`; aéreo `:3687-3770`; aquav `:3772-3990`; ferrov `:3992-4193`; duto `:4195-4225`; multimodal `:4227-4264` |
| Simplificado | ramo `:498-519`; `Gerar_InfModalSimp :3295`; ide `:677-690, 725`; compl `:884`; toma `:1347`; det `:3137-3215` (`chNFe` em `:2176`) |
| autXML, infRespTec, gIBSCBS/gTribSN | `:4485-4531`, `:4552-4589` |
| IBS/CBS do CT-e | `..\ACBrDFe.RTC.XmlWriter.pas:329, 378, 413-430, 588` |
| Modelo e conversões | `Base\ACBrCTe.Classes.pas`, `Base\ACBrCTe.Conversao.pas` (tpCTe `:125-129`, eventos `:499-511`, `versaoModal :895`) |
| Autorização 57 e Simplificado | `ACBrCTeWebServices.pas:878-1240` |
| Consulta, eventos (roteamento) | `:2147-2200`, `:3080-3150`, MT `:3542-3583` |
| Distribuição DF-e | `:3707-3906`; pedido `..\Comum\ACBrDFeComum.DistDFeInt.pas:113-178`; retorno `..\Comum\ACBrDFeComum.RetDistDFeInt.pas:630-674` |
| Consulta de cadastro | `:2805-3031`; pedido `..\Comum\ACBrDFeComum.ConsCad.pas:83-86` |
| Eventos (XML) | `Base\Servicos\ACBrCTe.EnvEvento.pas:244-1455` (por evento: tabela em Eventos) |
| QR Code, chave de contingência | `ACBrCTe.pas:346-377`, `:592-733` (ramo do 57 `:637-662`) |
| DACTE A4 | `DACTE\Fortes\ACBrCTeDACTeRLRetrato.pas` + `.dfm` (bandas e modais `:2928-2969`; paginação `:1857-1918`) |
| DACTE A5 | `DACTE\Fortes\ACBrCTeDACTeRLRetratoA5.pas` (só 57) |
| PDF de evento | `DACTE\Fortes\ACBrCTeDAEventoRLRetrato.pas` (57 e 67) |
| Demo | `<acbr>\Exemplos\ACBrDFe\ACBrCTe\Delphi\Frm_ACBrCTe.pas`: `AlimentarCTe`, `AlimentarCTeSimp :846-1306` |
| XSD | `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\` (`TCTe` em `cteTiposBasico_v4.00.xsd:2803`, `TCTeSimp :1346`) |
| XML de referência | `<acbr>\Testes\Recursos\CTe\` |

## O que já existe e deve ser reaproveitado

| Preciso de | Já existe em |
|---|---|
| Certificado, assinatura, `assinarTexto` (sign) | `src/comum/certificado.ts`, `assinar.ts` |
| `tag`, `grupo`, `contingencia` | `src/comum/xml.ts` |
| Chave, chave de contingência, fuso, casas | `gerarChave`, `chaveContingencia`, `dataHoraUF`, `dec` em `src/comum/util.ts` |
| `.ini`, SVC | `urlServico`, `autorizadorDaChave` em `src/comum/servicos.ts` |
| SOAP, `embrulhar` | `chamar` em `src/comum/soap.ts` |
| Validadores dos avisos | `src/comum/validadores.ts` |
| gzip + base64, `lerRetorno` | `src/cte/autorizar.ts` (o do OS) |
| Distribuição (leitura do `docZip`) | `src/nfe/distribuicao.ts`: o que for genérico sobe para `src/comum/` sem nome de documento |
| EPEC como evento a partir do documento | `src/nfe/epec.ts` |
| PDF, Code 128, QR, leitura de XML, worker thread | `src/comum/pdf.ts`, `pdfDados.ts`, `threads.ts` |
| PDF de evento | `src/nfe/danfeEvento.ts` |
| SEFAZ simulada | `simularSefaz` em `test/nfe/apoio.ts` |

## Riscos

- **Credenciamento:** não se sabe se o CNPJ do certificado de testes emite modelo 57 em MG homologação. A parte 06 revela; se vier rejeição de credenciamento, pare e pergunte.
- **Consulta de cadastro:** o `.ini` só tem `CTeConsultaCadastro_3.00`. Conferido em 2026-12-16: `urlServico` segue o `Usar=` quando a chave existe vazia, e as 27 UFs resolvem nos dois ambientes.
- **EPEC:** o XSD marca o `tpEmis` 4 como "em desativação". Porta-se igual; a SEFAZ pode recusar.
- **Eventos do tomador:** o teste real precisa de um CT-e em que o titular do certificado seja o tomador (autorizado; ver Critério de pronto). A SEFAZ pode recusar evento do tomador quando o tomador é o próprio emitente; nesse caso vale a regra da falha externa.
- **Separação:** as camadas de cliente que importam o OS de `acbrjs` quebram na 3.0.0. O `CHANGELOG` precisa do passo a passo em `### Quebras`.

## Nunca sem aprovação humana

- Enviar com `tpAmb: '1'`, usar série diferente de 888, rodar testes reais `CTE_*` ou `CTEOS_*` em loop ou em CI.
- Consultar a distribuição ou o cadastro em produção.
- Editar à mão os XSD ou o `.ini` copiados.
- Publicar no npm antes da parte 16.

## Foco de revisão

Entradas que o desenho implica mas que nenhum contrato do ACBr exercita. Cada uma tem um teste na parte dona:

| Entrada | Comportamento esperado | Parte |
|---|---|---|
| Chave de outro modelo (67 em `acbrjs/cte` ou na rota `/cte/*`, 57 nas do OS) | `ErroDFe('validacao')` antes de qualquer envio | 01 (rotas do OS), 06 (rotas do 57) |
| XML assinado reenviado depois de `tempo`/`conexao` (`autorizar(string)`) | Mesma chave e mesmo `cCT`; nada é regerado | 06 |
| Tomador estrangeiro em `toma4` (`UF: 'EX'`, `cPais` ≠ 1058, sem CNPJ) | `CNPJ` 00000000000000, como o ACBr, e o XML passa no XSD | 03 |
| Valor zero em campo obrigatório (`vTPrest`, `vRec` 0 num complementar) | Sai `0.00`; não some | 03 |
| Muitos documentos originários (mais de 10 `infNFe`, mais de 58 linhas) | XML na ordem do XSD; DACTE com páginas de continuação | 04, 13 |

## Deixado para quem executa

- Nomes exatos dos tipos do modelo 57 e das funções de cada evento, dentro do padrão acima.
- Como dividir `model.ts` do 57 se passar de ~600 linhas.
- O ajuste de `gerarEvento` para o CNPJ/CPF do autor (parte 10), mantendo a assinatura atual para os eventos do emitente.
- Que bandas do `dacteLayout.ts` sobem para `dacteBase.ts` (parte 13).
