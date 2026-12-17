# Parte 12: distribuição DF-e e consulta de cadastro

**Objetivo:** importar CT-e e eventos por NSU ou por chave no Ambiente Nacional (`distribuicaoDFe`) e consultar o cadastro de contribuintes por UF (`consultarCadastro`). O que é genérico na distribuição da NF-e sobe para `src/comum/`.

**Pré-requisito:** parte 01 pronta em `planos/cte/PROGRESSO.md` (`src/cte/` como família). Não depende do gerador.

## Ler antes

- `planos/cte/00-visao-geral.md`: §Serviços (linhas Distribuição e Cadastro), §Riscos (consulta de cadastro), §Nunca sem aprovação
- `src/nfe/distribuicao.ts` (163 linhas): `gerarDistribuicao :82-97`, `distribuicaoDFe :100-112`, `lerDistribuicao :115-128`; `lerDocumento :130-163` (NF-e). `test/nfe/distribuicao.test.ts` é o contrato: continua verde sem edição
- `src/comum/soap.ts:43-53` (`envelope`, `embrulhar`), `:60-64` (`extrairResultado`), `Doc = 'cte' | 'nfe' | 'bpe'` em `:9`
- `src/comum/servicos.ts:65-81` (`procurar` segue `Usar=` quando a chave está vazia) e `:90-101` (`urlServico`)
- `test/nfe/distribuicao.test.ts` e `test/nfe/apoio.ts` (`simularSefaz`)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\`:

| Onde | O quê |
|---|---|
| `ACBrCTe\ACBrCTeWebServices.pas:3726-3784` | distribuição: UF `AN`, serviço `CTeDistribuicaoDFe`, ação `cteDistDFeInteresse`, corpo `cteDadosMsg` |
| `:3786-3808` | `DistDFeInt` com `consChCTe`/`chCTe`, `cUFAutor` ligado |
| `:3810-3880` | resposta: `cteDistDFeInteresseResult`; sucesso = cStat 137 ou 138; `schprocCTe`, `procCTeOS`, `procGTVe`, `procCTeSimp`, `procEventoCTe` |
| `Comum\ACBrDFeComum.DistDFeInt.pas:113-178` | `cUFAutor` só com valor > 0 (`:128-129`); documento ≤ 11 dígitos vira CPF com zeros à esquerda, 14 vira CNPJ, outro tamanho completa a 14 (`:131-153`); `NSU` vence `chave`, que vence `ultNSU` (`:155-173`); NSU com 15 dígitos |
| `Comum\ACBrDFeComum.RetDistDFeInt.pas:630-674` | `docZip`: lê `CTe`, `CTeOS` ou `CTeSimp`; chave dos 44 últimos caracteres do `Id` de `infCte`; `ide`, `emit`, `vPrest`, `infProt` |
| `ACBrCTe\ACBrCTeWebServices.pas:2805-3031` | cadastro: `CadConsultaCadastro4`, namespace da NF-e, ação `consultaCadastro` (`:2883-2896`); URL pela chave `CTeConsultaCadastro` versão 3.00 (`:2910-2937`); MT com `<nfeDadosMsg>` extra (`:2939-2961`); resposta `consultaCadastro4Result`/`nfeResultMsg` e sucesso = cStat 111 ou 112 (`:2981-3003`) |
| `Comum\ACBrDFeComum.ConsCad.pas:67-92` | `ConsCad` com `infCons`: `xServ` `CONS-CAD`, `UF`, e **IE, senão CNPJ, senão CPF** |

- XSD: `distDFeInt_v1.00.xsd`, `retDistDFeInt_v1.00.xsd`, `consCad_v2.00.xsd` e `retConsCad_v1.01.xsd` do ACBr têm `targetNamespace` da **NF-e**, a distribuição não tem `consChCTe` e exige `cUFAutor`, e o `retConsCad` inclui um arquivo que não está na pasta. **Nenhum é copiado**; os testes conferem o texto. Versões: `distDFeInt` aceita só `1.00` (`tiposDistDFe_v1.00.xsd:46-54`) e `ConsCad` só `2.00` (`leiauteConsultaCadastro_v2.00.xsd:396-403`). O ACBr manda a versão do layout do CT-e (`FPVersaoServico`, `4.00`): aqui valem as do XSD (Desvios).
- `.ini`: `CTe_AN_P`/`CTe_AN_H` têm `CTeDistribuicaoDFe_1.00` (`data/ACBrCTeServicos.ini:559-563`). `CTeConsultaCadastro_3.00` aparece em todas as seções `CTe_<UF>_*`; em 35 está **vazia** (por exemplo `CTe_SC_H`, linha 353, com `Usar=CTe_SVRS_H`). Conferido em 2026-12-16: `urlServico('CTe', uf, amb, 'CTeConsultaCadastro', '3.00')` resolve nas 27 UFs, nos dois ambientes, porque `procurar` segue o `Usar=` quando o valor é vazio (`servicos.ts:77-80`). Um teste fixa isso.

## Interfaces

- **Consome:** `chamar` (`src/comum/soap.ts`), `urlServico`, `Autorizador`, `UF`, `codigoDaUF`, `lerTag`, `ErroDFe`, `Certificado`.
- **Produz:**
  - `src/comum/distribuicao.ts` (sem nome de documento): `interface PedidoDistDFeInt { ns: string; versao: string; tpAmb: '1' | '2'; cUFAutor?: number; doc: 'CNPJ' | 'CPF'; documento: string; ultNSU?: string | number; nsu?: string | number; chave?: string; tagConsChave: string; tagChave: string }`, `gerarDistDFeInt(p): string`, `interface DocZip { nsu: string; schema: string; xml: string }`, `interface CabecalhoDist { cStat: number; xMotivo: string; ultNSU: string; maxNSU: string; docZip: DocZip[] }`, `lerRetDistDFeInt(xml): CabecalhoDist`. As regras (um só entre `ultNSU`, `nsu` e `chave`; NSU de 1 a 15 dígitos; chave de 44; documento não vazio) saem de `src/nfe/distribuicao.ts:75-97`.
  - `src/nfe/distribuicao.ts`: `gerarDistribuicao`, `distribuicaoDFe`, `lerDistribuicao` e os tipos **com a mesma API e o mesmo XML de hoje**, agora sobre o genérico.
  - `src/cte/distribuicao.ts`: `interface PedidoDistribuicaoCTe { tpAmb: '1' | '2'; ufAutor?: UF; cnpjCpf: string; ultNSU?: string | number; nsu?: string | number; chave?: string }`, `gerarDistribuicaoCTe(p): string`, `distribuicaoDFe(p, cert, timeoutMs?): Promise<DistribuicaoCTe>`, `lerDistribuicaoCTe(xml): DistribuicaoCTe`; `DistribuicaoCTe { cStat; xMotivo; ultNSU; maxNSU; documentos: DocumentoCTe[]; xml }`; `DocumentoCTe` com `tipo` `'procCTe' | 'procCTeOS' | 'procCTeSimp' | 'procGTVe'` (`resumo: ResumoCTe { CNPJ?; CPF?; xNome?; IE?; dhEmi?; vTPrest?: number; digVal?; dhRecbto?; nProt?; cStat?: number }`), `'procEventoCTe'` (`resumo: { tpEvento?; nSeqEvento?; dhEvento?; xEvento?; nProt? }`) ou `'outro'`; `chave?`.
  - `src/cte/cadastro.ts`: `interface PedidoCadastro { uf: UF; tpAmb: '1' | '2'; cnpj?: string; cpf?: string; ie?: string }` (exatamente um), `gerarConsCad(p): string`, `consultarCadastro(p, cert, timeoutMs?): Promise<Cadastro>`, `lerCadastro(xml): Cadastro`; `Cadastro { sucesso: boolean; cStat; xMotivo; UF?; dhCons?; cUF?; infCad: InfCad[]; xml }`, `InfCad` com `IE`, `CNPJ`, `CPF`, `UF`, `cSit`, `indCredNFe`, `indCredCTe`, `xNome`, `xFant`, `xRegApur`, `CNAE`, `dIniAtiv`, `dUltSit`, `dBaixa`, `IEUnica`, `IEAtual` e `ender { xLgr?; nro?; xCpl?; xBairro?; cMun?; xMun?; CEP? }` (todos `string`).
  - `src/cte/index.ts` e `src/cte/os/index.ts` exportam `distribuicaoDFe`, `consultarCadastro` e os tipos: nenhum dos dois depende do modelo (a distribuição devolve `procCTeOS`).

## Entregas

1. **Genérico** `src/comum/distribuicao.ts`: o `distDFeInt` na ordem `tpAmb`, `cUFAutor` (só com número), `CNPJ`/`CPF`, consulta (`distNSU`, `consNSU` ou o grupo `tagConsChave`); o documento é limpo para `[0-9A-Z]`. `lerRetDistDFeInt` abre cada `docZip` (base64 + gzip). Refatore `src/nfe/distribuicao.ts` por cima e rode `test/nfe/distribuicao.test.ts` antes de seguir.
2. **CT-e:** `ns` `http://www.portalfiscal.inf.br/cte`, `versao` `1.00`, `tagConsChave` `consChCTe`, `tagChave` `chCTe`; `cUFAutor` = `codigoDaUF(ufAutor)` ou ausente. Regra do documento do ACBr: de 1 a 11 caracteres, `<CPF>` com zeros à esquerda até 11; de 12 em diante, `<CNPJ>` completado com zeros até 14 (14 já sai como está; mais de 14 → `ErroDFe`, o XSD não aceita); vazio → `ErroDFe`. Envio: `chamar({ doc: 'cte', url: urlServico('CTe', 'AN', tpAmb, 'CTeDistribuicaoDFe', '1.00'), servico: 'CTeDistribuicaoDFe', acao: 'cteDistDFeInteresse', corpo, cert, timeoutMs, embrulhar: true })`. Em `lerDistribuicaoCTe`, `tipo` sai do `schema` sem `_vX.XX.xsd`; `chave` do `Id="CTe<44>"` (ou de `chCTe` no evento); o resumo vem dos trechos `<emit>`, `<vPrest>` e `<infProt>`, não do primeiro `xNome` do XML (o `toma4` vem antes).
3. **Cadastro:** `<ConsCad xmlns="http://www.portalfiscal.inf.br/nfe" versao="2.00"><infCons><xServ>CONS-CAD</xServ><UF>…</UF><CNPJ|CPF|IE>…` (mais de um documento ou nenhum → `ErroDFe`). `chamar({ doc: 'nfe', url: urlServico('CTe', uf, tpAmb, 'CTeConsultaCadastro', '3.00'), servico: 'CadConsultaCadastro4', acao: 'consultaCadastro', … })`. Com `uf === 'MT'`, o corpo vai dentro de `<nfeDadosMsg>…</nfeDadosMsg>` (como `:2939-2961`). `sucesso` = cStat 111 ou 112.
4. **Desvios** em `PROGRESSO.md`: `versao` `1.00`/`2.00` pelo XSD (o ACBr manda `4.00`); um só entre `ultNSU`, `nsu` e `chave` (o ACBr aceita os três e escolhe); XSD de distribuição e cadastro não copiados, com o motivo.

