# Parte 08: eventos de entrega do CT-e

**Objetivo:** comprovante de entrega (110180) e insucesso na entrega (110190) do CT-e modelo 57, com os cancelamentos (110181, 110191) e o cálculo do hash da imagem.

**Pré-requisito:** partes 01 e 02 prontas em `planos/cte/PROGRESSO.md` (`src/cte/evento.ts` e os XSD base em `schemas/cte/`). O teste real usa um CT-e já autorizado (`CTE_CHAVE`, `CTE_NPROT`), não depende do código da parte 06.

## Ler antes

- `planos/cte/00-visao-geral.md`: §Eventos, §Critério de pronto (falha externa), §Testes reais
- `src/cte/evento.ts` (parte 01; hoje `src/cte/cancelar.ts:37-93`): `gerarEvento`, `enviarEvento`, `lerRetornoEvento`, `RetornoEvento`
- `src/cte/cancelar.ts` (parte 01): `PedidoCancelamento` e `gerarEventoCancelamento`, o molde de cada função desta parte
- `src/comum/util.ts`: `dataHoraUF`, `ufDoCodigo`, `dec`, `limparTexto`; `src/comum/xml.ts`: `tag`, `grupo`
- `test/CLAUDE.md`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\Base\Servicos\ACBrCTe.EnvEvento.pas`:

| Linhas | O quê |
|---|---|
| 634-680 | `evCECTe`: `descEvento`, `nProt`, `dhEntrega`, `nDoc`, `xNome`, `latitude`, `longitude`, `hashEntrega`, `dhHashEntrega`, `infEntrega` |
| 682-699 | `infEntrega/chNFe` (alerta acima de 2000) |
| 701-713 | `evCancCECTe`: `descEvento`, `nProt`, `nProtCE` |
| 715-765 | `evIECTe`: `dhTentativaEntrega`, `nTentativa`, `tpMotivo`, `xJustMotivo` (só com `tpMotivo` 4), `latitude`, `longitude`, `hashTentativaEntrega`, `dhHashTentativaEntrega`, `infEntrega` |
| 767-780 | `evCancIECTe`: `nProt`, `nProtIE` |
| 782-847 | `infEvento`: o autor vem de `InfEvento.CNPJ`; vazio, sai o da chave |

- `ACBrCTeWebServices.pas:3111-3117`: os quatro eventos vão à UF da chave (`LayCTeEvento`, chave `RecepcaoEvento` do `.ini`).
- `ACBrCTe.EventoClass.pas:510-560`: `descEvento` sem acento ("Comprovante de Entrega do CT-e", "Insucesso na Entrega do CT-e", "Cancelamento do Comprovante de Entrega do CT-e", "Cancelamento do Insucesso de Entrega do CT-e").
- `<acbr>\Fontes\ACBrDFe\ACBrDFeUtil.pas:590-602`: `CalcularHashDados` = base64(SHA-1(chave + base64(bytes do arquivo))), 28 caracteres. Demo: `Frm_ACBrCTe.pas:2540-2589` (comprovante), `:3300-3350` (insucesso).
- XSD (copiar de `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\` para `schemas/cte/`, sem alterar): `evCECTe_v4.00.xsd`, `evCancCECTe_v4.00.xsd`, `evIECTe_v4.00.xsd`, `evCancIECTe_v4.00.xsd`. `TLatitude`/`TLongitude` (6 casas fixas) estão em `tiposGeralCTe_v4.00.xsd:595-610`.

**Modelo 67:** o XSD não distingue modelo (`tpEvento` é `[0-9]{6}`) e o ACBr não confere. O MOC do OS não está no repositório, e `infEntrega` aponta NF-e, que o OS não tem. **Só o 57**: nada é reexportado em `acbrjs/cteos`.

## Interfaces

- **Consome:** `gerarEvento(chave, tpAmb, tpEvento, nSeq, det, dhEvento?)`, `enviarEvento(xml, chave, tpAmb, cert, timeoutMs?, svc?)`, `type RetornoEvento` (`src/cte/evento.ts`); `dataHoraUF(d, uf)`, `ufDoCodigo`, `dec`, `limparTexto`; `tag`, `grupo`, `esc`; `test/cte/apoio.ts` (`REF`).
- **Produz:**
  - `src/cte/evento.ts` (acrescenta): `interface PedidoEvento { chave: string; tpAmb: '1' | '2'; nSeqEvento?: number; dhEvento?: Date; svc?: boolean }` (base dos pedidos das partes 08 a 10); `textoEvento(nome: string, v: string, min: number, max: number): string` (limpa com `limparTexto` e lança `ErroDFe('validacao', '<nome> deve ter de <min> a <max> caracteres')`); `protocolo(nome: string, v: string): string` (15 dígitos)
  - `src/cte/entrega.ts`:
    - `interface PedidoComprovanteEntrega extends PedidoEvento { nProt; dhEntrega: Date; nDoc: string; xNome: string; latitude?: number; longitude?: number; hashEntrega: string; dhHashEntrega: Date; infEntrega?: string[]; ufEntrega?: UF }`, `gerarEventoComprovanteEntrega(p): string` (sem assinatura), `comprovanteEntrega(p, cert, timeoutMs?): Promise<RetornoEvento>`
    - `interface PedidoCancelamentoComprovante extends PedidoEvento { nProt; nProtCE }`, `gerarEventoCancelamentoComprovante`, `cancelarComprovanteEntrega(p, cert, timeoutMs?)`
    - `interface PedidoInsucessoEntrega extends PedidoEvento { nProt; dhTentativaEntrega: Date; nTentativa?: number; tpMotivo: '1' | '2' | '3' | '4'; xJustMotivo?: string; latitude?; longitude?; hashTentativaEntrega?: string; dhHashTentativaEntrega?: Date; infEntrega?: string[]; ufEntrega?: UF }` (`tpMotivo`: 1 não encontrado, 2 recusa, 3 inexistente, 4 outro), `gerarEventoInsucessoEntrega`, `insucessoEntrega`
    - `interface PedidoCancelamentoInsucesso extends PedidoEvento { nProt; nProtIE }`, `gerarEventoCancelamentoInsucesso`, `cancelarInsucessoEntrega`
    - `hashEntrega(chave: string, arquivo: Uint8Array): string`

## Entregas

1. **Copiar os 4 XSD** e acrescentar as linhas em `schemas/CLAUDE.md`.
2. **`PedidoEvento`, `textoEvento`, `protocolo`** em `evento.ts`, sem mexer no que a parte 01 deixou.
3. **`src/cte/entrega.ts`**, tags com `tag()`/`grupo()`, na ordem do XSD (a mesma do ACBr, que numera `EP05` antes de `EP04` mas escreve na ordem acima). Regras:
   - `nProt`, `nProtCE`, `nProtIE`: 15 dígitos (`protocolo`). `nDoc` 2 a 20 e `xNome` 2 a 60 (`textoEvento`). `xJustMotivo` 15 a 256, só sai com `tpMotivo` `'4'` (o ACBr também só escreve com ele; o limite é o do XSD, não o 25-250 do ACBr).
   - `latitude`/`longitude`: o número vira texto com `toFixed(6)` **antes** de `tag()` (`tag()` descartaria o `0`); fora de ±90 e ±180 → `ErroDFe('validacao')`. Opcionais.
   - `dhEntrega`, `dhHashEntrega`, `dhTentativaEntrega`, `dhHashTentativaEntrega`: `dataHoraUF(d, ufEntrega ?? UF da chave)`. O ACBr usa a UF do `detEvento`, que a demo não preenche.
   - `hashEntrega` 28 caracteres base64. No insucesso, `hashTentativaEntrega` e `dhHashTentativaEntrega` saem juntos ou nenhum (um sem o outro → `ErroDFe`).
   - `infEntrega`: cada `chNFe` com 44 dígitos, no máximo 2000.
   - `nTentativa`: 1 a 999, sai com 3 dígitos (`[0-9]{3}`).
   - Tipos: 110180 (`evCECTe`), 110181 (`evCancCECTe`), 110190 (`evIECTe`), 110191 (`evCancIECTe`); `nSeqEvento` padrão 1; envio por `enviarEvento(…, p.svc)`.
4. **`hashEntrega(chave, arquivo)`** = `createHash('sha1').update(chave + Buffer.from(arquivo).toString('base64')).digest('base64')`.
5. **`src/cte/index.ts`:** exporte as oito funções, `hashEntrega` e os tipos dos pedidos.
6. **Desvios** em `planos/cte/PROGRESSO.md`: `ufEntrega`; `xJustMotivo` pelo XSD; `hash`/`dhHash` do insucesso em par.

## Testes

`test/cte/entrega.test.ts`, certificado `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'))`, `CHAVE = chaveDoXML(REF)`, `NFE = '35240111222333000181550010000000011000000015'`, `PROT = '135240000000001'`:

