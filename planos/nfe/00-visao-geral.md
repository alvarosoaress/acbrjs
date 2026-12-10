# NF-e no acbrjs: visão geral

Leia este arquivo no começo de **toda** sessão, junto com o da parte da vez.

Comando de cada sessão:

```
Leia planos/nfe/00-visao-geral.md e planos/nfe/NN-<nome>.md e execute a parte NN.
```

## Contexto

O `acbrjs` já emite CT-e OS (modelo 67). Este plano acrescenta a **NF-e modelo 55, layout 4.00**, portada do ACBrNFe em `<acbr>\Fontes\ACBrDFe\ACBrNFe`. As regras do `CLAUDE.md` da raiz valem aqui (ordem das tags, `tag()`/`grupo()`, `ErroDFe`, sintaxe apagável, `src/comum/` não conhece documento).

Cada parte cabe em uma sessão e termina com `npm test` e `npm run typecheck` verdes. Ao terminar, registre em `planos/nfe/PROGRESSO.md`.

## Escopo

| Entra | Fica fora |
|---|---|
| NF-e modelo 55, emissão normal (`tpEmis 1`) | NFC-e 65, QR Code, CSC |
| Mercadoria comum: prod, ICMS (normal, Simples, monofásico), IPI, PIS, COFINS, IBS/CBS/IS, totais, transporte, cobrança, pagamento | veicProd, med, arma, comb, DI/adi, NVE, detExport, rastro, II, ISSQN, exporta, cana, avulsa, agropecuario, defensivo |
| Status, autorização, consulta, cancelamento, carta de correção | Contingência (SVC, EPEC, FS-DA), consulta de cadastro |
| Inutilização, manifestação do destinatário, distribuição DF-e | Eventos de entrega, prorrogação, ator interessado, eventos da reforma |
| DANFE retrato A4 com paginação | DANFE paisagem, simplificado, de evento |

Grupo fora do escopo não entra no modelo nem no gerador. Não crie campo "para depois".

## Partes

**Ordem de execução:** 01 a 04 (prontas) → **I1 → I2** (importação por NSU, adiantada em 2026-11-12) → 05 e 06 → **12 e 13** (DANFE, adiantado em 2026-11-12) → 07 a 10 → 14. As partes I1 e I2 não dependem do gerador. Não existe parte 11: virou a I2.

| # | Arquivo | Entrega |
|---|---|---|
| 01 | `01-base.md` | XSD, `.ini`, endereços, subcaminho `acbrjs/nfe` |
| 02 | `02-gerador-cabecalho.md` | raiz, chave, ide, emit, dest, retirada, entrega, autXML |
| 03 | `03-gerador-item-icms.md` | det, prod, ICMS do regime normal |
| 04 | `04-gerador-tributos.md` | ICMS Simples e monofásico, IPI, PIS, COFINS |
| I1 | `I1-eventos-manifestacao.md` | evento da NF-e, manifestação do destinatário |
| I2 | `I2-distribuicao-dfe.md` | distribuição DF-e, leitura dos documentos, importação por NSU |
| 05 | `05-gerador-totais.md` | total, transp, cobr, pag, infAdic; igualdade com o ACBr |
| 06 | `06-reforma-tributaria.md` | IBS/CBS/IS |
| 07 | `07-assinatura-status.md` | assinatura, XSD, status do serviço |
| 08 | `08-autorizar.md` | envio, recibo, `nfeProc` |
| 09 | `09-consulta-eventos.md` | consulta, cancelamento, carta de correção |
| 10 | `10-inutilizacao.md` | inutilização |
| 12 | `12-danfe-pagina.md` | DANFE de uma página |
| 13 | `13-danfe-paginacao.md` | DANFE com várias páginas |
| 14 | `14-acabamento.md` | documentação e build |

## Decisões técnicas

| Assunto | Decisão |
|---|---|
| Local do código | `src/nfe/`, entrada `acbrjs/nfe`. **Não** reexportar em `src/index.ts`: os nomes dos serviços se repetem com os do CT-e |
| Testes | `test/nfe/*.test.ts`, dados em `test/nfe/apoio.ts`. O glob `test/**/*.test.ts` já os pega |
| Envio | Síncrono, 1 nota por lote (`indSinc=1`), sem zip. Se vier 103 com recibo, consultar o recibo |
| Atributos de `infNFe` | `Id` **antes** de `versao`. A raiz `<NFe xmlns="http://www.portalfiscal.inf.br/nfe">` não tem `versao` |
| Texto | `tag()` já tira acentos, igual ao padrão do ACBr (`RetirarAcentos = True`) |
| Chave | Sempre recalculada por `gerarChave` (`src/comum/util.ts`), com `modelo: 55`. Sem `cNF`, sorteia |
| Duplicidade (204/539) | O ACBr não trata. Vale a regra 8 do `CLAUDE.md`: consultar a chave antes de reenviar |
| Variáveis dos testes reais | Prefixo `NFE_` (`NFE_EMITIR`, `NFE_CANCELAR`, `NFE_CHAVE`, `NFE_UF`…). O certificado continua em `CTE_PFX` e `CTE_PFX_SENHA` |
| Certificado de testes | Só homologação (`tpAmb 2`), série **888**, `emit/CNPJ 11222333000181`, emitente em MG |
| Versão dos eventos | `envEvento` e `evento` são 1.00; a distribuição é 1.01; o resto é 4.00 |

## O que já existe e deve ser reaproveitado

