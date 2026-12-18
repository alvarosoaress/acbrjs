# Parte 01: base do MDF-e

**Objetivo:** deixar o chão pronto: `src/comum/` aceita o MDF-e (modelo `MDFe`, doc `mdfe`, header SOAP), `.ini` e XSD 3.00 no repositório, entrada `acbrjs/mdfe`, `validarMDFe` e a referência escrita à mão que será o contrato do gerador.

**Pré-requisito:** `npm test` e `npm run typecheck` verdes na `master` (3.0.0). Nenhuma parte do MDF-e antes desta.

## Ler antes

- `planos/mdfe/00-visao-geral.md`: §Mudanças em `src/comum/`, §Transporte, §Contratos de teste, §Interfaces entre partes
- `src/comum/soap.ts:9` (`Doc`), `:43-53` (`envelope`), `:82-100` (`chamar`/`enviar`; o `envelope` é chamado em `:95`)
- `src/comum/servicos.ts:9-16` (`Modelo`, `ARQUIVO`), `:90-101` (`urlServico`); `src/comum/xsd.ts:10-37` (uma pasta por documento, `preload` da pasta toda)
- `src/cte/xsd.ts:1-27` (`validarInfModal`, `validarCTe`): o molde de `src/mdfe/xsd.ts`
- `test/cte/apoio.ts:23-32` (`comAssinatura`), `:207-208` (`infModalDe`); `test/soap.test.ts:29` (teste do envelope); `test/cte/entradas.test.ts:9-12` (`confere`); `test/cte/simp.test.ts:17` (referência escrita à mão, lida com `.replace(/>\s+</g, '><')`)
- `planos/cte/PROGRESSO.md` (formato), `schemas/CLAUDE.md`, `data/CLAUDE.md`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrMDFe\`:

| Onde | O quê |
|---|---|
| `ACBrMDFeWebServices.pas:527-537` | `TMDFeWebService.Create`: `FPHeaderElement := 'mdfeCabecMsg'`, corpo `mdfeDadosMsg` |
| `ACBrMDFeWebServices.pas:570-577` | `GerarVersaoDadosSoap`: `<versaoDados>3.00</versaoDados>` |
| `ACBrDFeWebService.pas:349-352`, `:593-597`; `ACBrMDFeWebServices.pas:1680-1683` | Todo serviço põe `<cUF>` (da UF configurada) + `<versaoDados>` no header; a consulta troca o `cUF` pelo da chave |
| `<acbr>\Fontes\ACBrDFe\ACBrDFeWebService.pas:318-346` | `DefinirEnvelopeSoap`: `<soap12:Header><mdfeCabecMsg xmlns="<wsdl>">…</mdfeCabecMsg></soap12:Header>` antes do `Body` |
| `ACBrMDFeServicos.ini:165-203` | `MDFe_SVRS_P`/`_H`: chaves `<Servico>_3.00` (`MDFeRecepcaoSinc`, `MDFeStatusServico`, `MDFeConsultaProtocolo`, `RecepcaoEvento`, `MDFeConsNaoEnc`, `MDFeDistDFeInt`), `URL-QRCode`; as 27 UF só têm `Usar=` |
| `Base\ACBrMDFe.XmlWriter.pas:285-363` | `GerarXml`: chave (305-311), raiz, `infMDFeSupl`, `Signature`; `Gerar_InfMDFe` 365-410 (`Id` antes de `versao`, `:372-373`) |

Demo `<acbr>\Exemplos\ACBrDFe\ACBrMDFe\Delphi\Frm_ACBrMDFe.pas`: `AlimentarMDFe` 447-779 (ide 454-492, emit 497-511, `rodo` 513-638, `infDoc` 640-716, `seg` 721-741, `prodPred` 746-761, `tot` 763-767, `lacres` 769-772, `infAdic` 774-775). XSD em `<acbr>\Exemplos\ACBrDFe\Schemas\MDFe\`: `TMDFe` em `mdfeTiposBasico_v3.00.xsd:6-1259` (`infModal` `:294` é `xs:any`).

## Interfaces

- **Consome:** `validarXSD(xml, schema)` (`src/comum/xsd.ts:29`), `gerarChave` (`src/comum/util.ts:91`), `urlServico`/`lerChave` (`servicos.ts`).
- **Produz:**
  - `Modelo` com `'MDFe'` (`ARQUIVO.MDFe = 'ACBrMDFeServicos.ini'`); `Doc` com `'mdfe'`
  - `Chamada.cabecalho?: string` e `envelope(doc, servico, corpo, p?, acao?, cabecalho?: string)`: `cabecalho` é o **conteúdo interno** do header (`<cUF>…</cUF><versaoDados>3.00</versaoDados>` em **todo** serviço, como o ACBr, `ACBrDFeWebService.pas:349` e `:593-597`; o helper `cabecalhoSoap` é da parte 05); o elemento é `<${doc}CabecMsg xmlns="<wsdl>">`, dentro de `<${p}:Header>`
  - `src/mdfe/xsd.ts`: `validarInfModal(xml): Promise<string[]>` (mapa modal → XSD, só `rodo: 'mdfeModalRodoviario'` nesta parte; a 04 acrescenta os outros três) e `validarMDFe(xml): Promise<string[]>` = `mdfe/mdfe_v3.00.xsd` + `validarInfModal`
  - `src/mdfe/index.ts`: só `export { validarMDFe } from './xsd.ts'`
  - `test/mdfe/apoio.ts`: `ref(nome)`, `REF`, `comAssinatura(xml)`, `infModalDe(xml)`, `validar`

## Entregas

1. **`soap.ts`:** como acima. Sem `cabecalho`, o envelope é idêntico ao de hoje, byte a byte. `enviar` passa `c.cabecalho`. Nada mais muda (a regra 14 vale: o nome `mdfe` só entra como valor de `Doc`).
2. **`servicos.ts`:** `'MDFe'` em `Modelo` e em `ARQUIVO`.
3. **`data/ACBrMDFeServicos.ini`:** cópia sem alteração de `<acbr>\Fontes\ACBrDFe\ACBrMDFe\ACBrMDFeServicos.ini`. Acrescente uma frase em `data/CLAUDE.md` (modelo `'MDFe'`, versão `'3.00'`, não existe `MDFe_AN_*`: a distribuição usa `SVRS`).
4. **`schemas/mdfe/`:** copie sem alterar 47 arquivos: os `*_v3.00.xsd`, mais `distDFeInt_v1.00.xsd`, `retDistDFeInt_v1.00.xsd`, `tiposDistDFe_v1.00.xsd` e `xmldsig-core-schema_v1.01.xsd` (os outros `_v1.00` não entram). Conferido em 2026-12-18 fora do repositório: os 47 compilam juntos no `xmllint-wasm` com `preload` da pasta (os nomes globais de `tiposGeralMDFe`, `mdfeTiposBasico` e dos modais não colidem; cada arquivo só inclui o que precisa) e `mdfe_v3.00`, os 4 modais, `eventoMDFe`, `procMDFe` e `distDFeInt` carregam. Se algum não compilar no teste 3, pare e registre. Acrescente a pasta em `schemas/CLAUDE.md`.
5. **`src/mdfe/xsd.ts` e `index.ts`:** como em Interfaces. `validarInfModal` recorta o filho de `<infModal …>`, põe `xmlns="http://www.portalfiscal.inf.br/mdfe"` e valida em `mdfe/<arquivo>_v3.00.xsd`.
6. **`package.json`:** `"./mdfe": { "types": "./dist/mdfe/index.d.ts", "default": "./dist/mdfe/index.js" }` depois de `./nfse`.
7. **`planos/mdfe/PROGRESSO.md`:** seções do `planos/cte/PROGRESSO.md` (Estado com as 11 partes, O que cada parte entregou, Testes reais em homologação, Desvios, Pendências). Desvio já conhecido, para registrar aqui: o writer gera `qCT`, `qNF`, `infCT`, `infNF` (`XmlWriter:1589`, `1613`, `2709`, `2715`), que o XSD 3.00 não tem: não portados (a 02 detalha). Distribuição no SVRS e `cUF` no header de todo serviço são como o ACBr: não são desvios.
8. **`test/mdfe/MDFe-referencia.xml`**, escrito à mão na ordem do writer, **indentado para leitura** (`apoio.ts` compacta com `/>\s+</g`), sem declaração, `infMDFeSupl` e `Signature`. Dados fictícios (regra 15): emitente CNPJ `11222333000181`, IE `111111111111`, SP, `cMun` 3550308, CEP `01001000`; terceiros CNPJ `11444777000161` e CPF `11144477735`; `cMDF` 12345678, `dhEmi` `2026-12-10T10:00:00-03:00`, `nMDF` 1, série 1. Chave `35261211222333000181580010000000011123456789` (`cDV` 9), `<infMDFe Id="MDFe<chave>" versao="3.00">`. Valores do demo (`AlimentarMDFe`) que entram, e o que se acrescenta para exercitar o writer:
   - `ide`: `tpAmb` 2, `tpEmit` 1, `modal` 1, `tpEmis` 1, `procEmi` 0, `verProc` `1.0`, `UFIni` SP, mas `UFFim` **BA** (o demo é SP-SP) com `infPercurso` MG; dois `infMunCarrega` (demo: 3503208 ARARAQUARA; mais 3550308 SAO PAULO); acrescente `tpTransp` 1, `dhIniViagem` `2026-12-10T12:00:00-03:00`, `indCanalVerde` 1. Sem `indCarregaPosterior` (cortaria os documentos).
   - `emit`: demo com `xCpl`, `fone` `1133334444`, `email` `endereco@provedor.com.br`, `xFant`.
   - `rodo` (detalhe na 03; ordem em `XmlWriter:646-1235`): `infANTT` com `RNTRC` `12345678`, `infCIOT` (`123456789012` + CNPJ do emitente), `valePed/disp` (demo: `CNPJForn`, `CNPJPg`, `nCompra` 789; **acrescente `vValePed` 100.00**, que o XSD exige e o demo omite), `infContratante` (demo, com `infContrato` `NroContrato` 1234 e `vContratoGlobal` 5000.00), `infPag` do demo (`vContrato` 1000.00, `indPag` 1, 4 `Comp`: tpComp 01, 02, 03 e 99 com `xComp`; 2 `infPrazo` em 2027-01-10 e 2027-02-10; `infBanc/CNPJIPEF`), `veicTracao` (`cInt` 001, `ABC1234`, `RENAVAM` 123456789, tara 5000, capKG 4500, capM3 400, `condutor` JOAO com o CPF de teste, `tpRod` 01, `tpCar` 02, UF SP) e `veicReboque` (`002`, `XYZ4567`, tara 4000, capKG 3000, capM3 300, `tpCar` 02, SP).
   - `infDoc`: município 1 = 2927408 SALVADOR com os 2 `infCTe` do demo (chaves fictícias `35261211222333000181570010000001011000001017` e `…0000001021000001022`, cada uma com `infUnidTransp` tipo 1 e 2, `lacUnidTransp`, `infUnidCarga` tipo 4, `qtdRat` 1.000); município 2 = 2910800 FEIRA DE SANTANA, com 1 `infCTe` que leva `SegCodBarra` (36 dígitos), `indReentrega` 1, um `peri` completo (`nONU` 1203, `xNomeAE` GASOLINA, `xClaRisco` 3, `grEmb` II, `qTotProd` `100 L`, `qVolTipo` `1 TANQUE`), `indPrestacaoParcial` 1 e uma `infNFePrestParcial` (`35261211444777000161550010000000011876543211`).
   - `seg`: o do demo (`respSeg` 1, `xSeg`, CNPJ da seguradora, `nApol` 1234, `nAver` 67890) e um 2º com `respSeg` 2, CNPJ do responsável e 2 `nAver`. `prodPred`: demo (`tpCarga` 01, `xProd`, `cEAN` 78967142344650, `NCM` 01012100), com `infLotacao` com CEP `14800000` no carregamento e `latitude -12.971600`/`longitude -38.501300` na descarga. `tot`: `qCTe` 3, `vCarga` 3500.00, `cUnid` 02, `qCarga` 2.8000. `lacres` 123 e 456. `autXML` CNPJ + CPF. `infAdic`: `infCpl` do demo e um `infAdFisco`. `infRespTec`: CNPJ do emitente, `Responsavel Tecnico`, `resp@exemplo.com`, `1133334444`.
9. **`test/mdfe/apoio.ts`:** `ref(nome)` lê `test/mdfe/<nome>.xml`; `REF = ref('MDFe-referencia').replace(/>\s+</g, '><').trim()`; `comAssinatura` como a do CT-e, para `</MDFe>` e `Id="(MDFe\d{44})"`; `infModalDe`; `validar`.

## Testes

- `test/soap.test.ts` (acrescente): **"envelope sem cabecalho é igual ao de antes"** (`envelope('cte', 'CTeStatusServicoV4', '<x/>')` igual à string do teste da linha 29, nos dois prefixos); **"envelope do MDF-e com cabecalho"**: `envelope('mdfe', 'MDFeStatusServico', '<x/>', 'soap12', undefined, '<versaoDados>3.00</versaoDados>')` é `<soap12:Envelope …><soap12:Header><mdfeCabecMsg xmlns="http://www.portalfiscal.inf.br/mdfe/wsdl/MDFeStatusServico"><versaoDados>3.00</versaoDados></mdfeCabecMsg></soap12:Header><soap12:Body><mdfeDadosMsg xmlns="…/MDFeStatusServico"><x/></mdfeDadosMsg></soap12:Body></soap12:Envelope>`.
- `test/mdfe/servicos.test.ts`: **"URLs do MDF-e"**: `urlServico('MDFe', 'SP', '2', 'MDFeStatusServico', '3.00')` e a mesma com `'SVRS'` são `https://mdfe-homologacao.svrs.rs.gov.br/ws/mdfestatusservico/MDFeStatusServico.asmx`; `'1'` troca por `https://mdfe.svrs.rs.gov.br/…`; `MDFeRecepcaoSinc`, `RecepcaoEvento` e `MDFeConsNaoEnc` existem nas 27 UF; `lerChave('MDFe', 'MG', '2', 'URL-QRCode')` é `https://dfe-portal.svrs.rs.gov.br/mdfe/qrCode`.
- `test/mdfe/base.test.ts`: **"referência passa no mdfe_v3.00.xsd"** (`validar(comAssinatura(REF), 'mdfe/mdfe_v3.00.xsd')` é `[]`); **"o rodo da referência passa no XSD do modal"** (`validarInfModal(REF)` é `[]` e `validarMDFe(comAssinatura(REF))` é `[]`); **"chave da referência"**: `gerarChave({ cUF: 35, dhEmi, cnpj: '11222333000181', modelo: 58, serie: 1, numero: 1, tpEmis: '1', codigo: 12345678 })` é o `Id` sem `MDFe`, e o `cDV` da referência é o último dígito; **"todo XSD copiado compila"**: `validarXSD('<x xmlns="http://www.portalfiscal.inf.br/mdfe"/>', 'mdfe/<arq>')` devolve só erro de "No matching global declaration" para cada um dos 47 (nenhum erro de compilação do schema).
- `test/mdfe/entradas.test.ts`: `acbrjs/mdfe` exporta exatamente `['validarMDFe']`; `acbrjs` não ganha nome.

