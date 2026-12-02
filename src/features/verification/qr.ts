import QRCode from "qrcode";

/**
 * QR code of the check page as SVG, drawn on the server. Always dark ink on a light tile (also in
 * dark mode), because phone cameras read dark-on-light codes most reliably.
 */
export function checkPageQrSvg(pageUrl: string): Promise<string> {
  return QRCode.toString(pageUrl, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0E2A47", light: "#0000" },
  });
}