## Testes

`test/cte/distribuicao.test.ts` e `test/cte/cadastro.test.ts`, certificado `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'))`:

- `pedido por ultNSU, NSU e chave`: `gerarDistribuicaoCTe({ tpAmb: '2', ufAutor: 'MG', cnpjCpf: '11222333000181', ultNSU: 7 })` é exatamente `<distDFeInt xmlns="http://www.portalfiscal.inf.br/cte" versao="1.00"><tpAmb>2</tpAmb><cUFAutor>31</cUFAutor><CNPJ>11222333000181</CNPJ><distNSU><ultNSU>000000000000007</ultNSU></distNSU></distDFeInt>`; com `nsu: '15'`, `<consNSU><NSU>000000000000015</NSU></consNSU>`; com `chave`, `<consChCTe><chCTe>…</chCTe></consChCTe>`; sem `ufAutor` não há `cUFAutor`; sem `ultNSU`, `000000000000000`; `cnpjCpf: '11144477735'` → `<CPF>11144477735</CPF>`; `'1234567'` → `<CPF>00001234567</CPF>`; dois entre `ultNSU`/`nsu`/`chave`, NSU de 16 dígitos, chave de 43 → `ErroDFe`.
- `a distribuição da NF-e não mudou`: `test/nfe/distribuicao.test.ts` verde sem edição.
- `retorno: documentos abertos`: `simularSefaz` com `retDistDFeInt` 138, `ultNSU` 2, `maxNSU` 5 e três `docZip` (gzip + base64): `procCTe_v4.00.xsd` (um `cteProc` montado com o `REF` e um `protCTe` 100), `procCTeOS_v4.00.xsd` (corpo mínimo com `infCte Id="CTe…"`) e `procEventoCTe_v4.00.xsd` (cancelamento com `retEventoCTe` 135). Afirma `cStat 138`, `ultNSU '000000000000002'`, os `tipo` na ordem, `chave` igual à do `REF`, `resumo.CNPJ` igual ao `<emit><CNPJ>` do `REF`, `resumo.cStat 100`, `resumo.vTPrest` igual ao `<vTPrest>` do `REF` (lidos do texto, não à mão), `resumo.tpEvento '110111'` e `resumo.nProt` o do `retEventoCTe`. `schema` desconhecido vira `'outro'`.
- `envio`: `pedidos[0].url === urlServico('CTe', 'AN', '2', 'CTeDistribuicaoDFe', '1.00')` (host `hom1.cte.fazenda.gov.br`); `soapAction` termina em `CTeDistribuicaoDFe/cteDistDFeInteresse"`; o corpo tem `<cteDistDFeInteresse xmlns="http://www.portalfiscal.inf.br/cte/wsdl/CTeDistribuicaoDFe"><cteDadosMsg><distDFeInt`.
- `cadastro, pedido`: `gerarConsCad({ uf: 'MG', tpAmb: '2', cnpj: '11222333000181' })` é `<ConsCad xmlns="http://www.portalfiscal.inf.br/nfe" versao="2.00"><infCons><xServ>CONS-CAD</xServ><UF>MG</UF><CNPJ>11222333000181</CNPJ></infCons></ConsCad>`; com `ie` ou `cpf`, a tag respectiva; dois documentos ou nenhum → `ErroDFe`.
- `cadastro, URL pelo Usar=`: para as 27 UFs de `codigoDaUF` e `'1'`/`'2'`, `urlServico('CTe', uf, amb, 'CTeConsultaCadastro', '3.00')` é `https://…` e nenhuma lança; para `SC` em `'2'` é igual à de `SVRS` em `'2'` (a chave de `CTe_SC_H` é vazia).
- `cadastro, envio e retorno`: `simularSefaz` com `retConsCad` cStat 111 e um `infCad` (IE, CNPJ, UF, `cSit 1`, `indCredCTe 1`, `xNome`, `ender` com `xLgr` e `cMun`) → `sucesso: true`, `infCad[0]` com os campos, `soapAction` termina em `CadConsultaCadastro4/consultaCadastro"`; o corpo traz `<nfeDadosMsg xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/CadConsultaCadastro4">`. Com `uf: 'MT'`, o `<ConsCad` vem dentro de um `<nfeDadosMsg>` extra. cStat 112 com dois `infCad` → `infCad.length === 2`; cStat 215 → `sucesso: false` e `infCad` vazio.

