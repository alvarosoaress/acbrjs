// pdfmake 0.3 não publica tipos; só o que dacte.ts usa.
declare module 'pdfmake' {
  const pdfmake: {
    setFonts(fontes: Record<string, Record<string, string>>): void;
    setUrlAccessPolicy(politica: (url: string) => boolean): void;
    setLocalAccessPolicy(politica: (caminho: string) => boolean): void;
    createPdf(documento: object): { getBuffer(): Promise<Buffer> };
  };
  export default pdfmake;
}