- `evCECTe na ordem do XSD, assinado, passa no XSD`: com `dhEntrega 2026-12-10T13:30:00Z`, `nDoc '12345678'`, `xNome 'Maria da Silva'`, `latitude -19.9191`, `longitude -43.9386`, `hashEntrega(CHAVE, Buffer.from('imagem'))`, `infEntrega [NFE]`. O texto contém, nessa ordem, `<descEvento>Comprovante de Entrega do CT-e</descEvento><nProt>135240000000001</nProt><dhEntrega>` … `<latitude>-19.919100</latitude><longitude>-43.938600</longitude><hashEntrega>` … `<infEntrega><chNFe>${NFE}</chNFe></infEntrega>`, o `Id` é `ID110180${CHAVE}001`, e `<CNPJ>` é o da chave. O evento assinado passa em `cte/eventoCTe_v4.00.xsd` e o `<evCECTe>` com `xmlns` passa em `cte/evCECTe_v4.00.xsd`.
- `latitude zero não some`: `latitude: 0` → `<latitude>0.000000</latitude>`; `latitude: 91` → `ErroDFe`.
- `hashEntrega`: igual à conta independente com `createHash`, tem 28 caracteres, e o `hashEntrega` do XSD aceita.
- `evCancCECTe`, `evIECTe` e `evCancIECTe` passam no XSD respectivo: ids `ID110181…`, `ID110191…`, `ID110190…`; `<nProtCE>`, `<nProtIE>`; insucesso com `tpMotivo '4'` e `xJustMotivo` de 20 caracteres leva `<xJustMotivo>` depois de `<tpMotivo>4</tpMotivo>`; com `'1'`, o `xJustMotivo` informado **não** sai; `nTentativa: 2` sai `<nTentativa>002</nTentativa>`.
- `recusas`: `nProt` com 14 dígitos, `xNome` de 1 caractere, `xJustMotivo` de 14 com `tpMotivo '4'`, `hashTentativaEntrega` sem `dhHashTentativaEntrega`, `infEntrega` com chave de 43 dígitos → `ErroDFe` `tipo 'validacao'`, e `simularSefaz` não recebe pedido.
- `comprovanteEntrega vai ao RecepcaoEvento da UF da chave`: `simularSefaz(retEventoCTe 135)` → `pedidos[0].url === urlServico('CTe', ufDoCodigo(cUF da chave), '2', 'RecepcaoEvento')`; `soapAction` termina em `CTeRecepcaoEventoV4/cteRecepcaoEvento"`; `sucesso: true`; `xmlProc` em `cte/procEventoCTe_v4.00.xsd`. Idem para as outras três funções, mudando só o `tpEvento` do corpo.

