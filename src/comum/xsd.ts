import { readFileSync, readdirSync } from 'node:fs';
import { validateXML } from 'xmllint-wasm';
import { ErroDFe } from './erros.ts';
import { vagas } from './vagas.ts';

type Arquivo = { fileName: string; contents: string };
// Uma pasta por documento: os XSD de CT-e e NF-e repetem nomes de arquivo.
const porPasta = new Map<string, Arquivo[]>();

function carregar(pasta: string): Arquivo[] {
  let lista = porPasta.get(pasta);
  if (!lista) {
    const url = new URL(`../../schemas/${pasta}/`, import.meta.url);
    // Só os arquivos: nfse/ tem a subpasta homologacao/, que é outra pasta de XSD.
    lista = readdirSync(url, { withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => ({ fileName: f.name, contents: readFileSync(new URL(f.name, url), 'utf8') }));
    porPasta.set(pasta, lista);
  }
  return lista;
}

// Cada validateXML abre uma worker thread com o libxml2 inteiro. Sem teto, 100 emissões
// simultâneas passaram de 1,6 GB; com 8, ~100 MB e a última sai ~1,4 s depois.
// ponytail: fila por processo; worker fixo reaproveitado se a abertura (~100 ms por validação) pesar.
export const comVaga = vagas(8);

/** Erros de validação do XML contra um XSD de `schemas/`, ex.: `cte/cteOS_v4.00.xsd`. Lista vazia: válido. */
export async function validarXSD(xml: string, schema: string): Promise<string[]> {
  const i = schema.lastIndexOf('/');
  if (i < 0) throw new ErroDFe('validacao', `XSD sem pasta do documento: ${schema}`);
  const schemas = carregar(schema.slice(0, i));
  const principal = schemas.find((s) => s.fileName === schema.slice(i + 1));
  if (!principal) throw new ErroDFe('validacao', `XSD não encontrado: ${schema}`);
  const r = await comVaga(() => validateXML({ xml: { fileName: 'doc.xml', contents: xml }, schema: principal, preload: schemas }));
  return r.errors.map((e) => e.rawMessage);
}
