# Contingência: progresso

Plano em [`00-visao-geral.md`](00-visao-geral.md).

## Partes

| Parte | Estado | Entregou |
|---|---|---|
| 1 Comum | Pronta | `Autorizador` com os SVC, `autorizadorDaChave`, `assinarTexto` (`sign`), `chaveContingencia`, `contingencia` (`dhCont` + `xJust`) |
| 2 CT-e OS | Pronta, offline sem autorização real | `tpEmis` 2, 7 e 8; `gerarAssinado`; `autorizar` com XML assinado; `svc` em consulta, cancelamento e CC-e; status no SVC; DACTE offline |
| 3 BP-e TM | Pronta, sem teste real | `tpEmis` 2; `autorizarTM` com XML assinado; DABPe com `sign` e as faixas de contingência |
| 4 NF-e SVC, FS-IA, FS-DA | Pronta | `tpEmis` 2, 5, 6 e 7; recibo no SVC; `svc` nos eventos; DANFE com aviso, linha de entrada e 2º código de barras nos dois leiautes |
| 5 NF-e EPEC | Pronta | XSD do EPEC copiados do ACBr; `enviarEPEC`/`gerarEPEC`; `dhRegEvento` no retorno do evento; DANFE com `epec` |
| 6 Reais e docs | Pronta, com as pendências abaixo | Testes com `CTE_CONTINGENCIA`, `NFE_CONTINGENCIA`, `BPE_CONTINGENCIA`; README, `CLAUDE.md` |

## Documentos emitidos em homologação (MG, série 888, 2026-12-10)

| Caso | Resultado |
|---|---|
| NF-e FS-DA (5), transmitida depois à UF | 100 |
| NF-e EPEC (4): evento no AN, depois a nota na UF | Evento 136; nota 100 |
| NF-e SVC-AN (6) | Status 107; nota 100 |
| CT-e OS SVC-SP (8) | Status 114 (SVC-SP desabilitado para MG). O envio com `dhCont`/`xJust` voltou 586, o que levou à regra do desvio 1 |
| CT-e OS offline (2) | Não autorizado; ver pendências |
| BP-e TM offline (2) | Não rodado: o `.env` não tem o cadastro do BP-e (`BPE_*`) |

Chaves e protocolos ficam em `saida/`, fora do git.

## Desvios do ACBr

1. **`dhCont` e `xJust` conferidos.** O ACBr não confere. Aqui são obrigatórios em contingência e proibidos fora dela, com `xJust` de 15 a 256 caracteres. No CT-e OS só entram no offline (2), como no writer do ACBr: no SVC a SEFAZ rejeita com 586.
2. **O `tpEmis` escolhe o servidor da autorização.** O ACBr usa a forma de emissão configurada no componente.
3. **Consulta, eventos e status ficam na UF**, com `svc` opcional. O ACBr manda ao SVC enquanto a configuração estiver em SVC. Os eventos no SVC mantêm o `cOrgao` da UF, como o ACBr.
4. **`autorizar` aceita o XML assinado.** No ACBr, a nota carregada é reenviada; aqui o objeto geraria outra chave. Com string, `avisos` vem vazio.
5. **DANFE da reforma sem o 2º código de barras.** É como o `TfrlDANFeRLRetratoRTC`: só o texto "DADOS DA NF-E" com a chave de contingência.
6. **EPEC tirado do XML da nota.** O ACBr pede os campos à parte; aqui saem da NF-e assinada, para baterem com a nota transmitida depois.
7. **Página 1 do DANFE com margem negativa** quando a faixa e o aviso passam da altura do canhoto e do emitente; o bloco do destinatário fica no mesmo lugar.

## Pendências

- **CT-e OS offline em MG homologação.** Com o `sign` (RSA-SHA1 da chave, base64, como o ACBr), a SEFAZ-MG devolve `cteRecepcaoOSResult` vazio depois de ~11 s e o CT-e não fica na base (217). Sem `sign`, 853; com SHA-256, 855 (então o SHA-1 passa na conferência); com o `sign` URL-codificado, 999. Repetir em outro dia antes de concluir que é da SEFAZ.
- **SVC do CT-e** sem autorização real: depende de a SEFAZ ativar o SVC-SP para MG.
- **BP-e TM offline** sem teste real: falta `BPE_IE`, `BPE_TAR`, `BPE_CMUN`, `BPE_XMUN` e `BPE_CEP` no `.env`.
- **PDF de contingência** (`saida/dacte-contingencia-offline.pdf`, `dabpe-contingencia-offline.pdf`, `danfe-contingencia-*.pdf`) ainda não aprovados no olho.