**Real**, `{ skip: process.env.CTE_EVENTOS_ENTREGA !== '1' }`, com `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_CHAVE` e `CTE_NPROT` (um CT-e 57 autorizado em homologação, série 888): `comprovanteEntrega` → `cancelarComprovanteEntrega` (com o `nProt` do evento) → `insucessoEntrega` → `cancelarInsucessoEntrega`. Afirme `tpAmb === '2'` e `serie === 888` (posições 23-25 da chave), imprima `cStat`, `xMotivo`, `nProt` e o `xmlRetorno` se falhar, e grave o `procEventoCTe` em `saida/`. Afirma `cStat > 0` em cada passo. A SEFAZ pode recusar insucesso depois de comprovante: vira pendência (00 §Critério de pronto).

```bash
CTE_EVENTOS_ENTREGA=1 node --env-file=.env --test test/cte/entrega.test.ts
```

Uma execução, nunca em loop. Cada passo cancela o anterior, e o CT-e não é cancelado, então a chave pode ser a de `saida/reservadas.txt`.

## Passos

- [ ] Copiar os 4 XSD e atualizar `schemas/CLAUDE.md`.
- [ ] Escrever `test/cte/entrega.test.ts` (sem o real).
- [ ] `node --test test/cte/entrega.test.ts`: falha (falta `entrega.ts`).
- [ ] `PedidoEvento`, `textoEvento` e `protocolo` em `evento.ts`; depois `src/cte/entrega.ts`.
- [ ] Rodar o teste e ver passar; `npm test` e `npm run typecheck` verdes (contrato do OS inclusive).
- [ ] Escrever o teste real e rodá-lo uma vez, com o usuário ciente.
- [ ] Registrar em `planos/cte/PROGRESSO.md`: parte 08, protocolos, pendências e os desvios de Entregas 6.
- [ ] `git add schemas/cte/ev*.xsd schemas/CLAUDE.md src/cte/evento.ts src/cte/entrega.ts src/cte/index.ts test/cte/entrega.test.ts planos/cte/PROGRESSO.md`; `git diff --cached` sem chave, protocolo ou CNPJ reais; commit `feat(cte): eventos de entrega do modelo 57`.

## Fora desta parte

Reexportar em `acbrjs/cteos`; ler a imagem do disco (quem chama passa os bytes); rotas HTTP de evento; PDF do evento (parte 15).

## Critério de pronto

`npm test` e `npm run typecheck` verdes, contrato do OS verde. Os quatro XML de evento passam no XSD respectivo. O real rodado uma vez, com `cStat`/`nProt` ou a pendência (e o `cStat`/`xMotivo` recebido) em `PROGRESSO.md`.
