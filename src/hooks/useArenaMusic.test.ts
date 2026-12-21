import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEVELS } from "@/game/data/levels";
import { arenaMusicUrl, useArenaMusic } from "./useArenaMusic";

const { play, stopMusic, configure } = vi.hoisted(() => ({ play: vi.fn(async () => {}), stopMusic: vi.fn(), configure: vi.fn() }));
vi.mock("@/utils/audio", () => ({ audioManager: { play, stopMusic }, initAudioFromSettings: configure }));

const settings = { musicVolume: .5, musicEnabled: true, sfxVolume: .7, sfxEnabled: true, vibrationEnabled: true };
describe("arena music", () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
  });

  it("maps every campaign stage and the menu to different safe local tracks", () => {
    expect(new Set([...LEVELS.map(level => arenaMusicUrl(level.arenaId)), arenaMusicUrl("menu")]).size).toBe(31);
    expect(arenaMusicUrl("boss_6")).toBe("/audio/music/boss_6.mp3?music=2");
    expect(arenaMusicUrl("arena_25")).toBeNull();
    expect(arenaMusicUrl("../menu")).toBeNull();
  });

  it("stops during transitions, keeps a loop when changing volume, and honors mute", () => {
    const root = createRoot(document.createElement('div'));
    const Test = ({ venue, volume, enabled }: { venue: string; volume: number; enabled: boolean }) => {
      useArenaMusic(venue, { ...settings, musicVolume: volume, musicEnabled: enabled });
      return null;
    };
    const render = (venue: string, volume: number, enabled: boolean) => {
      act(() => root.render(createElement(Test, { venue, volume, enabled })));
    };
    render('menu', .5, true);
    expect(play).toHaveBeenLastCalledWith("venue_music_menu", "music", expect.objectContaining({ loop: true, url: "/audio/music/menu.mp3?music=2" }));
    render("arena_3", .5, true);
    expect(stopMusic).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenLastCalledWith("venue_music_arena_3", "music", expect.objectContaining({ loop: true, url: "/audio/music/arena_3.mp3?music=2" }));
    render("arena_3", .3, true);
    expect(play).toHaveBeenCalledTimes(2);
    expect(configure).toHaveBeenLastCalledWith(expect.objectContaining({ musicVolume: .3 }));
    render("arena_3", .3, false);
    expect(stopMusic).toHaveBeenCalledTimes(2);
    expect(play).toHaveBeenCalledTimes(2);
    act(() => root.unmount());
  });
});
