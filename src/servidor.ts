import { createServer, type IncomingMessage } from 'node:http';
import { autorizar, cancelar, consultar, gerarDACTE, statusServico, type PedidoCancelamento } from './cte/os/index.ts';
import * as cte57 from './cte/index.ts';
import * as mdfe from './mdfe/index.ts';
import { ErroDFe, lerCertificado, lerTag, type Certificado, type TipoErro } from './index.ts';

const LIMITE_BYTES = 1024 * 1024;
const HTTP: Record<TipoErro, number> = { certificado: 400, validacao: 422, tempo: 504, conexao: 502, sefaz: 502 };

// O corpo vem do cliente; quem valida os campos é a própria biblioteca (tag() e ErroDFe).
type Dados = Record<string, any>;

/** As rotas do OS recusam chave de outro modelo (posições 21-22), antes de falar com a SEFAZ. A chave malformada fica para a biblioteca. */
function chaveOS(chave: unknown): string {
  if (typeof chave === 'string' && /^\d{44}$/.test(chave) && chave.slice(20, 22) !== '67') {
    throw new ErroDFe('validacao', `Chave não é de CT-e OS (modelo 67): ${chave}`);
  }
  return chave as string;
}

/** As rotas `/cte/*` (modelo 57) recusam chave de outro modelo, como as do OS recusam a que não é 67. */
function chave57(chave: unknown): string {
  if (typeof chave === 'string' && /^\d{44}$/.test(chave) && chave.slice(20, 22) !== '57') {
    throw new ErroDFe('validacao', `A rota /cte/… só aceita chave de modelo 57; esta é de modelo ${chave.slice(20, 22)}`);
  }
  return chave as string;
}

const rotas57: Record<string, (d: Dados, cert: Certificado) => Promise<unknown>> = {
  '/cte/status': (d, cert) => cte57.statusServico(d.uf, d.tpAmb, cert),
  '/cte/autorizar': (d, cert) => cte57.autorizar(d.cte, { cert, validarXSD: d.validarXSD, timeoutMs: d.timeoutMs }),
  '/cte/consultar': (d, cert) => cte57.consultar(chave57(d.chave), d.tpAmb, cert),
  '/cte/cancelar': (d, cert) => cte57.cancelar({ ...d, chave: chave57(d.chave) } as cte57.PedidoCancelamento, cert, d.timeoutMs),
};

/** As rotas `/mdfe/…` recusam chave de outro modelo (posições 21-22), antes de falar com a SEFAZ. */
function chave58(chave: unknown): string {
  if (typeof chave === 'string' && /^\d{44}$/.test(chave) && chave.slice(20, 22) !== '58') {
    throw new ErroDFe('validacao', `A rota /mdfe/… só aceita chave de modelo 58; esta é de modelo ${chave.slice(20, 22)}`);
  }
  return chave as string;
}

const falta = (campo: string): never => { throw new ErroDFe('validacao', `Informe ${campo}`); };

const rotasMDFe: Record<string, (d: Dados, cert: Certificado) => Promise<unknown>> = {
  '/mdfe/status': (d, cert) => mdfe.statusServico(d.uf, d.tpAmb, cert),
  '/mdfe/autorizar': (d, cert) => mdfe.autorizar(d.mdfe ?? falta('mdfe'), { cert, validarXSD: d.validarXSD, timeoutMs: d.timeoutMs }),
  '/mdfe/consultar': (d, cert) => mdfe.consultar(chave58(d.chave), d.tpAmb, cert),
  '/mdfe/cancelar': (d, cert) => mdfe.cancelar({ ...d, chave: chave58(d.chave) } as mdfe.PedidoCancelamento, cert, d.timeoutMs),
  '/mdfe/encerrar': (d, cert) => mdfe.encerrar({ ...d, chave: chave58(d.chave) } as mdfe.PedidoEncerramento, cert, d.timeoutMs),
  '/mdfe/nao-encerrados': (d, cert) => mdfe.consultarNaoEncerrados(d as mdfe.PedidoNaoEncerrados, cert, d.timeoutMs),
};

const rotas: Record<string, (d: Dados, cert: Certificado) => Promise<unknown>> = {
  '/status': (d, cert) => statusServico(d.uf, d.tpAmb, cert),
  '/autorizar': (d, cert) => autorizar(d.cte, { cert, validarXSD: d.validarXSD, timeoutMs: d.timeoutMs }),
  '/consultar': (d, cert) => consultar(chaveOS(d.chave), d.tpAmb, cert),
  '/cancelar': (d, cert) => cancelar({ ...d, chave: chaveOS(d.chave) } as PedidoCancelamento, cert, d.timeoutMs),
};

