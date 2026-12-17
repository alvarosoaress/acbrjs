import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import type { UF } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';

/** Consulta de cadastro de contribuintes na UF. Informe exatamente um entre `cnpj`, `cpf` e `ie`. */
export interface PedidoCadastro {
  uf: UF;
  tpAmb: '1' | '2';
  cnpj?: string;
  cpf?: string;
  ie?: string;
}

export interface InfCad {
  IE?: string; CNPJ?: string; CPF?: string; UF?: string; cSit?: string; indCredNFe?: string; indCredCTe?: string;
  xNome?: string; xFant?: string; xRegApur?: string; CNAE?: string; dIniAtiv?: string; dUltSit?: string; dBaixa?: string;
  IEUnica?: string; IEAtual?: string;
  ender?: { xLgr?: string; nro?: string; xCpl?: string; xBairro?: string; cMun?: string; xMun?: string; CEP?: string };
}

export interface Cadastro {
  /** cStat 111 (um cadastro) ou 112 (vários). */
  sucesso: boolean;
  cStat: number;
  xMotivo: string;
  UF?: string;
  dhCons?: string;
  cUF?: string;
  infCad: InfCad[];
  xml: string;
}

const soDigitos = (v: string) => v.replace(/\D/g, '');

/** `ConsCad` (leiaute 2.00 da NF-e, que o serviço de cadastro de todas as UFs usa). */
export function gerarConsCad(p: PedidoCadastro): string {
  const dados = [['CNPJ', p.cnpj], ['CPF', p.cpf], ['IE', p.ie]].filter(([, v]) => v);
  if (dados.length !== 1) throw new ErroDFe('validacao', 'Informe exatamente um entre cnpj, cpf e ie');
  const [tag, valor] = dados[0]!;
  const v = tag === 'IE' ? valor!.replace(/[^0-9A-Za-z]/g, '').toUpperCase() : soDigitos(valor!);
  if (!v) throw new ErroDFe('validacao', `Campo obrigatório vazio: ${tag}`);
  return (
    `<ConsCad xmlns="http://www.portalfiscal.inf.br/nfe" versao="2.00"><infCons><xServ>CONS-CAD</xServ>` +
    `<UF>${p.uf}</UF><${tag}>${v}</${tag}></infCons></ConsCad>`
  );
}

export async function consultarCadastro(p: PedidoCadastro, cert: Certificado, timeoutMs?: number): Promise<Cadastro> {
  const consCad = gerarConsCad(p);
  const xml = await chamar({
    doc: 'nfe',
    url: urlServico('CTe', p.uf, p.tpAmb, 'CTeConsultaCadastro', '3.00'),
    servico: 'CadConsultaCadastro4',
    acao: 'consultaCadastro',
    // O MT exige um <nfeDadosMsg> dentro do <nfeDadosMsg> (como o ACBr).
    corpo: p.uf === 'MT' ? `<nfeDadosMsg>${consCad}</nfeDadosMsg>` : consCad,
    cert,
    timeoutMs,
  });
  return lerCadastro(xml);
}

const CAMPOS = ['IE', 'CNPJ', 'CPF', 'UF', 'cSit', 'indCredNFe', 'indCredCTe', 'xNome', 'xFant', 'xRegApur', 'CNAE', 'dIniAtiv', 'dUltSit', 'dBaixa', 'IEUnica', 'IEAtual'] as const;
const ENDER = ['xLgr', 'nro', 'xCpl', 'xBairro', 'cMun', 'xMun', 'CEP'] as const;

export function lerCadastro(xml: string): Cadastro {
  const cStat = Number(lerTag(xml, 'cStat'));
  // Os campos do cabeçalho vêm antes do primeiro infCad.
  const cab = xml.split(/<infCad[\s>]/)[0]!;
  const infCad = [...xml.matchAll(/<infCad[\s>][\s\S]*?<\/infCad>/g)].map(([bloco]) => {
    const ender = bloco.match(/<ender>[\s\S]*?<\/ender>/)?.[0];
    const semEnder = ender ? bloco.replace(ender, '') : bloco;
    const i: InfCad = {};
    for (const c of CAMPOS) { const v = lerTag(semEnder, c); if (v !== undefined) i[c] = v; }
    if (ender) {
      i.ender = {};
      for (const c of ENDER) { const v = lerTag(ender, c); if (v !== undefined) i.ender[c] = v; }
    }
    return i;
  });
  return {
    sucesso: cStat === 111 || cStat === 112,
    cStat,
    xMotivo: lerTag(cab, 'xMotivo') ?? '',
    UF: lerTag(cab, 'UF'),
    dhCons: lerTag(cab, 'dhCons'),
    cUF: lerTag(cab, 'cUF'),
    infCad,
    xml,
  };
}
