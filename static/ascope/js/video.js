// Match video. The real program splits a video into pictures with FFmpeg; here the
// browser's own video player is stepped through and each picture is kept in memory.
const FPS = 10;
const folders = new Map(); // folder name -> list of picture addresses, by frame number from 1

/** AdvantageScope asks for pictures as folder + 8-digit frame number + ".jpg". */
export function videoFrame(command) {
  const m = /^(.*?)(\d{8})\.jpg$/.exec(command ?? '');
  return (m && folders.get(m[1])?.[Number(m[2])]) || '';
}

let next = 1;
export async function loadVideo(source, onData, isClosed) {
  const folder = `video-${next++}/`;
  const frames = [];
  folders.set(folder, frames);
  // Only the newest two videos are kept.
  for (const [name, list] of [...folders].slice(0, -2)) {
    list.forEach((u) => u && URL.revokeObjectURL(u));
    folders.delete(name);
  }
  const video = document.createElement('video');
  Object.assign(video, {muted: true, preload: 'auto', playsInline: true, src: source});
  const until = (event) => new Promise((ok, no) => {
    video.addEventListener(event, ok, {once: true});
    video.addEventListener('error', () => no(video.error), {once: true});
  });
  await until('loadeddata');
  const total = Math.max(1, Math.floor(video.duration * FPS));
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 854 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const g = canvas.getContext('2d');
  const send = (n, end) => onData({imgFolder: folder, fps: FPS, totalFrames: total, completedFrames: n, autoEndFrame: end});
  // The practice match says when auto ends; with any other video you line it up by hand.
  const ends = source === 'media/match.mp4' ? Math.round(AUTO_ENDS * FPS) : -1;
  for (let i = 1; i <= total; i++) {
    if (isClosed()) return;
    video.currentTime = Math.min(video.duration - 0.001, (i - 0.5) / FPS);
    await until('seeked');
    g.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.8));
    frames[i] = URL.createObjectURL(blob);
    if (i % 8 === 0 || i === total) send(i, i >= ends ? ends : -1);
  }
  video.src = '';
}
/** Seconds into media/match.mp4 at which auto ends. */
const AUTO_ENDS = 24;
