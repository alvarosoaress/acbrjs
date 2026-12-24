# acbrjs

Emissão de documentos fiscais em Node.js, sem ACBr:

> **Não oficial.** Não tem vínculo com o Projeto ACBr nem com seus autores.
>
> **Projeto pessoal, para estudo e testes.** Não há manutenção, suporte nem garantia. Issues e pull requests não serão respondidos. Use por sua conta e teste em homologação antes de qualquer coisa.

| Documento | Entrada | Cobre |
|---|---|---|
| CT-e (modelo 57, 4.00) | `acbrjs/cte` | os 6 modais, normal, complementar e substituto, CT-e Simplificado, autorização, status, consulta, cancelamento, carta de correção, eventos de entrega, do emitente e do tomador, distribuição por NSU e por chave, consulta de cadastro, DACTE retrato e A5 em PDF, PDF de evento |
| CT-e OS (modelo 67, 4.00) | `acbrjs/cteos` | autorização, status, consulta, cancelamento, carta de correção, distribuição, consulta de cadastro, DACTE OS e PDF de evento |
| NF-e (modelo 55, 4.00) | `acbrjs/nfe` | autorização, status, consulta, cancelamento, carta de correção, inutilização, manifestação do destinatário, importação por NSU, DANFE retrato em PDF (leiaute da reforma tributária), PDF de evento |
| BP-e TM (modelo 63, 1.00) | `acbrjs/bpe` | autorização, status, consulta, cancelamento, DABPe TM em PDF |
| NFS-e Padrão Nacional (DPS 1.01; 1.02 na produção restrita) | `acbrjs/nfse` | emissão, consultas (NFS-e, DPS, eventos), cancelamento, substituição, distribuição por NSU, DANFSe em PDF |
| MDF-e (modelo 58, 3.00) | `acbrjs/mdfe` | os 4 modais, transportadora, carga própria e CT-e globalizado, autorização, status, consulta, os 7 eventos do contribuinte (cancelamento, encerramento, condutor, inclusão de DF-e e os 3 de pagamento), consulta de não encerrados, distribuição por NSU, DAMDFE retrato em PDF, PDF de evento |

Fica de fora:

