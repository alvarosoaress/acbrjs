// Dados do MDF-e compartilhados pelos testes de test/mdfe/.
import { readFileSync } from 'node:fs';
export { validar } from '../apoio.ts';

const dir = new URL('./', import.meta.url);

/** XML de referência de test/mdfe/<nome>.xml. */
export const ref = (nome: string): string => readFileSync(new URL(`${nome}.xml`, dir), 'utf8');

/**
 * Referência rodoviária escrita à mão (o ACBr não tem XML de referência do MDF-e), na ordem do writer:
 * compactada, sem declaração, `infMDFeSupl` nem `Signature`.
 */
export const REF = ref('MDFe-referencia').replace(/>\s+</g, '><').trim();

/** Cola uma `Signature` vazia antes de `</MDFe>`: o XSD a exige. */
export const comAssinatura = (xml: string) => xml.replace(/<\/MDFe>$/, (fim) =>
  '<Signature xmlns="http://www.w3.org/2000/09/xmldsig#"><SignedInfo>' +
  '<CanonicalizationMethod Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/>' +
  '<SignatureMethod Algorithm="http://www.w3.org/2000/09/xmldsig#rsa-sha1"/>' +
  `<Reference URI="#${xml.match(/Id="(MDFe\d{44})"/)![1]}"><Transforms>` +
  '<Transform Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature"/>' +
  '<Transform Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/></Transforms>' +
  '<DigestMethod Algorithm="http://www.w3.org/2000/09/xmldsig#sha1"/><DigestValue/></Reference></SignedInfo>' +
  '<SignatureValue/><KeyInfo><X509Data><X509Certificate/></X509Data></KeyInfo></Signature>' + fim);

/** O trecho `<infModal …>…</infModal>` do XML. */
export const infModalDe = (xml: string): string => xml.match(/<infModal[^>]*>.*<\/infModal>/)![0];
