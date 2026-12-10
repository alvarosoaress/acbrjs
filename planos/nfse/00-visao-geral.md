# NFS-e Padrão Nacional no acbrjs: visão geral

Leia este arquivo no começo de **toda** sessão, junto com o da parte da vez.

Comando de cada sessão:

```
Leia planos/nfse/00-visao-geral.md e planos/nfse/NN-<nome>.md e execute a parte NN.
```

## Contexto

O `acbrjs` já emite CT-e OS, NF-e e BP-e TM. Este plano acrescenta a **NFS-e do Padrão Nacional**: o emitente manda a **DPS** (Declaração de Prestação de Serviço) assinada à **Sefin Nacional**, que devolve a **NFS-e** pronta. Layout **1.01**, namespace `http://www.sped.fazenda.gov.br/nfse`.

Portado do provedor `PadraoNacional` do ACBrNFSeX em `<acbr>\Fontes\ACBrDFe\ACBrNFSeX`. As regras do `CLAUDE.md` da raiz valem aqui.

**Só o Padrão Nacional, para sempre** (decisão do usuário, 2026-12-03). Nenhum outro provedor municipal entra, nem os que usam o mesmo XML com endereço próprio (Betha, EL, DSF, Pronim, ISSNet…). Não crie camada de "provedor", interface ou ponto de extensão para eles.

Diferenças grandes em relação aos outros documentos:

| Assunto | CT-e / NF-e / BP-e | NFS-e Padrão Nacional |
|---|---|---|
| Transporte | SOAP 1.2 | **REST + JSON**, mTLS com o mesmo certificado A1 |
| Envio | XML no envelope | `{"dpsXmlGZipB64": "<gzip+base64 da DPS>"}` |
| Quem gera o documento fiscal | o emitente (com chave) | a Sefin: o emitente manda a DPS, recebe a NFS-e |
| Endereços | `.ini` por UF | um só ambiente nacional, 2 hosts (Sefin e ADN) |
| Substituição | evento | nova DPS com o grupo `subst`; a Sefin registra o evento 105102 sozinha |

Cada parte cabe em uma sessão e termina com `npm test` e `npm run typecheck` verdes. Ao terminar, registre em `planos/nfse/PROGRESSO.md` (crie na parte 01).

## Escopo

| Entra | Fica fora |
|---|---|
| DPS 1.01, emissão normal | Outros provedores, layout 1.00 |
| infDPS: cabeçalho, `prest`, `toma` (endereço nacional e exterior), `serv` (`locPrest`, `cServ`, `infoCompl`), `valores` (`vServPrest`, `vDescCondIncond`, `trib`: `tribMun`, `tribFed`, `totTrib`), `subst`, `IBSCBS` | `interm`, `obra`, `atvEvento`, `comExt`, `lsadppu`, `explRod`, imóvel/locação (NT 009), `vDedRed` e documentos de dedução, `BM` (benefício municipal), `exigSusp`, `gItemPed` |
| Emitir (`POST /nfse`) | Parâmetros municipais (`/parametrizacao`) |
| Consultar NFS-e pela chave, consultar pela DPS, consultar eventos | Baixar o DANFSe da ADN (`/danfse`) |
| Cancelamento (evento 101101) | Outros eventos (análise fiscal, manifestação, 105104/105105…) |
| Substituição (DPS com `subst`) | |
| Distribuição por NSU na ADN | |
| DANFSe em PDF com pdfmake | |

Grupo fora do escopo não entra no modelo nem no gerador. Não crie campo "para depois". Se o usuário pedir um grupo de fora, ele entra em parte própria.

### Futuras implementações

Grupos da DPS fora do escopo (decisão do usuário em 2026-12-03). Ficam anotados para quando alguém precisar. Cada um vira uma parte própria: modelo, gerador, XSD, DANFSe se o grupo aparecer nele.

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

Operações também fora, pela mesma razão: parâmetros municipais (`/parametrizacao`), DANFSe baixado da ADN (`/danfse`) e os outros eventos (análise fiscal, manifestação).

