// 画像・動画の保存まわり

const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.click();
  // すぐrevokeするとSafariでダウンロードが始まらないことがあるので少し待つ
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

// toDataURL(巨大な文字列を作る)ではなくtoBlobを使い、4Kでもメモリを食いすぎないようにする
export const downloadCanvasPng = (canvas: HTMLCanvasElement, filename: string) =>
  new Promise<void>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('PNG encode failed'));
      download(blob, filename);
      resolve();
    }, 'image/png');
  });

// 動画書き出し時の長辺の上限(px)。
// フル解像度のまま数秒間エンコードし続けるとモバイルSafariでタブごとクラッシュすることがあるため、
// アスペクト比を保ったまま安全なサイズに縮小する
const MAX_VIDEO_DIMENSION = 1280;

export const videoSize = (w: number, h: number) => {
  const k = Math.min(1, MAX_VIDEO_DIMENSION / Math.max(w, h));
  // 多くのコーデックは奇数サイズを嫌うので偶数に丸める
  return { w: Math.round((w * k) / 2) * 2, h: Math.round((h * k) / 2) * 2 };
};

const MIME_CANDIDATES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];

export const pickVideoMime = () => {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return null;
  return MIME_CANDIDATES.find((t) => MediaRecorder.isTypeSupported(t)) ?? null;
};

export const VIDEO_SECONDS = 5;

// canvas を5秒間録画して保存する。
// captureStreamは「今キャンバスに描かれている内容」を撮るだけなので、録画中は drawFrame を毎フレーム呼び続ける
export const recordCanvas = (
  canvas: HTMLCanvasElement,
  mimeType: string,
  drawFrame: (dtSeconds: number) => void,
  filenameBase: string,
  onProgress: (p: number) => void,
) =>
  new Promise<void>((resolve, reject) => {
    const durationMs = VIDEO_SECONDS * 1000;
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks: Blob[] = [];

    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    recorder.onerror = () => reject(new Error('MediaRecorder error'));
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const type = mimeType.split(';')[0];
      download(new Blob(chunks, { type }), `${filenameBase}.${type === 'video/mp4' ? 'mp4' : 'webm'}`);
      resolve();
    };
    recorder.start();

    const startedAt = performance.now();
    let last = startedAt;
    const tick = (now: number) => {
      drawFrame(Math.min((now - last) / 1000, 0.1));
      last = now;
      const elapsed = now - startedAt;
      onProgress(Math.min(elapsed / durationMs, 1));
      if (elapsed < durationMs) requestAnimationFrame(tick);
      else recorder.stop();
    };
    requestAnimationFrame(tick);
  });
