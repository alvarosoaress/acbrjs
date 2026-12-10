# BP-e TM no acbrjs: visão geral

Leia este arquivo no começo de **toda** sessão, junto com o da parte da vez.

Comando de cada sessão:

```
Leia planos/bpetm/00-visao-geral.md e planos/bpetm/NN-<nome>.md e execute a parte NN.
```

## Contexto

O `acbrjs` já emite CT-e OS e NF-e. Este plano acrescenta o **BP-e TM** (Bilhete de Passagem Eletrônico para Transporte Metropolitano): modelo 63, layout 1.00, raiz `<BPeTM>`, `ide/tpBPe = 4`. É um resumo por equipamento (roleta): cada `detBPeTM` traz as viagens (`det`) com contadores, passageiros e valores. Não tem passageiro, poltrona nem pagamento.

Portado do ACBrBPe em `<acbr>\Fontes\ACBrDFe\ACBrBPe`. O BP-e comum (`<BPe>`, tpBPe 0 e 3) **não** entra. As regras do `CLAUDE.md` da raiz valem aqui.

Cada parte cabe em uma sessão e termina com `npm test` e `npm run typecheck` verdes. Ao terminar, registre em `planos/bpetm/PROGRESSO.md` (crie na parte 01).

## Escopo

| Entra | Fica fora |
|---|---|
| BP-e TM, emissão normal (`tpEmis 1`) | BP-e comum e BP-e TA, contingência (`dhCont`/`xJust`) |
| ide, emit, detBPeTM, det, ICMS (00, 20, 45, 90, SN), IBS/CBS, Comp, total, autXML, infAdic, infRespTec | `pgtoVinc`, `gCompraGov` (o XSD aceita; o ACBr não gera no TM ou não foi confirmado) |
| Status, autorização, consulta, cancelamento (110111) | Não embarque, alteração de poltrona, excesso de bagagem, vínculo de pagamento, substituição, distribuição |
| DABPe TM em PDF, layout próprio | DABPe de evento, DABPe do BP-e comum |
| | Rota na camada de regras do cliente (é da camada, não deste plano) |

Grupo fora do escopo não entra no modelo nem no gerador. Não crie campo "para depois".

## Partes

| # | Arquivo | Entrega |
|---|---|---|
| 01 | `01-base.md` | XSD, `.ini`, `Modelo`/`Doc` no comum, subcaminho `acbrjs/bpe` |
| 02 | `02-gerador.md` | modelo, `gerarBPeTM`, chave, XSD |
| 03 | `03-assinatura-status-autorizar.md` | assinatura, status, autorização, `bpeTMProc` |
| 04 | `04-consulta-cancelamento.md` | consulta, evento base, cancelamento |
| 05 | `05-dabpe.md` | DABPe TM em PDF |
| 06 | `06-acabamento.md` | documentação e build |

Ordem: 01 → 06. A 05 só depende da 02 (lê XML) e pode vir antes da 03.

## Decisões técnicas

| Assunto | Decisão |
|---|---|
| Local do código | `src/bpe/`, entrada `acbrjs/bpe`. Não reexportar em `src/index.ts` |
| Nomes | Funções só do TM levam `TM` (`gerarBPeTM`, `autorizarTM`, `gerarDABPeTM`). Status, consulta e cancelamento valem para qualquer BP-e e ficam sem sufixo |
| Envio | Síncrono, 1 BP-e por mensagem, `<BPeTM>` assinado com gzip + base64 (como o CT-e OS). Limite de 500 KB depois do base64 |
| Serviço de autorização | `BPeRecepcaoTM`, ação `bpeRecepcaoTM`, chave do `.ini` `BPeRecepcaoTM_1.00` |
| Seções do `.ini` | `BPeTM_<UF>_<P|H>` só tem `Usar=BPe_<UF>_*`. Status, consulta e evento caem nas URLs do BP-e |
| Assinatura | Elemento `infBPe`, `Id="BPe"+chave`. `<Signature>` é o último filho de `<BPeTM>` |
| QR Code | **Não vai no XML**: o `TBPeTM` do XSD não tem `infBPeSupl`. O DABPe monta a URL como o `GetURLQRCode` do ACBr: `URL-QRCode` da seção `BPe_<UF>` + `?chBPe=<chave>&tpAmb=<tpAmb>` |
| Documento final | `bpeTMProc` (`BPeTM` + `protBPe`), como pede `procBPeTM_v1.00.xsd`. O writer do ACBr usa `BPeProc`, o webservice usa `bpeTMProc`: seguimos o XSD |
| IBS/CBS | `gIBSCBS` só sai com CST **200**, regra do ACBr (`ACBrDFe.RTC.XmlWriter.pas:316-323`), mantida a pedido do usuário. Outro CST descarta o grupo sem erro |
| Contrato do gerador | Não existe XML de BP-e TM no ACBr. O contrato é: passar no XSD e bater com um XML de referência montado à mão a partir do demo do ACBr (`Frm_ACBrBPe.pas:785-963`, `AlimentarBPeTM`), conferido tag a tag com o writer |
| Variáveis dos testes reais | Prefixo `BPE_` (`BPE_EMITIR`, `BPE_CANCELAR`, `BPE_CHAVE`, `BPE_NPROT`, `BPE_UF`). O certificado continua em `CTE_PFX` e `CTE_PFX_SENHA` |
| Certificado de testes | Só homologação (`tpAmb 2`), série **888**, `emit/CNPJ` do titular do certificado, emitente em MG |

