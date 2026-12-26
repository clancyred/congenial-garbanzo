declare module 'qrcode-generator' {
  interface QrCode {
    addData(data: string): void
    make(): void
    createSvgTag(opts: { cellSize?: number; margin?: number; scalable?: boolean }): string
  }
  function qrcode(typeNumber: number, errorCorrectionLevel: string): QrCode
  export default qrcode
}