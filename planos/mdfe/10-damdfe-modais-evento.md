# Parte 10: DAMDFE dos outros modais e PDF de evento

**Objetivo:** o DAMDFE retrato passa a imprimir o aéreo, o aquaviário e o ferroviário (`gerarDAMDFE` deixa de recusar `modal` 2, 3 e 4), e `gerarPDFEvento` do `acbrjs/mdfe` imprime os 7 eventos do contribuinte.

**Pré-requisito:** parte 09 **aprovada pelo usuário no olho**; partes 04 (referências XML por modal em `test/mdfe/`) e 06/07 (os 7 eventos e o `procEventoMDFe`) prontas em `planos/mdfe/PROGRESSO.md`.

## Ler antes

- `planos/mdfe/00-visao-geral.md`: §DAMDFE, §Eventos (tabela dos 7), §Critério de pronto
- `planos/mdfe/09-damdfe-rodo.md` e o que deixou em `PROGRESSO.md` (constantes de paginação, ajustes pós-olho); `src/mdfe/damdfe.ts` (`montarDados`, `paginarDocumentos`, a recusa de `modal` ≠ `1`) e `src/mdfe/damdfeLayout.ts`
- `src/cte/pdfEvento.ts` (315 linhas): `OpcoesPDFEvento :16`, `condicoes :52`, `montarDadosEvento :131`, `quadro :192`, `bandaTitulo :195`, `bandaDocumento :203`, `bandaPessoa :225`, `bandaEvento :242`, `bandaCondicoes :261`, `documentoEvento :283`, `gerarPDFEvento :308`/`desenharPDFEvento :313` (`naThread`). Molde: copie e adapte, sem importar
- `src/comum/threads.ts:39` (`naThread` chama a função pelo nome, no módulo do arquivo: `desenharPDFEvento` fica em `src/mdfe/pdfEvento.ts`)
- `test/cte/pdfEvento.test.ts` (`proc`, um evento por tipo) e `test/mdfe/` (XML de evento da parte 06/07)

## Referência no ACBr