| Preciso de | Já existe em |
|---|---|
| Ler o `.pfx` | `lerCertificado` em `src/comum/certificado.ts` |
| Assinar | `assinar(xml, elemento, cert)` em `src/comum/assinar.ts` |
| Montar tag e grupo | `tag`, `grupo`, `esc`, `lerTag` em `src/comum/xml.ts` |
| Chave, cDV, código aleatório, fuso, casas decimais | `gerarChave`, `modulo11`, `gerarCodigo`, `dataHoraUF`, `dec` em `src/comum/util.ts` |
| Endereço do serviço | `urlServico`, `lerChave` em `src/comum/servicos.ts` |
| Envelope SOAP e mTLS | `chamar`, `envelope` em `src/comum/soap.ts` (o tipo `Doc` já aceita `'nfe'`) |
| Validar XSD | `validarXSD(xml, 'nfe/<arquivo>.xsd')` em `src/comum/xsd.ts` |
| Erros | `ErroDFe` em `src/comum/erros.ts` |
| Validar CNPJ, CPF, município, chave | `cnpjValido`, `cpfValido`, `municipioValido`, `chaveValida` em `src/cte/avisos.ts:7-50` |
| Desenhar PDF, Code 128 | primitivas em `src/cte/dacteLayout.ts:44-226` |
| Certificado falso para teste | `pfxDeTeste` em `test/apoio.ts:76-90` |

Padrões a copiar do CT-e: `src/cte/gerar.ts` (uma função por grupo), `src/cte/autorizar.ts:45-70` (encadeamento do envio), `src/cte/cancelar.ts` (evento genérico + `det`), `src/cte/dacte.ts` (XML → dados → PDF).

## Onde olhar no ACBr

Base: `<acbr>\Fontes\ACBrDFe\`.

| Assunto | Arquivo |
|---|---|
| Gerador atual | `ACBrNFe\Base\ACBrNFe.XmlWriter.pas` (4209 linhas). **Não** use `PCNNFe\pcnNFeW.pas`: é legado e não tem a reforma |
| Modelo | `ACBrNFe\Base\ACBrNFe.Classes.pas` |
| IBS/CBS/IS | `ACBrDFe.RTC.XmlWriter.pas`, `ACBrDFe.RTC.Classes.pas` |
| Regras de omissão do `AddNode` | `ACBrXmlWriter.pas:243-465` |
| Chave e cNF | `ACBrDFeUtil.pas:184-237`; sequências proibidas em `:979-988` |
| Serviços | `ACBrNFe\ACBrNFeWebServices.pas` (4667 linhas) |
| Eventos | `ACBrNFe\Base\Servicos\ACBrNFe.EnvEvento.pas`, `ACBrNFe.EventoClass.pas` |
| Inutilização | `Comum\ACBrDFeComum.Inut.pas:137-203` |
| `nfeProc` | `Comum\ACBrDFeComum.Proc.pas:294-301` |
| Endereços | `ACBrNFe\ACBrNFeServicos.ini` (1394 linhas) |
| Leitura do `.ini` | `ACBrDFe.pas:456-594` |
| DANFE | `ACBrNFe\DANFE\NFe\Fortes\ACBrNFeDANFeRLRetrato.pas` + `.dfm`; paginação em `ACBrNFe\DANFE\NFe\FPDF\ACBrNFeDANFeFPDF.pas:2221-2493` |
| XSD | `<acbr>\Exemplos\ACBrDFe\Schemas\NFe\` (206 arquivos, 3.10 e 4.00 juntos) |
| XML de referência | `<acbr>\Testes\Recursos\Arquivos-Comparacao\NFeNFCe\XML\` |

Os números de linha foram levantados em 2026-11-12. Se o ACBr for atualizado, procure pelo nome do método.

## Regras de omissão do ACBr (valem para todo o gerador)

| No ACBr | No acbrjs |
|---|---|
| Ocorrência 0, valor vazio ou número 0 → tag omitida | `tag(nome, valor)` |
| Ocorrência 1, número 0 → sai `0.00` | `tag(nome, valor, OB2)` |
| Ocorrência 1, texto vazio → tag vazia + alerta | `tag()` obrigatório lança `ErroDFe` (desvio já registrado no CT-e) |
| `tcDe2` | 2 casas |
| `FormatoValor4ou2` (alíquotas) | 4 casas |
| `FormatoValor10ou4` (`vUnCom`, `vUnTrib`) | 10 casas |
| `qCom`, `qTrib` | 4 casas |
| `tcDe3` (`pesoL`, `pesoB`) | 3 casas |

## Riscos conhecidos

- **Os XML de referência não são saída testada do writer.** Nenhum teste do ACBr compara o que o writer gera com esses arquivos. Se o XML de referência e o `XmlWriter.pas` divergirem, vale o `.pas`; registre em Desvios.
- **Os `NFe-Completa-*` têm grupos fora do escopo.** A igualdade usa os `NFe-Simples-*`.
- **Credenciamento não verificado.** Não se sabe se o CNPJ de testes pode emitir NF-e em homologação de MG. A parte 07 (status) e a 08 (emissão) revelam.
- **`.env` versionado com a senha do certificado.** Fora deste plano; não grave a senha em nenhum arquivo novo.

## Nunca sem aprovação humana

- Enviar com `tpAmb: '1'`.
- Usar série diferente de 888 com o certificado de testes.
- Rodar `NFE_EMITIR=1`, `NFE_CANCELAR=1`, `NFE_INUTILIZAR=1`, `NFE_MANIFESTAR=1` ou `NFE_DISTRIBUICAO=1` em loop.
- Consultar a distribuição ou manifestar em produção: só leitura no primeiro caso, mas a aprovação vale para os dois.
- Editar à mão os XSD ou o `.ini` copiados.
