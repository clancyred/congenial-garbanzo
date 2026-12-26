import qrcode from 'qrcode-generator'

export function renderQrSvg(url: string): string {
  const qr = qrcode(0, 'M')
  qr.addData(url)
  qr.make()
  return qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true })
}

export function QrCode({ url, className }: { url: string; className?: string }) {
  const svg = renderQrSvg(url)
  return (
    <div
      className={className}
      // SVG from trusted local generator only
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}