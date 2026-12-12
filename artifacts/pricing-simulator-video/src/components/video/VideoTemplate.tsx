import { useEffect, useRef, type ComponentType } from 'react';
import { VideoCanvas, type VideoAspectRatio, useVideoPlayer, VideoPausedContext } from '@/lib/video';
import { AnimatePresence } from 'framer-motion';
import { HookScene } from './scenes/HookScene';
import { PlansScene } from './scenes/PlansScene';
import { TiersScene } from './scenes/TiersScene';
import { StressScene } from './scenes/StressScene';
import { ScenariosScene } from './scenes/ScenariosScene';
import { FinaleScene } from './scenes/FinaleScene';

export const SCENE_DURATIONS = {
  hook: 5100,
  plans: 5100,
  tiers: 4500,
  stress: 7050,
  scenarios: 4250,
  finale: 4000,
};

const SCENE_COMPONENTS: Record<string, ComponentType> = {
  hook: HookScene, plans: PlansScene, tiers: TiersScene, stress: StressScene, scenarios: ScenariosScene, finale: FinaleScene,
};

const VIDEO_ASPECT_RATIO: VideoAspectRatio = '16:9';

const SCENE_START_SEC: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  let ms = 0;
  for (const [k, d] of Object.entries(SCENE_DURATIONS)) { out[k] = ms / 1000; ms += d; }
  return out;
})();

const AUDIO_SEEK_EPSILON_SEC = 0.18;

export default function VideoTemplate({
  durations = SCENE_DURATIONS, loop = true, paused = false, muted = false, onSceneChange,
}: {
  durations?: Record<string, number>; loop?: boolean; paused?: boolean; muted?: boolean; onSceneChange?: (k: string) => void;
} = {}) {
  const { currentSceneKey } = useVideoPlayer({ durations, loop, paused });
  useEffect(() => { onSceneChange?.(currentSceneKey); }, [currentSceneKey, onSceneChange]);
  const baseSceneKey = currentSceneKey.replace(/_r[12]$/, '');
  const sceneIndex = Object.keys(SCENE_DURATIONS).indexOf(baseSceneKey);
  const SceneComponent = SCENE_COMPONENTS[baseSceneKey];

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSceneKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.45;
    if (paused) { audio.pause(); return; }
    if (lastSceneKeyRef.current !== currentSceneKey) {
      lastSceneKeyRef.current = currentSceneKey;
      const t = SCENE_START_SEC[baseSceneKey] ?? 0;
      if (Math.abs(audio.currentTime - t) > AUDIO_SEEK_EPSILON_SEC) audio.currentTime = t;
    }
    audio.play().catch(() => {});
  }, [currentSceneKey, baseSceneKey, muted, paused]);

  const total = Object.keys(SCENE_DURATIONS).length;

  return (
    <VideoPausedContext.Provider value={paused}>
      <VideoCanvas aspectRatio={VIDEO_ASPECT_RATIO} style={{ backgroundColor: 'var(--paper)' }}>
        {/* Persistent layer (owner: VideoTemplate, all scenes): paper grid + folio */}
        <div className="absolute inset-0 paper-grid" style={{ opacity: sceneIndex === total - 1 ? 0 : 1, transition: 'opacity .5s' }} />
        <div className="absolute mono" style={{ top: '4vh', right: '4vw', fontSize: '1.6vmin', color: 'var(--ink-soft)', zIndex: 5, opacity: sceneIndex === total - 1 ? 0 : 1 }}>
          VB / PRICING · {String(Math.max(sceneIndex, 0) + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </div>
        <AnimatePresence mode="sync">
          {SceneComponent && <SceneComponent key={currentSceneKey} />}
        </AnimatePresence>
        <audio ref={audioRef} src={`${import.meta.env.BASE_URL}audio/bg_music.mp3`} preload="auto" autoPlay muted={muted} />
      </VideoCanvas>
    </VideoPausedContext.Provider>
  );
}