## Passos

- [ ] Escrever os testes acima e `test/mdfe/apoio.ts`.
- [ ] Rodar e ver falhar (módulos, `.ini`, XSD e referência ausentes).
- [ ] `soap.ts`, `servicos.ts`, cópias do `.ini` e dos XSD, `src/mdfe/xsd.ts`, `index.ts`, `package.json`, a referência à mão.
- [ ] Rodar e ver passar; `npm test` e `npm run typecheck` verdes (testes do CT-e, NF-e e BP-e intactos).
- [ ] Criar `planos/mdfe/PROGRESSO.md` (parte 01 pronta, revisão do ACBr, os desvios do item 7).
- [ ] `git add src/comum/soap.ts src/comum/servicos.ts src/mdfe/ package.json data/ACBrMDFeServicos.ini data/CLAUDE.md schemas/mdfe/ schemas/CLAUDE.md test/soap.test.ts test/mdfe/ planos/mdfe/`; `git diff --cached` sem CNPJ, IE, chave ou caminho reais; commit `feat(mdfe): base do MDF-e (header SOAP, .ini, XSD 3.00, referência)` em pt-BR.

## Fora desta parte

Modelo e gerador (02 a 04), assinatura, QR Code e serviços (05), eventos (06, 07), PDF (09, 10), README, `.env.example` e `CHANGELOG` (11). Nenhuma rota em `src/servidor.ts`.

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Envelope sem `cabecalho` idêntico ao anterior, URLs do SVRS resolvidas, os 47 XSD compilam, a referência passa no XSD do MDF-e e no do modal rodoviário, `acbrjs/mdfe` exporta `validarMDFe`. `PROGRESSO.md` criado.