**Sem teste real por ora** (decisão do usuário). O contrato é XSD + XML de referência + Sefin simulada. Os testes reais (`NFSE_*`) ficam escritos e desligados até haver certificado e emitente; ver §Riscos.

## Partes

| # | Arquivo | Entrega |
|---|---|---|
| 01 | `01-base.md` | XSD, endereços, transporte REST, subcaminho `acbrjs/nfse` |
| 02 | `02-gerador-dps.md` | modelo, `gerarDPS`, Id da DPS, XSD |
| 03 | `03-emitir.md` | assinatura, `emitir`, leitura do retorno e dos erros |
| 04 | `04-consultas.md` | consulta pela chave, pela DPS e dos eventos |
| 05 | `05-cancelamento-substituicao.md` | pedido de evento, cancelamento, substituição |
| 06 | `06-distribuicao.md` | distribuição por NSU na ADN |
| 07 | `07-danfse.md` | DANFSe em PDF |
| 08 | `08-acabamento.md` | documentação, build, testes reais desligados |

Ordem: 01 → 08. A 07 só depende da 01 (lê o XML da NFS-e da referência) e pode vir antes da 03.

## Decisões técnicas

| Assunto | Decisão |
|---|---|
| Local do código | `src/nfse/`, entrada `acbrjs/nfse`. Não reexportar em `src/index.ts` |
| Nomes | `gerarDPS`, `emitir`, `consultar`, `consultarDPS`, `consultarEventos`, `cancelar`, `distribuicaoDFe`, `gerarDANFSe` |
| Endereços | **Sem `.ini`.** O `ACBrNFSeXServicos.ini` tem 36 mil linhas e só a seção `[PadraoNacional]` (linhas 402-419) importa. As URLs base ficam numa constante em `src/nfse/servicos.ts`, com a linha do `.ini` de origem. Desvio registrado |
| Transporte | `src/comum/rest.ts`: HTTPS com mTLS, JSON, mesma lista de raízes (`CAS`) e a mesma fila por certificado (`comVagaDoCertificado`) de `soap.ts`. Sem nome de documento (regra 14) |
| Compactação | Envio: `gzipSync` + base64 (`GZipCompress` do ACBr). Retorno: `gunzipSync` do base64 (`DeCompress`) |
| Assinatura | `assinar(xml, 'infDPS', cert)` sem mudança: o ACBr usa o padrão do `ACBrDFeSSL` (RSA-SHA1, C14N 1.0, `ACBrDFeSSL.pas:471-472`), igual ao CT-e. `<Signature>` é o último filho de `<DPS>` |
| Id da DPS | `DPS` + cMun (7) + tpInsc (1: CPF, 2: CNPJ) + CNPJ/CPF (14, zeros à esquerda) + série (5) + nDPS (15) = 45 caracteres (`GerarChaveDPS`, `GravarXml.pas:232-256`). Recalculado sempre, como a chave nos outros documentos |
| Chave da NFS-e | 50 dígitos, vem da Sefin. Nunca é calculada aqui |
| XSD | Duas pastas: `schemas/nfse/` (produção) e `schemas/nfse/homologacao/`. `tiposComplexos` e `tiposSimples` da homologação já trazem mudanças que a produção ainda não tem. Valida com a do `tpAmb`, como o `GetSchemaPath` do ACBr (`Provider.pas:1573-1581`) |
| Rejeição | Resposta com `erros` é **resultado** (`{ autorizado: false, erros }`), como a rejeição da SEFAZ. HTTP 5xx, corpo que não é JSON, tempo e conexão lançam `ErroDFe` |
| Reenvio | Após `tempo` ou `conexao` em `emitir`, consulte a DPS (`consultarDPS(id)`) antes de reenviar: a NFS-e pode ter sido gerada. Mesma regra 8 do CT-e |
| Texto | `tag()` já tira acentos. Conferir na parte 02 se a Sefin aceita acento (o XML de exemplo tem `RAZÃO SOCIAL`): se aceitar, o ACBr manda com acento? Decidir e registrar |
| Variáveis dos testes reais | Prefixo `NFSE_` (`NFSE_EMITIR`, `NFSE_CANCELAR`, `NFSE_CHAVE`, `NFSE_PFX`, `NFSE_PFX_SENHA`, `NFSE_CMUN`, `NFSE_IM`). Desligados até haver certificado |