Base `<acbr>\Fontes\ACBrDFe\ACBrMDFe\DAMDFE\Fortes\`.

**Modais**, `ACBrMDFeDAMDFeRLRetrato.pas` e `.dfm` (altura em px, banda de 742; todas `btHeader`):

| Linhas (`.pas`) | O quê | Banda no `.dfm` (Top, altura) |
|---|---|---|
| 455-465 | `rlb_3_Aereo`: altura 54 com `modal` aéreo, 0 sem. **A banda não tem nenhum campo**: é só espaço em branco abaixo do título "MODAL AÉREO DE CARGA" do cabeçalho | 549, 20 no `.dfm` (`:505-521`) |
| 467-499 | `rlb_4_Aquav`: altura 121; `cEmbar`, `xEmbar` e as colunas de `infTermCarreg` (`cTermCarreg`, `xTermCarreg`) e `infTermDescarreg` | 569, 121 (`:522-793`) |
| 501-511 | `rlb_5_Ferrov`: altura 60; **também sem campos** | 690, 20 no `.dfm` (`:794-809`) |

- Aquaviário, coordenadas dentro da banda (`:536-760`): faixa de 20 px com "Código da Embarcação" (L3 T3) e o valor (L132 T2), "Nome da Embarcação" (L379 T3) e o valor (L505 T2); cabeçalhos em T24 (L2 "Código", L70 "Nome do Terminal de Carregamento", L379 "Código", L451 "Nome do Terminal de Descarregamento"); memos em T45, altura 62 (L3 L59 px, L70 L291, L377 L59, L449 L284), linhas de 13 px: cabem 4, o resto é cortado.
- Só `rlb_2_Rodo` e `rlb_2` somem nas páginas de continuação (`:229-232`). As bandas de aéreo, aquaviário e ferroviário **repetem em toda página**, com a mesma altura, e tiram espaço dos documentos (o ACBr não as esconde). Mantido, registrado em §Desvios como "mantido".

**PDF de evento**, `ACBrMDFeDAEventoRLRetrato.pas` e `.dfm` (A4, margens de 7 mm), com `ACBrMDFeDAEventoRL.pas:105-123` (`fpMDFe` opcional):

| Linhas (`.pas`) | O quê | Banda no `.dfm` (Top, altura) |
|---|---|---|
| 246-312 | `rlb_01_Titulo`: 3 linhas por `tpEvento` (título 16 px negrito; "Não possui valor fiscal, simples representação do …"; "CONSULTE A AUTENTICIDADE DO … NO SITE DA SEFAZ AUTORIZADORA.") | 26, 73 (`:137`) |
| 314-333 | `rlb_02_Documento`: modelo, série, número `000.000.000`, emissão, chave formatada, Code 128; **só com o MDF-e** | 99, 90 (`:1564`) |
| 335-367 | `rlb_05_Evento`: título do evento, órgão, ambiente (`HOMOLOGAÇÃO - SEM VALOR FISCAL` ou `PRODUÇÃO`), emissão, tipo (`tpEvento`), descrição, sequência, `cStat - xMotivo`, `nProt dhRegEvento` | 429, 120 (`:278`) |
| 369-388 | `rlb_03_Emitente`: nome, CNPJ/CPF, endereço, bairro, CEP, município, fone, IE; **só com o MDF-e** | 189, 120 (`:616`) |
| 390-395, 481-486 | `rlb_04_Tomador` e `rlb_07_Correcao`: `PrintIt := False`, nunca imprimem | 309/661 |
| 397-479 | `rlb_06_Descricao`: linhas de cada evento; tarja de homologação 27 px | 549, 112 (`:1278`) |
| 501-506 | `rlb_10_Sistema` ("DATA E HORA DA IMPRESSÃO", `Sistema - Usuario` à direita) | 1034, 19 (`:219`) |

Eventos impressos: os 7 (110111, 110112, 110114, 110115, 110116, 110117, 110118). Títulos curtos (`:342-348`): CANCELAMENTO, ENCERRAMENTO, INCLUSÃO DE CONDUTOR, INCLUSÃO DE DF-e, PAGAMENTO DA OPERAÇÃO DE TRANSPORTE, CANCELAMENTO DO PAG. DA OPERAÇÃO DE TRANSP. (**110118**, o ACBr o chama de cancelamento), CONFIRMAÇÃO DO SERVIÇO DE TRANSPORTE. Sem título e sem condições no ACBr: qualquer outro `tpEvento`.

## Interfaces

- **Consome:** `montarDados`, `paginarDocumentos`, `documentoDAMDFE` (parte 09); `lerRaiz`, `comoArray`, `texto`, `dataHora`, `formatarChave`, `formatarNumero`, `cnpjCpf`, `cep`, `formatarFone` de `pdfDados.ts`; `banda`, `texto`, `codigoBarras`, `gerarPdf`, `naThread`; `lerTag` de `src/comum/xml.ts`.
- **Produz:**
  - `src/mdfe/damdfe.ts`/`damdfeLayout.ts`: `ALTURA_MODAL = { '1': 208, '2': 54, '3': 121, '4': 60 }`; `montarDados` passa a devolver `modal: { tipo; altura; embarcacao?: { codigo; nome }; carregamento?: { codigo; nome }[]; descarregamento?: { codigo; nome }[] }`.
  - `src/mdfe/pdfEvento.ts`: `interface OpcoesPDFEvento { sistema?: string; mdfe?: string }` (`mdfe` é o `mdfeProc` ou `MDFe`, para os quadros de documento e emitente), `montarDadosEvento(xmlEvento, opcoes): DadosEvento`, `documentoEvento(d): No`, `gerarPDFEvento(xmlEvento, opcoes?): Promise<Buffer>` (`naThread`), `desenharPDFEvento`.
  - `src/mdfe/index.ts`: `gerarPDFEvento`, `type OpcoesPDFEvento`.

## Entregas

1. **Aéreo e ferroviário.** Banda em branco de 54 e 60 px, mais o título do modal no cabeçalho (`MODAL AÉREO DE CARGA`, `MODAL FERROVIÁRIO DE CARGA`). Não invente campo: o Fortes não imprime nenhum.
2. **Aquaviário.** Banda de 121 px com os campos acima; `montarDados` lê `aquav/cEmbar`, `xEmbar`, `infTermCarreg*`, `infTermDescarreg*`. `rlb_2_Rodo` continua só no rodoviário.
3. **Paginação por modal.** Livre na 1ª página = 1071 - (187 + 128 + banda + 46 + 152); livre na continuação = 1071 - (187 + banda + 46), com a banda repetida (aéreo, aquaviário, ferroviário) e zero no rodoviário. Dá (município único, 13 px por linha, 27 px de topo e fim): aéreo **72 documentos na 1ª e 116 nas demais**; aquaviário **62 e 106**; ferroviário **72 e 114**; rodoviário continua 48 e 124. Os valores saem das constantes de `damdfe.ts`, não de números soltos.
4. **PDF de evento.** `montarDadosEvento` lê `procEventoMDFe` (ou `eventoMDFe` sem retorno: status e protocolo saem em branco); recusa raiz sem `infEvento` e `tpEvento` fora dos 7 com `ErroDFe('validacao')` (desvio: o ACBr gera um PDF sem título). Linhas da descrição, com os rótulos e espaços do `.pas:427-478`: cancelamento (`Protocolo do MDFe Cancelado: <nProt>`, `Motivo do Cancelamento     : <xJust>`); encerramento (`Protocolo do MDFe Encerrado: …`, `Data do Encerramento       : dd/mm/aaaa`, `Código da UF               : <cUF>`, `Código do Município        : <cMun>`); condutor (`Dados do Motorista`, `CPF : …`, `Nome: …`); inclusão de DF-e (`Chaves das NF-e - Local de Carregamento: <xMunCarrega>` e uma linha `<chNFe> - <xMunDescarga>` por documento); pagamento (`Protocolo do MDFe Pago: …`); alteração (`Protocolo de Alteração do MDFe Pago: …`); confirmação (`Protocolo de Confirmação do Serviço: …`). Quadros de documento e emitente **só com `opcoes.mdfe`**; o do tomador e o de correção não existem. A tarja de homologação sai com `tpAmb` 2.
5. **Desvio, banda de descrição.** O memo do ACBr tem 78 px (6 linhas). Aqui a banda cresce com as linhas, para que a inclusão de DF-e com muitas chaves não perca nenhuma, e quebra de página se precisar. Registrar em `PROGRESSO.md` §Desvios.
6. **Rodapé** "DATA E HORA DA IMPRESSÃO: dd/mm/aaaa hh:nn:ss" e `sistema` à direita (vazio se não informado; o literal "Desenvolvido por Projeto ACBr" do `.dfm` é trocado em tempo de execução e não é portado). Evento fora do servidor (decisão do `00`).

## Testes

- `test/mdfe/damdfe.test.ts` (ampliado), sobre as referências por modal da parte 04 (`ref(…)` com `proc(...)` da parte 09):
  - aéreo: `montarDados.modal` com `tipo '2'`, `altura 54`, cabeçalho com `MODAL AÉREO DE CARGA`; PDF `%PDF-`; ferroviário: `altura 60` e `MODAL FERROVIÁRIO DE CARGA`; as duas sem campos de modal.
  - aquaviário: `embarcacao`, `carregamento` e `descarregamento` iguais aos do XML (lidos do texto); título `MODAL AQUAVIÁRIO DE CARGA`; mais de 4 terminais não aumentam a banda.
  - paginação: com as alturas de `ALTURA_MODAL`, um município de 72 documentos cabe na 1ª página aérea e 73 dão duas; 62/63 no aquaviário; 72/73 no ferroviário; na continuação 116, 106 e 114 (PDF com 188, 168 e 186 chaves = 2 páginas; mais uma chave = 3). A banda do modal aparece na página de continuação (`/Type /Page` e texto da banda).
  - `modal` `1` continua com 48 e 124 (a parte 09 verde sem edição).
- `test/mdfe/pdfEvento.test.ts`: um `procEventoMDFe` fictício por tipo (válido no `procEventoMDFe_v3.00.xsd`), mais um gerado por `gerarEvento` da parte 06. Para cada um, `montarDadosEvento` traz o título curto e as 3 linhas do título certas, o `cStat - xMotivo` e `nProt dhRegEvento` do `retEventoMDFe`, e as linhas da entrega 4 exatamente; `tpAmb` 2 traz "HOMOLOGAÇÃO - SEM VALOR FISCAL"; 110115 com 12 chaves tem 13 linhas na descrição (1 página) e com 80 chaves o PDF tem 2 páginas; `desenharPDFEvento` e `gerarPDFEvento` devolvem `%PDF-`.
- com `opcoes.mdfe` (o `REF` com protocolo): modelo `58`, série, número `000.000.001`, chave formatada, emitente e CNPJ lidos do texto; sem `mdfe` esses quadros não existem.
- `tpEvento` 310112, 510620 e `eventoMDFe` sem `infEvento` lançam `ErroDFe('validacao')`; `eventoMDFe` sem retorno imprime com status em branco.

## Passos

- [ ] Escrever os testes de modais e de evento; ver falhar.
- [ ] Entregas 1 a 3 (modais e paginação); testes passam; a parte 09 continua verde.
- [ ] Entregas 4 a 6 (evento); testes passam.
- [ ] `npm test`, `npm run typecheck` e `npm run build` verdes.
- [ ] Gravar em `saida/`: `damdfe-aereo.pdf`, `damdfe-aquav.pdf`, `damdfe-ferrov.pdf`, `damdfe-aquav-docs-2paginas.pdf` (140 chaves), `evento-mdfe-cancelamento.pdf`, `evento-mdfe-encerramento.pdf`, `evento-mdfe-condutor.pdf`, `evento-mdfe-inclusao-dfe.pdf`, `evento-mdfe-pagamento.pdf`, `evento-mdfe-confirmacao.pdf`, `evento-mdfe-alteracao-pagamento.pdf`. Com eventos reais da parte 06 em `saida/`, imprima também um deles com `mdfe`.
- [ ] **PARAR:** mostrar os caminhos ao usuário e esperar a aprovação no olho. A parte 11 só fecha com o ok.
- [ ] Registrar em `planos/mdfe/PROGRESSO.md`: bandas em branco do aéreo e do ferroviário (o Fortes não imprime campos), modais repetidos nas continuações (mantido), banda de descrição que cresce (desvio), eventos recusados.
- [ ] `git add src/mdfe/damdfe.ts src/mdfe/damdfeLayout.ts src/mdfe/pdfEvento.ts src/mdfe/index.ts test/mdfe/damdfe.test.ts test/mdfe/pdfEvento.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem dado real (regra 15); commit `feat(mdfe): DAMDFE dos demais modais e PDF de evento`.

## Fora desta parte

Rota HTTP do PDF de evento; vários eventos num PDF; eventos do fisco; DAMDFE paisagem; marca d'água; `ExpandeLogoMarca`; `usuario`.

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes; PDFs de `saida/` aprovados pelo usuário no olho.
