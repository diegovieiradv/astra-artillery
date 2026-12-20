export function isFullscreen(): boolean {
  return !!(
    document.fullscreenElement ||
    (document as any).webkitFullscreenElement ||
    (document as any).mozFullScreenElement ||
    (document as any).msFullscreenElement
  );
}

export async function requestFullscreen(element: HTMLElement = document.documentElement): Promise<boolean> {
  try {
    const el = element as any;
    if (el.requestFullscreen) {
      await el.requestFullscreen();
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    } else if (el.mozRequestFullScreen) {
      await el.mozRequestFullScreen();
    } else if (el.msRequestFullscreen) {
      await el.msRequestFullscreen();
    } else {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function exitFullscreen(): Promise<boolean> {
  try {
    const doc = document as any;
    if (doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    } else if (doc.mozCancelFullScreen) {
      await doc.mozCancelFullScreen();
    } else if (doc.msExitFullscreen) {
      await doc.msExitFullscreen();
    }
    return true;
  } catch {
    return false;
  }
}

export async function toggleFullscreen(element?: HTMLElement): Promise<boolean> {
  if (isFullscreen()) {
    return exitFullscreen();
  }
  return requestFullscreen(element);
}

let battleRequest = 0;
let battleOwnsFullscreen = false;

export async function enterBattleFullscreen(): Promise<boolean> {
  if (isFullscreen()) return true;
  const request = ++battleRequest;
  // The document survives the client-side transition from map to arena.
  const opened = await requestFullscreen();
  if (opened && request !== battleRequest) {
    await exitFullscreen();
    return false;
  }
  if (opened) battleOwnsFullscreen = true;
  return opened;
}

export function leaveBattleFullscreen(): void {
  battleRequest += 1;
  if (!battleOwnsFullscreen) return;
  battleOwnsFullscreen = false;
  if (isFullscreen()) void exitFullscreen();
}