## Referências no ACBr

Raiz: `<acbr>\Fontes\ACBrDFe\ACBrNFSeX`.

| O quê | Onde |
|---|---|
| Endereços | `ACBrNFSeXServicos.ini:402-419` |
| Provedor (config, envio, retorno) | `Provedores\PadraoNacional.Provider.pas` (1776 linhas). Config `:151-221` |
| Writer da DPS | `Provedores\PadraoNacional.GravarXml.pas`. `GerarXMLDPS :479`, `GerarXMLInfDps :670`, `GerarXml :2399` |
| Reader (NFS-e, DPS, eventos) | `Provedores\PadraoNacional.LerXml.pas` (2786 linhas) |
| Modelo | `Base\ACBrNFSeXClass.pas` (`TNFSe :2634`) |
| Conversões (enums ↔ texto) | `Base\ACBrNFSeXConversao.pas` |
| Envio: JSON, gzip, base64 | `Provider.pas:1540-1571` |
| Erros e alertas do JSON | `Provider.pas:259-336` |
| DANFSe | `DANFSE\FPDF\ACBr.DANFSeX.FPDFPadraoNacional.pas` (1730 linhas) |
| XSD | `<acbr>\Exemplos\ACBrDFe\Schemas\NFSe\PadraoNacional\1.01\` (+ `Homologacao\`, `Producao\`) |
| NFS-e de exemplo (com a DPS dentro) | `<acbr>\Testes\Recursos\NFSe\Provedores\PadraoNacional\PadraoNacional_01-nfse.xml` (versão 1.00) |
| Testes do ACBr | `<acbr>\Testes\FPCUnit\ACBrNFSeX\ACBrNFSeXProvedorPadraoNacionalTests.pas` |

## O que já existe e deve ser reaproveitado

| Preciso de | Já existe em |
|---|---|
| `.pfx`, assinatura, tag/grupo | `src/comum/certificado.ts`, `assinar.ts`, `xml.ts` |
| `modulo11`, fuso, casas decimais, regras do Simples | `src/comum/util.ts` |
| mTLS, raízes, fila por certificado | `src/comum/soap.ts` (extrair o que o REST também usa) |
| XSD | `validarXSD(xml, 'nfse/<arquivo>.xsd')` em `src/comum/xsd.ts` |
| gzip + base64 | `src/cte/autorizar.ts`, `src/bpe/autorizar.ts` |
| IBS/CBS | `src/cte/gerar.ts`, `src/nfe/` (conferir se o grupo da DPS tem a mesma forma; provavelmente não) |
| Distribuição por NSU (forma da API, controle de `ultNSU`) | `src/nfe/distribuicao.ts` |
| PDF, QR Code, leitura de XML, worker thread | `src/comum/pdf.ts`, `pdfDados.ts`, `threads.ts`, `src/bpe/dabpe*.ts` |
| Servidor simulado nos testes | `simularSefaz` em `test/nfe/apoio.ts` (adaptar para JSON) |

## Riscos

- **Sem teste real.** Nada aqui foi enviado à Sefin. O XSD não pega regra de negócio (código de tributação nacional inválido, município não conveniado, IM não cadastrada). A primeira emissão real vai trazer rejeições que os testes não viram.
- **Certificado e emitente:** o município do CNPJ de testes é mapeado pelo ACBr para o provedor IPM, não para o Padrão Nacional. Não foi confirmado se a produção restrita aceita emitente de município não aderente. Antes do primeiro teste real, pergunte ao usuário qual certificado usar.
- **Formato exato do retorno:** o ACBr aceita `idDps` e `idDPS`, `Codigo` e `codigo` (`Provider.pas:259-336`, `:398-502`). A Sefin não é consistente; leia sem diferenciar maiúsculas.
- **Distribuição:** o ACBr decodifica o `ArquivoXml` em base64 duas vezes em um caso (`Provider.pas:964`). Entender quando antes de portar.
- **Limite de consumo da ADN:** não documentado aqui. Trate como a NF-e (656): nada de consulta em loop.
