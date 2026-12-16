# Progresso da NFS-e Padrão Nacional

Atualize ao fim de cada sessão. O plano está em `planos/nfse/00-visao-geral.md`.

## Estado

| # | Parte | Estado | Data |
|---|---|---|---|
| 01 | Base | pronta | 2026-12-03 |
| 02 | Gerador da DPS | pronta | 2026-12-03 |
| 03 | Emitir | pronta | 2026-12-03 |
| 04 | Consultas | pronta | 2026-12-03 |
| 05 | Cancelamento e substituição | pronta | 2026-12-03 |
| 06 | Distribuição | pronta | 2026-12-03 |
| 07 | DANFSe | pronta | 2026-12-04 |
| 08 | Acabamento | pronta | 2026-12-04 |

## O que cada parte entregou

### Parte 01: base (2026-12-03)
- `schemas/nfse/` (pasta `Producao\` do ACBr) e `schemas/nfse/homologacao/` (pasta `Homologacao\`), 10 XSD cada, sem edição. Só `tiposComplexos` e `tiposSimples` diferem entre as duas. `xmldsig-core-schema.xsd` está nas duas. `schema_v101-ISSNet.xsd` ficou de fora: é de outro provedor e nenhum XSD o inclui.
- `src/comum/xsd.ts`: `carregar` lê só arquivos da pasta, para `nfse/` não tentar ler a subpasta `homologacao/`.
- `src/comum/soap.ts`: o HTTPS com mTLS saiu de `enviar` para `enviarHttps({ url, metodo, cert, cabecalhos, corpo?, timeoutMs? })` → `{ status, texto }`, sem fila. `chamar` não mudou por fora.
- `src/comum/rest.ts`: `requisitar({ url, metodo, cert, corpo?, timeoutMs? })` → `{ status, json }`, na fila de `comVagaDoCertificado`. `Content-Type` e `Accept` `application/json`, como o `TACBrNFSeXWebserviceRest` (`ACBrNFSeXWebserviceBase.pas:245`). 2xx e 4xx com JSON voltam; 5xx e corpo sem JSON lançam `ErroDFe sefaz`.
- `src/nfse/servicos.ts`: `url('sefin' | 'adn' | 'consultaPublica', tpAmb)`. A consulta pública termina em `chave=`.
- Raiz TLS conferida em 2026-12-03: Sefin (produção e restrita) é GlobalSign Root R46; ADN, ISRG Root X1. As duas vêm no Node; nada novo em `data/`.
- `src/nfse/index.ts` e `./nfse` no `package.json`.
- Testes: `test/rest.test.ts` (6) e `test/nfse/servicos.test.ts` (2). `npm test`: 182 passam, 16 pulados. `typecheck` e `build` limpos.

### Parte 02: gerador da DPS (2026-12-03)
- **Dois leiautes.** Produção e produção restrita têm XSD diferentes: a restrita já está na NT 009. O ACBr escolhe pelo `VersaoNT` do `.ini` (`ProVersaoNT=0`, `HomVersaoNT=009.1.02`); `gerarDPS` escolhe pelo `tpAmb`. Na NT 009: `finNFSe` e `indDest`/`dest` sobem para `infDPS`, `xDescServ` vai para o fim de `cServ`, `CST`/`cClassTrib` ficam direto em `IBSCBS/valores/trib` e `cIndOp` vira opcional. A restrita sobe a `versao` da DPS e do `pedRegEvento` para 1.02 (XSD 1.02 em `schemas/nfse/homologacao/`); produção segue 1.01. Quando a produção adotar a NT 009, troca a linha do `nt009` em `gerar.ts`.
- `src/nfse/model.ts` (`DPS`), `src/nfse/gerar.ts` (`gerarDPS`, `idDPS`), `src/nfse/xsd.ts` (`validarDPS(xml, tpAmb)`, XSD da pasta do ambiente). A `Signature` é opcional no XSD da DPS: valida sem assinar.
- `IBSCBS` do modelo é achatado (`CST`, `cClassTrib`, `cCredPres`, `gTribRegular`, `gDif` no mesmo nível), porque os dois leiautes põem esses campos em lugares diferentes. Não é o grupo do CT-e nem o da NF-e.
- Acentos: o ACBr tira por padrão (`RetirarAcentos := True`, `ACBrDFeConfiguracoes.pas:546`); `tag()` já faz o mesmo. O `RAZÃO SOCIAL` do exemplo sai `RAZAO SOCIAL`.
- `test/nfse/DPS-referencia.xml`: a DPS de `PadraoNacional_01-nfse.xml` (mesmo Id), levada para 1.01 e para o escopo, no leiaute NT 009. `test/nfse/apoio.ts` tem `referencia()` e `minima(tpAmb)`.
- Testes: `test/nfse/gerar.test.ts` (11). `npm test`: 193 passam, 16 pulados. `typecheck` limpo.

### Parte 03: emitir (2026-12-03)
- `src/nfse/emitir.ts`: `emitir(dps, { cert, validarXSD?, timeoutMs?, antesDeEnviar? })` gera, assina `infDPS` (`assinar` sem mudança; a `Signature` fica no fim de `<DPS>`), valida no XSD do `tpAmb`, manda `{"dpsXmlGZipB64"}` ao `POST <sefin>/nfse` e devolve `{ autorizado, chave, idDPS, nNFSe, dhProc, xmlAssinado, xmlNFSe, alertas, erros }`.
- `lerRetorno(json, xmlAssinado)`: chaves do JSON sem diferenciar maiúsculas; `erros`/`erro`/`alertas` como lista ou objeto único; item sem código é descartado (como o ACBr). `nNFSe` e `dhProc` saem do XML da NFS-e; `chave` do `chaveAcesso` ou, sem ele, do `Id` de `infNFSe`. `mensagens` fica exportada para as consultas e eventos.
- `test/nfse/NFSe-exemplo.xml`: cópia de `PadraoNacional_01-nfse.xml` do ACBr (1.00). `simularSefin(status, corpo)` em `test/nfse/apoio.ts`.
- **Declaração UTF-8 obrigatória.** Sem `<?xml version="1.0" encoding="UTF-8"?>`, a Sefin rejeita com E1229 (visto em 2026-12-03). O ACBr a põe com `ConverteXMLtoUTF8`; o plano dizia "sem declaração" e estava errado. `emitir` a acrescenta depois de assinar (fica fora de `infDPS`, não muda o digest); `xmlAssinado` já vem com ela.
- Teste real `emite NFS-e na produção restrita` (`NFSE_EMITIR=1`), com `NFSE_PFX`; o prestador é o titular do certificado. Grava a NFS-e em `saida/`.
- Testes: `test/nfse/emitir.test.ts` (6 + 1 real). `npm test`: 199 passam, 16 pulados. `typecheck` limpo.

### Parte 04: consultas (2026-12-03)
- `src/nfse/consultar.ts`: `consultar(chave, cfg)` → `{ encontrada, chave, xmlNFSe, nNFSe, dhProc, erros }`; `consultarDPS(id | DPS, cfg)` → `{ encontrada, chave, erros }`; `consultarEventos(chave, tipo, { …cfg, nSeq? })` → `{ eventos: [{ tipo, nSeq, xmlEvento }], erros }`. `cfg` = `{ cert, tpAmb, timeoutMs? }`.
- Respostas vistas na produção restrita em 2026-12-03 (só GET, nada criado):
  - `/nfse/{chave}`: 200 com `nfseXmlGZipB64`; chave inexistente, 404 com `erro` E2401; chave mal formada, 400 com E2406. Os dois voltam como `encontrada: false` + `erros`.
  - `/dps/{id}`: o Id vai **sem** o prefixo `DPS` (com ele, 400 E2400 "deve conter 42 números"). Sem NFS-e, 404 E2404. `consultarDPS` tira o prefixo.
  - `/nfse/{chave}/eventos` responde 405 e `/eventos/{tipo}`, 404 em HTML: a Sefin não lista eventos. Só `/eventos/{tipo}/{nSeq}` responde JSON; sem evento, 404 com JSON vazio (lista vazia). Por isso `tipo` é obrigatório e `nSeq` tem padrão 1 (o cancelamento é sempre 001).
  - A ADN tem `/contribuintes/NFSe/{chave}/Eventos`, mas recusou a nota do próprio prestador (E2241). Fica para a parte 06.
- `emitir.ts`: `descompactar` (gzip + base64, XML em texto, ou base64 dobrado) e `campo`/`texto` exportados para as consultas.
- O formato do evento (`eventos[].arquivoXml`) é o do ACBr, não visto de verdade: nenhuma NFS-e com evento ainda. A parte 05 confere com o cancelamento real.
- Testes: `test/nfse/consultar.test.ts` (6 + 1 real só de leitura com `NFSE_CHAVE`, rodado com a NFS-e 38). `npm test`: 205 passam, 18 pulados. `typecheck` limpo.

### Parte 05: cancelamento e substituição (2026-12-03)
- `src/nfse/cancelar.ts`: `cancelar({ chave, cMotivo, xMotivo, tpAmb, autor?, dhEvento?, verAplic? }, { cert, validarXSD?, timeoutMs? })` → `{ sucesso, xmlPedido, xmlEvento, nSeqEvento, dhProc, alertas, erros }`. `gerarPedidoCancelamento` monta o `pedRegEvento` 1.01 sem assinatura; `lerRetornoEvento` lê o JSON.
- Assina `infPedReg`, põe a declaração UTF-8 (como a DPS) e manda `{"pedidoRegistroEventoXmlGZipB64"}` ao `POST <sefin>/nfse/{chave}/eventos`. `eventoXmlGZipB64` descompactado é o `xmlEvento`, o documento a guardar.
- `validarEvento(xml, tpAmb)` em `src/nfse/xsd.ts`, pelo `pedRegEvento_v1.01.xsd` do ambiente.
- Substituição: nada novo; `emitir` com `dps.subst`. A Sefin registra o 105102 na substituída; `consultarEventos(chSubstda, '105102', cfg)` mostra. README fica para a parte 08.
- Teste real `cancela NFS-e na produção restrita` (`NFSE_CANCELAR=1` + `NFSE_CHAVE`), rodado em 2026-12-03 com a NFS-e 39: sucesso de primeira. O evento volta como `<?xml?><evento versao="1.01"><infEvento Id="EVT…101101001">` com `nSeqEvento`, `dhProc`, `nDFSe` e o pedido assinado dentro, mais a assinatura da Sefin. `consultarEventos(chave, '101101')` devolveu o mesmo XML: o formato da parte 04 está confirmado.
- Testes: `test/nfse/cancelar.test.ts` (5 + 1 real). `npm test`: 210 passam, 19 pulados. `typecheck` limpo.

### Parte 06: distribuição (2026-12-03)
- `src/nfse/distribuicao.ts`: `distribuicaoDFe({ nsu, cnpjConsulta? }, { cert, tpAmb, timeoutMs? })` → `{ status, ultNSU, documentos: [{ nsu, tipo, tipoEvento, chave, xml }], alertas, erros }`. `GET <adn>/contribuintes/DFe/{nsu}[?cnpjConsulta=…]`, uma chamada só. `lerDistribuicao(json, nsu)` é a leitura pura.
- Respostas vistas na ADN da produção restrita em 2026-12-03 (só GET, 7 chamadas):
  - O JSON vem em PascalCase: `StatusProcessamento`, `LoteDFe[]` (`NSU` número, `ChaveAcesso`, `TipoDocumento` `NFSE`/`EVENTO`, `TipoEvento` em texto, ex. `CANCELAMENTO`, `ArquivoXml`, `DataHoraGeracao`), `Alertas`, `Erros`, `TipoConsulta`.
  - `/DFe/{n}` traz os NSU **maiores** que `n` (`/DFe/1` começou no 2, `/DFe/2` no 3). Por isso o `nsu` do pedido é o último recebido, e `ultNSU` é o maior do lote (sem documentos, o pedido).
  - Com `cnpjConsulta=11222333000181`, `/DFe/0` trouxe 42 documentos (NFS-e e cancelamentos, inclusive de outro prestador em que o CNPJ aparece). Sem `cnpjConsulta` (`TipoConsulta` `InscricaoCertificado`), 400 `REJEICAO` com `Erros` vazio, para qualquer NSU.
  - Sem documentos depois do NSU: 404, `NENHUM_DOCUMENTO_LOCALIZADO`, erro E2220. Volta como resultado.
  - `ArquivoXml` é gzip + base64 simples, com `<?xml?>`. O base64 dobrado do `Provider.pas:964` é da consulta de evento por número, não da distribuição; `descompactar` trata os dois.
- Teste real `distribuição na ADN da produção restrita` (`NFSE_DISTRIBUICAO=1`), só leitura: 42 documentos, `ultNSU` 42.
- Testes: `test/nfse/distribuicao.test.ts` (3 + 1 real). `npm test`: 213 passam, 20 pulados. `typecheck` limpo.

### Parte 07: DANFSe (2026-12-03)
- `src/nfse/danfse.ts`: `gerarDANFSe(xml, { cancelada?, substituida?, municipios? })` → PDF numa worker thread; `desenharDANFSe` na thread atual; `montarDados` lê o XML da NFS-e (`<NFSe>` com a DPS dentro) e formata. Porta de `ACBr.DANFSeX.FPDFPadraoNacional.pas` (NT 008): A4 retrato, uma página, coordenadas em mm do ACBr, Helvetica no lugar de Arial.
- Blocos: cabeçalho com logo, chave e dados da NFS-e com QR Code (consulta pública do `tpAmb`), prestador, tomador, destinatário, intermediário, serviço, ISSQN, federal, IBS/CBS, valor total, informações complementares (o que sobra da página) e canhoto no pé. Marca d'água CANCELADA ou SUBSTITUÍDA pelas opções.
- `data/logo-nfs-e-horizontal.png`: o logo do ACBr (`DANFSE\`), sempre impresso.
- Texto de linha única encolhe até caber na largura (o `TextBox` do FPDF com escala). A descrição do serviço faz o bloco crescer até deixar 10 mm às informações complementares; o que não cabe é cortado com `...`.
- Testes: `test/nfse/danfse.test.ts` (4): modelo da 1.01 (DPS de referência + `IBSCBS` da NFS-e) e da 1.00 do ACBr, PDF de uma página em `saida/` (`DANFSe-101`, `-100`, `-cancelada`, `-longo`), XML mínimo e textos longos. `npm test`: 217 passam, 20 pulados. `typecheck` e `build` limpos.
- Visual aprovado pelo usuário em 2026-12-04 (`DANFSe-101`, `-100`, `-cancelada`, `-longo` e `-nfse38` em `saida/`).

### Parte 08: acabamento (2026-12-04)
- `README.md`: seção da NFS-e (emitir, `erros`, `consultarDPS` depois de `tempo`/`conexao`, cancelar, substituir, DANFSe, distribuição). O exemplo passou no `tsc` com os imports trocados para `src/`.
- `CLAUDE.md` da raiz: o que é, estado, fluxo, estrutura, sintomas (E1229, E0116, E2400, eventos vazios, `REJEICAO` sem `cnpjConsulta`, XSD por ambiente), glossário, "nunca fazer" e pergunta em aberto. `src/CLAUDE.md` e `test/CLAUDE.md` com o mapa da NFS-e e os testes reais.
- `npm run build`: `dist/nfse/` completo; `acbrjs/nfse` resolve pelo `exports` e gera o DANFSe a partir do `dist/`. `npm pack --dry-run` leva o logo e os XSD das duas pastas.
- `npm test`: 217 passam, 20 pulados. `typecheck` e `build` limpos. Versão não mudou: `npm version minor` só quando a publicação for pedida.

### Sincronização r49538 → r49825 (2026-12)

- Produção restrita na NT 009 v1.02 (`HomVersaoNT=009.1.02`, `VersaoNTPadraoNacionalToVersaoXML`): `versao` da `<DPS>` (`gerar.ts`) e do `<pedRegEvento>` (`cancelar.ts`) é 1.02 com `tpAmb` 2 e 1.01 com 1. Tags e ordem não mudaram.
- `schemas/nfse/homologacao/` trocou os 10 XSD 1.01 pelos 10 de `1.02\Homologacao\` do ACBr; `xsd.ts` usa `DPS_v1.02.xsd` e `pedRegEvento_v1.02.xsd` na restrita.
- Chave da NFS-e alfanumérica (`TSChaveNFSe` 1.02): regex da chave em `cancelar.ts`, do Id em `emitir.ts` e `consultar.ts`, e o DANFSe tira só o prefixo `NFS` do Id (`RemoverLiteralChave`), sem `soNumeros`.
- DANFSe: linhas em branco seguidas da descrição do serviço viram uma.
- Sem teste real: a restrita aceitar a DPS 1.02 só se confirma com uma DPS real. O XSD de eventos 1.02 pede `EVT`+chave+10 dígitos com `maxLength` 62 (contraditório); o `consultarEventos` lê os 6 dígitos do tipo logo após a chave.

## Desvios em relação ao ACBr

| Ponto | ACBr | Nós |
|---|---|---|
| Endereços | `ACBrNFSeXServicos.ini`, seção `[PadraoNacional]` (`:402-419`) | Constante em `src/nfse/servicos.ts`. O `.ini` tem 36 mil linhas e o resto é de outros provedores |
| Distribuição | `ConsultarDFe` = `https://adn…/contribuintes` | `url('adn')` sem `/contribuintes`; `distribuicaoDFe` acrescenta |
| Distribuição: resultado | `Sucesso` sem erros; documentos só com `DOCUMENTOS_LOCALIZADOS`; NFS-e e evento gravados em disco | `status` como veio, `ultNSU` calculado, documentos de qualquer lote; nada gravado. Sem a consulta de eventos da nota pela ADN (`/NFSe/{chave}/Eventos`), que recusou a nota do próprio prestador (E2241, parte 04) |
| Leiaute da DPS | `VersaoNT` do `.ini` por ambiente | `tpAmb`: 2 = NT 009, 1 = anterior. Mesmo resultado com o `.ini` atual |
| `tpEmit` | Prestador, tomador ou intermediário; com tomador ou intermediário, `prest` leva `xNome` e `end` | Sempre 1 (prestador); `prest` nunca leva nome nem endereço |
| `finNFSe` | Campo do modelo; a NT 009 recusa outro valor que não 0 | Fixo `0`, o único valor dos dois XSD |
| `indDest` | Campo do modelo; na NT 009 lança erro se não bater com o `dest` | Sai de `dest`: presente, 1; ausente, 0 |
| `dest` em produção sem IBS/CBS | Gera o grupo `IBSCBS` sem os campos obrigatórios | Lança `ErroDFe validacao` (`dest exige IBSCBS`) |
| Fuso de `dhEmi` | UF do endereço do prestador | UF do `cLocEmi` (o prestador não tem endereço na DPS) |
| `regApTribSN` | Sempre sai com ME/EPP, com o valor padrão se não informado | Sai com ME/EPP só se informado (o XSD aceita ausente) |
| `gTribRegular`, `gDif` | Saem se `CSTReg`/`cClassTribReg` preenchidos, ou algum `pDif` > 0 | Saem se o objeto for informado |
| `gIBSCBS` vazio (NT 009) | `<gIBSCBS/>` com CST 000, 010, 011, 200, 221, 515 ou 550 sem detalhe | Igual, escrito `<gIBSCBS></gIBSCBS>` (forma canônica) fora de `grupo()` |
| Resposta sem NFS-e e sem erros | Erro `Cod203` na lista de erros | Lança `ErroDFe sefaz`: é resposta fora do formato, não rejeição |
| `idDPS` | `idDPS`/`idDps` do JSON | Do `Id` da DPS enviada: a Sefin devolveu o Id da NFS-e nesse campo |
| `dhProc` | `dataHoraProcessamento` do JSON | `dhProc` do XML da NFS-e; o do JSON só sem NFS-e |
| Quebra de linha em `xDescServ` e `xInfComp` | Troca o caractere configurado (`Opcoes.QuebraLinha`) pelo texto `
` | Troca a quebra de linha real pelo texto `
` |

| Consulta pela DPS | `/dps/` + `idRps` como recebido | Tira o prefixo `DPS`: a Sefin exige os 42 números |
| Consulta de eventos | Sem tipo, `/nfse/{chave}/eventos`; com tipo, `/eventos/{tipo}`; com número, `/eventos/{tipo}/{nSeq}` | Só a última forma, a única que a Sefin atende; `tipo` obrigatório, `nSeq` padrão 1 |
| Base64 dobrado no evento | Decodifica duas vezes só na consulta por número | Decodifica até achar o gzip, em qualquer resposta |
| Autor do evento | CNPJ/CPF do emitente da configuração | `autor` informado ou, sem ele, a inscrição do prestador tirada da chave |
| Fuso de `dhEvento` | UF da configuração | UF do município da chave |
| `xMotivo` do evento | Como recebido | `limparTexto` e erro fora de 15 a 255 caracteres (como o BP-e) |
| 404 nas consultas | Lê os erros do JSON; `Sucesso` falso | Igual, com `encontrada: false`. 404 sem erros (evento) é lista vazia |
| DANFSe: homologação | `Homologacao` do componente | `tpAmb` da DPS. O plano citava `ambGer`, mas ele diz quem gerou a NFS-e (1 prefeitura, 2 Sefin), não o ambiente |
| DANFSe: nome do município | Tabela do IBGE (`ObterNomeMunicipioUF`) | Nomes que o XML traz (`xLocEmi`, `xLocPrestacao`, `xLocIncid`, `xLocalidadeIncid`), `municipios` da opção ou o código. A UF sai do código |
| DANFSe: regime de apuração do SN | ME/EPP sem `regApTribSN` imprime "Federais e Municipal pelo SN" | `-` |
| DANFSe: regime especial | Nome do enum (`GetEnumName`) | Texto do XSD (`Nenhum`, `Estimativa`…) |
| DANFSe: imunidade, suspensão, BM | Sempre `-` / `0,00` | Lidos do XML quando vierem (`tpImunidade`, `exigSusp`, `BM/nBM`, `vCalcBM`) |
| DANFSe: informações complementares | `xOutInf` + `xInfComp` + "Chave da NFSe Substituida" em "Inf. Cont.", e o nº da substituída em "NFS-e Subst." | "NFS-e Subst." com a chave inteira, sem repetir em "Inf. Cont." |
| DANFSe: texto maior que a página | A banda cresce e pode abrir outra página | Uma página sempre: descrição e informações cortadas com `...` |
| DANFSe: logo | Sem padrão; branco se a aplicação não informar | `data/logo-nfs-e-horizontal.png` sempre |
| DANFSe: incidência do ISSQN | `xLocIncid / BR` | `xLocIncid / UF / BR`, como pede o rótulo |

## Desvios em relação ao plano

- Parte 08: sem `test/nfse/real.test.ts`. Os testes reais já estão em cada arquivo (`emitir`, `consultar`, `cancelar`, `distribuicao`), como no CT-e, na NF-e e no BP-e, e já rodaram de verdade. O plano os supunha desligados, sem certificado.

- Parte 05: sem `nSeq` nem `nPedRegEvento`. O XSD 1.01 não tem o elemento, e o Id é `PRE` + chave + tipo (59), sem número; o ACBr monta igual.

- Parte 04: `consultarEventos(chave, tipo, cfg)` em vez de `consultarEventos(chave, { tipo? })`: a rota sem tipo não existe na Sefin (405).

- Parte 02: o modelo é `src/nfse/model.ts` (como `cte/`, `nfe/` e `bpe/`), não `modelo.ts`.
- Parte 02: a referência está no leiaute NT 009 (produção restrita); o leiaute de produção é coberto por XSD e pela posição das tags nos testes.

- Parte 01: o teste do `requisitar` não usa servidor HTTPS local para 200, 400, 500 e HTML. O cliente só confia nas raízes de `CAS`, e um certificado de teste não entra nela sem mexer no código. Esses casos trocam `https.request` (como `simularSefaz`). O tempo esgotado usa um servidor TCP local que nunca completa o TLS.
- Parte 01: `schema_v101-ISSNet.xsd` não foi copiado (só Padrão Nacional).

## NFS-e emitidas em produção restrita

Os XML e PDF emitidos ficam em `saida/`, fora do git. Os que não podem ser cancelados estão em `saida/reservadas.txt`.

Rejeições até a primeira autorização:

| Rejeição | Causa | Correção |
|---|---|---|
| E1229 (XML não está em UTF-8) | DPS sem declaração `<?xml?>` | Declaração em `emitir` |
| E0116 (IM obrigatória) | O cadastro do município exige a IM do prestador | `NFSE_IM` |

## Pendências e perguntas em aberto

- Teste real: `NFSE_PFX`, `NFSE_IM` e `NFSE_CMUN` no `.env`. O município testado aceita o Padrão Nacional na produção restrita.
- Primeira emissão em produção (leiaute sem NT 009): nunca feita. Só o XSD cobre esse leiaute.
- Outros municípios: só um foi testado.
- Publicação: versão `minor` (0.5.0) quando o usuário pedir.

### Futuras implementações

| Grupo | O que é | Writer do ACBr (`PadraoNacional.GravarXml.pas`) |
|---|---|---|
| `interm` | Intermediário do serviço | `GerarXMLIntermediario :1266-1359` |
| `serv/obra` | Construção civil | `GerarXMLObra :1506-1561` |
| `serv/atvEvento` | Evento (feira, show…) | `GerarXMLAtividadeEvento :1562-1627` |
| `serv/comExt` | Comércio exterior | `GerarXMLComercioExterior :1420-1483` |
| `serv/lsadppu` | Locação, sublocação, arrendamento de ferrovia, rodovia, poste etc. | `GerarXMLLocacaoSubLocacao :1484-1505` |
| `serv/explRod` | Exploração rodoviária (pedágio) | `GerarXMLExploracaoRodoviaria :1628-1658` |
| Imóvel e locação (NT 009) | Locação, unidade imobiliária, bens móveis, condomínio, cobrança | `:851-1037` e regras em `:2416-2446` |
| `serv/infoCompl/gItemPed` | Itens do pedido | `GerarXMLgItemPed :1688-1708` |
| `valores/vDedRed` | Deduções e reduções, com documentos e fornecedores | `GerarXMLDeducoes :1752`, `:1969-2174` |
| `tribMun/BM` | Benefício municipal | `GerarXMLBeneficioMunicipal :2213-2232` |
| `tribMun/exigSusp` | Exigibilidade suspensa | `GerarXMLExigibilidadeSuspensa :2233-2248` |

Fora do modelo da DPS também, por não serem usados: `cMotivoEmisTI`, `chNFSeRej` e `CAEPF`; em `IBSCBS`, `gRefNFSe`, `imovel`, `gReeRepRes` (produção), `bensMoveis` e `condominios` (NT 009); `vAjusteBC` (NT 009, substitui `vDedRed`).

Operações também fora: parâmetros municipais (`/parametrizacao`), DANFSe baixado da ADN (`/danfse`) e os outros eventos (análise fiscal, manifestação).