## Referências no ACBr

| O quê | Onde |
|---|---|
| Tipos e códigos (`tbBPeTM = '4'`, modelo 63) | `Base\ACBrBPeConversao.pas:78-87, 376-383, 752-763` |
| Writer: raiz e `infBPe` | `Base\ACBrBPeXmlWriter.pas:229-394` (ramo TM em 344-353) |
| Writer: `ide` (dCompet, CFOP) | `Base\ACBrBPeXmlWriter.pas:396-485` |
| Writer: `detBPeTM`, `det`, `imp`, `ICMS`, `Comp`, `total` | `Base\ACBrBPeXmlWriter.pas:1167-1448` |
| IBS/CBS | `Fontes\ACBrDFe\ACBrDFe.RTC.XmlWriter.pas:251-333` |
| Modelo (classes) | `Base\ACBrBPeClass.pas:94-211, 271, 322-374, 660-679` |
| Demo que monta um TM completo | `<acbr>\Exemplos\ACBrDFe\ACBrBPe\Delphi\Frm_ACBrBPe.pas:785-963` |
| Assinatura | `ACBrBPeBilhetes.pas:292-295` |
| Autorização (gzip, SOAPAction, retorno) | `ACBrBPeWebServices.pas:579-773` |
| Status / consulta / evento | `ACBrBPeWebServices.pas:419-423`, `904-957`, `1368-1415` |
| Evento (XML) | `Base\Servicos\ACBrBPeEnvEvento.pas:260-290` |
| QR Code | `ACBrBPe.pas:374-400` |
| `.ini` | `ACBrBPeServicos.ini` (MG: linhas 60-80; `BPeTM_*`: 303-495) |
| XSD | `<acbr>\Exemplos\ACBrDFe\Schemas\BPe\` (30 arquivos; `TBPeTM` em `bpeTiposBasico_v1.00.xsd:1146-1800`) |

## Onde o ACBr e o XSD divergem (decidir na parte 02)

| Ponto | ACBr | XSD |
|---|---|---|
| `idEqpCont` (atributo de `detBPeTM`) e `nViagem` (de `det`) | omite se zero | obrigatórios |
| `ide/modal` | conferir se o writer gera no TM | obrigatório |
| `infAdFisco` do item | dentro do grupo `ICMS` | irmão de `ICMS` dentro de `imp` |
| Raiz do documento final | `BPeProc` no writer | `bpeTMProc` |

Regra: o XSD vence, porque a SEFAZ rejeita por schema. Cada desvio vai para `PROGRESSO.md` §Desvios.

## O que já existe e deve ser reaproveitado

| Preciso de | Já existe em |
|---|---|
| `.pfx`, assinatura, tag/grupo | `src/comum/certificado.ts`, `assinar.ts`, `xml.ts` |
| Chave, cDV, código aleatório, fuso, casas | `gerarChave`, `modulo11`, `gerarCodigo`, `dataHoraUF`, `dec` em `src/comum/util.ts` |
| Endereço do serviço e `URL-QRCode` | `urlServico`, `lerChave` em `src/comum/servicos.ts` |
| SOAP + mTLS | `chamar` em `src/comum/soap.ts` |
| XSD | `validarXSD(xml, 'bpe/<arquivo>.xsd')` em `src/comum/xsd.ts` |
| gzip + base64 do envio | `src/cte/autorizar.ts` |
| Evento base (montar, assinar, enviar, ler) | `src/cte/` e `src/nfe/evento.ts` como modelo |
| ICMS do CT-e (mesmos CST) e IBS/CBS | `src/cte/gerar.ts` |
| PDF, QR Code, leitura de XML | `src/comum/pdf.ts`, `src/comum/pdfDados.ts`, `src/cte/dacte*.ts` |
| SEFAZ simulada nos testes | `simularSefaz` em `test/nfe/apoio.ts` |

## Riscos

- **Credenciamento:** não foi confirmado que o CNPJ de testes está credenciado para BP-e em MG. Se a autorização devolver rejeição de credenciamento, pare e pergunte ao usuário.
- **Cabeçalho SOAP:** o ACBr BPe gera `<versaoDados>` (`ACBrBPeWebServices.pas:371-379`); o nosso envelope não tem header. A parte 01 confere se o BP-e exige `bpeCabecMsg`.
- **SOAPAction:** MG e GO exigem `…/BPeRecepcaoTM/bpeRecepcaoTM`; as outras UFs usam só o serviço (`ACBrBPeWebServices.pas:640-646`).
- **Retorno:** o ACBr aceita `bpeResultMsg`, `bpeRecepcaoResult`, `bpeResultTMMsg` e `bpeRecepcaoTMResult`. O regex de `extrairResultado` não pega `bpeResultTMMsg`.
- **URLs sem TM:** UFs que caem em `BPe_SVAN_*`, `BPe_AN_*` ou `SVC-*` não têm `BPeRecepcaoTM`. Erro de `.ini` é o comportamento certo; não invente URL.