- contingência fora da tabela de [Contingência](#contingência) (CT-e FS-DA, NFC-e, NFS-e);
- MDF-e: lote assíncrono, `tpEmis` 3, SVC e EPEC (não existem no MDF-e), consulta por placa, cadastro de transportador e de frota, eventos do fisco, distribuição por chave e DAMDFE paisagem;
- CT-e: anulação (`tpCTe` 2, fora do layout 4.00), inutilização (descontinuada), GTV-e, eventos do fisco e, no OS, modais além do `rodoOS`;
- NF-e: NFC-e (65), consulta de cadastro e os grupos de veículo, medicamento, arma, combustível, importação, exportação e ISSQN;
- BP-e: o BP-e de passagem (não TM), outros eventos além do cancelamento, compra governamental e CSRT;
- NFS-e: outros provedores municipais, intermediário, obra, evento, comércio exterior, locação, pedágio, deduções, benefício municipal, exigibilidade suspensa, parâmetros municipais, DANFSe da ADN e outros eventos.

## Requisitos

- Node 22.18 ou mais novo.
- Certificado A1 (`.pfx`) do emitente.
- Nada a configurar para a raiz ICP-Brasil v10, que boa parte das SEFAZ usa: o PEM vai no pacote (`data/icp-brasil-v10.pem`), inclusive em Linux e contêiner. O mesmo vale para a intermediária SERPRO AR46 (`data/serpro-ar46-ov-tls-ca-2025.pem`), que a homologação do Ambiente Nacional não manda. Se uma SEFAZ trocar para outra raiz, aponte `NODE_EXTRA_CA_CERTS` para o PEM dela.

```bash
npm install        # também compila para dist/ (script prepare)
```

## Uso como biblioteca

```bash
npm install acbrjs
```

O `acbrjs` é só a parte fiscal. Regras de negócio de cada emitente ficam numa camada à parte, que depende dele.

O pacote exporta o JS compilado em `dist/`, porque o Node não executa `.ts` dentro de `node_modules`. Usando um checkout local (`"acbrjs": "file:../acbrjs"`), rode `npm run build` nele depois de cada mudança.

## CT-e OS de ponta a ponta

Cada documento sai só do próprio subcaminho (o CT-e OS, de `acbrjs/cteos`; o CT-e modelo 57, de `acbrjs/cte`; a NF-e, de `acbrjs/nfe`; o MDF-e, de `acbrjs/mdfe`), porque os nomes das funções se repetem. A raiz `acbrjs` traz só o comum: `lerCertificado`, `assinar`, `validarXSD`, `ErroDFe`…

Este exemplo usa homologação (`tpAmb: '2'`).

```ts
import { readFileSync } from 'node:fs';
import { ErroDFe, lerCertificado } from 'acbrjs';
import { autorizar, cancelar, consultar, gerarDACTE, statusServico, type CTeOS } from 'acbrjs/cteos';

const cert = lerCertificado(readFileSync('certificado.pfx'), 'senha');

const status = await statusServico('MG', '2', cert);
if (!status.emOperacao) throw new Error(`SEFAZ: ${status.cStat} ${status.xMotivo}`);

const mun = { cMun: '3106200', xMun: 'BELO HORIZONTE', UF: 'MG' as const };
const cte: CTeOS = {
  ide: {
    cUF: 31, CFOP: '5357', natOp: 'PRESTACAO DE SERVICO DE TRANSPORTE', serie: 888, nCT: 1, dhEmi: new Date(),
    tpImp: '1', tpEmis: '1', tpAmb: '2', tpCTe: '0', procEmi: '0', verProc: 'meu-sistema 1.0',
    cMunEnv: mun.cMun, xMunEnv: mun.xMun, UFEnv: 'MG', modal: '01', tpServ: '6', indIEToma: '9',
    cMunIni: mun.cMun, xMunIni: mun.xMun, UFIni: 'MG', cMunFim: mun.cMun, xMunFim: mun.xMun, UFFim: 'MG',
  },
  emit: {
    CNPJ: '11222333000181', IE: '12345678901', xNome: 'EMPRESA DE FRETAMENTO LTDA',
    enderEmit: { xLgr: 'RUA A', nro: '1', xBairro: 'CENTRO', ...mun }, CRT: '3',
  },
  toma: {
    CPF: '11144477735', xNome: 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL',
    enderToma: { xLgr: 'RUA B', nro: '2', xBairro: 'CENTRO', ...mun },
  },
  vPrest: { vTPrest: 100, vRec: 100 },
  imp: {
    ICMS: { tipo: 'ICMS45', CST: '40' },
    IBSCBS: {
      CST: '000', cClassTrib: '000001',
      gIBSCBS: {
        vBC: 100, gIBSUF: { pIBSUF: 0.1, vIBSUF: 0.1 }, gIBSMun: { pIBSMun: 0, vIBSMun: 0 }, vIBS: 0.1,
        gCBS: { pCBS: 0.9, vCBS: 0.9 },
      },
    },
    vTotDFe: 100,
  },
  infCTeNorm: {
    infServico: { xDescServ: 'FRETAMENTO EVENTUAL' },
    rodoOS: {
      NroRegEstadual: '0000000000000000000000001',
      infFretamento: { tpFretamento: '1', dhViagem: new Date('2026-12-01T08:00:00-03:00') },
    },
  },
};

try {
  const r = await autorizar(cte, { cert, validarXSD: true });
  if (r.avisos.length) console.warn(r.avisos);
  if (!r.autorizado) throw new Error(`Rejeitado: ${r.cStat} ${r.xMotivo}`);
  // Guarde r.xmlProc (cteOSProc), r.chave e r.nProt.

  const c = await consultar(r.chave, '2', cert); // c.cStat 100: autorizado

  const canc = await cancelar({ chave: r.chave, nProt: r.nProt!, xJust: 'Servico nao prestado ao cliente', tpAmb: '2' }, cert);
  if (!canc.sucesso) throw new Error(`Cancelamento rejeitado: ${canc.cStat} ${canc.xMotivo}`);
  // Guarde canc.xmlProc (procEventoCTe).

  // PDF do DACTE OS a partir do cteOSProc. Logo PNG/JPEG opcional (Buffer ou base64).
  const pdf = await gerarDACTE(r.xmlProc!, { logo: readFileSync('logo.png'), cancelado: false });
} catch (e) {
  if (e instanceof ErroDFe && (e.tipo === 'tempo' || e.tipo === 'conexao')) {
    // O CT-e pode ter sido autorizado mesmo sem resposta. Consulte a chave antes de reenviar.
  }
  throw e;
}
```

- `distribuicaoDFe`, `consultarCadastro` e `gerarPDFEvento` também saem de `acbrjs/cteos`, iguais aos do CT-e modelo 57 (abaixo).

## CT-e (modelo 57) de ponta a ponta

O CT-e de cargas sai de `acbrjs/cte`. A família (status, consulta, cancelamento, carta de correção) é a mesma do OS; a autorização vai ao `CTeRecepcaoSincV4` e devolve o `cteProc`.

```ts
import { readFileSync, writeFileSync } from 'node:fs';
import { ErroDFe, lerCertificado } from 'acbrjs';
import { autorizar, cancelar, consultar, gerarDACTE, gerarPDFEvento, statusServico, type CTe } from 'acbrjs/cte';

const cert = lerCertificado(readFileSync('certificado.pfx'), 'senha');

const status = await statusServico('MG', '2', cert);
if (!status.emOperacao) throw new Error(`SEFAZ: ${status.cStat} ${status.xMotivo}`);

const mun = { cMun: '3106200', xMun: 'BELO HORIZONTE', UF: 'MG' as const };
const parte = { CPF: '11144477735', xNome: 'CLIENTE', ender: { xLgr: 'RUA B', nro: '2', xBairro: 'CENTRO', ...mun } };
const cte: CTe = {
  ide: {
    cUF: 31, CFOP: '5353', natOp: 'PRESTACAO DE SERVICO DE TRANSPORTE', serie: 888, nCT: 1, dhEmi: new Date(),
    tpImp: '1', tpEmis: '1', tpAmb: '2', tpCTe: '0', procEmi: '0', verProc: 'meu-sistema 1.0',
    cMunEnv: mun.cMun, xMunEnv: mun.xMun, UFEnv: 'MG', modal: '01', tpServ: '0',
    cMunIni: mun.cMun, xMunIni: mun.xMun, UFIni: 'MG', cMunFim: mun.cMun, xMunFim: mun.xMun, UFFim: 'MG',
    retira: '1', indIEToma: '9', toma: { toma: '0' }, // o tomador é o remetente (toma3)
  },
  emit: {
    CNPJ: '11222333000181', IE: '12345678901', xNome: 'TRANSPORTADORA LTDA',
    enderEmit: { xLgr: 'RUA A', nro: '1', xBairro: 'CENTRO', ...mun }, CRT: '3',
  },
  rem: parte,
  dest: parte,
  vPrest: { vTPrest: 100, vRec: 100, Comp: [{ xNome: 'FRETE', vComp: 100 }] },
  imp: {
    ICMS: { tipo: 'ICMS45', CST: '40' },
    IBSCBS: {
      CST: '000', cClassTrib: '000001',
      gIBSCBS: {
        vBC: 100, gIBSUF: { pIBSUF: 0.1, vIBSUF: 0.1 }, gIBSMun: { pIBSMun: 0, vIBSMun: 0 }, vIBS: 0.1,
        gCBS: { pCBS: 0.9, vCBS: 0.9 },
      },
    },
    vTotDFe: 100,
  },
  infCTeNorm: {
    infCarga: { vCarga: 100, proPred: 'MERCADORIA', infQ: [{ cUnid: '01', tpMed: 'PESO BRUTO', qCarga: 10 }] },
    infDoc: { infNFe: [{ chave: '35261211444777000161550010000000011876543211' }] },
    infModal: { rodo: { RNTRC: 'ISENTO' } },
  },
};

try {
  const r = await autorizar(cte, { cert, validarXSD: true });
  if (r.avisos.length) console.warn(r.avisos);
  if (!r.autorizado) throw new Error(`Rejeitado: ${r.cStat} ${r.xMotivo}`);
  // Guarde r.xmlProc (cteProc), r.chave e r.nProt.

  writeFileSync(`${r.chave}.pdf`, await gerarDACTE(r.xmlProc!, { logo: readFileSync('logo.png') }));
  const a5 = await gerarDACTE(r.xmlProc!, { leiaute: 'a5' }); // A5 em paisagem

  const c = await consultar(r.chave, '2', cert); // c.cStat 100: autorizado

  const canc = await cancelar({ chave: r.chave, nProt: r.nProt!, xJust: 'Frete nao realizado ao cliente', tpAmb: '2' }, cert);
  if (!canc.sucesso) throw new Error(`Cancelamento rejeitado: ${canc.cStat} ${canc.xMotivo}`);
  // Guarde canc.xmlProc (procEventoCTe) e imprima o evento:
  const pdfEvento = await gerarPDFEvento(canc.xmlProc!, { cte: r.xmlProc! });
} catch (e) {
  if (e instanceof ErroDFe && (e.tipo === 'tempo' || e.tipo === 'conexao')) {
    // O CT-e pode ter sido autorizado mesmo sem resposta. Consulte a chave antes de reenviar.
  }
  throw e;
}
```

- O tomador sai de `ide.toma`: `toma` 0 a 3 gera o `toma3` (remetente, expedidor, recebedor ou destinatário); `toma` 4, o `toma4`, com os dados do tomador.
- O modal vai em `infCTeNorm.infModal` (`rodo`, `aereo`, `aquav`, `ferrov`, `duto` ou `multimodal`) e tem de bater com `ide.modal`. `validarCTe` valida o CT-e e o XSD do modal.
- `tpCTe` `'1'` (complementar) leva `infCteComp` no lugar de `infCTeNorm`; `'3'` (substituto), `infCTeNorm.infCteSub`.
- Em homologação, o `xNome` de remetente, expedidor, recebedor e destinatário sai como `CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL`, como no ACBr.
- **DACTE:** `gerarDACTE(xml, { logo?, cancelado?, sistema?, leiaute?, epecEnviado? })`, de `cteProc`, `cteSimpProc` ou do CT-e sem protocolo. Retrato A4 com os documentos originários em páginas de continuação; `leiaute: 'a5'` só no 57 normal, complementar e substituto.
- **PDF de evento:** `gerarPDFEvento(procEventoCTe, { cte?, sistema? })`, para CC-e, cancelamento, EPEC, entrega, insucesso, multimodal, GTV e desacordo (com os cancelamentos). Também em `acbrjs/cteos`. Um `cte` de outra chave que não a do evento lança `ErroDFe`.
- **CT-e Simplificado** (`<CTeSimp>`, `tpCTe` 5 e 6): `autorizarSimp(cteSimp, { cert })` devolve o `cteSimpProc`; `gerarCTeSimp`, `validarCTeSimp` e `gerarAssinadoSimp` como os do 57.

### Eventos e distribuição

Cada evento tem a sua função, que gera, assina e envia o `eventoCTe` (`gerarEvento…` só gera). Sucesso é `sucesso` (cStat 134, 135 ou 136), com o `procEventoCTe` em `xmlProc`.

| Função | Evento | Quem envia |
|---|---|---|
| `cartaCorrecao`, `cancelar` | 110110, 110111 | emitente |
| `enviarEPEC` | 110113, a partir do CT-e com `tpEmis` 4 | emitente |
| `comprovanteEntrega`, `cancelarComprovanteEntrega` | 110180, 110181 | emitente |
| `insucessoEntrega`, `cancelarInsucessoEntrega` | 110190, 110191 | emitente |
| `registroMultimodal`, `informacoesGTV` | 110160, 110170 | emitente |
| `vincularPagamento`, `cancelarVinculacaoPagamento` | 110300, 110301 | emitente |
| `prestacaoEmDesacordo`, `cancelarPrestacaoEmDesacordo` | 610110, 610111 | tomador |
| `apropriarCreditoPresumido`, `estornarApropriacaoCreditoPresumido` | 211110, 211111 (vão ao SVRS) | tomador |

```ts
import { readFileSync } from 'node:fs';
import { comprovanteEntrega, distribuicaoDFe, hashEntrega } from 'acbrjs/cte';

// chave e nProt do CT-e autorizado; hashEntrega é o SHA-1 da chave com a imagem do comprovante.
const foto = readFileSync('canhoto.jpg');
const ev = await comprovanteEntrega({
  chave, nProt, tpAmb: '2',
  dhEntrega: new Date(), nDoc: '12345678909', xNome: 'RECEBEDOR',
  hashEntrega: hashEntrega(chave, foto), dhHashEntrega: new Date(),
}, cert);
if (!ev.sucesso) throw new Error(`Evento rejeitado: ${ev.cStat} ${ev.xMotivo}`);
// Guarde ev.xmlProc (procEventoCTe).

const r = await distribuicaoDFe({ tpAmb: '2', cnpjCpf: '11222333000181', ultNSU: ultimoGuardado }, cert);
// Guarde r.ultNSU para a próxima consulta.
for (const d of r.documentos) {
  if (d.tipo === 'procCTe') console.log(d.chave, d.resumo.vTPrest); // d.xml é o cteProc completo
}
```

- A distribuição vem do Ambiente Nacional. Peça um só entre `ultNSU`, `nsu` e `chave`. Com `ultNSU` igual a `maxNSU`, ou cStat 137, espere 1 hora: consultar antes dá 656, como na NF-e.
- `consultarCadastro({ uf, tpAmb, cnpj?, cpf?, ie? }, cert)` consulta o cadastro de contribuintes da UF.
- Os eventos do tomador põem no evento o CNPJ ou CPF de quem assina, não o do emitente.

## NF-e de ponta a ponta

Sai de `acbrjs/nfe`. O certificado e o `ErroDFe` saem da raiz `acbrjs`.

```ts
import { readFileSync } from 'node:fs';
import { ErroDFe, lerCertificado } from 'acbrjs';
import { autorizar, cancelar, consultar, gerarDANFE, statusServico, type NFe } from 'acbrjs/nfe';

const cert = lerCertificado(readFileSync('certificado.pfx'), 'senha');

const status = await statusServico('MG', '2', cert);
if (!status.emOperacao) throw new Error(`SEFAZ: ${status.cStat} ${status.xMotivo}`);

const mun = { cMun: '3131901', xMun: 'ITABIRITO', UF: 'MG', CEP: '35450000' };
const nfe: NFe = {
  ide: {
    cUF: 31, natOp: 'VENDA DE MERCADORIA', serie: 888, nNF: 1, dhEmi: new Date(), tpNF: '1', idDest: '1',
    cMunFG: mun.cMun, tpImp: '1', tpEmis: '1', tpAmb: '2', finNFe: '1', indFinal: '1', indPres: '1',
    procEmi: '0', verProc: 'meu-sistema 1.0',
  },
  emit: {
    CNPJCPF: '11222333000181', xNome: 'NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL',
    enderEmit: { xLgr: 'RUA A', nro: '1', xBairro: 'CENTRO', ...mun }, IE: '12345678901', CRT: '3',
  },
  dest: {
    CNPJCPF: '11144477735', xNome: 'CONSUMIDOR', indIEDest: '9',
    enderDest: { xLgr: 'RUA B', nro: '2', xBairro: 'CENTRO', ...mun, cPais: '1058', xPais: 'BRASIL' },
  },
  det: [{
    prod: {
      cProd: '1', xProd: 'PRODUTO', NCM: '61051000', CFOP: '5102', uCom: 'UN', qCom: 1, vUnCom: 100, vProd: 100,
      uTrib: 'UN', qTrib: 1, vUnTrib: 100, indTot: '1',
    },
    imposto: {
      ICMS: { tipo: '00', orig: '0', modBC: '3', vBC: 100, pICMS: 18, vICMS: 18 },
      PIS: { CST: '07' }, COFINS: { CST: '07' },
      IBSCBS: {
        CST: '000', cClassTrib: '000001',
        gIBSCBS: { vBC: 100, gIBSUF: { pIBSUF: 0.1, vIBSUF: 0.1 }, gIBSMun: { pIBSMun: 0, vIBSMun: 0 }, vIBS: 0.1, gCBS: { pCBS: 0.9, vCBS: 0.9 } },
      },
    },
  }],
  // O gerador não soma os itens: os totais vão prontos.
  total: {
    ICMSTot: { vBC: 100, vICMS: 18, vProd: 100, vNF: 100 },
    IBSCBSTot: { vBCIBSCBS: 100, gIBS: { gIBSUF: { vIBSUF: 0.1 }, vIBS: 0.1 }, gCBS: { vCBS: 0.9 } },
  },
  transp: { modFrete: '9' },
  pag: { detPag: [{ indPag: '0', tPag: '01', vPag: 100 }] },
};

try {
  const r = await autorizar(nfe, { cert, validarXSD: true });
  if (r.avisos.length) console.warn(r.avisos);
  if (!r.autorizado) throw new Error(`Rejeitada: ${r.cStat} ${r.xMotivo}`);
  // Guarde r.xmlProc (nfeProc), r.chave e r.nProt.

  const pdf = await gerarDANFE(r.xmlProc!);

  const c = await consultar(r.chave, '2', cert); // c.cStat 100: autorizada

  const canc = await cancelar({ chave: r.chave, nProt: r.nProt!, xJust: 'Venda nao concretizada', tpAmb: '2' }, cert);
  if (!canc.sucesso) throw new Error(`Cancelamento rejeitado: ${canc.cStat} ${canc.xMotivo}`);
  // Guarde canc.xmlProc (procEventoNFe).
} catch (e) {
  if (e instanceof ErroDFe && (e.tipo === 'tempo' || e.tipo === 'conexao')) {
    // A NF-e pode ter sido autorizada mesmo sem resposta. Consulte a chave antes de reenviar.
  }
  throw e;
}
```

- O envio é síncrono, uma nota por lote. Se a SEFAZ devolver um recibo (103), `autorizar` consulta o recibo até 5 vezes, com 1 s entre as consultas (`tentativas`, `intervaloMs`).
- `cartaCorrecao({ chave, tpAmb, nSeqEvento, xCorrecao }, cert)`: `xCorrecao` de 15 a 1000 caracteres. Cada carta nova leva o `nSeqEvento` seguinte.
- `inutilizar({ uf, tpAmb, ano, cnpj, serie, nNFIni, nNFFin, xJust }, cert)`: sucesso é cStat 102, com o `ProcInutNFe` em `xmlProc`. É definitivo.
- O emitente de MG precisa usar o município do cadastro na SEFAZ. Outro dá a rejeição 480.

## BP-e TM de ponta a ponta

O BP-e TM (transporte metropolitano) resume as viagens de cada equipamento, como a catraca de um ônibus. Sai de `acbrjs/bpe`.

```ts
import { readFileSync, writeFileSync } from 'node:fs';
import { ErroDFe, lerCertificado } from 'acbrjs';
import { autorizarTM, cancelar, consultar, gerarDABPeTM, statusServico, type BPeTM } from 'acbrjs/bpe';

const cert = lerCertificado(readFileSync('certificado.pfx'), 'senha');

const status = await statusServico('MG', '2', cert);
if (!status.emOperacao) throw new Error(`SEFAZ: ${status.cStat} ${status.xMotivo}`);

const dhEmi = new Date();
const bpe: BPeTM = {
  ide: {
    cUF: 31, tpAmb: '2', serie: 888, nBP: 1, modal: '1', dhEmi, dCompet: dhEmi.toISOString().slice(0, 10),
    tpEmis: '1', verProc: 'meu-sistema 1.0', CFOP: '5351',
  },
  emit: {
    // Modal rodoviário exige o TAR (rejeição 414).
    CNPJ: '11444777000161', IE: '9876543210987', TAR: '1234567890', xNome: 'EMPRESA DE ONIBUS LTDA',
    IM: '00000', CNAE: '4921302', CRT: '3',
    enderEmit: { xLgr: 'RUA A', nro: '1', xBairro: 'CENTRO', cMun: '3149309', xMun: 'PEDRO LEOPOLDO', CEP: '33600000', UF: 'MG' },
  },
  detBPeTM: [{
    idEqpCont: 1, UFIniViagem: 'MG', UFFimViagem: 'MG', placa: 'ABC1234', prefixo: '123',
    det: [{
      nViagem: 1, cMunIni: '3149309', cMunFim: '3149309', nContInicio: '1', nContFim: '10', qPass: 10, vBP: 100,
      imp: { ICMS: { tipo: 'ICMS45', CST: '40' }, IBSCBS: { CST: '400', cClassTrib: '400001' } },
      Comp: [{ xNome: 'INTEIRA', qComp: 10 }],
    }],
  }],
  // O gerador não soma as viagens: os totais vão prontos.
  total: {
    qPass: 10, vBP: 100, ICMSTot: { vBC: 0, vICMS: 0 }, vTotDFe: 100,
    IBSCBSTot: {
      vBCIBSCBS: 0,
      gIBS: { gIBSUF: { vDif: 0, vDevTrib: 0, vIBSUF: 0 }, gIBSMun: { vDif: 0, vDevTrib: 0, vIBSMun: 0 }, vIBS: 0 },
      gCBS: { vDif: 0, vDevTrib: 0, vCBS: 0 },
    },
  },
};

try {
  const r = await autorizarTM(bpe, { cert, validarXSD: true });
  if (!r.autorizado) throw new Error(`Rejeitado: ${r.cStat} ${r.xMotivo}`);
  // Guarde r.xmlProc (bpeTMProc), r.chave e r.nProt.

  // O XML só tem o código IBGE do município: o nome vem de `municipios`.
  const pdf = await gerarDABPeTM(r.xmlProc!, { municipios: { '3149309': 'PEDRO LEOPOLDO' }, nomeLinha: 'CENTRO' });
  writeFileSync(`${r.chave}.pdf`, pdf);

  const c = await consultar(r.chave, '2', cert); // c.cStat 100: autorizado

  const canc = await cancelar({ chave: r.chave, nProt: r.nProt!, xJust: 'Viagens lancadas em duplicidade', tpAmb: '2' }, cert);
  if (!canc.sucesso) throw new Error(`Cancelamento rejeitado: ${canc.cStat} ${canc.xMotivo}`);
  // Guarde canc.xmlProc (procEventoBPe). Ele também imprime a faixa no DABPe:
  await gerarDABPeTM(r.xmlProc!, { cancelamento: canc.xmlProc! });
} catch (e) {
  if (e instanceof ErroDFe && (e.tipo === 'tempo' || e.tipo === 'conexao')) {
    // O BP-e pode ter sido autorizado mesmo sem resposta. Consulte a chave antes de reenviar.
  }
  throw e;
}
```

- Este perfil (ICMS isento, CST 40, e IBS/CBS CST 400 com totais zerados) foi o autorizado em MG. Com ICMS tributado (`ICMS00`), MG homologação devolveu 700 mesmo com a base fechando.
- A IE e o TAR são os do cadastro do emitente na SEFAZ. IE de outro CNPJ dá 231.
- Com vários equipamentos (`detBPeTM`), o DABPe abre um bloco por equipamento. Uma viagem não se parte entre páginas.
- `autorizarTM` devolve `avisos` sempre vazio: não há conferência local no BP-e.

## NFS-e Padrão Nacional de ponta a ponta

O emitente manda a DPS (Declaração de Prestação de Serviço) assinada à Sefin Nacional, que devolve a NFS-e pronta, com a chave de 50 dígitos. O transporte é REST com JSON, com o mesmo certificado A1. Sai de `acbrjs/nfse`.

`tpAmb: '2'` é a produção restrita, o ambiente de testes. Ele também escolhe o leiaute: a produção restrita já usa a NT 009, a produção ainda não.

```ts
import { readFileSync, writeFileSync } from 'node:fs';
import { ErroDFe, lerCertificado } from 'acbrjs';
import { cancelar, consultar, consultarDPS, emitir, gerarDANFSe, type DPS } from 'acbrjs/nfse';

const cert = lerCertificado(readFileSync('certificado.pfx'), 'senha');
const cfg = { cert, tpAmb: '2' as const };

const dps: DPS = {
  tpAmb: '2', dhEmi: new Date(), verAplic: 'meu-sistema 1.0', serie: 888, nDPS: 1,
  dCompet: new Date().toISOString().slice(0, 10), cLocEmi: '3131901',
  // O município pode exigir a IM (E0116).
  prest: { CNPJ: '11222333000181', IM: '12345', regTrib: { opSimpNac: '1', regEspTrib: '0' } },
  toma: { CPF: '11144477735', xNome: 'TOMADOR' },
  serv: { locPrest: { cLocPrestacao: '3131901' }, cServ: { cTribNac: '010301', xDescServ: 'DESENVOLVIMENTO DE SISTEMAS' } },
  valores: { vServPrest: { vServ: 100 }, trib: { tribMun: { tribISSQN: '1', tpRetISSQN: '1' }, totTrib: {} } },
};

try {
  const r = await emitir(dps, { cert, validarXSD: true });
  if (!r.autorizado) throw new Error(r.erros.map((e) => `${e.codigo} ${e.descricao}`).join('; '));
  // Guarde r.xmlNFSe (a NFS-e), r.chave e r.idDPS.

  writeFileSync(`${r.chave}.pdf`, await gerarDANFSe(r.xmlNFSe!));

  const c = await consultar(r.chave!, cfg); // c.encontrada, c.xmlNFSe

  const canc = await cancelar({ chave: r.chave!, cMotivo: '2', xMotivo: 'Servico nao prestado ao cliente', tpAmb: '2' }, { cert });
  if (!canc.sucesso) throw new Error(canc.erros.map((e) => `${e.codigo} ${e.descricao}`).join('; '));
  // Guarde canc.xmlEvento. O DANFSe da nota cancelada: gerarDANFSe(xml, { cancelada: true }).
} catch (e) {
  if (e instanceof ErroDFe && (e.tipo === 'tempo' || e.tipo === 'conexao')) {
    // A NFS-e pode ter sido gerada mesmo sem resposta. Consulte a DPS antes de reenviar.
    const d = await consultarDPS(dps, cfg); // d.encontrada: d.chave é a da NFS-e gerada
  }
  throw e;
}
```

- Rejeição volta em `erros` (`codigo`, `descricao`, `complemento`), com `autorizado` ou `sucesso` falso. `alertas` não impedem a NFS-e.
- O Id da DPS é sempre recalculado a partir de `cLocEmi`, prestador, `serie` e `nDPS`. Reenviar depois de uma falha de rede: mesma `serie` e `nDPS`, depois de `consultarDPS`.
- **Substituição:** `emitir` com `dps.subst = { chSubstda, cMotivo, xMotivo? }`. A Sefin cancela a substituída sozinha (evento 105102); `consultarEventos(chSubstda, '105102', cfg)` mostra.
- `consultarEventos(chave, tipo, { ...cfg, nSeq? })` traz um evento por vez: a Sefin não lista todos. O cancelamento é `'101101'`, `nSeq` 1.
- **DANFSe:** `gerarDANFSe(xml, { cancelada?, substituida?, municipios? })`, uma página A4. O endereço do tomador só traz o código IBGE; passe `municipios: { '<código>': '<nome>' }` para imprimir o nome.

### Importar NFS-e pelo NSU

```ts
import { distribuicaoDFe } from 'acbrjs/nfse';

const r = await distribuicaoDFe({ nsu: ultimoGuardado, cnpjConsulta: '11222333000181' }, cfg);
// Guarde r.ultNSU para a próxima consulta.
for (const d of r.documentos) {
  // d.tipo 'NFSE' ou 'EVENTO' (d.tipoEvento 'CANCELAMENTO'); d.xml já aberto; d.chave da nota.
}
```

- Vêm os documentos com NSU maior que o pedido. Na primeira consulta, use zero.
- Sem `cnpjConsulta`, a produção restrita respondeu `REJEICAO` sem erro. Informe sempre.
- `r.status` `NENHUM_DOCUMENTO_LOCALIZADO`: não há mais nada. O limite de consumo da ADN não é documentado; não consulte em laço.

## MDF-e de ponta a ponta

O Manifesto Eletrônico de Documentos Fiscais (modelo 58, layout 3.00) sai de `acbrjs/mdfe`. A autorização é síncrona, vai ao `MDFeRecepcaoSinc` e devolve o `mdfeProc`. Todos os serviços passam pelo SVRS e levam o header SOAP `mdfeCabecMsg`, que a biblioteca monta.

```ts
import { readFileSync, writeFileSync } from 'node:fs';
import { ErroDFe, lerCertificado } from 'acbrjs';
import { autorizar, cancelar, consultar, consultarNaoEncerrados, encerrar, gerarDAMDFE, gerarPDFEvento, incluirCondutor, statusServico, type MDFe } from 'acbrjs/mdfe';

const cert = lerCertificado(readFileSync('certificado.pfx'), 'senha');

const status = await statusServico('MG', '2', cert);
if (!status.emOperacao) throw new Error(`SEFAZ: ${status.cStat} ${status.xMotivo}`);

const mdfe: MDFe = {
  ide: {
    cUF: 31, tpAmb: '2', tpEmit: '1', serie: 888, nMDF: 1, modal: '1', dhEmi: new Date(), tpEmis: '1', procEmi: '0',
    verProc: 'meu-sistema 1.0', UFIni: 'MG', UFFim: 'SP',
    infMunCarrega: [{ cMunCarrega: '3106200', xMunCarrega: 'BELO HORIZONTE' }],
  },
  emit: {
    CNPJ: '11222333000181', IE: '12345678901', xNome: 'TRANSPORTADORA LTDA',
    enderEmit: { xLgr: 'RUA A', nro: '1', xBairro: 'CENTRO', cMun: '3106200', xMun: 'BELO HORIZONTE', UF: 'MG' },
  },
  infModal: {
    rodo: {
      infANTT: {
        RNTRC: '12345678',
        infCIOT: [{ CIOT: '123456789012', CNPJ: '11222333000181' }],
        infContratante: [{ xNome: 'CONTRATANTE', CNPJ: '11444777000161' }],
        infPag: [{ xNome: 'RESPONSAVEL', CNPJ: '11444777000161', Comp: [{ tpComp: '01', vComp: 100 }], vContrato: 100, indPag: '0', infBanc: { CNPJIPEF: '11444777000161' } }],
      },
      veicTracao: {
        cInt: '001', placa: 'ABC1D23', tara: 5000, capKG: 4500, tpRod: '01', tpCar: '02', UF: 'MG',
        condutor: [{ xNome: 'JOAO', CPF: '11144477735' }],
      },
    },
  },
  infDoc: {
    infMunDescarga: [{
      cMunDescarga: '3550308', xMunDescarga: 'SAO PAULO',
      infCTe: [{ chCTe: '35261211222333000181570010000001011000001017' }], // o CT-e que o manifesto transporta
    }],
  },
  seg: [{ infResp: { respSeg: '1' }, infSeg: { xSeg: 'SEGURADORA', CNPJ: '11444777000161' }, nApol: '1234' }],
  tot: { qCTe: 1, vCarga: 1000, cUnid: '01', qCarga: 500 },
};

try {
  const r = await autorizar(mdfe, { cert, validarXSD: true });
  if (r.avisos.length) console.warn(r.avisos);
  if (!r.autorizado) throw new Error(`Rejeitado: ${r.cStat} ${r.xMotivo}`);
  // Guarde r.xmlProc (mdfeProc), r.chave e r.nProt.

  writeFileSync(`${r.chave}.pdf`, await gerarDAMDFE(r.xmlProc!, { logo: readFileSync('logo.png') }));

  const c = await consultar(r.chave, '2', cert); // c.cStat 100: autorizado, 101 cancelado, 132 encerrado

  const enc = await encerrar({ chave: r.chave, nProt: r.nProt!, cUF: '35', cMun: '3550308', tpAmb: '2' }, cert);
  if (!enc.sucesso) throw new Error(`Encerramento rejeitado: ${enc.cStat} ${enc.xMotivo}`);
  // Guarde enc.xmlProc (procEventoMDFe) e imprima o evento:
  const pdfEvento = await gerarPDFEvento(enc.xmlProc!, { mdfe: r.xmlProc! });
} catch (e) {
  if (e instanceof ErroDFe && (e.tipo === 'tempo' || e.tipo === 'conexao')) {
    // O MDF-e pode ter sido autorizado mesmo sem resposta. Consulte a chave antes de reenviar.
  }
  throw e;
}

// Outro MDF-e, para cancelar em vez de encerrar (xJust de 15 a 255 caracteres).
declare const chave: string, nProt: string;
await cancelar({ chave, nProt, xJust: 'MDF-e emitido por engano', tpAmb: '2' }, cert);

// Inclusão de condutor (110114): nProt não entra.
await incluirCondutor({ chave, tpAmb: '2', condutor: { xNome: 'MARIA', CPF: '11144477735' } }, cert);

// Um MDF-e aberto bloqueia o próximo da mesma placa: veja os que sobraram.
const abertos = await consultarNaoEncerrados({ uf: 'MG', tpAmb: '2', CNPJ: '11222333000181' }, cert);
for (const a of abertos.mdfes) console.log(a.chave, a.nProt); // cStat 112: nenhum
```

- `ide.tpEmit` decide os documentos citados: `1` (transportadora) leva `infCTe` em cada `infMunDescarga`; `2` (carga própria) e `3` (CT-e globalizado), `infNFe`. O aquaviário também aceita `infMDFeTransp`.
- O modal vai em `infModal` (`rodo`, `aereo`, `aquav` ou `ferrov`) e tem de bater com `ide.modal` (`'1'` a `'4'`). `validarMDFe` valida o MDF-e e o XSD do modal. O IBS/CBS não existe no layout 3.00.
- Só o cStat 100 autoriza. `autorizar` também recusa, antes de enviar, o XML em string que não seja `<MDFe>` de modelo 58.
- **Encerre ou cancele todo MDF-e de teste.** Um MDF-e aberto bloqueia o próximo da mesma placa; `consultarNaoEncerrados` lista os que sobraram (cStat 111 há, 112 não há).
- Eventos, cada um com a sua função (e `gerarEvento…` para só gerar): `cancelar` (110111), `encerrar` (110112), `incluirCondutor` (110114), `incluirDFe` (110115), `pagamentoOperacao` (110116), `confirmarServico` (110117) e `alterarPagamento` (110118). Sucesso é `sucesso` (cStat 135 ou 136), com o `procEventoMDFe` em `xmlProc`. Os de pagamento e a inclusão de DF-e só têm envio simulado; em homologação a SEFAZ-MG pede outro perfil de emitente ou MDF-e (723, 748 e 708).
- **Distribuição** (`distribuicaoDFe({ tpAmb, uf, cnpjCpf, ultNSU? | nsu? }, cert)`): só por último NSU ou por NSU; não há consulta por chave. Vai ao SVRS pela UF pedida. Com `ultNSU` igual a `maxNSU`, ou cStat 137, espere antes de consultar de novo: senão, 656.
- **DAMDFE:** `gerarDAMDFE(xml, { logo?, cancelado?, encerrado?, sistema? })`, de `mdfeProc` ou do MDF-e sem protocolo (sai "MDF-E NÃO ENVIADO PARA SEFAZ"). Retrato A4 dos 4 modais, com a relação de documentos em páginas de continuação. Não há DAMDFE paisagem.
- **PDF de evento:** `gerarPDFEvento(procEventoMDFe, { mdfe?, sistema? })`, para os 7 eventos. Com `mdfe`, imprime também os quadros do documento e do emitente. Um `mdfe` de outra chave que não a do evento lança `ErroDFe`.
- **Contingência offline** (`tpEmis: '2'`): gere e assine antes com `gerarAssinado(mdfe, cert)` (o QR Code leva o `sign`), imprima o DAMDFE e transmita o **mesmo XML** depois com `autorizar(xml, { cert })`. O MDF-e não tem SVC nem EPEC, e não leva `dhCont` nem `xJust`.

## Importar notas pelo NSU (NF-e)

A distribuição DF-e do Ambiente Nacional entrega as NF-e emitidas contra um CNPJ. Sai de `acbrjs/nfe`.

```
distribuicaoDFe(ultNSU) ──▶ resNFe (resumo) ──manifestar(210210)──▶ aguarda
distribuicaoDFe(ultNSU novo) ──▶ procNFe (XML completo, em NSU novo)
                             ──▶ procEventoNFe 110111 ──▶ a nota importada foi cancelada
```

```ts
import { distribuicaoDFe, manifestar } from 'acbrjs/nfe';

const r = await distribuicaoDFe({ tpAmb: '2', ufAutor: 'MG', cnpj: '11222333000181', ultNSU: ultimoGuardado }, cert);
// Guarde r.ultNSU para a próxima consulta.
for (const d of r.documentos) {
  if (d.tipo === 'resNFe' && d.resumo.cSitNFe === '1') {
    await manifestar({ chave: d.chave!, tpAmb: '2', cnpj: '11222333000181', tipo: '210210' }, cert);
  }
  // d.tipo 'procNFe': d.xml é o nfeProc completo.
}
```

Cada documento traz `nsu`, `schema`, `tipo` (`resNFe`, `procNFe`, `resEvento`, `procEventoNFe` ou `outro`), `xml` já aberto, `chave` e, nos resumos e eventos, `resumo`. Também dá para pedir um NSU (`nsu`) ou uma chave (`chave`) no lugar de `ultNSU`.

Regras de uso:

- Guarde o `ultNSU` devolvido e mande-o na próxima consulta. Na primeira, use zero: vêm os documentos dos últimos 90 dias.
- `ultNSU` menor que `maxNSU`: há mais lotes; pode consultar de novo em seguida.
- `ultNSU` igual a `maxNSU`, ou cStat 137: não há mais nada. Espere 1 hora antes de consultar de novo.
- Consultar sem esperar leva à rejeição 656 (consumo indevido) e a um bloqueio temporário do CNPJ.
- A biblioteca não faz laço, não guarda NSU e não manifesta sozinha. Isso é regra do cliente.

`manifestar` aceita `210200` (confirmação), `210210` (ciência), `210220` (desconhecimento) e `210240` (operação não realizada, com `xJust` de 15 a 255 caracteres). O XML completo só é liberado depois da ciência. Sucesso é `sucesso` (cStat 135 ou 136); 573 quer dizer que a manifestação já estava registrada.

Em produção, a consulta conta para o limite do 656 e a manifestação é um evento fiscal real.

## DANFE (NF-e)

```ts
import { writeFileSync } from 'node:fs';
import { gerarDANFE } from 'acbrjs/nfe';

// nfeProc (autorizada) ou NFe sem protocolo. Logo PNG/JPEG opcional (Buffer ou base64).
const pdf = await gerarDANFE(xml, { logo, cancelada: false, sistema: 'Meu sistema' });
writeFileSync('danfe.pdf', pdf);
```

- Retrato A4, no leiaute da reforma tributária (o `TfrlDANFeRLRetratoRTC` do ACBr): quadros de IBS, CBS e IS, regime tributário do emitente e bases, alíquotas e valores de ICMS, IBS, CBS, IS e IPI por item. `leiaute: 'padrao'` volta ao retrato anterior.
- Os itens continuam em novas páginas; o que não cabe nos dados adicionais vai para um quadro depois dos itens.
- Sem protocolo, sai "NF-E NÃO ENVIADA PARA SEFAZ" no lugar do código de barras. Em homologação, a tarja "SEM VALOR FISCAL".
- `sistema` é o texto do canto inferior direito; sem ele, nada é impresso.
- `cancelada: true` imprime a faixa "NF-e CANCELADA" quando o XML não traz o cancelamento.
- Em contingência: o aviso e a linha de entrada; na FS-DA e FS-IA, o 2º código de barras; no EPEC, o registro do evento (opção `epec`).
- Fora: paisagem, simplificado e ISSQN.

### Impressão com eventos

```ts
import { consultar, imprimir } from 'acbrjs/nfe';

// Sem evento, o DANFE; com eventos, o PDF de um deles (cancelamento, CC-e, manifestação…).
const { eventos } = await consultar(chave, '2', cert);
const pdf = await imprimir(xmlProc, eventos, { logo, sistema: 'Meu sistema' });
```

- O evento é escolhido como no ACBr: o primeiro da lista com a chave da nota. Sem nenhum da chave, sai o primeiro da lista, sem os quadros da nota. A ordem é a da lista; para imprimir o cancelamento, passe-o primeiro ou use `gerarPDFEvento`.
- `gerarPDFEvento(procEventoNFe, { nfe, logo, sistema })` imprime um evento escolhido. Sem `nfe`, saem só os quadros da nota e do evento. Uma `nfe` de outra chave que não a do evento lança `ErroDFe`.

## API HTTP

```bash
npm start   # porta 3000; mude com PORT
```

Todas as rotas são `POST` com JSON e levam `certificado` (o `.pfx` em base64) e `senha`. O certificado é aberto a cada pedido e não fica guardado.

Produção fica bloqueada por padrão: todo `tpAmb` diferente de `'2'` volta com 422. Para liberar, defina `CTEOS_PRODUCAO=1` (rotas do OS), `CTE_PRODUCAO=1` (rotas `/cte/*`, do modelo 57) ou `MDFE_PRODUCAO=1` (rotas `/mdfe/*`) no ambiente do servidor ou no `.env` (o `npm start` lê o `.env`). Uma trava não libera a outra.

| Rota | Campos além do certificado |
|---|---|
| `/status` | `uf`, `tpAmb` |
| `/autorizar` | `cte` (o objeto `CTeOS`, datas `dh*` em ISO 8601), `validarXSD?`, `timeoutMs?` |
| `/consultar` | `chave`, `tpAmb` |
| `/cancelar` | `chave`, `nProt`, `xJust`, `tpAmb`, `nSeqEvento?`, `dhEvento?` |
| `/cte/status`, `/cte/consultar`, `/cte/cancelar` | Os mesmos campos das rotas do OS |
| `/cte/autorizar` | `cte` (o objeto `CTe` do modelo 57 ou o XML já assinado), `validarXSD?`, `timeoutMs?` |
| `/mdfe/status` | `uf`, `tpAmb` |
| `/mdfe/autorizar` | `mdfe` (o objeto `MDFe`, datas `dh*` em ISO 8601, ou o XML já assinado), `validarXSD?`, `timeoutMs?` |
| `/mdfe/consultar` | `chave`, `tpAmb` |
| `/mdfe/cancelar` | `chave`, `nProt`, `xJust`, `tpAmb`, `dhEvento?` |
| `/mdfe/encerrar` | `chave`, `nProt`, `cUF`, `cMun`, `tpAmb`, `dtEnc?`, `indEncPorTerceiro?`, `dhEvento?` |
| `/mdfe/nao-encerrados` | `uf`, `tpAmb`, `CNPJ` ou `CPF` |

`/consultar` e `/cancelar` recusam com 422 a chave que não seja de CT-e OS (modelo 67, posições 21-22); `/cte/consultar` e `/cte/cancelar`, a que não seja de modelo 57. `/mdfe/consultar`, `/mdfe/cancelar` e `/mdfe/encerrar` recusam com 422 a chave que não seja de modelo 58. Eventos, Simplificado, distribuição e cadastro não têm rota; no MDF-e, também ficam sem rota a inclusão de condutor e de DF-e, os eventos de pagamento e a distribuição.

Na autorização, vale o `tpAmb` do documento que `autorizar` vai enviar (o objeto ou o XML em `cte`, ou em `mdfe` nas rotas `/mdfe/*`), seja qual for o do corpo. Nas demais rotas, vale só o `tpAmb` do pedido: um campo `cte` ou `mdfe` mandado junto não decide a trava.

`/dacte` devolve o PDF do DACTE OS (`application/pdf`) e não pede certificado. O corpo é o `cteOSProc`:

- XML puro, com as opções na query: `?cancelado=1&sistema=...`;
- ou JSON: `{ xml, logo?, cancelado?, sistema? }`, com `logo` PNG ou JPEG em base64.

`/mdfe/damdfe` faz o mesmo com o `mdfeProc` (opções `logo`, `cancelado`, `encerrado` e `sistema`, no JSON ou na query); XML de outro documento volta 422.

`/cte/dacte` faz o mesmo com o `cteProc` ou o `cteSimpProc` do modelo 57 e aceita também `leiaute` (`retrato` ou `a5`), no JSON ou na query. XML de outro modelo ou leiaute desconhecido voltam 422.

Rejeição da SEFAZ volta com HTTP 200 e o resultado da função. `ErroDFe` volta como `{ tipo, erro }`: `certificado` 400, `validacao` 422, `conexao` e `sefaz` 502, `tempo` 504. A collection do Insomnia está em `insomnia.json`.

## Contingência

O `tpEmis` do documento escolhe a contingência:

| Documento | `tpEmis` | Para onde vai |
|---|---|---|
| CT-e OS | `2` offline | UF, quando ela voltar. QR Code com `sign`; `dhCont` e `xJust` obrigatórios |
| CT-e OS | `7` SVC-RS, `8` SVC-SP | O SVC, na hora. Sem `dhCont` e `xJust` (a SEFAZ rejeita com 586) |
| CT-e 57 | `2` offline, `7` SVC-RS, `8` SVC-SP | Como no OS |
| CT-e 57 | `4` EPEC | O evento 110113 (`enviarEPEC(xml, cert, { xJust })`); o CT-e à UF, depois. QR Code com `sign` |
| NF-e | `2` FS-IA, `5` FS-DA | UF, quando ela voltar. DANFE com o 2º código de barras |
| NF-e | `4` EPEC | O evento ao Ambiente Nacional (`enviarEPEC`); a nota à UF, depois |
| NF-e | `6` SVC-AN, `7` SVC-RS | O SVC, na hora |
| BP-e TM | `2` offline | UF, quando ela voltar. QR do DABPe com `sign` (opção `cert`) |
| MDF-e | `2` offline | UF, quando ela voltar. QR Code com `sign`; sem `dhCont` nem `xJust` (o MDF-e não tem SVC nem EPEC) |

Fora do CT-e SVC e do MDF-e, `dhCont` e `xJust` (15 a 256 caracteres) são obrigatórios em contingência e proibidos com `tpEmis: '1'`.

Na offline, gere e assine antes, imprima e transmita o **mesmo XML** depois. `autorizar` e `autorizarTM` aceitam o XML assinado (no MDF-e, `gerarAssinado` e `autorizar`); gerar de novo sortearia outra chave.

```ts
import { gerarAssinado, autorizar, gerarDACTE } from 'acbrjs/cteos';

const xml = gerarAssinado({ ...cte, ide: { ...cte.ide, tpEmis: '2', dhCont: new Date(), xJust: 'SEFAZ fora do ar desde as 10h' } }, cert);
await gerarDACTE(xml);                       // guarde o xml
const r = await autorizar(xml, { cert });    // quando a SEFAZ voltar
```

EPEC da NF-e:

```ts
import { assinar } from 'acbrjs';
import { gerarNFe, enviarEPEC, gerarDANFE, autorizar } from 'acbrjs/nfe';

const xml = assinar(gerarNFe(nfe), 'infNFe', cert);   // ide.tpEmis '4'
const ev = await enviarEPEC(xml, cert);               // sucesso com cStat 136
const pdf = await gerarDANFE(xml, { epec: { nProt: ev.nProt!, dhRegEvento: ev.dhRegEvento } });
const r = await autorizar(xml, { cert });             // quando a UF voltar
```

Consulta, cancelamento e carta de correção continuam na UF. Com `svc` (o último parâmetro de `consultar`, ou `svc: true` no pedido do evento), vão ao SVC do `tpEmis` da chave, enquanto ele estiver ativo. `statusServico(uf, tpAmb, cert, 'SVC-AN')` confere o SVC.

## Resultados e erros

Rejeição da SEFAZ não é exceção. Ela volta no resultado com `cStat` e `xMotivo`:

| Função | CT-e e CT-e OS | NF-e | BP-e TM | MDF-e |
|---|---|---|---|---|
| `statusServico` | `emOperacao` (cStat 107) | igual | igual | igual |
| `autorizar` (`autorizarTM` no BP-e) | `autorizado` (cStat 100 ou 150 no protocolo) | 100, 120 ou 150 | igual | só 100 |
| `consultar` | cStat 100 autorizado, 101 cancelado, 110 denegado | 100, 120, 150 autorizada; 101, 151 cancelada; 110 denegada | 100 autorizado, 101 cancelado | 100 autorizado, 101 cancelado, 132 encerrado |
| `cancelar`, `cartaCorrecao` | `sucesso` (cStat 134, 135 ou 136) | `sucesso` (cStat 135, 136 ou 155) | `sucesso` (cStat 135 ou 136), sem carta de correção | `cancelar` e os outros 6 eventos: `sucesso` (cStat 135 ou 136) |
| `inutilizar` | — | `sucesso` (cStat 102) | — | — |
| `manifestar` | — | `sucesso` (cStat 135 ou 136) | — | — |
| `distribuicaoDFe` | cStat 138 com documentos, 137 sem | igual | — | `documentos` preenchido, ou vazio (137) |
| `consultarCadastro` | cStat 111 (um cadastro) ou 112 (vários) | — | — | — |
| `consultarNaoEncerrados` | — | — | — | cStat 111 (há MDF-e aberto) ou 112 (não há) |

Os demais problemas lançam `ErroDFe` (o antigo `ErroCTe` continua exportado como apelido), cujo campo `tipo` diz o que houve:

| `tipo` | Quando |
|---|---|
| `certificado` | Senha errada, arquivo inválido, certificado vencido ou ainda não válido. |
| `validacao` | Campo obrigatório vazio, XSD reprovado, chave ou justificativa inválida. Nada foi enviado. |
| `tempo` | A SEFAZ não respondeu no prazo (30 s por padrão). |
| `conexao` | Falha de rede, DNS ou TLS. A SEFAZ pode estar fora do ar. |
| `sefaz` | A SEFAZ respondeu com erro HTTP ou fora do formato esperado. |

Em `tempo` e `conexao` durante a autorização, o envio pode ter chegado à SEFAZ. Consulte a chave antes de reenviar.

`autorizar` também devolve `avisos`. Eles cobrem CNPJ, CPF, município ou chave com dígito errado e, na NF-e, a soma dos itens diferente de `ICMSTot/vProd`. Não impedem o envio. A IE não é conferida.

## Particularidades

- A chave, o `Id` e o `cDV` são sempre recalculados. Sem `cCT`, o código é sorteado.
- O IBS/CBS é opcional no modelo. MG já o exige em homologação (rejeição 310).
- Os textos perdem acentos e caracteres fora do ASCII visível, como no ACBr.
- Os endereços dos serviços vêm de `data/ACBrCTeServicos.ini`, `data/ACBrNFeServicos.ini`, `data/ACBrBPeServicos.ini` e `data/ACBrMDFeServicos.ini`, copiados do ACBr. Os da NFS-e são fixos em `src/nfse/servicos.ts`.

## Testes

```bash
npm test
npm run typecheck
```

Os testes sem rede comparam o XML com o do ACBr, validam no XSD e verificam a assinatura. Os testes reais só rodam com variáveis de ambiente; veja os comentários em `test/cte/*.test.ts` (CT-e modelo 57), em `test/cteos/*.test.ts` (CT-e OS), em `test/nfe/*.test.ts` (NF-e), em `test/bpe/*.test.ts` (BP-e TM), em `test/nfse/*.test.ts` (NFS-e) e em `test/mdfe/*.test.ts` (MDF-e).


## Licença e origem

O `acbrjs` é um porte modificado, de Delphi para TypeScript, de partes do [Projeto ACBr](https://projetoacbr.com.br) (ACBrCTe, ACBrNFe, ACBrBPe, ACBrNFSeX e ACBrMDFe). O ACBr é de Daniel Simões de Almeida e colaboradores, distribuído sob a LGPL 2.1 ou posterior.

Por isso o `acbrjs` também é distribuído sob a **GNU Lesser General Public License 2.1 ou posterior** (`LGPL-2.1-or-later`). O texto está em [`LICENSE`](LICENSE).

O que mudou em relação ao ACBr: o código foi reescrito em TypeScript entre novembro e dezembro de 2026, a partir da revisão r49538 do SVN. Comportamentos diferentes do original estão em `PROGRESSO.md` e em `planos/*/PROGRESSO.md`, seção Desvios. Os arquivos `data/*.ini`, os XSD de `schemas/` e o logo da NFS-e são copiados sem alteração do ACBr e dos portais fiscais.

Sem garantia de nenhum tipo. Veja a seção 15 da licença.
