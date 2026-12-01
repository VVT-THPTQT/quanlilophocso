import { jsPDF } from 'jspdf';

let cachedRegularB64: string | null = null;
let cachedBoldB64: string | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
  }
  return btoa(binary);
}

/**
 * Loads Vietnamese Unicode Roboto fonts into a jsPDF document instance.
 * Ensures all Vietnamese characters (ă, â, đ, ê, ô, ơ, ư, dấu hỏi, ngã, nặng...)
 * render with 100% fidelity without corrupting accents.
 */
export async function ensureVietnameseFonts(doc: jsPDF): Promise<boolean> {
  try {
    if (!cachedRegularB64 || !cachedBoldB64) {
      const [regRes, boldRes] = await Promise.all([
        fetch('/fonts/Roboto-Regular.ttf'),
        fetch('/fonts/Roboto-Bold.ttf'),
      ]);

      if (regRes.ok) {
        const regBuf = await regRes.arrayBuffer();
        cachedRegularB64 = arrayBufferToBase64(regBuf);
      }

      if (boldRes.ok) {
        const boldBuf = await boldRes.arrayBuffer();
        cachedBoldB64 = arrayBufferToBase64(boldBuf);
      }
    }

    let loaded = false;

    if (cachedRegularB64) {
      doc.addFileToVFS('Roboto-Regular.ttf', cachedRegularB64);
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
      loaded = true;
    }

    if (cachedBoldB64) {
      doc.addFileToVFS('Roboto-Bold.ttf', cachedBoldB64);
      doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');
      loaded = true;
    }

    if (loaded) {
      doc.setFont('Roboto', 'normal');
      return true;
    }
  } catch (err) {
    console.warn('Could not load Vietnamese font for jsPDF:', err);
  }
  return false;
}