async function lerCorpo(req: IncomingMessage): Promise<Dados> {
  const partes: Buffer[] = [];
  let total = 0;
  for await (const parte of req) {
    total += parte.length;
    if (total > LIMITE_BYTES) throw new ErroDFe('validacao', `Corpo passa de ${LIMITE_BYTES} bytes`);
    partes.push(parte);
  }
  const texto = Buffer.concat(partes).toString('utf8');
  // /dacte aceita o XML puro no corpo, para colar o arquivo sem escapar aspas.
  if (texto.trimStart().startsWith('<')) return { xml: texto };
  try {
    // dhEmi, dhViagem e dhEvento são Date no modelo.
    return JSON.parse(texto, (k, v) => (k.startsWith('dh') && typeof v === 'string' ? new Date(v) : v)) ?? {};
  } catch (e) {
    throw new ErroDFe('validacao', 'Corpo não é um JSON válido', { cause: e });
  }
}

/** Cada POST traz o PFX em base64 (`certificado`) e a `senha`; nada do certificado fica guardado. */
export const servidor = createServer(async (req, res) => {
  const responder = (status: number, corpo: unknown) =>
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(corpo));

  let url: URL;
  try {
    url = new URL(req.url ?? '/', 'http://local');
  } catch {
    return responder(400, { tipo: 'validacao', erro: `URL inválida: ${req.url}` });
  }
  const dacte = req.method === 'POST' && (url.pathname === '/dacte' || url.pathname === '/cte/dacte' || url.pathname === '/mdfe/damdfe');
  const damdfe = url.pathname === '/mdfe/damdfe';
  const rota = req.method === 'POST' ? rotas[url.pathname] ?? rotas57[url.pathname] ?? rotasMDFe[url.pathname] : undefined;
  const modeloMDFe = url.pathname in rotasMDFe;
  const modelo57 = url.pathname in rotas57 || url.pathname === '/cte/dacte';
  if (!rota && !dacte) return responder(404, { erro: `Rota não encontrada: ${req.method} ${req.url}` });
  try {
    const { certificado, senha, ...dados } = await lerCorpo(req);
    // Imprimir não fala com a SEFAZ: sem certificado e sem trava de produção.
    if (dacte) {
      if (typeof dados.xml !== 'string') throw new ErroDFe('validacao', `Informe xml (o ${damdfe ? 'mdfeProc' : modelo57 ? 'cteProc ou cteSimpProc' : 'cteOSProc'})`);
      // Com XML puro no corpo, as opções vêm na query (?cancelado=1&sistema=...). XML de outro modelo volta 422.
      const opcoes = {
        logo: dados.logo,
        cancelado: Boolean(dados.cancelado) || url.searchParams.get('cancelado') === '1',
        sistema: dados.sistema ?? url.searchParams.get('sistema') ?? undefined,
      };
      if (damdfe) {
        const encerrado = Boolean(dados.encerrado) || url.searchParams.get('encerrado') === '1';
        const pdf = await mdfe.gerarDAMDFE(dados.xml, { ...opcoes, encerrado });
        return res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="damdfe.pdf"' }).end(pdf);
      }
      // Só o 57 tem A5; leiaute desconhecido volta 422 (ErroDFe de validação).
      const pdf = modelo57
        ? await cte57.gerarDACTE(dados.xml, { ...opcoes, leiaute: dados.leiaute ?? url.searchParams.get('leiaute') ?? undefined,
            epecEnviado: Boolean(dados.epecEnviado) || url.searchParams.get('epecEnviado') === '1' })
        : await gerarDACTE(dados.xml, opcoes);
      return res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="dacte.pdf"' }).end(pdf);
    }
    if (typeof certificado !== 'string' || typeof senha !== 'string') {
      throw new ErroDFe('validacao', 'Informe certificado (PFX em base64) e senha');
    }
    // Qualquer tpAmb diferente de '2' é tratado como produção, inclusive ausente ou número.
    // Na autorização, vale só o tpAmb do documento da própria família (`mdfe` nas /mdfe/*, `cte` nas outras), que `autorizar` vai enviar,
    // seja qual for o `tpAmb` do corpo. As demais rotas usam `dados.tpAmb`; nenhum campo de outra família muda a trava.
    const doc = url.pathname.endsWith('/autorizar') ? (modeloMDFe ? dados.mdfe : dados.cte) : undefined;
    const tpAmb = String(doc === undefined ? dados.tpAmb : typeof doc === 'string' ? lerTag(doc, 'tpAmb') : doc?.ide?.tpAmb);
    const trava = modeloMDFe ? 'MDFE_PRODUCAO' : modelo57 ? 'CTE_PRODUCAO' : 'CTEOS_PRODUCAO';
    if (tpAmb !== '2' && process.env[trava] !== '1') {
      throw new ErroDFe('validacao', `Produção bloqueada (tpAmb ${tpAmb}): defina ${trava}=1 no servidor`);
    }
    responder(200, await rota!(dados, lerCertificado(Buffer.from(certificado, 'base64'), senha)));
  } catch (e) {
    if (e instanceof ErroDFe) return responder(HTTP[e.tipo], { tipo: e.tipo, erro: e.message });
    console.error(e);
    responder(500, { erro: e instanceof Error ? e.message : String(e) });
  }
});

if (import.meta.filename === process.argv[1]) {
  const porta = Number(process.env.PORT ?? 3000);
  servidor.listen(porta, () => console.log(`acbrjs ouvindo na porta ${porta}`));
}
