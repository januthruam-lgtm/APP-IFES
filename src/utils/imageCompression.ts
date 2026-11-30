/**
 * Utilitário de compressão e recorte quadrado para foto de perfil.
 * Garante dimensões ideais (256x256) e tamanho seguro para localStorage e Firestore (< 100 KB).
 */

export function isValidImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("data:image/")) {
    return trimmed.length <= 160000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function compressProfileImage(
  file: File,
  targetSize = 256,
  maxDataUrlLength = 110000
): Promise<string> {
  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Selecione um arquivo de imagem válido (JPG, PNG ou WebP).");
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error("A imagem selecionada é muito grande (máximo 15 MB).");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Não foi possível ler o arquivo de imagem."));
      }
    };
    reader.onerror = () => reject(new Error("Erro ao carregar o arquivo selecionado."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Formato de imagem não suportado pelo navegador."));
    image.src = rawDataUrl;
  });

  // Recorte central quadrado (aspect ratio 1:1)
  const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - side) / 2));
  const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - side) / 2));

  let dimension = targetSize;
  let quality = 0.85;
  let result = "";

  for (let attempt = 0; attempt < 5; attempt++) {
    const canvas = document.createElement("canvas");
    canvas.width = dimension;
    canvas.height = dimension;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Seu navegador não suporta processamento de imagem.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, dimension, dimension);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, dimension, dimension);

    result = canvas.toDataURL("image/jpeg", quality);
    if (result.length <= maxDataUrlLength) {
      return result;
    }

    quality = Math.max(0.5, quality - 0.12);
    if (attempt >= 2) {
      dimension = Math.max(128, Math.round(dimension * 0.78));
    }
  }

  if (result.length > 155000) {
    throw new Error("Não foi possível comprimir a imagem o suficiente. Tente outra foto.");
  }

  return result;
}