**Reais**, só homologação, uma execução cada:

- `{ skip: process.env.CTE_DISTRIBUICAO !== '1' }`, com `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_UF`: `distribuicaoDFe({ tpAmb: '2', ufAutor: CTE_UF, cnpjCpf: <CNPJ do titular>, ultNSU: 0 })` → afirma `cStat` 137 ou 138; imprime `cStat`, `xMotivo`, `ultNSU`, `maxNSU` e o número de documentos. 656 (consumo indevido, regra de 1 hora da NF-e) é falha externa: pendência.
- `{ skip: process.env.CTE_CADASTRO !== '1' }`: `consultarCadastro({ uf: CTE_UF, tpAmb: '2', cnpj: <titular> })` → afirma `cStat > 0` e imprime `cStat` e `xMotivo`. A homologação do cadastro pode não ter base: qualquer resposta com `cStat` vale; rejeição de versão (`versao`) é a que importa registrar.

```bash
CTE_DISTRIBUICAO=1 node --env-file=.env --test --test-name-pattern=real test/cte/distribuicao.test.ts
CTE_CADASTRO=1 node --env-file=.env --test --test-name-pattern=real test/cte/cadastro.test.ts
```

Nunca em loop nem em CI; nunca em produção.

## Passos

- [ ] Escrever os testes offline; `node --test test/cte/distribuicao.test.ts test/cte/cadastro.test.ts`: falham.
- [ ] `src/comum/distribuicao.ts`; refatorar `src/nfe/distribuicao.ts`; `node --test test/nfe/distribuicao.test.ts` verde.
- [ ] `src/cte/distribuicao.ts` e `src/cte/cadastro.ts`; exportar em `src/cte/index.ts` e `src/cte/os/index.ts`.
- [ ] Rodar os testes novos e `npm test` e `npm run typecheck` inteiros.
- [ ] Escrever os dois reais e rodá-los uma vez.
- [ ] Registrar em `planos/cte/PROGRESSO.md`: parte 12, resultados dos reais (`cStat`/`xMotivo`), pendências e desvios.
- [ ] `git add src/comum/distribuicao.ts src/nfe/distribuicao.ts src/cte/distribuicao.ts src/cte/cadastro.ts src/cte/index.ts src/cte/os/index.ts test/cte/distribuicao.test.ts test/cte/cadastro.test.ts planos/cte/PROGRESSO.md`; `git diff --cached` sem CNPJ, chave ou NSU reais; commit `feat(cte): distribuicao DF-e e consulta de cadastro`.

## Fora desta parte

Guardar `ultNSU` ou esperar 1 hora entre consultas (quem chama); rotas HTTP; consulta de cadastro da NF-e (continua fora); `consNSUFaltCTe` e `consProtFaltCTe` (3.00, não existem no 4.00); SOAP com header (`cteCabecMsg`, só até 3.00).

## Critério de pronto

`npm test` e `npm run typecheck` verdes, contrato do OS e testes da NF-e verdes sem edição. Os reais rodados uma vez, com o resultado ou a pendência em `PROGRESSO.md`.
